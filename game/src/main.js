// Lantern Alley Pinball — game loop and state machine.
// One clear job: own the phases (attract / launch / playing / ball end /
// game over), run the physics step, route collisions into scoring, and
// manage balls, ball save and multiball. Rendering and input live elsewhere.

import { TABLE, POINTS } from './config.js';
import { buildTable, nearPoint, crossedRampMouth, SKILL_SHOT, ARC } from './table.js';
import {
  makeBall,
  makeFlipper,
  stepFlipper,
  integrateBall,
  collideSegment,
  collideCircle,
  collideFlipper,
  collideWalls,
} from './physics.js';
import {
  makeScoreState,
  hitBumper,
  hitSlingshot,
  hitRollover,
  hitLane,
  hitSpinner,
  hitRamp,
  hitLantern,
  hitJackpot,
  hitSkillShot,
  allRolloversLit,
  startBallSave,
  ballSaveActive,
  drainBall,
  endGame,
} from './scoring.js';
import { makeAudio, unlockAudio, playFlipper, playBumper, playSlingshot, playRollover, playRamp, playLantern, playMultiball, playJackpot, playDrain, playLaunch, playClick } from './audio.js';
import { makeInput, bindInput, consumeLaunch, consumeStart, consumeNudge } from './input.js';
import { fitCanvas, drawTable } from './render.js';
import { applyShot, mulberry32 } from './shots.js';

export function createGame(canvas) {
  fitCanvas(canvas);
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    phase: 'attract', // attract | launch | playing | ballend | over
    table: buildTable(),
    score: makeScoreState(),
    balls: [],
    ball: makeBall(TABLE.plungerLaneX, 800),
    flipperLeft: makeFlipper('left'),
    flipperRight: makeFlipper('right'),
    input: makeInput(),
    audio: makeAudio(),
    clock: 0,
    launchCharge: 0,
    launchSkillReady: false,
    ballEndText: '',
    ballEndUntil: 0,
    nudgeCooldownUntil: 0,
    lastTime: 0,
    frame: 0,
  };
  game.ball.visible = false;
  game.input.onFirstGesture = () => unlockAudio(game.audio);
  bindInput(game.input, canvas);
  return game;
}

function resetTableFeatures(game) {
  game.table.lanterns.forEach((l) => { l.lit = false; l.flash = 0; });
  game.table.rollovers.forEach((r) => { r.lit = false; });
  game.table.lanes.forEach((l) => { l.lit = false; });
  game.table.bumpers.forEach((b) => { b.flash = 0; });
  game.table.ramps.forEach((r) => { r.flash = 0; });
  game.table.slingshots.forEach((s) => { s.flash = 0; });
}

function serveBall(game, withSave) {
  game.balls = [makeBall(TABLE.plungerLaneX, 800)];
  game.ball = game.balls[0];
  game.ball.visible = true;
  game.ball.held = true;
  game.score.ballsOnTable = 1;
  game.launchCharge = 0;
  game.launchSkillReady = true;
  if (withSave) startBallSave(game.score, game.clock);
  game.phase = 'launch';
}

function startGame(game) {
  game.score = makeScoreState();
  game.score.highScore = loadHighScore();
  resetTableFeatures(game);
  serveBall(game, true);
  playClick(game.audio);
}

