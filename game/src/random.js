// Starfall Cartographer — seeded randomness.
// One small generator (mulberry32) drives world layout, prices, storms and
// pirate spawns, so the same seed always builds the same Vey Reach.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable daily price drift: each resource's price on a Sol is its base
// price times a station multiplier times a slow seeded wobble.
export function priceOnSol(seed, sol, resource, stationMultiplier) {
  const rng = mulberry32(seed * 1000 + sol * 31 + resource.length * 7);
  const wobble = 0.85 + rng() * 0.3;
  return Math.max(1, Math.round(resource * stationMultiplier * wobble));
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
