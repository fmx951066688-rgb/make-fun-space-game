// Starfall Frontier — the game itself: state, rules, objectives and the log.
// One job: everything that makes it a game (scan, mine, dock, discover, win, lose).

import { ECONOMY, SHIP, VIEW, WORLD } from './config.js';
import { createShip, damageShip, refuelShip, repairShip, scoopFuel, speedOf, steerToward, thrustShip, updateShip } from './ship.js';
import { createWorld, nearestUnscanned, surveyedCount, updateWorld } from './world.js';
import { endFrame, keyDown, keyPressed, takeClick, thrustDirection } from './input.js';
import { soundAlarm, soundDock, soundLose, soundMine, soundPickup, soundScan, soundScanDone, soundWin, unlockAudio } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const MAX_LOG = 9;

/** A fresh game on a new system. `seed` picks the system; the default is random. */
export function createGame(seed = 'starfall') {
  const game = {
    seed,
    screen: SCREEN_TITLE,
    world: createWorld(seed),
    ship: createShip(),
    camera: { x: 0, y: 0 },
    time: 0, // mission seconds since launch
    log: [],
    toast: null, // { text, until } — a short banner message
    navTarget: null, // { x, y, label } the autopilot is flying to, or null
    scanTarget: null,
    scanProgress: 0,
    mineTarget: null,
    mineProgress: 0,
    dockedAt: null,
    dockCooldown: 0,
    stats: { scans: 0, mined: 0, anomalies: 0, docks: 0, damageTaken: 0 },
    endReason: '',
    muted: false,
    // The last asteroid the ship bounced off, to avoid double-hits on one rock.
    lastRockHit: -1,
    rockCooldown: 0,
  };
  return game;
}

/** Start (or restart) a run on a fresh system with the same seed. */
export function startRun(game) {
  game.world = createWorld(game.seed);
  game.ship = createShip();
  game.camera = { x: game.ship.x - VIEW.width / 2, y: game.ship.y - VIEW.height / 2 };
  game.time = 0;
  game.log = [];
  game.toast = null;
  game.navTarget = null;
  game.scanTarget = null;
  game.scanProgress = 0;
  game.mineTarget = null;
  game.mineProgress = 0;
  game.dockedAt = null;
  game.dockCooldown = 0;
  game.stats = { scans: 0, mined: 0, anomalies: 0, docks: 0, damageTaken: 0 };
  game.endReason = '';
  game.screen = SCREEN_PLAY;
  addLog(game, 'Launched from Meridian Station. Survey all 7 planets, then come home.');
  addLog(game, 'Fly with WASD or arrows. Click anywhere to set a course. E scans, Space mines.');
}

/** One log line, newest last, with the mission clock. */
export function addLog(game, text) {
  const sol = Math.floor(game.time / 60) + 1;
  const sec = Math.floor(game.time % 60);
  const stamp = `SOL ${sol} ${String(sec).padStart(2, '0')}s`;
  game.log.push({ stamp, text });
  if (game.log.length > MAX_LOG) game.log.shift();
}

function showToast(game, text, seconds = 3) {
  game.toast = { text, until: game.time + seconds };
}

/** The mission objective line shown under the HUD. */
export function objectiveText(game) {
  const done = surveyedCount(game.world);
  if (done < game.world.planets.length) {
    return `Survey the system: ${done}/${game.world.planets.length} planets charted`;
  }
  return 'All planets charted — dock at Meridian Station to complete the mission';
}

