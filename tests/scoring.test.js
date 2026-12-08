// Lantern Alley Pinball — scoring tests.
// Run with: node --test tests/

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeScoreState,
  hitBumper,
  hitRamp,
  hitLantern,
  hitJackpot,
  hitSkillShot,
  allRolloversLit,
  startBallSave,
  ballSaveActive,
  drainBall,
  endGame,
} from '../game/src/scoring.js';
import { POINTS, LANTERN_COUNT } from '../game/src/config.js';

test('a bumper scores its points times the multiplier', () => {
  const s = makeScoreState();
  assert.equal(hitBumper(s, 0), POINTS.bumper);
  s.multiplier = 2;
  assert.equal(hitBumper(s, 1), POINTS.bumper * 2);
  assert.equal(s.score, POINTS.bumper * 3);
});

test('chained ramps build a combo and raise the multiplier', () => {
  const s = makeScoreState();
  hitRamp(s, 0);
  const first = s.score;
  assert.equal(s.rampCombo, 0);
  hitRamp(s, 3); // inside the 6s combo window
  assert.equal(s.rampCombo, 1);
  assert.ok(s.score > first + POINTS.ramp, 'combo bonus should add points');
  hitRamp(s, 5);
  assert.equal(s.multiplier, 2, 'second chained ramp raises the multiplier');
});

test('a slow ramp after the window ends the combo', () => {
  const s = makeScoreState();
  hitRamp(s, 0);
  hitRamp(s, 3);
  hitRamp(s, 30); // long after the window
  assert.equal(s.rampCombo, 0);
});

test('lighting all lanterns starts multiball and lights the jackpot', () => {
  const s = makeScoreState();
  for (let i = 0; i < LANTERN_COUNT - 1; i++) {
    hitLantern(s, i);
    assert.equal(s.multiball, false);
  }
  hitLantern(s, LANTERN_COUNT - 1);
  assert.equal(s.multiball, true);
  assert.equal(s.jackpotLit, true);
  assert.equal(s.ballsOnTable, 3);
});

test('the jackpot pays once and then goes dark', () => {
  const s = makeScoreState();
  assert.equal(hitJackpot(s, 0), 0, 'no jackpot before multiball');
  for (let i = 0; i < LANTERN_COUNT; i++) hitLantern(s, i);
  assert.equal(hitJackpot(s, 10), POINTS.multiballJackpot);
  assert.equal(hitJackpot(s, 11), 0, 'jackpot is one-shot');
});

test('lighting all three rollovers raises the multiplier and resets them', () => {
  const s = makeScoreState();
  s.rolloversLit = 3;
  assert.equal(allRolloversLit(s), true);
  assert.equal(s.multiplier, 2);
  assert.equal(s.rolloversLit, 0);
});

test('the multiplier caps at 4x', () => {
  const s = makeScoreState();
  s.multiplier = 4;
  s.rolloversLit = 3;
  assert.equal(allRolloversLit(s), false);
  assert.equal(s.multiplier, 4);
});

test('ball save rescues a drain inside its window', () => {
  const s = makeScoreState();
  startBallSave(s, 0);
  assert.equal(ballSaveActive(s, 5), true);
  assert.equal(ballSaveActive(s, 9), false);
  assert.equal(drainBall(s, 5), 'saved');
  assert.equal(s.ballsLeft, 3, 'a saved ball costs no ball');
});

test('a drain without a save spends a ball', () => {
  const s = makeScoreState();
  assert.equal(drainBall(s, 20), 'next');
  assert.equal(s.ballsLeft, 2);
});

test('the last ball draining ends the game', () => {
  const s = makeScoreState();
  s.ballsLeft = 1;
  assert.equal(drainBall(s, 20), 'over');
});

test('a skill shot pays the full bonus', () => {
  const s = makeScoreState();
  assert.equal(hitSkillShot(s, 0), POINTS.skillShot);
});

test('ending the game records the high score', () => {
  const s = makeScoreState();
  s.score = 42000;
  endGame(s);
  assert.equal(s.highScore, 42000);
});
