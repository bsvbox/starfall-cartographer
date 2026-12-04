// Starfall Cartographer — keyboard and mouse.
// WASD/arrows fly, E scans and mines, F docks and trades, M opens the map,
// Tab toggles the mission panel, P pauses, M toggles sound. Clicking a world
// sets a navigation waypoint; clicking a panel button uses the mouse.

export function makeInput() {
  return {
    keys: { thrust: false, left: false, right: false, brake: false },
    pressed: {}, // edge-triggered keys, consumed by the game loop
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    anyKey: false,
  };
}

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
};

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.anyKey = true;
    const action = KEYMAP[event.code];
    if (action) {
      input.keys[action] = true;
      event.preventDefault();
    }
    input.pressed[event.code] = true;
    if (event.code === 'Tab') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys[action] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
  });
  window.addEventListener('blur', () => {
    input.keys.thrust = false;
    input.keys.left = false;
    input.keys.right = false;
    input.keys.brake = false;
  });
}

// Read and clear one edge-triggered key press.
export function consumePress(input, code) {
  if (input.pressed[code]) {
    delete input.pressed[code];
    return true;
  }
  return false;
}

export function consumeClick(input) {
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    return { x: input.mouse.clickX, y: input.mouse.clickY };
  }
  return null;
}