function nearestBody(game, x, y, list, range) {
  let best = null;
  let bestDist = Infinity;
  for (const body of list) {
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < range && d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best;
}

function nearestPlanet(game) {
  return nearestBody(game, game.ship.x, game.ship.y, game.world.planets, SHIP.scanRange);
}

function nearestStation(game) {
  return nearestBody(game, game.ship.x, game.ship.y, game.world.stations, SHIP.dockRange);
}

function nearestAnomaly(game) {
  return nearestBody(game, game.ship.x, game.ship.y, game.world.anomalies.filter((a) => !a.found), 120);
}

function nearestGasGiant(game) {
  return nearestBody(
    game,
    game.ship.x,
    game.ship.y,
    game.world.planets.filter((p) => p.type === 'gas'),
    SHIP.scanRange,
  );
}

function finishScan(game, planet, audio) {
  planet.scanned = true;
  game.stats.scans += 1;
  game.ship.data += planet.data;
  soundScanDone(audio);
  addLog(game, `Surveyed ${planet.name} — ${planet.typeLabel}. +${planet.data} data.`);
  if (planet.ore > 0) addLog(game, `${planet.name} holds ${planet.ore} ore deposit${planet.ore > 1 ? 's' : ''} — hold Space nearby to mine.`);
  showToast(game, `${planet.name} charted! +${planet.data} survey data`);
  if (surveyedCount(game.world) === game.world.planets.length) {
    addLog(game, 'All planets charted. Return to Meridian Station to file the survey.');
    showToast(game, 'System fully charted — head home!', 4);
  }
}

function finishMine(game, planet, audio) {
  planet.ore -= 1;
  planet.mined += 1;
  const yield_ = 2 + Math.floor(Math.random() * 3);
  game.ship.ore += yield_;
  game.stats.mined += yield_;
  soundMine(audio);
  addLog(game, `Mined ${yield_} ore from ${planet.name}. Cargo: ${game.ship.ore} ore.`);
  showToast(game, `+${yield_} ore`);
}

function dockAt(game, station, audio) {
  game.dockedAt = station;
  game.dockCooldown = 3; // don't re-dock (and re-log) while sitting at the berth
  game.stats.docks += 1;
  game.ship.vx = 0;
  game.ship.vy = 0;
  refuelShip(game.ship);
  soundDock(audio);
  if (game.ship.ore > 0) {
    const value = game.ship.ore * ECONOMY.oreValue;
    game.ship.credits += value;
    addLog(game, `Sold ${game.ship.ore} ore at ${station.name} for ${value} credits.`);
    game.ship.ore = 0;
  }
  if (station.isHome && game.ship.hull < SHIP.hullMax) {
    repairShip(game.ship);
    addLog(game, `Hull repaired at ${station.name}.`);
  } else if (!station.isHome && game.ship.hull < SHIP.hullMax) {
    if (game.ship.credits >= SHIP.repairCost) {
      game.ship.credits -= SHIP.repairCost;
      repairShip(game.ship);
      addLog(game, `Hull repaired at ${station.name} for ${SHIP.repairCost} credits.`);
    }
  }
  addLog(game, `Docked at ${station.name}. Fuel full.`);
  showToast(game, `Docked — ${station.name}`);
  if (station.isHome && surveyedCount(game.world) === game.world.planets.length) {
    winGame(game, audio);
  }
}

function discoverAnomaly(game, anomaly, audio) {
  anomaly.found = true;
  game.stats.anomalies += 1;
  soundPickup(audio);
  if (anomaly.kind === 'derelict') {
    game.ship.credits += ECONOMY.derelictSalvage;
    addLog(game, `Salvaged the derelict freighter: +${ECONOMY.derelictSalvage} credits of parts.`);
    showToast(game, `Salvage! +${ECONOMY.derelictSalvage} credits`);
  } else if (anomaly.kind === 'artifact') {
    game.ship.data += ECONOMY.artifactData;
    addLog(game, `Ancient artifact recovered — its markings predate the colonies. +${ECONOMY.artifactData} data.`);
    showToast(game, `Artifact! +${ECONOMY.artifactData} data`);
  } else {
    game.ship.ore += 4;
    addLog(game, 'Comet sampled: +4 ore of rare volatiles.');
    showToast(game, 'Comet sampled! +4 ore');
  }
}

function winGame(game, audio) {
  game.screen = SCREEN_WIN;
  game.endReason = 'Survey complete';
  soundWin(audio);
  addLog(game, `Mission complete: ${game.world.planets.length} planets charted in ${Math.floor(game.time)}s.`);
}

function loseGame(game, audio, reason) {
  game.screen = SCREEN_OVER;
  game.endReason = reason;
  soundLose(audio);
  addLog(game, reason);
}

function checkAsteroids(game, audio) {
  if (game.rockCooldown > 0) return;
  const ship = game.ship;
  for (const belt of game.world.belts) {
    for (let i = 0; i < belt.rocks.length; i += 1) {
      const rock = belt.rocks[i];
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + SHIP.radius - 2) {
        damageShip(ship, 9);
        game.stats.damageTaken += 9;
        game.rockCooldown = 1.2;
        game.lastRockHit = i;
        // Bounce off the rock.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 170;
        ship.vy = ny * 170;
        soundAlarm(audio);
        addLog(game, 'Hull struck an asteroid! −9 hull.');
        showToast(game, 'Asteroid impact! −9 hull');
        return;
      }
    }
  }
}

