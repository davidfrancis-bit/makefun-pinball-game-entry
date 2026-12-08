// Lantern Alley Pinball — staged screenshot states.
// One clear job: put the game into a fixed, deterministic state for each
// ?shot= query so screenshots are reproducible. The game itself seeds its
// randomness from the shot's seed, so the same URL always renders the same
// frame (up to the animation clock, which the shot freezes).

export function applyShot(game, shot, seed) {
  const s = game.score;
  const rnd = mulberry32(seed);
  if (shot === 'start') {
    // Attract screen with the full table visible behind the overlay.
    game.phase = 'attract';
    game.ball.visible = false;
    lightLanterns(game, 2);
    return;
  }
  if (shot === 'play') {
    // Live play: ball mid-table near the bumpers, score on the board.
    game.phase = 'playing';
    s.score = 12450;
    s.multiplier = 2;
    s.ballsLeft = 2;
    game.ball.visible = true;
    game.ball.x = 210 + rnd() * 40;
    game.ball.y = 250 + rnd() * 30;
    game.ball.vx = 120 - rnd() * 240;
    game.ball.vy = 260;
    lightLanterns(game, 3);
    game.table.bumpers[0].flash = 1;
    game.table.bumpers[1].flash = 1;
    s.events.unshift({ label: 'BUMPER', points: 200, at: 0 });
    s.events.unshift({ label: 'ROLLOVER', points: 300, at: 0 });
    return;
  }
  if (shot === 'multiball') {
    // Festival Multiball: jackpot lit, two extra balls in play, ramp combo.
    game.phase = 'playing';
    s.score = 48200;
    s.multiplier = 3;
    s.ballsLeft = 1;
    s.multiball = true;
    s.jackpotLit = true;
    s.lanternsLit = 5;
    s.rampCombo = 2;
    lightLanterns(game, 5);
    game.table.ramps[0].flash = 1;
    game.table.ramps[1].flash = 1;
    game.balls = [
      ballAt(150, 420, -160, -320),
      ballAt(300, 300, 200, -140),
      ballAt(240, 560, 60, 300),
    ];
    game.ball = game.balls[0];
    s.events.unshift({ label: 'JACKPOT', points: 5000, at: 0 });
    s.events.unshift({ label: 'RAMP COMBO x3', points: 2250, at: 0 });
    s.events.unshift({ label: 'LANTERN', points: 750, at: 0 });
    return;
  }
  if (shot === 'over') {
    // Game over with a new high score.
    game.phase = 'over';
    s.score = 61350;
    s.highScore = 61350;
    s.ballsLeft = 0;
    game.ball.visible = false;
    lightLanterns(game, 5);
    return;
  }
  // Unknown shot: leave the game on the attract screen.
  game.phase = 'attract';
}

function ballAt(x, y, vx, vy) {
  return { x, y, vx, vy, radius: 9, visible: true, held: false };
}

function lightLanterns(game, n) {
  game.table.lanterns.forEach((lan, i) => {
    lan.lit = i < n;
  });
  game.score.lanternsLit = n;
}

// Small deterministic PRNG so a shot's ball placement never changes.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
