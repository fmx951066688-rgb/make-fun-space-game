// Starfall Frontier — everything the player sees.
// One job: draw the system, the ship, the HUD, the log and every screen, on one canvas.

import { SHIP, VIEW, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, clockText, objectiveText } from './game.js';
import { surveyedCount } from './world.js';
import { speedOf } from './ship.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(8, 14, 30, ${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawStarfield(ctx, game) {
  const cam = game.camera;
  // Deep gradient.
  const grad = ctx.createRadialGradient(
    VIEW.width / 2 - cam.x * 0.05, VIEW.height / 2 - cam.y * 0.05, 100,
    VIEW.width / 2, VIEW.height / 2, 900,
  );
  grad.addColorStop(0, '#0a1128');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebulae, faint and far away (parallax 0.15).
  for (const neb of game.world.nebulae) {
    const sx = neb.x * 0.15 - cam.x * 0.15 + VIEW.width / 2;
    const sy = neb.y * 0.15 - cam.y * 0.15 + VIEW.height / 2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r * 0.5);
    g.addColorStop(0, neb.color + Math.round(neb.alpha * 255).toString(16).padStart(2, '0'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, neb.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Backdrop stars, fixed in world space, twinkling.
  const t = game.world.time;
  for (const star of game.world.backdropStars) {
    const sx = star.x - cam.x;
    const sy = star.y - cam.y;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + star.twinkle);
    ctx.fillStyle = star.warm ? `rgba(254, 215, 170, ${tw})` : `rgba(226, 232, 240, ${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, game) {
  const star = game.world.star;
  const x = star.x - game.camera.x;
  const y = star.y - game.camera.y;
  const glow = ctx.createRadialGradient(x, y, star.radius * 0.4, x, y, star.radius * 2.6);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
  glow.addColorStop(0.35, 'rgba(249, 115, 22, 0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, star.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(x - star.radius * 0.25, y - star.radius * 0.25, 10, x, y, star.radius);
  body.addColorStop(0, '#fef9c3');
  body.addColorStop(0.5, '#fbbf24');
  body.addColorStop(1, '#ea580c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, star.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS PRIME', x, y - star.radius - 16);
}

function drawOrbit(ctx, game, radius) {
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-game.camera.x, -game.camera.y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlanet(ctx, game, planet) {
  const x = planet.x - game.camera.x;
  const y = planet.y - game.camera.y;
  const r = planet.radius;
  if (x < -r - 260 || x > VIEW.width + r + 260 || y < -r - 260 || y > VIEW.height + r + 260) {
    if (!planet.scanned) drawOffscreenMarker(ctx, game, planet);
    return;
  }

  drawOrbit(ctx, game, planet.orbit);

  // Ring first, behind the disc.
  if (planet.hasRing) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = planet.ringColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, planet.light);
  g.addColorStop(0.45, planet.color);
  g.addColorStop(1, planet.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface spots: darker patches and craters.
  ctx.fillStyle = planet.land;
  ctx.globalAlpha = 0.5;
  for (const spot of planet.spots) {
    const sx = x + Math.cos(spot.a) * spot.d * r;
    const sy = y + Math.sin(spot.a) * spot.d * r;
    ctx.beginPath();
    ctx.arc(sx, sy, spot.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Gas giants get bands.
  if (planet.type === 'gas') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r, y + i * r * 0.32);
      ctx.lineTo(x + r, y + i * r * 0.32);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Moons.
  for (let m = 0; m < planet.moons; m += 1) {
    const ma = game.world.time * 0.25 + m * 2.4;
    const mx = x + Math.cos(ma) * (r + 26);
    const my = y + Math.sin(ma) * (r + 26);
    ctx.fillStyle = '#cbd5e0';
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Atmosphere rim on scanned worlds.
  if (planet.scanned) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Name label.
  const dist = Math.hypot(planet.x - game.ship.x, planet.y - game.ship.y);
  ctx.font = `600 ${planet.scanned ? 13 : 12}px ${FONT}`;
  ctx.textAlign = 'center';
  if (planet.scanned) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(planet.name, x, y - r - 12);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`${planet.typeLabel} · charted`, x, y - r + 2 - 12 + 26);
  } else if (dist < 700) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.fillText(`${planet.name} — uncharted`, x, y - r - 12);
  }

  // Scan progress ring.
  if (game.scanTarget === planet && game.scanProgress > 0) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, r + 16, -Math.PI / 2, -Math.PI / 2 + game.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`SCANNING… ${Math.floor(game.scanProgress * 100)}%`, x, y + r + 34);
  }

  // Mining progress ring.
  if (game.mineTarget === planet && game.mineProgress > 0) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r + 26, -Math.PI / 2, -Math.PI / 2 + game.mineProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`MINING… ${Math.floor(game.mineProgress * 100)}%`, x, y + r + 52);
  }
}

/** A small arrow at the screen edge pointing at an uncharted planet off-screen. */
function drawOffscreenMarker(ctx, game, planet) {
  const sx = planet.x - game.camera.x;
  const sy = planet.y - game.camera.y;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const ex = cx + Math.cos(angle) * (VIEW.width / 2 - 30);
  const ey = cy + Math.sin(angle) * (VIEW.height / 2 - 30);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(125, 211, 252, 0.75)';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStation(ctx, game, station) {
  const x = station.x - game.camera.x;
  const y = station.y - game.camera.y;
  drawOrbit(ctx, game, station.orbit);
  const t = game.world.time;
  ctx.save();
  ctx.translate(x, y);
  // Rotating arms.
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = station.color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-station.radius, 0);
  ctx.lineTo(station.radius, 0);
  ctx.moveTo(0, -station.radius);
  ctx.lineTo(0, station.radius);
  ctx.stroke();
  ctx.restore();
  // Hub.
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = station.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = station.color;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Blinking beacon.
  const blink = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(248, 113, 113, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(x, y - 22, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(station.name, x, y - station.radius - 14);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(station.isHome ? 'Refuel · Repair · Sell ore' : 'Refuel · Sell ore', x, y + station.radius + 18);
}

function drawBelt(ctx, game) {
  for (const belt of game.world.belts) {
    for (const rock of belt.rocks) {
      const x = rock.x - game.camera.x;
      const y = rock.y - game.camera.y;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = `rgba(148, 163, 184, ${rock.shade})`;
      ctx.beginPath();
      ctx.moveTo(-rock.radius, -rock.radius * 0.5);
      ctx.lineTo(-rock.radius * 0.3, -rock.radius);
      ctx.lineTo(rock.radius, -rock.radius * 0.4);
      ctx.lineTo(rock.radius * 0.7, rock.radius * 0.7);
      ctx.lineTo(-rock.radius * 0.6, rock.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawAnomalies(ctx, game) {
  for (const anomaly of game.world.anomalies) {
    if (anomaly.found) continue;
    const x = anomaly.x - game.camera.x;
    const y = anomaly.y - game.camera.y;
    // Keep the whole marker and its label inside the frame.
    if (x < -60 || x > VIEW.width + 60 || y < 32 || y > VIEW.height + 60) continue;
    const pulse = 1 + 0.25 * Math.sin(anomaly.pulse * 2.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = anomaly.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.85;
    ctx.strokeRect(-11 * pulse, -11 * pulse, 22 * pulse, 22 * pulse);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = anomaly.color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.fillText(`?  ${anomaly.label}`, x, y - 24);
  }
}

function drawShip(ctx, game) {
  const ship = game.ship;
  const x = ship.x - game.camera.x;
  const y = ship.y - game.camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    flame.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey ship, nose first.
  const hull = ctx.createLinearGradient(-16, 0, 18, 0);
  hull.addColorStop(0, '#64748b');
  hull.addColorStop(0.6, '#cbd5e0');
  hull.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav target line and marker (follow the live body, not the picked snapshot).
  if (game.navTarget) {
    const target = game.navTarget.follow ?? game.navTarget;
    const tx = target.x - game.camera.x;
    const ty = target.y - game.camera.y;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(game.navTarget.label, tx, ty - 20);
  }
}

function drawHud(ctx, game) {
  const ship = game.ship;
  panel(ctx, 12, 12, 660, 54);
  bar(ctx, 24, 22, 200, 22, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? '#ef4444' : '#f59e0b', 'FUEL', `${Math.floor(ship.fuel)}`);
  bar(ctx, 236, 22, 200, 22, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#ef4444' : '#22c55e', 'HULL', `${Math.floor(ship.hull)}`);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Ore ${ship.ore}`, 448, 33);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`◈ ${ship.credits} cr`, 540, 33);
  // Second row of the top bar: data, survey, clock.
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12px ${FONT}`;
  const done = surveyedCount(game.world);
  ctx.fillText(`Data ${ship.data}`, 24, 58);
  ctx.fillText(`Survey ${done}/${game.world.planets.length}`, 120, 58);
  ctx.fillText(clockText(game), 250, 58);
  ctx.fillText(`Speed ${Math.floor(speedOf(ship))} u/s`, 380, 58);
  ctx.fillText(game.muted ? 'M — sound off' : 'M — sound on', 490, 58);

  // Objective, bottom-left.
  panel(ctx, 12, VIEW.height - 44, 470, 32, 0.55);
  ctx.fillStyle = '#bae6fd';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`◆ ${objectiveText(game)}`, 24, VIEW.height - 27);

  // Toast banner.
  if (game.toast) {
    ctx.font = `600 15px ${FONT}`;
    const w = ctx.measureText(game.toast.text).width + 36;
    panel(ctx, (VIEW.width - w) / 2, 84, w, 34, 0.75);
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast.text, VIEW.width / 2, 102);
    ctx.textAlign = 'left';
  }

  drawLogPanel(ctx, game);
  drawMinimap(ctx, game);
  drawHints(ctx, game);
}

function drawLogPanel(ctx, game) {
  const w = 340;
  const h = 34 + game.log.length * 19;
  const x = VIEW.width - w - 12;
  const y = 12;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('▤  SHIP LOG — what was found', x + 12, y + 21);
  ctx.font = `12px ${MONO}`;
  game.log.forEach((entry, i) => {
    const ly = y + 42 + i * 19;
    ctx.fillStyle = '#64748b';
    ctx.fillText(entry.stamp, x + 12, ly);
    ctx.fillStyle = '#e2e8f0';
    const text = entry.text.length > 30 ? entry.text.slice(0, 29) + '…' : entry.text;
    ctx.fillText(text, x + 96, ly);
  });
}

function drawMinimap(ctx, game) {
  const size = 168;
  const x = VIEW.width - size - 12;
  const y = VIEW.height - size - 12;
  panel(ctx, x, y, size, size, 0.6);
  const scale = size / (WORLD.halfExtent * 2);
  const toMap = (wx, wy) => [x + size / 2 + wx * scale, y + size / 2 + wy * scale];
  // Star.
  let [sx, sy] = toMap(0, 0);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Planets.
  for (const planet of game.world.planets) {
    [sx, sy] = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.scanned ? '#7dd3fc' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(sx, sy, planet.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stations and anomalies.
  for (const station of game.world.stations) {
    [sx, sy] = toMap(station.x, station.y);
    ctx.fillStyle = station.color;
    ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
  }
  for (const anomaly of game.world.anomalies) {
    if (anomaly.found) continue;
    [sx, sy] = toMap(anomaly.x, anomaly.y);
    ctx.fillStyle = anomaly.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  [sx, sy] = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x + 6, y + 14);
}

function drawHints(ctx, game) {
  const ship = game.ship;
  const x = ship.x - game.camera.x;
  const y = ship.y - game.camera.y;
  let hint = null;
  const nearPlanet = game.world.planets.find(
    (p) => Math.hypot(p.x - ship.x, p.y - ship.y) < SHIP.scanRange,
  );
  const nearStation = game.world.stations.find(
    (s) => Math.hypot(s.x - ship.x, s.y - ship.y) < SHIP.dockRange,
  );
  if (nearStation) hint = 'Press D to dock — refuel, repair, sell ore';
  else if (nearPlanet && !nearPlanet.scanned) hint = 'Hold E to scan this world';
  else if (nearPlanet && nearPlanet.scanned && nearPlanet.ore > 0) hint = 'Hold Space to mine ore';
  else if (game.navTarget) hint = `En route to ${game.navTarget.label} — click elsewhere to change course`;
  if (!hint) return;
  ctx.font = `600 13px ${FONT}`;
  const w = ctx.measureText(hint).width + 28;
  panel(ctx, x - w / 2, y + 34, w, 28, 0.7);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(hint, x, y + 52);
  ctx.textAlign = 'left';
}

function overlay(ctx, title, lines, accent, footer) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 90);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `19px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, VIEW.height / 2 - 40 + i * 30);
  });
  if (footer) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `15px ${FONT}`;
    ctx.fillText(footer, VIEW.width / 2, VIEW.height / 2 + 40 + lines.length * 30);
  }
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  // The live system drifts behind the menu (drawn by drawWorld first).
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `600 18px ${MONO}`;
  ctx.fillText('A  S P A C E  E X P L O R A T I O N  G A M E', VIEW.width / 2, 158);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `700 76px ${FONT}`;
  ctx.fillText('STARFALL', VIEW.width / 2, 240);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('FRONTIER', VIEW.width / 2, 318);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `19px ${FONT}`;
  ctx.fillText('Pilot the survey ship Wayfarer across the Helios system.', VIEW.width / 2, 366);
  ctx.fillText('Chart seven worlds, mine their ore, uncover what drifts between them —', VIEW.width / 2, 394);
  ctx.fillText('and bring the survey home before your fuel runs out.', VIEW.width / 2, 422);

  const lines = [
    'WASD / arrows — thrust    ·    Click — set a course',
    'Hold E — scan a world    ·    Hold Space — mine ore',
    'D — dock at a station    ·    P — pause    ·    M — sound',
  ];
  ctx.fillStyle = '#94a3b8';
  ctx.font = `16px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 478 + i * 28));

  const pulse = 0.6 + 0.4 * Math.sin(game.world.time * 2.5);
  ctx.fillStyle = `rgba(125, 211, 252, ${pulse})`;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('—  CLICK OR PRESS ENTER TO LAUNCH  —', VIEW.width / 2, 606);
  ctx.fillStyle = '#64748b';
  ctx.font = `13px ${MONO}`;
  ctx.fillText(`System seed: ${game.seed} · 7 worlds · 2 stations · 3 anomalies`, VIEW.width / 2, 648);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['The Wayfarer holds position, engines idle.'], '#7dd3fc', 'P / Esc to resume · R to restart the run');
}

function drawOver(ctx, game) {
  overlay(
    ctx,
    'MISSION LOST',
    [game.endReason, `Charted ${surveyedCount(game.world)} of ${game.world.planets.length} worlds · ${game.ship.data} data · ${game.stats.mined} ore mined`],
    '#f87171',
    'Press R or click to fly again',
  );
}

function drawWin(ctx, game) {
  const minutes = Math.floor(game.time / 60);
  const seconds = Math.floor(game.time % 60);
  overlay(
    ctx,
    'SURVEY COMPLETE',
    [
      `All ${game.world.planets.length} worlds charted and the survey filed at Meridian Station.`,
      `Time ${minutes}:${String(seconds).padStart(2, '0')} · ${game.ship.data} survey data · ${game.stats.anomalies} anomalies found · ${game.ship.credits} credits`,
      'The Helios system is mapped. The frontier is yours, Captain.',
    ],
    '#4ade80',
    'Press R or click to explore a new system',
  );
}

/** Draw the world (background, bodies, ship) without any screen chrome. */
export function drawWorld(ctx, game) {
  drawStarfield(ctx, game);
  drawStar(ctx, game);
  for (const planet of game.world.planets) drawPlanet(ctx, game, planet);
  for (const station of game.world.stations) drawStation(ctx, game, station);
  drawBelt(ctx, game);
  drawAnomalies(ctx, game);
  drawShip(ctx, game);
}

/** Draw one frame for the game's current screen. */
export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (game.screen === SCREEN_TITLE) {
    drawWorld(ctx, game);
    drawTitle(ctx, game);
    return;
  }
  drawWorld(ctx, game);
  if (game.screen === SCREEN_PLAY) drawHud(ctx, game);
  if (game.screen === SCREEN_PAUSED) {
    drawHud(ctx, game);
    drawPaused(ctx);
  }
  if (game.screen === SCREEN_OVER) drawOver(ctx, game);
  if (game.screen === SCREEN_WIN) drawWin(ctx, game);
}
