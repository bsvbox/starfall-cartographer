// Starfall Cartographer — the system itself: worlds, asteroid belts, pirates
// and the solar storm clock. Builds the whole Vey Reach from a seed.

import { WORLDS, STATION_PRICES, RESOURCES } from './config.js';
import { mulberry32, range, priceOnSol } from './random.js';

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const worlds = WORLDS.map((w) => ({
    ...w,
    scanned: false,
    mined: 0,
    // Each world's daily price table, seeded per world so routes differ.
    prices: Object.fromEntries(
      Object.entries(RESOURCES).map(([key, res]) => {
        const mult = (STATION_PRICES[w.id] && STATION_PRICES[w.id][key]) || 1.0;
        return [key, priceOnSol(seed + w.x, 1, res.basePrice, mult)];
      }),
    ),
  }));

  // Two asteroid belts: a ring around Tannhauser Reef and a scattered field.
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 260 + rng() * 320;
    asteroids.push({
      x: -1700 + Math.cos(angle) * dist,
      y: 500 + Math.sin(angle) * dist,
      r: range(rng, 8, 26),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.4, 0.4),
      points: Array.from({ length: 7 }, () => 0.7 + rng() * 0.6),
    });
  }
  for (let i = 0; i < 24; i++) {
    asteroids.push({
      x: range(rng, -2200, 2200),
      y: range(rng, -2000, 2200),
      r: range(rng, 6, 18),
      vx: range(rng, -4, 4),
      vy: range(rng, -4, 4),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.3, 0.3),
      points: Array.from({ length: 7 }, () => 0.7 + rng() * 0.6),
    });
  }

  // Background stars: three parallax layers, fixed by the seed.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 90 - layer * 20; i++) {
      stars.push({
        x: range(rng, -2600, 2600),
        y: range(rng, -2400, 2400),
        layer,
        size: 0.6 + rng() * (1.4 - layer * 0.3),
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  return { worlds, asteroids, stars, seed };
}

// Re-price every station for a new Sol, from the same seed.
export function rollPrices(world, seed, sol) {
  for (const [key, res] of Object.entries(RESOURCES)) {
    const mult = (STATION_PRICES[world.id] && STATION_PRICES[world.id][key]) || 1.0;
    world.prices[key] = priceOnSol(seed + world.x, sol, res.basePrice, mult);
  }
}

export function makePirate(rng, ship) {
  // Pirates spawn at the system edge, away from the player.
  const angle = rng() * Math.PI * 2;
  const dist = 1900 + rng() * 400;
  return {
    x: ship.x + Math.cos(angle) * dist,
    y: ship.y + Math.sin(angle) * dist,
    vx: 0, vy: 0, angle: 0,
    hull: 40, state: 'patrol', stateTime: 0,
    fireCooldown: 2 + rng() * 2,
    targetAngle: rng() * Math.PI * 2,
  };
}

// Solar storm clock: a storm every 70-110 s, 10 s warning, 20 s of fire.
export function makeStormClock(rng) {
  return { nextIn: 55 + rng() * 30, warning: 0, active: 0, survived: 0 };
}

export function nearestWorld(worlds, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const w of worlds) {
    const d = Math.hypot(w.x - x, w.y - y) - w.radius;
    if (d < bestD) { bestD = d; best = w; }
  }
  return best ? { world: best, gap: bestD } : null;
}
