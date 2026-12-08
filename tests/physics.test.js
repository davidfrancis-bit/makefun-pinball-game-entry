// Lantern Alley Pinball — physics tests.
// Run with: node --test tests/

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeBall,
  makeFlipper,
  stepFlipper,
  integrateBall,
  collideSegment,
  collideCircle,
  collideFlipper,
  collideWalls,
  flipperTip,
} from '../game/src/physics.js';
import { TABLE } from '../game/src/config.js';

test('gravity pulls the ball down and it falls', () => {
  const ball = makeBall(200, 100);
  integrateBall(ball, 0.1);
  assert.ok(ball.vy > 0, 'vy should grow under gravity');
  assert.ok(ball.y > 100, 'ball should move down');
});

test('ball speed is capped at the table maximum', () => {
  const ball = makeBall(200, 100);
  ball.vy = 5000;
  integrateBall(ball, 0.01);
  assert.ok(Math.hypot(ball.vx, ball.vy) <= TABLE.maxBallSpeed + 1);
});

test('a horizontal floor bounces the ball back up', () => {
  const ball = makeBall(200, 300);
  ball.vy = 200;
  ball.y = 300 - ball.radius + 1; // just touching the floor at y=300
  const hit = collideSegment(ball, 100, 300, 300, 300);
  assert.equal(hit, true);
  assert.ok(ball.vy < 0, 'ball should rebound upward');
  assert.equal(ball.y, 300 - ball.radius);
});

test('a wall the ball is moving away from does not steal speed', () => {
  const ball = makeBall(200, 290);
  ball.vy = -100; // moving away from the floor below
  const hit = collideSegment(ball, 100, 300, 300, 300);
  assert.equal(hit, false);
});

test('a pop bumper kicks the ball away with extra energy', () => {
  const ball = makeBall(160, 165);
  ball.vx = -20;
  ball.vy = -20;
  const before = Math.hypot(ball.vx, ball.vy);
  const hit = collideCircle(ball, 150, 150, 30, 0.9, 340);
  assert.equal(hit, true);
  assert.ok(Math.hypot(ball.vx, ball.vy) > before + 200, 'bumper kick should add speed');
  assert.ok(Math.hypot(ball.x - 150, ball.y - 150) >= ball.radius + 30 - 0.01);
});

test('a bumper far from the ball does not fire', () => {
  const ball = makeBall(400, 700);
  assert.equal(collideCircle(ball, 150, 150, 30), false);
});

test('flipper tip sits at the rest angle below the pivot', () => {
  const f = makeFlipper('left');
  const tip = flipperTip(f);
  assert.ok(tip.x > f.pivotX, 'left flipper points right');
  assert.ok(tip.y > f.pivotY, 'left flipper rests pointing down');
});

test('a pressed flipper snaps up and launches the ball', () => {
  const f = makeFlipper('left');
  f.pressed = true;
  const restAngle = f.angle;
  stepFlipper(f, 0.05);
  assert.ok(f.angle < restAngle, 'flipper should rotate upward when pressed');
  assert.ok(Math.abs(f.angularVelocity) > 5, 'flipper should carry angular velocity');

  // Ball resting on the flipper at rest, then the flipper snaps in small
  // steps exactly like the game loop: each step collides, so the ball is
  // carried up and launched instead of being left behind.
  const f2 = makeFlipper('left');
  const tip = flipperTip(f2);
  const midX = (f2.pivotX + tip.x) / 2;
  const midY = (f2.pivotY + tip.y) / 2;
  const ball = makeBall(midX, midY - 8);
  ball.vy = 0;
  f2.pressed = true;
  let hit = false;
  for (let i = 0; i < 20; i++) {
    stepFlipper(f2, 0.008);
    if (collideFlipper(ball, f2)) hit = true;
  }
  assert.equal(hit, true);
  assert.ok(ball.vy < -50, `ball should be launched upward, vy=${ball.vy}`);
});

test('a released flipper returns to its rest angle', () => {
  const f = makeFlipper('right');
  f.pressed = true;
  stepFlipper(f, 0.2);
  f.pressed = false;
  for (let i = 0; i < 30; i++) stepFlipper(f, 0.05);
  assert.ok(Math.abs(f.angle - f.restAngle) < 0.01);
});

test('outer walls keep the ball on the table', () => {
  const ball = makeBall(10, 100);
  ball.vx = -300;
  const hit = collideWalls(ball);
  assert.equal(hit, true);
  assert.equal(ball.x, TABLE.wallLeft + ball.radius);
  assert.ok(ball.vx > 0, 'ball should rebound off the left wall');
});
