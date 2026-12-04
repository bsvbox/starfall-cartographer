// Starfall Cartographer — screenshot staging.
// `?shot=cover|explore|trade|survey&seed=7` builds a fixed, rich mid-game
// state and renders it with the game's own code: the screenshots are real
// renders, never composites. No shot param means a fresh game at the title.

import { WORLDS } from './config.js';
import { logDiscovery, recordChart, recordMine } from './missions.js';

function chartWorld(state, id, sol, clock) {
  const w = state.world.worlds.find((v) => v.id === id);
  if (!w || w.scanned) return;
  w.scanned = true;
  recordChart(state.missions, w);
  logDiscovery(state.missions, sol, clock,
    `Scanned ${w.name}: ${w.resources.map((k) => k).join(' + ')} — ${w.anomaly}`);
}

export function applyShot(state, shot) {
  const S = state;
  if (shot === 'cover') {
    // Ship in orbit of ringed Vey Prime, three worlds charted, hold half full.
    const prime = S.world.worlds.find((w) => w.id === 'vey-prime');
    S.ship.x = prime.x - 260;
    S.ship.y = prime.y + 120;
    S.ship.angle = -0.5;
    S.ship.vx = 24; S.ship.vy = -12;
    S.ship.fuel = 78;
    S.ship.cargo = { helium3: 6, ferrum: 4 };
    S.ship.credits = 186;
    S.sol = 2; S.clock = 64;
    chartWorld(S, 'vey-prime', 1, 12);
    chartWorld(S, 'kestrel', 1, 41);
    chartWorld(S, 'helion-gate', 2, 8);
    logDiscovery(S.missions, 2, 41, 'Mined 6 Helium-3 at Vey Prime');
    logDiscovery(S.missions, 2, 52, 'Pirate scout sighted near Kestrel');
    S.waypoint = 'miras-veil';
    S.mode = 'playing';
  } else if (shot === 'explore') {
    // Mining at Tannhauser Reef inside the asteroid belt, pirate closing in.
    const reef = S.world.worlds.find((w) => w.id === 'tannhauser');
    S.ship.x = reef.x + 180;
    S.ship.y = reef.y - 90;
    S.ship.angle = 2.4;
    S.ship.fuel = 54;
    S.ship.hull = 71;
    S.ship.cargo = { platinum: 7, ferrum: 3 };
    S.ship.credits = 243;
    S.sol = 3; S.clock = 121;
    chartWorld(S, 'tannhauser', 2, 88);
    chartWorld(S, 'kestrel', 2, 30);
    chartWorld(S, 'emberfall', 3, 12);
    logDiscovery(S.missions, 3, 96, 'Mined 7 Platinum at Tannhauser Reef');
    logDiscovery(S.missions, 3, 104, 'Anomaly: wreck of the Long Night');
    logDiscovery(S.missions, 3, 118, 'Pirate closing in — hull 71%');
    S.scan.mining = reef;
    S.scan.target = reef;
    S.scan.progress = 0.9;
    S.pirates.push({
      x: S.ship.x + 320, y: S.ship.y - 180, vx: -30, vy: 18, angle: 2.8,
      hull: 40, state: 'pursue', stateTime: 0, fireCooldown: 1.2, targetAngle: 2.8,
    });
    S.waypoint = 'driftwood';
    S.mode = 'playing';
  } else if (shot === 'trade') {
    // Docked at Helion Gate with the trade panel open and a full hold.
    const gate = S.world.worlds.find((w) => w.id === 'helion-gate');
    S.ship.x = gate.x + 130;
    S.ship.y = gate.y + 40;
    S.ship.angle = 0.2;
    S.ship.fuel = 41;
    S.ship.cargo = { ferrum: 9, helium3: 5, cryo: 4, platinum: 2 };
    S.ship.credits = 312;
    S.ship.upgrades.engine = 1;
    S.sol = 4; S.clock = 37;
    chartWorld(S, 'helion-gate', 1, 5);
    chartWorld(S, 'vey-prime', 1, 33);
    chartWorld(S, 'kestrel', 2, 19);
    chartWorld(S, 'miras-veil', 3, 51);
    chartWorld(S, 'quiet-garden', 4, 11);
    logDiscovery(S.missions, 4, 11, 'Scanned Quiet Garden: bio-rich forests');
    logDiscovery(S.missions, 4, 22, 'Mission done: First Haul (+45 CR)');
    logDiscovery(S.missions, 4, 30, 'Sold 6 Ferrum at Helion Gate');
    S.missions.list[0].done = true;
    S.missions.stats.delivered.ferrum = 6;
    S.tradeWorld = gate;
    S.mode = 'trade';
  } else if (shot === 'survey') {
    // Full system map: nine worlds charted, route drawn to the last three.
    for (const id of ['helion-gate', 'vey-prime', 'kestrel', 'miras-veil', 'tannhauser', 'emberfall', 'quiet-garden', 'driftwood', 'pale-choir']) {
      chartWorld(S, id, 2, 20);
    }
    S.ship.x = -200; S.ship.y = 800;
    S.ship.cargo = { cryo: 5, bio: 3 };
    S.ship.credits = 428;
    S.sol = 5; S.clock = 143;
    logDiscovery(S.missions, 5, 140, 'Charted Pale Choir: cryo lattices');
    S.missions.list[1].done = true;
    S.missions.list[3].done = true;
    S.waypoint = 'hollow-choir';
    S.mode = 'map';
  }
  // Keep the camera on the ship for every shot.
  S.cam.x = S.ship.x;
  S.cam.y = S.ship.y;
}
