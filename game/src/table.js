// Lantern Alley Pinball — table geometry.
// One clear job: where every feature sits on the table and how the ball
// interacts with it (hit tests, triggers). No drawing here; render.js draws
// what this module describes.

import { TABLE } from './config.js';

// The top arc's circle: the orbit rail. Its chords are one-way — a ball
// outside the circle passes through them into the playfield, a ball inside
// bounces off them — so a launched ball enters the orbit through the rail
// instead of rattling in the dead zone between the rail and the top wall.
export const ARC = { cx: 216, cy: 210, r: 212 };

export function buildTable() {
  return {
    // Three pop bumpers in a triangle near the top, the table's busy heart.
    bumpers: [
      { x: 150, y: 150, r: 30, flash: 0 },
      { x: 250, y: 120, r: 30, flash: 0 },
      { x: 330, y: 170, r: 30, flash: 0 },
    ],
    // Five lantern targets in an arc: light them all to start Festival Multiball.
    lanterns: [
      { x: 88, y: 250, lit: false, flash: 0 },
      { x: 130, y: 205, lit: false, flash: 0 },
      { x: 200, y: 185, lit: false, flash: 0 },
      { x: 285, y: 200, lit: false, flash: 0 },
      { x: 340, y: 250, lit: false, flash: 0 },
    ],
    // Two slingshots above the flippers: angled kickers that shove the ball.
    slingshots: [
      { x: 78, y: 690, angle: -0.55, flash: 0 }, // left, faces up-right
      { x: 330, y: 690, angle: 0.55, flash: 0 }, // right, faces up-left
    ],
    // Three rollover lanes across the top, under the bumpers.
    rollovers: [
      { x: 130, y: 305, lit: false },
      { x: 200, y: 315, lit: false },
      { x: 270, y: 305, lit: false },
    ],
    // Two ramps: the left "Dragon Ramp" and the right "Phoenix Ramp".
    // A ramp scores when the ball crosses its mouth fast and moving up.
    ramps: [
      { id: 'dragon', x: 60, y: 420, w: 46, h: 120, flash: 0, mouthY: 430 },
      { id: 'phoenix', x: 350, y: 420, w: 46, h: 120, flash: 0, mouthY: 430 },
    ],
    // Spinner in the middle of the table.
    spinner: { x: 200, y: 470, angle: 0, spin: 0 },
    // Inlanes / outlanes: guide walls funnel the ball toward the flippers.
    // Outlane drains are the cruel part; inlane passes light the lane bonus.
    lanes: [
      { id: 'left-out', x0: 30, y0: 620, x1: 78, y1: 700, lit: false, out: true },
      { id: 'left-in', x0: 78, y0: 700, x1: 130, y1: 760, lit: false, out: false },
      { id: 'right-in', x0: 278, y0: 760, x1: 330, y1: 700, lit: false, out: false },
      { id: 'right-out', x0: 330, y0: 700, x1: 380, y1: 620, lit: false, out: true },
    ],
    // Static wall segments the ball bounces off: the curved top, the plunger
    // divider, the slingshot faces and the outlane guides. Each is a segment
    // with an optional one-way flag (ramps let the ball in from below only
    // through their mouth; the mouth is handled in scoring, not here).
    walls: [
      // Top arc, a circle through the divider top (408,120): the orbit rail
      // is continuous from the plunger lane over the divider and around
      // the top, so a launched ball enters the playfield instead of
      // rattling in the gap between the arc's end and the divider.
      // oneWay: true marks the rail's chords (see stepBall).
      ...arcSegments(216, 210, 212, Math.atan2(-90, 192), -Math.PI, 16).map((s) => ({ ...s, oneWay: true })),
      // plunger lane divider
      { x1: TABLE.dividerX, y1: TABLE.dividerTopY, x2: TABLE.dividerX, y2: TABLE.dividerBottomY },
      // slingshot faces (angled kickers)
      { x1: 52, y1: 640, x2: 104, y2: 724 },
      { x1: 356, y1: 640, x2: 304, y2: 724 },
      // outlane guide walls
      { x1: 30, y1: 620, x2: 78, y2: 700 },
      { x1: 378, y1: 620, x2: 330, y2: 700 },
      // inlane guide walls
      { x1: 78, y1: 700, x2: 130, y2: 760 },
      { x1: 330, y1: 700, x2: 278, y2: 760 },
    ],
  };
}

function arcSegments(cx, cy, r, a0, a1, n) {
  const segs = [];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    segs.push({
      x1: cx + Math.cos(t0) * r,
      y1: cy + Math.sin(t0) * r,
      x2: cx + Math.cos(t1) * r,
      y2: cy + Math.sin(t1) * r,
    });
  }
  return segs;
}

// Point-in-circle test used for lantern targets and rollover triggers.
export function nearPoint(ball, x, y, radius) {
  const dx = ball.x - x;
  const dy = ball.y - y;
  return dx * dx + dy * dy < radius * radius;
}

// The ball crosses a ramp mouth when it moves upward through the mouth band
// while inside the ramp's horizontal span.
export function crossedRampMouth(ball, prevY, ramp) {
  return (
    prevY > ramp.mouthY &&
    ball.y <= ramp.mouthY &&
    ball.vy < -120 &&
    ball.x > ramp.x &&
    ball.x < ramp.x + ramp.w
  );
}

// Skill shot: the plunger lane's top target. Hitting it on the launch scores.
export const SKILL_SHOT = { x: 440, y: 90, r: 14 };
