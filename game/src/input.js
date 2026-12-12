// Keyboard and mouse: WASD/arrows move, Shift sprints (loudly), E opens doors,
// click throws a firefly decoy at that tile, M enlarges the map, P pauses.
export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: false, down: false };
let pressedQueue = [];

export function installInput(canvas, toLogical) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressedQueue.push(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x; mouse.y = p.y;
    mouse.clicked = true;
    mouse.down = true;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
}
export function takePressed() {
  const out = pressedQueue;
  pressedQueue = [];
  return out;
}
export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}
export function sprintHeld() { return keys.has('shift'); }
