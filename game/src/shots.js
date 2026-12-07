// Starfall Frontier — staged screenshots behind ?shot=start|cruise|scan|victory.
// One job: play the real game forward with a simple autopilot, from a fixed seed,
// so each screenshot is a frame a real run looks like — never a mock-up.
//
// The autopilot uses the same paths a player does: it sets a nav target (as a
// click would), holds E to scan, and docks by drifting in slowly at a station.

import { SHIP, STEP } from './config.js';
import { createGame, startRun, SCREEN_TITLE, SCREEN_WIN, SCREEN_OVER, updatePlay } from './game.js';
import { createAudio } from './audio.js';
import { surveyedCount, updateWorld } from './world.js';

const SHOT_SEED = 'starfall-7';
const CRUISE_SECONDS = 46;
const VICTORY_LIMIT_SECONDS = 700;

/** A fake input state the autopilot drives, shaped like the real one. */
function pilotInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    clicks: [],
    mouse: { x: 0, y: 0, inside: false },
  };
}

/** Point the autopilot at the nearest uncharted planet — or home, when the
 *  survey is done or the tank is low. */
function pickTarget(game) {
  const ship = game.ship;
  const done = surveyedCount(game.world) === game.world.planets.length;
  if (ship.fuel < 35 || done) {
    const home = game.world.stations.find((s) => s.isHome);
    game.navTarget = { x: home.x, y: home.y, label: home.name, follow: home };
    game.toast = null;
    return;
  }
  const next = game.world.planets
    .filter((p) => !p.scanned)
    .sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0];
  if (next) game.navTarget = { x: next.x, y: next.y, label: next.name, follow: next };
  game.toast = null;
}

/**
 * Run the game forward with the autopilot until `stop(game)` is true or the
 * step budget runs out. Returns true when the stop condition was met.
 */
function runAutopilot(game, audio, stop, maxSeconds) {
  const input = pilotInput();
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let step = 0; step < maxSteps; step += 1) {
    if (game.screen === SCREEN_OVER) return false;
    if (stop(game)) return true;
    // Re-pick a target whenever the autopilot has none.
    if (!game.navTarget) pickTarget(game);
    // Hold E while sitting in scan range of an uncharted planet.
    const near = game.world.planets.find(
      (p) => !p.scanned && Math.hypot(p.x - game.ship.x, p.y - game.ship.y) < SHIP.scanRange,
    );
    input.keys.clear();
    if (near) input.keys.add('KeyE');
    updatePlay(game, input, audio, STEP);
  }
  return stop(game);
}

/**
 * Set `game` to the named scene and return the screen to draw. Scenes:
 * start — the title over a live system; cruise — mid-run, two worlds charted;
 * scan — a scan ring mid-sweep; victory — the mission-complete screen.
 */
export function stageShot(name, game, audio) {
  if (name === 'start') {
    game.screen = SCREEN_TITLE;
    // Frame the title like the live title screen does: the star low in the
    // frame, a glow in the corner, not the subject.
    game.camera.x = -180;
    game.camera.y = -620;
    // Let the system drift a little so the title frame is alive.
    for (let i = 0; i < 6 / STEP; i += 1) updateWorld(game.world, STEP);
    return;
  }

  startRun(game);
  if (name === 'cruise') {
    // Stop mid-flight: two worlds charted, the ship in open space en route to
    // the next one, the nav line showing where it is headed.
    runAutopilot(
      game,
      audio,
      (g) => {
        if (surveyedCount(g.world) < 2 || !g.navTarget) return false;
        const clear = g.world.planets.every(
          (p) => Math.hypot(p.x - g.ship.x, p.y - g.ship.y) > p.radius + 260,
        );
        return clear;
      },
      CRUISE_SECONDS,
    );
    if (!game.navTarget) pickTarget(game);
    return;
  }

  if (name === 'scan') {
    runAutopilot(
      game,
      audio,
      (g) => g.scanTarget !== null && g.scanProgress >= 0.55,
      CRUISE_SECONDS,
    );
    return;
  }

  if (name === 'victory') {
    const won = runAutopilot(game, audio, (g) => g.screen === SCREEN_WIN, VICTORY_LIMIT_SECONDS);
    if (!won) {
      // The autopilot had a hard run (fuel, asteroids). Retry once on a fresh
      // system with the same seed: the second run starts from the same world.
      startRun(game);
      runAutopilot(game, audio, (g) => g.screen === SCREEN_WIN, VICTORY_LIMIT_SECONDS);
    }
    return;
  }

  // Unknown scene name: the title.
  game.screen = SCREEN_TITLE;
}

/** Build a game staged for `name`, for the bootstrap to draw once. */
export function gameForShot(name) {
  const game = createGame(SHOT_SEED);
  const audio = createAudio();
  audio.enabled = false; // screenshots are silent
  stageShot(name, game, audio);
  return game;
}
