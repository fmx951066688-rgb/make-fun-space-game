// Starfall Frontier — the survey ship: thrust, drift, fuel, hull and cargo.
// One job: the ship's physics and its stores, nothing about the world or the screen.

import { ECONOMY, SHIP } from './config.js';

/** A fresh ship, parked beside home station. */
export function createShip() {
  return {
    x: 560,
    y: 40,
    vx: 0,
    vy: 0,
    angle: 0, // nose direction, radians; follows the velocity
    thrusting: false,
    fuel: ECONOMY.startFuel,
    hull: SHIP.hullMax,
    ore: 0,
    credits: ECONOMY.startCredits,
    data: 0,
    // Last frame's thrust direction, for the flame and the sound.
    thrustX: 0,
    thrustY: 0,
  };
}

/**
 * Steer the ship toward a point: returns the thrust direction (a unit vector, or
 * zero when already there) a pilot — human autopilot or the screenshot autopilot —
 * should apply. The ship brakes as it closes in so it arrives gently.
 */
export function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return { x: 0, y: 0, arrive: true };
  // Desired velocity: fast far away, slow close in.
  const want = Math.min(SHIP.maxSpeed, 60 + dist * 0.35);
  const wantVx = (dx / dist) * want;
  const wantVy = (dy / dist) * want;
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const len = Math.hypot(ax, ay);
  if (len < 12) return { x: 0, y: 0, arrive: false };
  return { x: ax / len, y: ay / len, arrive: false };
}

/**
 * Apply thrust for `dt` seconds. `tx`, `ty` is a unit direction (or zero).
 * Returns true while the engines are actually burning.
 */
export function thrustShip(ship, tx, ty, dt) {
  ship.thrustX = tx;
  ship.thrustY = ty;
  if ((tx === 0 && ty === 0) || ship.fuel <= 0) {
    ship.thrusting = false;
    return false;
  }
  ship.vx += tx * SHIP.thrust * dt;
  ship.vy += ty * SHIP.thrust * dt;
  ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
  ship.thrusting = true;
  return true;
}

/** Drift, drag, speed cap and facing: one physics step. */
export function updateShip(ship, dt) {
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);
}

/** Skim a gas giant's atmosphere to scoop fuel (the risky way to refuel). */
export function scoopFuel(ship, dt) {
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.fuelScoop * dt);
}

export function damageShip(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
}

export function refuelShip(ship) {
  ship.fuel = SHIP.fuelMax;
}

export function repairShip(ship) {
  ship.hull = SHIP.hullMax;
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
