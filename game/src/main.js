// Starfall Frontier — bootstrap: canvas, loop, and the ?shot= screenshot scenes.
// One job: wire the modules together and run the frame loop.

import { VIEW } from './config.js';
import { createGame, updateGame } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawGame } from './render.js';
import { gameForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

// Surface any boot or runtime error in the page title, so a headless run can see it.
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = params.get('seed') || 'starfall';

if (shot) {
  // Screenshot mode: stage the scene with the real game, draw one frame, stop.
  // The frame is fully rendered synchronously at load, so a headless
  // --screenshot taken right after load already shows the staged game.
  const game = gameForShot(shot);
  drawGame(ctx, game);
  document.title = `shot:${shot}`;
  window.__game = game;
  // Screenshots are the canvas alone: hide the page footer and scrollbars.
  const footer = document.querySelector('footer');
  if (footer) footer.style.display = 'none';
  document.body.style.overflow = 'hidden';
} else {
  const game = createGame(seed);
  const input = createInput(canvas);
  const audio = createAudio();
  window.__game = game;

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    updateGame(game, input, audio, dt);
    drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
