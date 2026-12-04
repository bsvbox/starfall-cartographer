// Starfall Cartographer — the mission chains and the discovery log.
// Missions advance on game events (chart, mine, deliver, sell, kill, storm);
// the log records every scan, trade and discovery with its Sol timestamp.

import { MISSIONS, FACTIONS } from './config.js';

export function makeMissionState() {
  return {
    list: MISSIONS.map((m) => ({ ...m, progress: 0, done: false, active: true })),
    log: [], // { sol, clock, text }
    stats: { charted: 0, mined: {}, sold: {}, delivered: {}, kills: 0, stormsSurvived: 0 },
  };
}

export function logDiscovery(missions, sol, clock, text) {
  missions.log.unshift({ sol, clock: Math.floor(clock), text });
  if (missions.log.length > 40) missions.log.length = 40;
}

export function solClock(clock) {
  const minutes = Math.floor(clock / 60);
  const seconds = Math.floor(clock % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// Check every mission against one event. Returns the missions completed by it.
export function checkMissions(missions, event, ship) {
  const completed = [];
  for (const m of missions.list) {
    if (m.done) continue;
    const g = m.goal;
    let hit = false;
    if (event.type === 'chart' && g.type === 'chart') {
      hit = missions.stats.charted >= g.amount;
    } else if (event.type === 'mine' && g.type === 'mine' && g.resource === event.resource) {
      if (!g.world || g.world === event.world) hit = (missions.stats.mined[event.resource] || 0) >= g.amount;
    } else if (event.type === 'deliver' && g.type === 'deliver' && g.resource === event.resource && g.station === event.station) {
      hit = (missions.stats.delivered[event.resource] || 0) >= g.amount;
    } else if (event.type === 'sell' && g.type === 'sell' && g.resource === event.resource) {
      hit = (missions.stats.sold[event.resource] || 0) >= g.amount;
    } else if (event.type === 'kill' && g.type === 'kill') {
      hit = missions.stats.kills >= g.amount;
    } else if (event.type === 'storm' && g.type === 'storm') {
      hit = missions.stats.stormsSurvived >= g.amount;
    } else if (event.type === 'credits' && g.type === 'credits') {
      hit = ship.credits >= g.amount;
    } else if (event.type === 'scan' && g.type === 'scan' && g.world === event.world) {
      hit = true;
    }
    if (hit) {
      m.done = true;
      ship.credits += m.reward;
      ship.reputation[m.faction] += m.rep;
      completed.push(m);
    }
  }
  return completed;
}

export function recordChart(missions, world) {
  missions.stats.charted += 1;
}

export function recordMine(missions, resource, amount) {
  missions.stats.mined[resource] = (missions.stats.mined[resource] || 0) + amount;
}

export function recordSell(missions, resource, amount) {
  missions.stats.sold[resource] = (missions.stats.sold[resource] || 0) + amount;
}

export function recordDeliver(missions, resource, amount) {
  missions.stats.delivered[resource] = (missions.stats.delivered[resource] || 0) + amount;
}

export function activeMissions(missions) {
  return missions.list.filter((m) => !m.done);
}

export function completedCount(missions) {
  return missions.list.filter((m) => m.done).length;
}

export function factionName(id) {
  return FACTIONS[id].name;
}

export function factionColor(id) {
  return FACTIONS[id].color;
}