function loadHighScore() {
  try {
    return Number(window.localStorage.getItem('lantern-alley-high') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score) {
  try {
    window.localStorage.setItem('lantern-alley-high', String(score));
  } catch {
    // Storage may be unavailable (private mode, hosted sandbox): the
    // in-session high score still shows, it just does not persist.
  }
}

function launchBall(game) {
  const ball = game.ball;
  ball.held = false;
  // Full power must clear the top of the lane (apex near y=24) with speed
  // to spare; a weak launch still reaches the orbit guide at y<200.
  const power = 750 + game.launchCharge * 950;
  ball.vy = -power;
  ball.vx = 0; // straight up the lane: a sideways drift clips the divider
  game.launchCharge = 0;
  game.phase = 'playing';
  playLaunch(game.audio);
}

function addExtraBalls(game, count) {
  for (let i = 0; i < count; i++) {
    const b = makeBall(180 + i * 60, 120 + i * 30);
    b.visible = true;
    b.vx = (i - 1) * 160;
    b.vy = 120;
    game.balls.push(b);
  }
  game.score.ballsOnTable = game.balls.length;
}

function stepBall(game, ball, dt) {
  const t = game.table;
  const s = game.score;
  const startY = ball.y;

  // Substep the movement: at full speed the ball covers ~28px a frame,
  // more than the plunger floor's collision band, so a single step would
  // tunnel straight through it. Each substep moves at most ~5px. Scoring
  // triggers run once per frame afterwards, from what the substeps hit.
  const hitBumpers = [];
  const hitSlings = [];
  if (!ball.held) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const steps = Math.max(1, Math.ceil((speed * dt) / 5));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      integrateBall(ball, h);

      // Steer the launched ball over the divider and into the orbit: once
      // the ball is above the divider top (y<140) give it a firm leftward
      // speed at once, so it clears the divider before the wall can push
      // it back into the lane (a gentle push just rattles it against the
      // divider). The speed survives the top-wall bounce, so the ball
      // crosses into the playfield while it falls.
      if (ball.x > TABLE.dividerX && ball.y < 140 && ball.vy < 0) {
        ball.vx = Math.min(ball.vx, -480);
      }

      collideWalls(ball);
      // The orbit rail is one-way: a ball outside its circle (in the lane
      // or the dead zone above the rail) passes through it into the
      // playfield; a ball inside bounces off it, so the orbit contains it.
      const outsideArc = Math.hypot(ball.x - ARC.cx, ball.y - ARC.cy) > ARC.r;
      for (const w of t.walls) {
        if (w.oneWay && outsideArc) continue;
        collideSegment(ball, w.x1, w.y1, w.x2, w.y2);
      }

      // Plunger-lane floor: the ball rests here until launched.
      if (ball.x > TABLE.dividerX) {
        collideSegment(ball, TABLE.dividerX, 842, TABLE.wallRight, 842);
      }

      // Pop bumpers (one kick per frame each: the ball is pushed clear on
      // the first hit, so later substeps must not kick it again).
      for (let bi = 0; bi < t.bumpers.length; bi++) {
        const b = t.bumpers[bi];
        if (!hitBumpers.includes(bi) && collideCircle(ball, b.x, b.y, b.r, 0.9, 340)) {
          hitBumpers.push(bi);
        }
      }

      // Slingshots: one kick per frame each.
      for (let si = 0; si < t.slingshots.length; si++) {
        const sl = t.slingshots[si];
        if (!hitSlings.includes(si) && nearPoint(ball, sl.x, sl.y, 42)) {
          const dx = ball.x - sl.x;
          const dy = ball.y - sl.y;
          const d = Math.hypot(dx, dy) || 1;
          ball.vx += (dx / d) * 260;
          ball.vy += (dy / d) * 260 - 120;
          hitSlings.push(si);
        }
      }

      collideFlipper(ball, game.flipperLeft);
      collideFlipper(ball, game.flipperRight);
    }
  }

  // Score the frame's bumper and slingshot hits once each.
  for (const bi of hitBumpers) {
    t.bumpers[bi].flash = 0.18;
    hitBumper(s, game.clock);
    playBumper(game.audio);
  }
  for (const si of hitSlings) {
    t.slingshots[si].flash = 0.15;
    hitSlingshot(s, game.clock);
    playSlingshot(game.audio);
  }

  // Lantern targets.
  for (const lan of t.lanterns) {
    if (!lan.lit && nearPoint(ball, lan.x, lan.y, 20)) {
      lan.lit = true;
      lan.flash = 0.3;
      const wasMultiball = s.multiball;
      hitLantern(s, game.clock);
      playLantern(game.audio);
      if (s.multiball && !wasMultiball) {
        addExtraBalls(game, 2);
        playMultiball(game.audio);
      }
    }
  }

  // Rollover lanes.
  t.rollovers.forEach((r, i) => {
    if (!r.lit && nearPoint(ball, r.x, r.y, 13)) {
      r.lit = true;
      s.rolloversLit += 1;
      hitRollover(s, i, game.clock);
      playRollover(game.audio);
      if (allRolloversLit(s)) {
        t.rollovers.forEach((rr) => { rr.lit = false; });
      }
    }
  });

  // Ramps: fast upward crossing of the mouth scores and chains combos.
  for (const ramp of t.ramps) {
    if (crossedRampMouth(ball, startY, ramp)) {
      ramp.flash = 0.25;
      hitRamp(s, game.clock);
      playRamp(game.audio);
      if (s.jackpotLit) {
        hitJackpot(s, game.clock);
        playJackpot(game.audio);
      }
    }
  }

  // Spinner.
  const sp = t.spinner;
  if (nearPoint(ball, sp.x, sp.y, 26)) {
    sp.spin = Math.max(sp.spin, Math.abs(ball.vx) / 400 + 0.4);
    if (game.clock > (game.spinnerCooldownUntil || 0)) {
      game.spinnerCooldownUntil = game.clock + 0.25;
      hitSpinner(s, game.clock);
    }
  }
  sp.angle += sp.spin * dt * 6;
  sp.spin = Math.max(0, sp.spin - dt * 1.5);

  // Skill shot: a full-power launch through the top target.
  if (game.launchSkillReady && ball.x > TABLE.dividerX && nearPoint(ball, SKILL_SHOT.x, SKILL_SHOT.y, SKILL_SHOT.r + 6) && ball.vy < -500) {
    game.launchSkillReady = false;
    hitSkillShot(s, game.clock);
    playLantern(game.audio);
  }
}

