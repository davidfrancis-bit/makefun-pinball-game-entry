// Lantern Alley Pinball — input.
// One clear job: turn keyboard, mouse and touch into game intents
// (left flipper, right flipper, launch, start, nudge). No game logic here.

export function makeInput() {
  return {
    leftFlipper: false,
    rightFlipper: false,
    launchHeld: false,
    launchPressed: false, // consumed by the game loop each frame
    startPressed: false,
    nudgeX: 0, // -1, 0, 1 queued nudge impulse, consumed by the game loop
    onFirstGesture: null, // set by main.js to unlock audio on first input
  };
}

function gesture(input) {
  if (input.onFirstGesture) {
    const fn = input.onFirstGesture;
    input.onFirstGesture = null;
    fn();
  }
}

export function bindInput(input, canvas) {
  const LEFT_KEYS = new Set(['ArrowLeft', 'KeyZ', 'KeyA']);
  const RIGHT_KEYS = new Set(['ArrowRight', 'Slash', 'KeyL']);
  const LAUNCH_KEYS = new Set(['Space', 'ArrowDown', 'KeyS']);
  const START_KEYS = new Set(['Enter', 'KeyP']);

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    gesture(input);
    if (LEFT_KEYS.has(e.code)) {
      input.leftFlipper = true;
      e.preventDefault();
    } else if (RIGHT_KEYS.has(e.code)) {
      input.rightFlipper = true;
      e.preventDefault();
    } else if (LAUNCH_KEYS.has(e.code)) {
      input.launchHeld = true;
      input.launchPressed = true;
      e.preventDefault();
    } else if (START_KEYS.has(e.code)) {
      input.startPressed = true;
      e.preventDefault();
    } else if (e.code === 'KeyM') {
      input.nudgeX = -1;
    } else if (e.code === 'KeyN') {
      input.nudgeX = 1;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (LEFT_KEYS.has(e.code)) input.leftFlipper = false;
    else if (RIGHT_KEYS.has(e.code)) input.rightFlipper = false;
    else if (LAUNCH_KEYS.has(e.code)) input.launchHeld = false;
  });

  // Mouse / touch: press the left or right half of the table for the
  // flippers; the plunger lane (far right strip) launches the ball.
  function pressAt(clientX, clientY) {
    gesture(input);
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 480;
    const y = ((clientY - rect.top) / rect.height) * 860;
    if (x > 408 && y > 600) {
      input.launchHeld = true;
      input.launchPressed = true;
      return 'launch';
    }
    if (x < 240) input.leftFlipper = true;
    else input.rightFlipper = true;
    return 'flipper';
  }

  function releaseAt(clientX) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 480;
    if (x > 408) {
      input.launchHeld = false;
      return;
    }
    if (x < 240) input.leftFlipper = false;
    else input.rightFlipper = false;
  }

  canvas.addEventListener('pointerdown', (e) => {
    pressAt(e.clientX, e.clientY);
    e.preventDefault();
  });
  window.addEventListener('pointerup', (e) => {
    releaseAt(e.clientX);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consumeLaunch(input) {
  const pressed = input.launchPressed;
  input.launchPressed = false;
  return pressed;
}

export function consumeStart(input) {
  const pressed = input.startPressed;
  input.startPressed = false;
  return pressed;
}

export function consumeNudge(input) {
  const n = input.nudgeX;
  input.nudgeX = 0;
  return n;
}
