// Starfall Cartographer — the ship: thrust, drift, fuel, hull, cargo and the
// four upgrade lines. Physics is plain Newtonian drift on purpose: a route
// is a decision because stopping costs fuel.

import { BASE_CARGO, BASE_FUEL, BASE_HULL, UPGRADES } from './config.js';

export function makeShip() {
  return {
    x: 0, y: -1250, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: BASE_FUEL, hull: BASE_HULL,
    cargo: {}, // resource key -> units
    credits: 40,
    upgrades: { engine: 0, shield: 0, cargo: 0, scanner: 0 },
    reputation: { helion: 0, drifters: 0, archive: 0 },
    thrusting: false,
    flame: 0,
  };
}

export function cargoCapacity(ship) {
  const level = ship.upgrades.cargo;
  if (level === 0) return BASE_CARGO;
  return UPGRADES.cargo.levels[level - 1].capacity;
}

export function cargoUsed(ship) {
  return Object.values(ship.cargo).reduce((a, b) => a + b, 0);
}

export function thrustPower(ship) {
  const level = ship.upgrades.engine;
  if (level === 0) return 1;
  return UPGRADES.engine.levels[level - 1].thrust;
}

export function scanRange(ship) {
  const level = ship.upgrades.scanner;
  if (level === 0) return 1;
  return UPGRADES.scanner.levels[level - 1].range;
}

export function hasStormShield(ship) {
  return ship.upgrades.shield >= 1;
}

export function armorFactor(ship) {
  return ship.upgrades.shield >= 2 ? 0.5 : 1;
}

// One physics step. `keys` holds the held keys; returns fuel burned.
export function stepShip(ship, keys, dt) {
  let burned = 0;
  const turn = 3.4 * dt;
  if (keys.left) ship.angle -= turn;
  if (keys.right) ship.angle += turn;
  ship.thrusting = false;
  if (keys.thrust && ship.fuel > 0) {
    const power = 70 * thrustPower(ship);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - 1.4 * dt);
    burned = 1.4 * dt;
    ship.thrusting = true;
    ship.flame = 1;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }
  if (keys.brake) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
    ship.fuel = Math.max(0, ship.fuel - 0.7 * dt);
    burned += 0.7 * dt;
  }
  // Gentle drag, then a soft speed cap so the ship never outruns the camera.
  ship.vx *= Math.pow(0.995, dt * 60);
  ship.vy *= Math.pow(0.995, dt * 60);
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 340 * thrustPower(ship);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The system edge pushes back: a soft wall at 2600 units.
  const dist = Math.hypot(ship.x, ship.y);
  if (dist > 2600) {
    ship.x *= 2600 / dist;
    ship.y *= 2600 / dist;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
  return burned;
}

export function damageShip(ship, amount) {
  const real = amount * armorFactor(ship);
  ship.hull = Math.max(0, ship.hull - real);
  return real;
}

export function addCargo(ship, resource, amount) {
  const free = cargoCapacity(ship) - cargoUsed(ship);
  const take = Math.min(free, amount);
  if (take > 0) ship.cargo[resource] = (ship.cargo[resource] || 0) + take;
  return take;
}

export function upgradeCost(ship, key) {
  const level = ship.upgrades[key];
  const levels = UPGRADES[key].levels;
  if (level >= levels.length) return null;
  return levels[level].cost;
}

export function buyUpgrade(ship, key) {
  const cost = upgradeCost(ship, key);
  if (cost === null || ship.credits < cost) return false;
  ship.credits -= cost;
  ship.upgrades[key] += 1;
  return true;
}
