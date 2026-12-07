// Starfall Frontier — keyboard and mouse.
// One job: turn browser events into the game's input state (keys held, clicks made).

/**
 * Attach listeners to `canvas` and return the input state. The canvas is drawn at
 * VIEW size and CSS-scaled, so mouse coordinates are mapped back to game pixels.
 */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    // Clicks the game has not consumed yet, in order.
    clicks: [],
    // Keys pressed since the last frame (for one-shot actions like pause).
    pressed: new Set(),
  };

  const isGameKey = (code) =>
    code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
    code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
    code === 'Space' || code === 'KeyE' || code === 'KeyM' || code === 'KeyP' ||
    code === 'KeyR' || code === 'Enter' || code === 'Escape';

  window.addEventListener('keydown', (event) => {
    if (!isGameKey(event.code)) return;
    event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  const toGameCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toGameCoords(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.clicks.push({ x: p.x, y: p.y, button: event.button });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** True while `code` is held down. */
export function keyDown(input, code) {
  return input.keys.has(code);
}

/** True only on the frame the key went down. Consumes it. */
export function keyPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** The thrust direction from WASD / arrow keys, as a unit vector (or zero). */
export function thrustDirection(input) {
  let x = 0;
  let y = 0;
  if (keyDown(input, 'KeyA') || keyDown(input, 'ArrowLeft')) x -= 1;
  if (keyDown(input, 'KeyD') || keyDown(input, 'ArrowRight')) x += 1;
  if (keyDown(input, 'KeyW') || keyDown(input, 'ArrowUp')) y -= 1;
  if (keyDown(input, 'KeyS') || keyDown(input, 'ArrowDown')) y += 1;
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

/** Take the oldest unconsumed click, or null. */
export function takeClick(input) {
  return input.clicks.shift() ?? null;
}

/** Clear the per-frame edges (pressed keys) at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
}
