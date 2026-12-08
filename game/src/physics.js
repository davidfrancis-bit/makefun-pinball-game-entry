// Lantern Alley Pinball — ball physics.
// One clear job: integrate the ball, collide it with walls, line segments and
// circles, and drive the flippers. Pure math, no DOM, so node tests import it.

import { TABLE, clamp } from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, radius: TABLE.ballRadius, held: false };
}

export function makeFlipper(side) {
  // side: 'left' | 'right'. angle in radians, 0 = pointing along the table.
  const rest = (TABLE.flipperRestDeg * Math.PI) / 180;
  const up = (TABLE.flipperUpDeg * Math.PI) / 180;
  const pivotX = side === 'left' ? TABLE.flipperLeftX : TABLE.flipperRightX;
  return {
    side,
    pivotX,
    pivotY: TABLE.flipperY,
    len: TABLE.flipperLen,
    angle: side === 'left' ? rest : -rest,
    restAngle: side === 'left' ? rest : -rest,
    upAngle: side === 'left' ? up : -up,
    angularVelocity: 0,
    pressed: false,
    snapSpeed: 22, // rad/s toward the up position when pressed
    returnSpeed: 9,
  };
}

export function flipperTip(flipper) {
  const dir = flipper.side === 'left' ? 1 : -1;
  return {
    x: flipper.pivotX + Math.cos(flipper.angle) * flipper.len * dir,
    y: flipper.pivotY + Math.sin(flipper.angle) * flipper.len * dir,
  };
}

export function stepFlipper(flipper, dt) {
  const target = flipper.pressed ? flipper.upAngle : flipper.restAngle;
  const speed = flipper.pressed ? flipper.snapSpeed : flipper.returnSpeed;
  const prev = flipper.angle;
  const diff = target - flipper.angle;
  const step = clamp(diff, -speed * dt, speed * dt);
  flipper.angle += step;
  flipper.angularVelocity = dt > 0 ? (flipper.angle - prev) / dt : 0;
}

export function integrateBall(ball, dt) {
  ball.vy += TABLE.gravity * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > TABLE.maxBallSpeed) {
    const s = TABLE.maxBallSpeed / speed;
    ball.vx *= s;
    ball.vy *= s;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

// Circle vs line segment. Pushes the ball out and reflects velocity.
// Returns true when a collision happened.
export function collideSegment(ball, ax, ay, bx, by, restitution = 0.82) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq === 0 ? 0 : ((ball.x - ax) * abx + (ball.y - ay) * aby) / lenSq;
  t = clamp(t, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist >= ball.radius || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * ball.radius;
  ball.y = cy + ny * ball.radius;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

// Circle vs circle (pop bumpers). Returns true on a hit; a hit also kicks
// the ball away with extra energy, which is what makes bumpers feel alive.
export function collideCircle(ball, cx, cy, radius, restitution = 0.9, kick = 0) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + radius;
  if (dist >= minDist || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  if (kick > 0) {
    ball.vx += nx * kick;
    ball.vy += ny * kick;
  }
  return true;
}

// Flipper vs ball: the flipper is a rotating segment. The ball is pushed out
// of the segment, and the flipper's surface velocity at the contact point
// is handed to the ball, which is how a real flipper launches it. The
// contact normal comes from the ball's position relative to the segment,
// so the impulse works for both flippers at any angle.
export function collideFlipper(ball, flipper) {
  const tip = flipperTip(flipper);
  const dx = tip.x - flipper.pivotX;
  const dy = tip.y - flipper.pivotY;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((ball.x - flipper.pivotX) * dx + (ball.y - flipper.pivotY) * dy) / lenSq;
  t = clamp(t, 0, 1);
  const cx = flipper.pivotX + dx * t;
  const cy = flipper.pivotY + dy * t;
  const nx0 = ball.x - cx;
  const ny0 = ball.y - cy;
  const dist0 = Math.hypot(nx0, ny0);
  if (dist0 >= ball.radius || dist0 === 0) return false;
  const nx = nx0 / dist0;
  const ny = ny0 / dist0;

  const hit = collideSegment(ball, flipper.pivotX, flipper.pivotY, tip.x, tip.y, 0.4);
  if (!hit) return false;

  // Surface velocity at the contact point: d/dt of the tip direction,
  // scaled by how far along the flipper the contact is.
  const dir = flipper.side === 'left' ? 1 : -1;
  const surfVx = -Math.sin(flipper.angle) * dir * flipper.len * flipper.angularVelocity * t;
  const surfVy = Math.cos(flipper.angle) * dir * flipper.len * flipper.angularVelocity * t;
  const surfAlongNormal = surfVx * nx + surfVy * ny;
  const ballAlongNormal = ball.vx * nx + ball.vy * ny;
  const push = surfAlongNormal - ballAlongNormal;
  if (push > 0) {
    ball.vx += nx * push * 0.9;
    ball.vy += ny * push * 0.9;
  }
  return true;
}

// Keep the ball inside the outer walls (left, top, right). The bottom is
// open: the drain is handled by the table, not by physics.
export function collideWalls(ball) {
  let hit = false;
  if (ball.x - ball.radius < TABLE.wallLeft) {
    ball.x = TABLE.wallLeft + ball.radius;
    if (ball.vx < 0) ball.vx = -ball.vx * 0.8;
    hit = true;
  }
  if (ball.x + ball.radius > TABLE.wallRight) {
    ball.x = TABLE.wallRight - ball.radius;
    if (ball.vx > 0) ball.vx = -ball.vx * 0.8;
    hit = true;
  }
  if (ball.y - ball.radius < TABLE.wallTop) {
    ball.y = TABLE.wallTop + ball.radius;
    if (ball.vy < 0) ball.vy = -ball.vy * 0.8;
    hit = true;
  }
  return hit;
}
