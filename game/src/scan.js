// Starfall Cartographer — scan, mine and trade.
// Scanning reveals a world and charts it; mining fills the hold; stations
// buy cargo and sell fuel and upgrades. Every discovery lands in the log.

import { RESOURCES, SCAN_TIME, MINE_RATE, FUEL_PRICE } from './config.js';
import { addCargo, cargoCapacity, cargoUsed } from './ship.js';

export function makeScanState() {
  return { target: null, progress: 0, mining: null, mineAcc: 0 };
}

// Start or continue a scan on the nearest world. Returns an event string
// ('scanning', 'charted', null) for the log and the sound.
export function updateScan(state, scan, ship, dt, onCharted) {
  if (!scan.target) return null;
  const world = scan.target;
  scan.progress += dt;
  if (scan.progress >= SCAN_TIME && !world.scanned) {
    world.scanned = true;
    onCharted(world);
    scan.target = null;
    scan.progress = 0;
    return 'charted';
  }
  if (scan.progress >= SCAN_TIME) {
    scan.target = null;
    scan.progress = 0;
    return 'rescanned';
  }
  return 'scanning';
}

// Hold-to-mine: drains the world's primary resource into the hold. The
// scanner's second level also trickles the secondary resource.
export function updateMining(state, scan, ship, dt, onMined) {
  if (!scan.mining) return;
  const world = scan.mining;
  const primary = world.resources[0];
  const secondary = world.resources[1];
  const canSecond = ship.upgrades.scanner >= 1;
  scan.mineAcc += dt;
  const tick = 2; // one unit every 2 seconds
  while (scan.mineAcc >= tick) {
    scan.mineAcc -= tick;
    if (cargoUsed(ship) >= cargoCapacity(ship)) {
      scan.mining = null;
      return;
    }
    const got = addCargo(ship, primary, 1);
    if (got > 0) {
      world.mined += 1;
      ship.fuel = Math.max(0, ship.fuel - 0.4);
      onMined(world, primary, 1);
    }
    if (canSecond && Math.random() < 0.35) {
      const extra = addCargo(ship, secondary, 1);
      if (extra > 0) onMined(world, secondary, 1);
    }
  }
}

// Sell one resource at a station. Returns credits earned.
export function sellCargo(ship, world, resource, amount) {
  const held = ship.cargo[resource] || 0;
  const sell = Math.min(held, amount);
  if (sell <= 0) return 0;
  const price = world.prices[resource] ?? RESOURCES[resource].basePrice;
  ship.cargo[resource] -= sell;
  if (ship.cargo[resource] <= 0) delete ship.cargo[resource];
  const earned = sell * price;
  ship.credits += earned;
  return earned;
}

export function sellAllCargo(ship, world) {
  let earned = 0;
  let units = 0;
  for (const key of Object.keys(ship.cargo)) {
    const held = ship.cargo[key];
    const price = world.prices[key] ?? RESOURCES[key].basePrice;
    earned += held * price;
    units += held;
  }
  ship.cargo = {};
  ship.credits += earned;
  return { earned, units };
}

// Buy fuel: 1 credit buys 2 fuel, up to a full tank.
export function buyFuel(ship, credits) {
  const room = 100 - ship.fuel;
  if (room <= 0 || credits <= 0) return { fuel: 0, spent: 0 };
  const affordable = Math.floor(credits / FUEL_PRICE) * 2;
  const fuel = Math.min(room, affordable);
  const spent = Math.ceil(fuel / 2) * FUEL_PRICE;
  ship.fuel += fuel;
  ship.credits -= spent;
  return { fuel, spent };
}
