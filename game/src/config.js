// Lantern Alley Pinball — table constants and scoring values.
// One clear job: every number the table, physics and scoring share lives here
// so tuning the game never means hunting through the other modules.

export const TABLE = {
  width: 480,
  height: 860,
  wallLeft: 24,
  wallRight: 456,
  wallTop: 24,
  plungerLaneX: 424, // right-hand lane, separated by a divider wall
  dividerX: 408,
  dividerTopY: 120,
  dividerBottomY: 640,
  flipperY: 780,
  flipperLeftX: 150,
  flipperRightX: 330,
  flipperLen: 78,
  flipperRestDeg: 32,
  flipperUpDeg: -32,
  ballRadius: 9,
  gravity: 1500, // px / s^2, tuned so the ball feels heavy but playable
  maxBallSpeed: 1750,
  drainY: 852,
  ballSaveSeconds: 8,
  ballsPerGame: 3,
};

export const POINTS = {
  bumper: 100,
  slingshot: 50,
  rollover: 150,
  lane: 100,
  ramp: 500,
  rampComboBonus: 250,
  lanternTarget: 250,
  spinner: 25,
  skillShot: 1000,
  multiballJackpot: 5000,
  ballSave: 0,
};

export const LANTERN_COUNT = 5; // light all five lantern targets to start Festival Multiball
export const MULTIBALL_BALLS = 3; // balls on the table during multiball
export const RAMP_COMBO_WINDOW = 6; // seconds to chain ramp hits for the combo

export const COLORS = {
  felt: '#1a1033',
  feltEdge: '#2c1a55',
  rail: '#ff9f1c',
  railGlow: '#ffd166',
  bumper: '#ff3860',
  bumperLit: '#ff6b9d',
  lantern: '#ffcf3f',
  lanternLit: '#fff3b0',
  ramp: '#06d6a0',
  flipper: '#f72585',
  ball: '#f8f9fa',
  text: '#ffe66d',
  dimText: '#b8a9d9',
};

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
