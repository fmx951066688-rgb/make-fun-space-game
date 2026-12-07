// Starfall Frontier — sound, synthesized live with WebAudio.
// One job: short bleeps and sweeps for game events. No audio files, no network.

/** Create the sound board. It stays silent until the first user gesture unlocks audio. */
export function createAudio() {
  const board = {
    ctx: null,
    muted: false,
    enabled: true,
  };
  return board;
}

function ensureContext(board) {
  if (board.ctx) {
    if (board.ctx.state === 'suspended') board.ctx.resume().catch(() => {});
    return board.ctx;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    board.ctx = new Ctor();
    return board.ctx;
  } catch {
    return null;
  }
}

/** One oscillator note: frequency, seconds, waveform, volume (0..1). */
export function tone(board, freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
  if (board.muted || !board.enabled) return;
  const ctx = ensureContext(board);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export function soundScan(board) {
  tone(board, 620, 0.5, 'sine', 0.06, 1240);
}

export function soundScanDone(board) {
  tone(board, 880, 0.12, 'sine', 0.08);
  setTimeout(() => tone(board, 1318, 0.2, 'sine', 0.08), 110);
}

export function soundMine(board) {
  tone(board, 220, 0.16, 'square', 0.05, 110);
}

export function soundPickup(board) {
  tone(board, 1046, 0.1, 'sine', 0.07);
  setTimeout(() => tone(board, 1568, 0.16, 'sine', 0.07), 90);
}

export function soundDock(board) {
  tone(board, 392, 0.14, 'triangle', 0.08);
  setTimeout(() => tone(board, 523, 0.14, 'triangle', 0.08), 130);
  setTimeout(() => tone(board, 659, 0.22, 'triangle', 0.08), 260);
}

export function soundAlarm(board) {
  tone(board, 180, 0.22, 'sawtooth', 0.06, 120);
}

export function soundWin(board) {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => setTimeout(() => tone(board, n, 0.3, 'triangle', 0.09), i * 150));
}

export function soundLose(board) {
  tone(board, 320, 0.7, 'sawtooth', 0.07, 70);
}

/** Unlock the audio context from a user gesture (click or key). */
export function unlockAudio(board) {
  ensureContext(board);
}
