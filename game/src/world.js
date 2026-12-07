// Starfall Frontier — the star system: star, planets, stations, belts, anomalies.
// One job: build one deterministic system from a seed and move it (orbits, comets).

import { ANOMALY_KINDS, PLANET_NAMES, PLANET_TYPES, STATIONS, WORLD } from './config.js';
import { Rng, hashString } from './random.js';

/**
 * Build a fresh system. `seed` may be a number or a string; the same seed always
 * builds the same planets, stations, belts and anomalies.
 */
export function createWorld(seed) {
  const numericSeed = typeof seed === 'number' ? seed : hashString(String(seed));
  const rng = new Rng(numericSeed);

  const typeKeys = Object.keys(PLANET_TYPES);
  const names = rng.shuffled(PLANET_NAMES);
  const planets = [];
  const usedOrbits = [];
  for (let i = 0; i < WORLD.planetCount; i += 1) {
    // Keep orbits separated so no two planets share a lane.
    let orbit = rng.range(WORLD.orbitMin, WORLD.orbitMax);
    for (let tries = 0; tries < 40; tries += 1) {
      if (usedOrbits.every((other) => Math.abs(other - orbit) > 190)) break;
      orbit = rng.range(WORLD.orbitMin, WORLD.orbitMax);
    }
    usedOrbits.push(orbit);
    const type = rng.pick(typeKeys);
    const palette = PLANET_TYPES[type];
    const radius = type === 'gas' ? rng.range(96, 128) : rng.range(44, 82);
    const isGas = type === 'gas';
    planets.push({
      id: i,
      name: names[i],
      type,
      typeLabel: palette.label,
      color: palette.base,
      dark: palette.dark,
      light: palette.light,
      land: palette.land,
      orbit,
      angle: rng.angle(),
      // Inner planets sweep faster than outer ones.
      angularSpeed: (0.028 + rng.range(0, 0.02)) * Math.pow(900 / orbit, 1.5) * (rng.chance(0.85) ? 1 : -1),
      radius,
      hasRing: isGas || rng.chance(0.18),
      ringColor: palette.light,
      moons: isGas ? rng.int(1, 2) : rng.chance(0.3) ? 1 : 0,
      ore: isGas ? 0 : rng.int(2, 6), // mineable deposits left on the surface
      data: rng.int(8, 18), // survey data the scan returns
      scanned: false,
      mined: 0,
      // Surface flavour, drawn as blobs and craters, fixed per planet.
      spots: Array.from({ length: rng.int(4, 8) }, () => ({
        a: rng.angle(),
        d: rng.range(0.15, 0.75),
        r: rng.range(0.08, 0.22),
      })),
      x: 0,
      y: 0,
    });
  }
  planets.sort((a, b) => a.orbit - b.orbit);

  const stations = [
    {
      id: 'home',
      name: STATIONS.home.name,
      color: STATIONS.home.color,
      orbit: 520,
      angle: rng.angle(),
      angularSpeed: 0.05,
      radius: 34,
      isHome: true,
      x: 0,
      y: 0,
    },
    {
      id: 'outpost',
      name: STATIONS.outpost.name,
      color: STATIONS.outpost.color,
      orbit: 1980,
      angle: rng.angle(),
      angularSpeed: 0.018,
      radius: 28,
      isHome: false,
      x: 0,
      y: 0,
    },
  ];

  const belts = [];
  for (let i = 0; i < WORLD.beltCount; i += 1) {
    const centre = rng.range(1150, 2350);
    const rocks = [];
    const count = rng.int(70, 95);
    for (let j = 0; j < count; j += 1) {
      const a = rng.angle();
      const r = centre + rng.range(-90, 90);
      rocks.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        radius: rng.range(6, 18),
        spin: rng.range(-0.4, 0.4),
        angle: rng.angle(),
        shade: rng.range(0.55, 1),
      });
    }
    belts.push({ centre, width: 180, rocks });
  }

  const anomalyKinds = Object.keys(ANOMALY_KINDS);
  const anomalies = [];
  for (let i = 0; i < WORLD.anomalyCount; i += 1) {
    const kind = anomalyKinds[i % anomalyKinds.length];
    const a = rng.angle();
    const r = rng.range(900, 2600);
    anomalies.push({
      id: i,
      kind,
      label: ANOMALY_KINDS[kind].label,
      color: ANOMALY_KINDS[kind].color,
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: 26,
      found: false,
      // Comets drift; the others sit still.
      vx: kind === 'comet' ? rng.range(-14, 14) : 0,
      vy: kind === 'comet' ? rng.range(-14, 14) : 0,
      pulse: rng.range(0, Math.PI * 2),
    });
  }

  // Deep-space backdrop: fixed stars and soft nebulae, drawn behind everything.
  const backdropStars = Array.from({ length: 320 }, () => ({
    x: rng.range(-WORLD.halfExtent, WORLD.halfExtent),
    y: rng.range(-WORLD.halfExtent, WORLD.halfExtent),
    r: rng.range(0.6, 2.1),
    twinkle: rng.range(0, Math.PI * 2),
    warm: rng.chance(0.25),
  }));
  const nebulae = Array.from({ length: 9 }, () => ({
    x: rng.range(-2600, 2600),
    y: rng.range(-2600, 2600),
    r: rng.range(420, 900),
    color: rng.pick(['#2b3a67', '#4a2b67', '#1f4d4d', '#5d2a3a']),
    alpha: rng.range(0.10, 0.20),
  }));

  const world = {
    seed: numericSeed,
    time: 0,
    star: { x: 0, y: 0, radius: WORLD.starRadius },
    planets,
    stations,
    belts,
    anomalies,
    backdropStars,
    nebulae,
  };
  placeBodies(world);
  return world;
}

/** Put every orbiting body at its current angle (planets and stations circle the star). */
export function placeBodies(world) {
  for (const planet of world.planets) {
    planet.x = Math.cos(planet.angle) * planet.orbit;
    planet.y = Math.sin(planet.angle) * planet.orbit;
  }
  for (const station of world.stations) {
    station.x = Math.cos(station.angle) * station.orbit;
    station.y = Math.sin(station.angle) * station.orbit;
  }
}

/** Advance the system by `dt` seconds: orbits sweep, comets drift. */
export function updateWorld(world, dt) {
  world.time += dt;
  for (const planet of world.planets) planet.angle += planet.angularSpeed * dt;
  for (const station of world.stations) station.angle += station.angularSpeed * dt;
  for (const anomaly of world.anomalies) {
    anomaly.x += anomaly.vx * dt;
    anomaly.y += anomaly.vy * dt;
    anomaly.pulse += dt;
    // Keep comets inside the system; bounce them off the edge.
    if (Math.abs(anomaly.x) > WORLD.halfExtent) anomaly.vx *= -1;
    if (Math.abs(anomaly.y) > WORLD.halfExtent) anomaly.vy *= -1;
  }
  for (const belt of world.belts) {
    for (const rock of belt.rocks) rock.angle += rock.spin * dt;
  }
  placeBodies(world);
}

/** How many planets have been fully surveyed. */
export function surveyedCount(world) {
  return world.planets.filter((p) => p.scanned).length;
}

/** The nearest unscanned planet to a point, or null when all are charted. */
export function nearestUnscanned(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const d = Math.hypot(planet.x - x, planet.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}
