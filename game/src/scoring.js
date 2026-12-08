// Lantern Alley Pinball — scoring, modes and game state.
// One clear job: every point the game awards, the multiplier, the lantern
// mode, multiball and ball management. Pure logic, no DOM, so tests import it.

import { POINTS, LANTERN_COUNT, MULTIBALL_BALLS, RAMP_COMBO_WINDOW, TABLE } from './config.js';

export function makeScoreState() {
  return {
    score: 0,
    highScore: 0,
    multiplier: 1,
    ballsLeft: TABLE.ballsPerGame,
    ballsOnTable: 0,
    ballSaveUntil: 0, // game clock seconds; 0 = no save active
    lanternsLit: 0,
    multiball: false,
    jackpotLit: false,
    rampCombo: 0,
    lastRampAt: -Infinity,
    rolloversLit: 0,
    events: [], // recent scoring events for the HUD ticker, newest first
  };
}

export function addPoints(state, base, label, now) {
  const gained = base * state.multiplier;
  state.score += gained;
  state.events.unshift({ label, points: gained, at: now });
  if (state.events.length > 6) state.events.pop();
  return gained;
}

export function hitBumper(state, now) {
  return addPoints(state, POINTS.bumper, 'BUMPER', now);
}

export function hitSlingshot(state, now) {
  return addPoints(state, POINTS.slingshot, 'SLINGSHOT', now);
}

export function hitRollover(state, index, now) {
  const gained = addPoints(state, POINTS.rollover, 'ROLLOVER', now);
  return gained;
}

export function hitLane(state, now) {
  return addPoints(state, POINTS.lane, 'LANE', now);
}

export function hitSpinner(state, now) {
  return addPoints(state, POINTS.spinner, 'SPINNER', now);
}

// A ramp hit inside the combo window chains: each chained ramp adds a bonus
// and raises the multiplier for the next few seconds.
export function hitRamp(state, now) {
  let gained = addPoints(state, POINTS.ramp, 'RAMP', now);
  if (now - state.lastRampAt <= RAMP_COMBO_WINDOW) {
    state.rampCombo += 1;
    gained += addPoints(state, POINTS.rampComboBonus * state.rampCombo, `RAMP COMBO x${state.rampCombo + 1}`, now);
    if (state.rampCombo >= 2 && state.multiplier < 4) state.multiplier += 1;
  } else {
    state.rampCombo = 0;
  }
  state.lastRampAt = now;
  return gained;
}

export function hitLantern(state, now) {
  state.lanternsLit = Math.min(LANTERN_COUNT, state.lanternsLit + 1);
  const gained = addPoints(state, POINTS.lanternTarget, 'LANTERN', now);
  if (state.lanternsLit >= LANTERN_COUNT) {
    state.multiball = true;
    state.jackpotLit = true;
    state.ballsOnTable = MULTIBALL_BALLS;
  }
  return gained;
}

export function hitJackpot(state, now) {
  if (!state.jackpotLit) return 0;
  state.jackpotLit = false;
  return addPoints(state, POINTS.multiballJackpot, 'JACKPOT!', now);
}

export function hitSkillShot(state, now) {
  return addPoints(state, POINTS.skillShot, 'SKILL SHOT', now);
}

// Lighting all three rollovers raises the multiplier by one, up to 4x.
export function allRolloversLit(state) {
  if (state.rolloversLit >= 3 && state.multiplier < 4) {
    state.multiplier += 1;
    state.rolloversLit = 0;
    return true;
  }
  return false;
}

export function startBallSave(state, now) {
  state.ballSaveUntil = now + TABLE.ballSaveSeconds;
}

export function ballSaveActive(state, now) {
  return now < state.ballSaveUntil;
}

// Called when a ball drains. Returns 'saved' (ball save), 'next' (next ball)
// or 'over' (game over).
export function drainBall(state, now) {
  if (ballSaveActive(state, now)) {
    state.ballSaveUntil = 0;
    return 'saved';
  }
  state.ballsOnTable -= 1;
  if (state.multiball && state.ballsOnTable > 0) return 'next-ball-on-table';
  state.multiball = false;
  state.jackpotLit = false;
  state.ballsLeft -= 1;
  state.multiplier = 1;
  state.rampCombo = 0;
  if (state.ballsLeft <= 0) return 'over';
  return 'next';
}

export function endGame(state) {
  if (state.score > state.highScore) state.highScore = state.score;
  return state.score;
}
