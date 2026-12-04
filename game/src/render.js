// Starfall Cartographer — every pixel: starfield, worlds, ship, hazards and
// the whole interface. Canvas only, no image assets: planets, ships and
// stations are drawn from the world data, so a screenshot always shows the
// game itself.

import { RESOURCES, FACTIONS, SYSTEM_NAME, SHIP_NAME } from './config.js';
import { mulberry32 } from './random.js';
import { cargoCapacity, cargoUsed, upgradeCost } from './ship.js';
import { solClock, activeMissions, completedCount, factionColor } from './missions.js';

const W = 1280;
const H = 720;

const PANEL = 'rgba(8, 14, 30, 0.86)';
const PANEL_LINE = '#2a3a5a';
const TEXT = '#dfe8ff';
const DIM = '#8fa3c8';
const ACCENT = '#ffd479';

// Surface detail per world, fixed by hashing the world's id.
const detailCache = new Map();
function worldDetail(world) {
  if (detailCache.has(world.id)) return detailCache.get(world.id);
  let h = 2166136261;
  for (const ch of world.id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rng = mulberry32(h >>> 0);
  const dots = [];
  for (let i = 0; i < 26; i++) {
    dots.push({ a: rng() * Math.PI * 2, d: rng() * 0.85, r: 1 + rng() * 3.5, c: rng() });
  }
  detailCache.set(world.id, dots);
  return dots;
}

function drawWorld(ctx, world, cam, time) {
  const sx = world.x - cam.x + W / 2;
  const sy = world.y - cam.y + H / 2;
  if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) return;
  const r = world.radius * cam.zoom;
  if (world.rings) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(242, 208, 154, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
  grad.addColorStop(0, world.colors[2] || world.colors[0]);
  grad.addColorStop(0.55, world.colors[0]);
  grad.addColorStop(1, world.colors[1]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface detail.
  for (const d of worldDetail(world)) {
    const px = sx + Math.cos(d.a) * d.d * r;
    const py = sy + Math.sin(d.a) * d.d * r;
    ctx.fillStyle = d.c > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1, d.r * cam.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.kind === 'station') {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(3, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  // Label: name always, scanned marker when charted. Skip it when the
  // planet sits under the top HUD bar.
  if (sy - r - 26 > 46) {
    ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = world.scanned ? '#8dff9e' : TEXT;
    ctx.fillText(world.name + (world.scanned ? ' ✓' : ''), sx, sy - r - 10);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    const resNames = world.resources.map((k) => RESOURCES[k].name).join(' · ');
    ctx.fillText(resNames, sx, sy - r + 4);
  }
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x + W / 2;
  const sy = ship.y - cam.y + H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8ecff';
  ctx.strokeStyle = '#7f8fc8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, 9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hull ring when damaged.
  if (ship.hull < 40) {
    ctx.strokeStyle = 'rgba(255, 90, 60, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 24 + Math.sin(Date.now() / 150) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAsteroid(ctx, a, cam) {
  const sx = a.x - cam.x + W / 2;
  const sy = a.y - cam.y + H / 2;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#6a6a7a';
  ctx.strokeStyle = '#9a9ab0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < a.points.length; i++) {
    const ang = (i / a.points.length) * Math.PI * 2;
    const rr = a.r * a.points[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPirate(ctx, p, cam) {
  const sx = p.x - cam.x + W / 2;
  const sy = p.y - cam.y + H / 2;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(p.angle);
  ctx.fillStyle = p.state === 'flee' ? '#c9a13c' : '#ff5a4a';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, 8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#1a1a22';
  ctx.fillRect(sx - 14, sy - 22, 28, 4);
  ctx.fillStyle = '#ff5a4a';
  ctx.fillRect(sx - 14, sy - 22, 28 * Math.max(0, p.hull / 40), 4);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.fillText(p.state === 'patrol' ? 'PIRATE' : p.state === 'pursue' ? 'PIRATE — INCOMING' : p.state === 'attack' ? 'PIRATE — FIRING' : 'PIRATE — FLEEING', sx, sy - 28);
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = PANEL_LINE;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 5);
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_LINE;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = ACCENT;
    ctx.fillText(title, x + 10, y + 17);
    ctx.strokeStyle = PANEL_LINE;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 24);
    ctx.lineTo(x + w - 8, y + 24);
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  const ship = state.ship;
  const missions = state.missions;
  // Top bar.
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = PANEL_LINE;
  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.lineTo(W, 46);
  ctx.stroke();
  bar(ctx, 16, 26, 150, 10, ship.fuel / 100, ship.fuel < 25 ? '#ff5a4a' : '#57c8ff', 'FUEL', `${Math.floor(ship.fuel)}`);
  bar(ctx, 186, 26, 150, 10, ship.hull / 100, ship.hull < 40 ? '#ff5a4a' : '#8dff9e', 'HULL', `${Math.floor(ship.hull)}`);
  bar(ctx, 356, 26, 150, 10, cargoUsed(ship) / cargoCapacity(ship), '#ffd479', 'CARGO', `${cargoUsed(ship)}/${cargoCapacity(ship)}`);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd479';
  ctx.fillText(`◈ ${Math.floor(ship.credits)} CR`, 526, 36);
  ctx.fillStyle = TEXT;
  ctx.fillText(`SOL ${state.sol}  ${solClock(state.clock)}`, 640, 36);
  const charted = state.world.worlds.filter((w) => w.scanned).length;
  ctx.fillStyle = '#8dff9e';
  ctx.fillText(`CHARTED ${charted}/12`, 780, 36);
  ctx.fillStyle = TEXT;
  ctx.fillText(`MISSIONS ${completedCount(missions)}/14`, 920, 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.fillText(SYSTEM_NAME, W - 16, 36);

  // Mission panel, left.
  const act = activeMissions(missions).slice(0, 3);
  panel(ctx, 12, 58, 268, 30 + act.length * 34, 'MISSIONS');
  ctx.font = '12px system-ui, sans-serif';
  act.forEach((m, i) => {
    const y = 58 + 40 + i * 34;
    ctx.fillStyle = factionColor(m.faction);
    ctx.fillRect(22, y - 9, 8, 8);
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(m.name, 36, y);
    ctx.fillStyle = DIM;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(m.text, 36, y + 13);
    ctx.font = '12px system-ui, sans-serif';
  });
  if (act.length === 0) {
    ctx.fillStyle = '#8dff9e';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('All 14 missions complete.', 22, 92);
  }

  // Discovery log, right.
  const log = missions.log.slice(0, 7);
  panel(ctx, W - 312, 58, 300, 30 + Math.max(1, log.length) * 20, 'DISCOVERY LOG');
  ctx.font = '11px "Courier New", monospace';
  log.forEach((entry, i) => {
    const y = 58 + 42 + i * 20;
    ctx.fillStyle = DIM;
    ctx.textAlign = 'left';
    ctx.fillText(`S${entry.sol} ${solClock(entry.clock)}`, W - 302, y);
    ctx.fillStyle = TEXT;
    const text = entry.text.length > 30 ? entry.text.slice(0, 30) + '…' : entry.text;
    ctx.fillText(text, W - 218, y);
  });
  if (log.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Nothing discovered yet. Scan a world.', W - 302, 96);
  }

  // Minimap, bottom left.
  const mapSize = 190;
  const mx = 12, my = H - mapSize - 12;
  panel(ctx, mx, my, mapSize, mapSize, 'MAP — M for full');
  const scale = (mapSize - 24) / 5200;
  const cx = mx + mapSize / 2, cy = my + 24 + (mapSize - 24) / 2;
  for (const w of state.world.worlds) {
    ctx.fillStyle = w.scanned ? '#8dff9e' : w.kind === 'station' ? '#ffd479' : '#7f8fc8';
    ctx.beginPath();
    ctx.arc(cx + w.x * scale, cy + w.y * scale, w.kind === 'station' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of state.pirates) {
    ctx.fillStyle = '#ff5a4a';
    ctx.fillRect(cx + p.x * scale - 2, cy + p.y * scale - 2, 4, 4);
  }
  if (state.waypoint) {
    const w = state.world.worlds.find((v) => v.id === state.waypoint);
    if (w) {
      ctx.strokeStyle = '#ffd479';
      ctx.beginPath();
      ctx.arc(cx + w.x * scale, cy + w.y * scale, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Context prompt, bottom center.
  if (state.prompt) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tw = ctx.measureText(state.prompt).width;
    ctx.fillStyle = PANEL;
    ctx.fillRect(W / 2 - tw / 2 - 14, H - 44, tw + 28, 30);
    ctx.strokeStyle = ACCENT;
    ctx.strokeRect(W / 2 - tw / 2 - 14, H - 44, tw + 28, 30);
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, W / 2, H - 24);
  }

  // Scan progress ring around the ship.
  if (state.scan.target) {
    const p = state.scan.progress / 1.5;
    ctx.strokeStyle = '#57c8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ship.x - state.cam.x + W / 2, ship.y - state.cam.y + H / 2, 34, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#57c8ff';
    ctx.fillText(`SCANNING ${state.scan.target.name} ${Math.floor(p * 100)}%`, ship.x - state.cam.x + W / 2, ship.y - state.cam.y + H / 2 - 46);
  }

  // Storm banner.
  if (state.storm.warning > 0 || state.storm.active > 0) {
    const text = state.storm.active > 0 ? `SOLAR STORM — HULL DRAINING (${Math.ceil(state.storm.active)}s)` : `SOLAR STORM INBOUND — ${Math.ceil(state.storm.warning)}s`;
    ctx.font = 'bold 15px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(120, 20, 0, 0.85)';
    ctx.fillRect(W / 2 - tw / 2 - 16, 56, tw + 32, 30);
    ctx.strokeStyle = '#ff5a2e';
    ctx.strokeRect(W / 2 - tw / 2 - 16, 56, tw + 32, 30);
    ctx.fillStyle = '#ffd9c8';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, 76);
  }
}

function drawTrade(ctx, state) {
  const world = state.tradeWorld;
  const ship = state.ship;
  const w = 560, h = 430;
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, x, y, w, h, `${world.name.toUpperCase()} — TRADE (F to close)`);
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.fillText(`Credits: ${Math.floor(ship.credits)} CR`, x + 16, y + 44);
  ctx.fillText(`Cargo: ${cargoUsed(ship)}/${cargoCapacity(ship)} — Fuel: ${Math.floor(ship.fuel)}/100`, x + 16, y + 64);
  let rowY = y + 92;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('RESOURCE', x + 16, rowY);
  ctx.fillText('HELD', x + 200, rowY);
  ctx.fillText('PRICE', x + 260, rowY);
  ctx.fillText('SELL', x + 330, rowY);
  rowY += 8;
  for (const key of Object.keys(RESOURCES)) {
    rowY += 26;
    const res = RESOURCES[key];
    ctx.fillStyle = res.color;
    ctx.fillRect(x + 16, rowY - 10, 10, 10);
    ctx.fillStyle = TEXT;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(res.name, x + 32, rowY);
    ctx.fillText(String(ship.cargo[key] || 0), x + 200, rowY);
    ctx.fillText(`${world.prices[key]} CR`, x + 260, rowY);
    if ((ship.cargo[key] || 0) > 0) {
      ctx.fillStyle = '#2e5a3a';
      ctx.fillRect(x + 330, rowY - 14, 74, 20);
      ctx.strokeStyle = '#8dff9e';
      ctx.strokeRect(x + 330, rowY - 14, 74, 20);
      ctx.fillStyle = '#c8ffd4';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('SELL ALL', x + 338, rowY);
    }
  }
  rowY += 34;
  ctx.fillStyle = DIM;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('UPGRADES', x + 16, rowY);
  rowY += 8;
  const upgradeKeys = ['engine', 'shield', 'cargo', 'scanner'];
  const upgradeNames = { engine: 'Engine', shield: 'Shield', cargo: 'Cargo Hold', scanner: 'Scanner' };
  for (const key of upgradeKeys) {
    rowY += 26;
    const level = ship.upgrades[key];
    const maxed = level >= 2;
    ctx.fillStyle = TEXT;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${upgradeNames[key]} Mk${level + 1}${maxed ? ' — MAX' : ''}`, x + 16, rowY);
    if (!maxed) {
      const cost = upgradeCost(ship, key);
      ctx.fillStyle = ship.credits >= cost ? '#2e5a3a' : '#3a3a4a';
      ctx.fillRect(x + 330, rowY - 14, 110, 20);
      ctx.strokeStyle = ship.credits >= cost ? '#8dff9e' : DIM;
      ctx.strokeRect(x + 330, rowY - 14, 110, 20);
      ctx.fillStyle = ship.credits >= cost ? '#c8ffd4' : DIM;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`BUY ${cost} CR`, x + 338, rowY);
    }
  }
  rowY += 34;
  ctx.fillStyle = '#2e5a3a';
  ctx.fillRect(x + 16, rowY - 14, 150, 24);
  ctx.strokeStyle = '#8dff9e';
  ctx.strokeRect(x + 16, rowY - 14, 150, 24);
  ctx.fillStyle = '#c8ffd4';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('REFUEL — 1 CR / 2 FUEL', x + 24, rowY + 3);
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Click a button, or press F to undock.', x + 180, rowY + 3);
}

// The trade panel's clickable buttons, in the exact geometry drawTrade uses.
// main.js hit-tests clicks against these; the panel is 560x430, centred.
export function tradeButtons() {
  const w = 560, h = 430;
  const x = (W - w) / 2, y = (H - h) / 2;
  const boxes = [];
  let rowY = y + 92 + 8;
  for (const key of Object.keys(RESOURCES)) {
    rowY += 26;
    boxes.push({ id: `sell:${key}`, x: x + 330, y: rowY - 14, w: 74, h: 20 });
  }
  rowY += 34 + 8;
  for (const key of ['engine', 'shield', 'cargo', 'scanner']) {
    rowY += 26;
    boxes.push({ id: `buy:${key}`, x: x + 330, y: rowY - 14, w: 110, h: 20 });
  }
  rowY += 34;
  boxes.push({ id: 'refuel', x: x + 16, y: rowY - 14, w: 150, h: 24 });
  return boxes;
}

function drawMap(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.93)';
  ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT;
  ctx.fillText(`${SYSTEM_NAME} — SYSTEM MAP (M to close)`, W / 2, 78);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Click a world to set a waypoint. Charted worlds glow green.', W / 2, 104);
  const scale = 0.13;
  const cx = W / 2, cy = 400;
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('VEY (star)', cx, cy + 26);
  for (const w of state.world.worlds) {
    const sx = cx + w.x * scale;
    const sy = cy + w.y * scale;
    ctx.fillStyle = w.scanned ? '#8dff9e' : w.colors[0];
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(6, w.radius * scale * 1.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'center';
    ctx.fillText(w.name, sx, sy - 14);
    ctx.fillStyle = DIM;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(w.resources.map((k) => RESOURCES[k].name).join(' · '), sx, sy + 22);
    ctx.font = 'bold 11px system-ui, sans-serif';
    if (state.waypoint === w.id) {
      ctx.strokeStyle = '#ffd479';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(10, w.radius * scale * 1.4) + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(SHIP_NAME, cx + state.ship.x * scale, cy + state.ship.y * scale - 12);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, W, H);
  // Starfield backdrop.
  for (const s of state.world.stars) {
    const sx = ((s.x % 1400) + 1400) % 1400 - 60;
    const sy = ((s.y % 800) + 800) % 800 - 40;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + (s.layer % 2) * 0.25})`;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd479';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARFALL', W / 2, 190);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('CARTOGRAPHER', W / 2, 250);
  ctx.fillStyle = DIM;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Chart all 12 worlds of ${SYSTEM_NAME}. Mine, trade, survive the storm.`, W / 2, 292);
  ctx.fillStyle = TEXT;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — thrust and steer      E — scan and mine      F — dock and trade', W / 2, 350);
  ctx.fillText('M — system map      Click a world — set waypoint      P — pause      N — sound', W / 2, 378);
  ctx.fillStyle = '#8dff9e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const blink = Math.floor(Date.now() / 500) % 2 === 0;
  if (blink) ctx.fillText('PRESS ENTER TO LAUNCH', W / 2, 450);
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('12 worlds · 6 resources · 3 factions · 14 missions · pirates · solar storms', W / 2, 500);
  ctx.fillText('An original game. Art, sound and names are its own.', W / 2, 524);
}

function drawEnd(ctx, state, victory) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = victory ? '#8dff9e' : '#ff5a4a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(victory ? 'GRAND CARTOGRAPHER' : 'SHIP LOST', W / 2, 220);
  ctx.fillStyle = TEXT;
  ctx.font = '17px system-ui, sans-serif';
  if (victory) {
    ctx.fillText('All 12 worlds charted. The Vey Reach is yours, cartographer.', W / 2, 268);
  } else {
    ctx.fillText(state.ship.hull <= 0 ? 'Your hull gave out among the stars.' : 'Out of fuel, adrift in the dark.', W / 2, 268);
  }
  const s = state.missions.stats;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Charted ${s.charted}/12 worlds · ${completedCount(state.missions)}/14 missions · ${s.kills} pirates destroyed`, W / 2, 320);
  ctx.fillText(`Credits ${Math.floor(state.ship.credits)} · Sol ${state.sol} · Mined ${Object.values(s.mined).reduce((a, b) => a + b, 0)} units`, W / 2, 348);
  ctx.fillStyle = '#8dff9e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  if (Math.floor(Date.now() / 500) % 2 === 0) ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 420);
}

export function render(state, ctx, time) {
  const cam = state.cam;
  if (state.mode === 'title') { drawTitle(ctx, state); return; }
  // Space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070818');
  bg.addColorStop(1, '#0a0618');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Nebula blobs.
  ctx.fillStyle = 'rgba(90, 60, 160, 0.10)';
  ctx.beginPath(); ctx.ellipse(300, 180, 260, 120, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40, 120, 140, 0.09)';
  ctx.beginPath(); ctx.ellipse(980, 520, 300, 140, -0.3, 0, Math.PI * 2); ctx.fill();
  // Stars with parallax.
  for (const s of state.world.stars) {
    const par = 1 - s.layer * 0.25;
    const sx = s.x * par - cam.x * par + W / 2;
    const sy = s.y * par - cam.y * par + H / 2;
    if (sx < -5 || sx > W + 5 || sy < -5 || sy > H + 5) continue;
    const tw = 0.5 + 0.5 * Math.sin(time / 700 + s.twinkle);
    ctx.fillStyle = `rgba(255,255,255,${0.3 + tw * 0.5})`;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  // Waypoint line.
  if (state.waypoint) {
    const w = state.world.worlds.find((v) => v.id === state.waypoint);
    if (w) {
      ctx.strokeStyle = 'rgba(255, 212, 121, 0.5)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(state.ship.x - cam.x + W / 2, state.ship.y - cam.y + H / 2);
      ctx.lineTo(w.x - cam.x + W / 2, w.y - cam.y + H / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd479';
      const d = Math.hypot(w.x - state.ship.x, w.y - state.ship.y);
      ctx.fillText(`${w.name} — ${Math.floor(d)}u`, (state.ship.x + w.x) / 2 - cam.x + W / 2, (state.ship.y + w.y) / 2 - cam.y + H / 2 - 8);
    }
  }
  for (const w of state.world.worlds) drawWorld(ctx, w, cam, time);
  for (const a of state.world.asteroids) drawAsteroid(ctx, a, cam);
  for (const p of state.pirates) drawPirate(ctx, p, cam);
  // Projectiles.
  for (const pr of state.projectiles) {
    ctx.fillStyle = '#ff8a5a';
    ctx.beginPath();
    ctx.arc(pr.x - cam.x + W / 2, pr.y - cam.y + H / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Particles.
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillRect(pt.x - cam.x + W / 2 - 2, pt.y - cam.y + H / 2 - 2, 4, 4);
    ctx.globalAlpha = 1;
  }
  // Scan beam.
  if (state.scan.target) {
    const w = state.scan.target;
    ctx.strokeStyle = 'rgba(87, 200, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x - cam.x + W / 2, state.ship.y - cam.y + H / 2);
    ctx.lineTo(w.x - cam.x + W / 2, w.y - cam.y + H / 2);
    ctx.stroke();
  }
  drawShip(ctx, state.ship, cam);
  // Storm tint.
  if (state.storm.active > 0) {
    ctx.fillStyle = 'rgba(255, 60, 20, 0.08)';
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(ctx, state);
  if (state.mode === 'trade') drawTrade(ctx, state);
  if (state.mode === 'map') drawMap(ctx, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
  }
  if (state.mode === 'gameover' || state.mode === 'victory') drawEnd(ctx, state, state.mode === 'victory');
}

export const VIEW_W = W;
export const VIEW_H = H;