/** One simulation step while playing. `input` is the live input state. */
export function updatePlay(game, input, audio, dt) {
  game.time += dt;
  game.rockCooldown = Math.max(0, game.rockCooldown - dt);
  game.dockCooldown = Math.max(0, game.dockCooldown - dt);
  updateWorld(game.world, dt);

  const ship = game.ship;

  // --- clicks: set a course, or target a planet / station / anomaly ---
  let click = takeClick(input);
  while (click) {
    unlockAudio(audio);
    const wx = click.x + game.camera.x;
    const wy = click.y + game.camera.y;
    const planet = nearestBody(game, wx, wy, game.world.planets, 90);
    const station = !planet ? nearestBody(game, wx, wy, game.world.stations, 90) : null;
    const anomaly = !planet && !station ? nearestBody(game, wx, wy, game.world.anomalies.filter((a) => !a.found), 80) : null;
    if (planet) game.navTarget = { x: planet.x, y: planet.y, label: planet.name, follow: planet };
    else if (station) game.navTarget = { x: station.x, y: station.y, label: station.name, follow: station };
    else if (anomaly) game.navTarget = { x: anomaly.x, y: anomaly.y, label: anomaly.label, follow: anomaly };
    else game.navTarget = { x: wx, y: wy, label: 'Waypoint', follow: null };
    click = takeClick(input);
  }

  // --- steering: keys win over autopilot; autopilot flies the nav target ---
  const keys = thrustDirection(input);
  let tx = keys.x;
  let ty = keys.y;
  if (tx === 0 && ty === 0 && game.navTarget) {
    const target = game.navTarget.follow ?? game.navTarget;
    const steer = steerToward(ship, target.x, target.y);
    tx = steer.x;
    ty = steer.y;
    if (steer.arrive) {
      game.navTarget = null;
      showToast(game, 'Arrived');
    }
  }
  thrustShip(ship, tx, ty, dt);
  updateShip(ship, dt);

  // --- the star burns: drifting too close hurts ---
  const starDist = Math.hypot(ship.x, ship.y);
  if (starDist < WORLD.starRadius + 60) {
    damageShip(ship, 22 * dt);
    game.stats.damageTaken += 22 * dt;
    if (Math.random() < dt * 2) showToast(game, 'Warning — stellar corona!');
  }

  // --- gas-giant scooping: slow flight near a giant refills the tank ---
  const giant = nearestGasGiant(game);
  if (giant && speedOf(ship) < 190) {
    scoopFuel(ship, dt);
    if (Math.random() < dt * 0.5) addLog(game, `Scooping hydrogen from ${giant.name}'s atmosphere…`);
  }

  checkAsteroids(game, audio);

  // --- scanning: hold E near an uncharted planet ---
  const planet = nearestPlanet(game);
  if (planet && !planet.scanned && keyDown(input, 'KeyE')) {
    if (!game.scanTarget || game.scanTarget !== planet) {
      game.scanTarget = planet;
      game.scanProgress = 0;
      soundScan(audio);
    }
    game.scanProgress += dt / SHIP.scanTime;
    if (game.scanProgress >= 1) {
      finishScan(game, planet, audio);
      game.scanTarget = null;
      game.scanProgress = 0;
    }
  } else {
    game.scanTarget = null;
    game.scanProgress = 0;
  }

  // --- mining: hold Space near a scanned planet that still has ore ---
  const mineable = planet && planet.scanned && planet.ore > 0 ? planet : null;
  if (mineable && keyDown(input, 'Space')) {
    if (!game.mineTarget || game.mineTarget !== mineable) {
      game.mineTarget = mineable;
      game.mineProgress = 0;
    }
    game.mineProgress += dt / SHIP.mineTime;
    if (game.mineProgress >= 1) {
      finishMine(game, mineable, audio);
      game.mineTarget = null;
      game.mineProgress = 0;
    }
  } else {
    game.mineTarget = null;
    game.mineProgress = 0;
  }

  // --- anomalies: fly close to discover them ---
  const anomaly = nearestAnomaly(game);
  if (anomaly) discoverAnomaly(game, anomaly, audio);

  // --- docking: press D near a station, or drift in slowly ---
  // Auto-dock only when arriving fresh: a ship parked at the berth stays
  // docked without re-logging every few seconds.
  const station = nearestStation(game);
  if (station && game.dockCooldown <= 0 && (keyPressed(input, 'KeyD') || (speedOf(ship) < 60 && game.dockedAt !== station))) {
    dockAt(game, station, audio);
  } else if (!station) {
    game.dockedAt = null;
  }

  // --- camera follows the ship, clamped to the system ---
  const cx = ship.x - VIEW.width / 2;
  const cy = ship.y - VIEW.height / 2;
  game.camera.x += (cx - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (cy - game.camera.y) * Math.min(1, dt * 5);

  // --- lose conditions ---
  if (ship.hull <= 0) {
    loseGame(game, audio, 'Hull breached — the Wayfarer is lost among the stars.');
  } else if (ship.fuel <= 0 && speedOf(ship) < 12 && !station) {
    loseGame(game, audio, 'Out of fuel, adrift in the dark. The survey ends here.');
  }

  if (game.toast && game.time > game.toast.until) game.toast = null;
  endFrame(input);
}

/** One frame of the game, whatever the screen. Returns the screen to draw. */
export function updateGame(game, input, audio, dt) {
  if (keyPressed(input, 'KeyM')) {
    game.muted = !game.muted;
    audio.muted = game.muted;
  }

  if (game.screen === SCREEN_TITLE) {
    // The title drifts over a live system: orbits sweep behind the menu.
    // Keep the star low in the frame, a glow in the corner, not the subject.
    updateWorld(game.world, dt);
    game.camera.x = -180 + Math.cos(game.world.time * 0.02) * 60;
    game.camera.y = -620 + Math.sin(game.world.time * 0.013) * 40;
    const click = takeClick(input);
    if (click || keyPressed(input, 'Enter') || keyPressed(input, 'Space')) {
      unlockAudio(audio);
      startRun(game);
    }
    endFrame(input);
    return;
  }

  if (game.screen === SCREEN_PAUSED) {
    if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) game.screen = SCREEN_PLAY;
    if (keyPressed(input, 'KeyR')) startRun(game);
    endFrame(input);
    return;
  }

  if (game.screen === SCREEN_OVER || game.screen === SCREEN_WIN) {
    if (keyPressed(input, 'KeyR') || keyPressed(input, 'Enter') || takeClick(input)) {
      startRun(game);
    }
    endFrame(input);
    return;
  }

  if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) {
    game.screen = SCREEN_PAUSED;
    endFrame(input);
    return;
  }
  updatePlay(game, input, audio, dt);
}

/** Mission clock as "SOL n · mm:ss". */
export function clockText(game) {
  const sol = Math.floor(game.time / 60) + 1;
  const sec = Math.floor(game.time % 60);
  return `SOL ${sol} · ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

/** The nearest unscanned planet, for the "next target" hint. */
export function nextTarget(game) {
  return nearestUnscanned(game.world, game.ship.x, game.ship.y);
}