function stepGame(game, dt) {
  game.clock += dt;
  const input = game.input;

  // Flipper state from input; a press edge plays the snap sound.
  const leftWas = game.flipperLeft.pressed;
  const rightWas = game.flipperRight.pressed;
  game.flipperLeft.pressed = input.leftFlipper;
  game.flipperRight.pressed = input.rightFlipper;
  if ((input.leftFlipper && !leftWas) || (input.rightFlipper && !rightWas)) playFlipper(game.audio);
  stepFlipper(game.flipperLeft, dt);
  stepFlipper(game.flipperRight, dt);

  // Nudge (M / N): a small shove with a cooldown, like bumping the cabinet.
  const nudge = consumeNudge(input);
  if (nudge !== 0 && game.clock > game.nudgeCooldownUntil) {
    game.nudgeCooldownUntil = game.clock + 1.5;
    for (const b of game.balls) b.vx += nudge * 160;
  }

  // Decay feature flash timers.
  for (const b of game.table.bumpers) b.flash = Math.max(0, b.flash - dt);
  for (const r of game.table.ramps) r.flash = Math.max(0, r.flash - dt);
  for (const sl of game.table.slingshots) sl.flash = Math.max(0, sl.flash - dt);
  for (const lan of game.table.lanterns) lan.flash = Math.max(0, lan.flash - dt);

  if (game.phase === 'attract') {
    if (consumeStart(input) || input.launchPressed) {
      input.launchPressed = false;
      startGame(game);
    }
    return;
  }

  if (game.phase === 'over') {
    if (consumeStart(input)) startGame(game);
    return;
  }

  if (game.phase === 'ballend') {
    if (game.clock >= game.ballEndUntil) {
      if (game.score.ballsLeft <= 0) {
        game.phase = 'over';
        endGame(game.score);
        saveHighScore(game.score.highScore);
      } else {
        const withSave = !game.noSaveNext;
        game.noSaveNext = false;
        serveBall(game, withSave);
      }
    }
    return;
  }

  if (game.phase === 'launch') {
    const ball = game.ball;
    ball.x = TABLE.plungerLaneX;
    ball.y = 800;
    ball.vx = 0;
    ball.vy = 0;
    if (input.launchHeld) {
      game.launchCharge = Math.min(1, game.launchCharge + dt * 1.4);
    } else if (consumeLaunch(input) || game.launchCharge > 0) {
      launchBall(game);
    }
    return;
  }

  // Playing: step every ball, then handle drains.
  for (const ball of [...game.balls]) {
    stepBall(game, ball, dt);
  }
  // A weak launch that never left the lane settles back on the plunger
  // floor: let the player plunge again instead of soft-locking the game.
  if (game.balls.length === 1 && game.phase === 'playing') {
    const b = game.balls[0];
    if (b.x > TABLE.dividerX && b.y > 820 && Math.hypot(b.vx, b.vy) < 40) {
      b.held = true;
      b.x = TABLE.plungerLaneX;
      b.y = 800;
      b.vx = 0;
      b.vy = 0;
      game.launchCharge = 0;
      game.launchSkillReady = true;
      game.phase = 'launch';
    }
  }
  for (const ball of [...game.balls]) {
    // A ball below the table has escaped the physics (it should not happen
    // with substepped collisions); treat it as drained rather than lost.
    if ((ball.y > TABLE.drainY && ball.x < TABLE.dividerX) || ball.y > 1000) {
      const idx = game.balls.indexOf(ball);
      if (idx >= 0) game.balls.splice(idx, 1);
      playDrain(game.audio);
      const result = drainBall(game.score, game.clock);
      if (result === 'saved') {
        game.ballEndText = 'BALL SAVED!';
        game.ballEndUntil = game.clock + 1.2;
        game.phase = 'ballend';
        // The saved ball comes back once without a fresh save, so a save
        // cannot chain forever.
        game.noSaveNext = true;
        game.balls = [];
      } else if (result === 'next-ball-on-table') {
        game.ball = game.balls[0];
      } else if (result === 'next') {
        game.ballEndText = 'BALL DRAINED';
        game.ballEndUntil = game.clock + 1.2;
        game.phase = 'ballend';
      } else if (result === 'over') {
        game.phase = 'over';
        endGame(game.score);
        saveHighScore(game.score.highScore);
      }
      if (game.balls.length > 0) game.ball = game.balls[0];
      break; // one drain per frame is enough; the rest settle next frame
    }
  }
}

export function startLoop(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  if (shot) {
    // Screenshot mode: freeze the game in a staged state and render one
    // frame. The animation clock does not advance, so the shot is stable.
    applyShot(game, shot, seed);
    game.score.highScore = Math.max(game.score.highScore, 48200);
    drawTable(game.ctx, game);
    window.__shotReady = true;
    return;
  }

  game.score.highScore = loadHighScore();
  const loop = (time) => {
    const dt = Math.min(0.033, (time - game.lastTime) / 1000 || 0.016);
    game.lastTime = time;
    game.frame += 1;
    stepGame(game, dt);
    game.ballSave = ballSaveActive(game.score, game.clock);
    drawTable(game.ctx, game);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
