// Starfall Cartographer — the game loop and state machine.
// Title, playing, trade, map, paused, game over, victory. One fixed update
// step drives physics, pirates, storms, scanning, mining and missions.

import { SOL_SECONDS, WORLDS, RESOURCES } from './config.js';
import { buildWorld, rollPrices, makePirate, makeStormClock, nearestWorld } from './world.js';
import { mulberry32 } from './random.js';
import { makeShip, stepShip, damageShip, cargoCapacity, cargoUsed, buyUpgrade } from './ship.js';
import { makeInput, bindInput, consumePress, consumeClick } from './input.js';
import { makeScanState, updateScan, updateMining, sellCargo, sellAllCargo, buyFuel } from './scan.js';
import {
  makeMissionState, logDiscovery, solClock, checkMissions,
  recordChart, recordMine, recordSell, recordDeliver, completedCount,
} from './missions.js';
import { render, tradeButtons, VIEW_W, VIEW_H } from './render.js';
import {
  makeAudio, playScan, playCharted, playMine, playCoin, playHit, playAlarm,
  playMission, setThrustHum,
} from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const rng = mulberry32(seed);
  const world = buildWorld(seed);
  return {
    mode: 'title',
    seed,
    sol: 1,
    clock: 0,
    ship: makeShip(),
    world,
    scan: makeScanState(),
    missions: makeMissionState(),
    pirates: [],
    projectiles: [],
    particles: [],
    storm: makeStormClock(rng),
    cam: { x: 0, y: -1250, zoom: 1 },
    waypoint: null,
    prompt: '',
    tradeWorld: null,
    pirateTimer: 60,
    adriftTimer: 0,
    rng,
    time: 0,
    shot: null,
  };
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');
const state = newGame(seed);
state.shot = shot;
const input = makeInput();
const audio = makeAudio();
bindInput(input, canvas);
if (shot) applyShot(state, shot);

function addParticles(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * (speed || 60);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, maxLife: 1, color,
    });
  }
}

function completeMissions(event) {
  const done = checkMissions(state.missions, event, state.ship);
  for (const m of done) {
    logDiscovery(state.missions, state.sol, state.clock, `Mission done: ${m.name} (+${m.reward} CR)`);
    playMission(audio);
  }
  if (completedCount(state.missions) >= 14 && state.mode === 'playing') {
    state.mode = 'victory';
  }
}

function onCharted(world) {
  recordChart(state.missions, world);
  logDiscovery(state.missions, state.sol, state.clock,
    `Scanned ${world.name}: ${world.resources.join(' + ')} — ${world.anomaly}`);
  playCharted(audio);
  completeMissions({ type: 'chart' });
  completeMissions({ type: 'scan', world: world.id });
}

function onMined(world, resource, amount) {
  recordMine(state.missions, resource, amount);
  addParticles(state.ship.x, state.ship.y, '#ffd479', 2, 40);
  playMine(audio);
  completeMissions({ type: 'mine', resource, world: world.id });
}

function stepPirates(dt) {
  const ship = state.ship;
  // Spawn a new pirate now and then, at most three at once.
  state.pirateTimer -= dt;
  if (state.pirateTimer <= 0 && state.pirates.length < 3) {
    state.pirates.push(makePirate(state.rng, ship));
    state.pirateTimer = 70 + state.rng() * 30;
    logDiscovery(state.missions, state.sol, state.clock, 'Pirate signature detected at the system edge');
  }
  for (const p of state.pirates) {
    p.stateTime += dt;
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const dist = Math.hypot(dx, dy);
    const cargo = cargoUsed(ship);
    if (p.hull < 12 && p.state !== 'flee') {
      p.state = 'flee';
      p.stateTime = 0;
      logDiscovery(state.missions, state.sol, state.clock, 'Pirate breaking off — hull critical');
    } else if (p.state === 'patrol' && dist < 550 && cargo > 0) {
      p.state = 'pursue';
      p.stateTime = 0;
    } else if (p.state === 'pursue' && dist < 300) {
      p.state = 'attack';
      p.stateTime = 0;
    } else if (p.state === 'attack' && (dist > 420 || cargo === 0)) {
      p.state = 'pursue';
      p.stateTime = 0;
    }
    let ax = 0, ay = 0;
    if (p.state === 'patrol') {
      if (p.stateTime > 4) { p.targetAngle = state.rng() * Math.PI * 2; p.stateTime = 0; }
      ax = Math.cos(p.targetAngle) * 20;
      ay = Math.sin(p.targetAngle) * 20;
    } else if (p.state === 'pursue') {
      ax = (dx / dist) * 90;
      ay = (dy / dist) * 90;
    } else if (p.state === 'attack') {
      const want = 220;
      const radial = (dist - want) / want;
      ax = (dx / dist) * radial * 80 - (dy / dist) * 30;
      ay = (dy / dist) * radial * 80 + (dx / dist) * 30;
      p.fireCooldown -= dt;
      if (p.fireCooldown <= 0 && dist < 420) {
        p.fireCooldown = 2.2;
        const speed = 280;
        state.projectiles.push({
          x: p.x, y: p.y,
          vx: (dx / dist) * speed, vy: (dy / dist) * speed,
          life: 3,
        });
        playAlarm(audio);
      }
    } else if (p.state === 'flee') {
      ax = (-dx / dist) * 120;
      ay = (-dy / dist) * 120;
    }
    p.vx += ax * dt;
    p.vy += ay * dt;
    p.vx *= Math.pow(0.99, dt * 60);
    p.vy *= Math.pow(0.99, dt * 60);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle = Math.atan2(p.vy, p.vx);
  }
  // Despawn pirates that fled far away.
  state.pirates = state.pirates.filter((p) => {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    return !(p.state === 'flee' && d > 2400);
  });
}

function stepProjectiles(dt) {
  const ship = state.ship;
  for (const pr of state.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    const d = Math.hypot(pr.x - ship.x, pr.y - ship.y);
    if (d < 16) {
      pr.life = 0;
      const dmg = damageShip(ship, 6);
      addParticles(ship.x, ship.y, '#ff5a4a', 8, 80);
      playHit(audio);
      logDiscovery(state.missions, state.sol, state.clock, `Pirate hit — hull -${Math.round(dmg)}`);
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.life > 0);
}

function stepStorm(dt) {
  const storm = state.storm;
  if (storm.active > 0) {
    storm.active -= dt;
    if (!state.ship.upgrades.shield) {
      state.ship.hull = Math.max(0, state.ship.hull - 2 * dt);
    }
    if (storm.active <= 0) {
      state.missions.stats.stormsSurvived += 1;
      if (!state.ship.upgrades.shield) {
        logDiscovery(state.missions, state.sol, state.clock, 'Survived a solar storm unshielded');
        completeMissions({ type: 'storm' });
      } else {
        logDiscovery(state.missions, state.sol, state.clock, 'Solar storm passed — shields held');
      }
      storm.nextIn = 70 + state.rng() * 40;
    }
    return;
  }
  if (storm.warning > 0) {
    storm.warning -= dt;
    if (storm.warning <= 0) {
      storm.active = 20;
      playAlarm(audio);
      logDiscovery(state.missions, state.sol, state.clock, 'SOLAR STORM — take cover or ride it out');
    }
    return;
  }
  storm.nextIn -= dt;
  if (storm.nextIn <= 0) {
    storm.warning = 10;
    playAlarm(audio);
  }
}

function stepAsteroids(dt) {
  const ship = state.ship;
  for (const a of state.world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + 12) {
      const now = state.time;
      if (!a.lastHit || now - a.lastHit > 1) {
        a.lastHit = now;
        const dmg = damageShip(ship, 8);
        // Bounce the ship off the rock.
        const nx = (ship.x - a.x) / d;
        const ny = (ship.y - a.y) / d;
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        ship.x = a.x + nx * (a.r + 14);
        ship.y = a.y + ny * (a.r + 14);
        addParticles(ship.x, ship.y, '#ff8a5a', 10, 100);
        playHit(audio);
        logDiscovery(state.missions, state.sol, state.clock, `Asteroid strike — hull -${Math.round(dmg)}`);
      }
    }
  }
}

function nearestInteractable() {
  return nearestWorld(state.world.worlds, state.ship.x, state.ship.y, 170);
}

function update(dt) {
  const ship = state.ship;
  state.time += dt;
  state.clock += dt;
  if (state.clock >= SOL_SECONDS) {
    state.clock = 0;
    state.sol += 1;
    for (const w of state.world.worlds) {
      if (w.kind === 'station') rollPrices(w, state.seed, state.sol);
    }
    logDiscovery(state.missions, state.sol, 0, `Sol ${state.sol} begins — station prices shifted`);
  }

  stepShip(ship, input.keys, dt);
  setThrustHum(audio, ship.thrusting);
  for (const a of state.world.asteroids) { a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt; }
  stepPirates(dt);
  stepProjectiles(dt);
  stepStorm(dt);
  stepAsteroids(dt);

  // Particles.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  // Scan and mine while E is held near a world.
  const near = nearestInteractable();
  const holdingE = !!input.eHeld;
  if (near && holdingE && near.gap < 170) {
    const world = near.world;
    if (!world.scanned) {
      if (state.scan.target !== world) { state.scan.target = world; state.scan.progress = 0; }
      const result = updateScan(state, state.scan, ship, dt, onCharted);
      if (result === 'charted') playScan(audio);
      else if (result === 'scanning' && state.scan.progress < 0.1) playScan(audio);
    } else {
      state.scan.target = null;
      state.scan.mining = world;
      updateMining(state, state.scan, ship, dt, onMined);
    }
  } else if (!state.shot) {
    // A staged screenshot keeps its scan ring and beam on screen.
    state.scan.target = null;
    state.scan.mining = null;
    state.scan.mineAcc = 0;
  }

  // Camera follows the ship.
  state.cam.x += (ship.x - state.cam.x) * Math.min(1, dt * 4);
  state.cam.y += (ship.y - state.cam.y) * Math.min(1, dt * 4);

  // Context prompt.
  if (near) {
    const w = near.world;
    if (w.kind === 'station' && near.gap < 150) state.prompt = `F — Dock at ${w.name}`;
    else if (!w.scanned) state.prompt = `Hold E — Scan ${w.name}`;
    else state.prompt = `Hold E — Mine ${w.name} (${RESOURCES[w.resources[0]].name})`;
  } else if (state.waypoint) {
    const w = state.world.worlds.find((v) => v.id === state.waypoint);
    state.prompt = w ? `Waypoint: ${w.name} — ${Math.floor(Math.hypot(w.x - ship.x, w.y - ship.y))}u` : '';
  } else {
    state.prompt = 'WASD fly · E scan and mine · F dock · M map';
  }

  // End conditions.
  if (ship.hull <= 0) {
    state.mode = 'gameover';
    setThrustHum(audio, false);
  } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 10) {
    state.adriftTimer += dt;
    if (state.adriftTimer > 4) state.mode = 'gameover';
  } else {
    state.adriftTimer = 0;
  }
}

function handleClick(click) {
  if (state.mode === 'trade') {
    const boxes = tradeButtons();
    for (const b of boxes) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        if (b.id === 'refuel') {
          const bought = buyFuel(state.ship, state.ship.credits);
          if (bought.fuel > 0) {
            logDiscovery(state.missions, state.sol, state.clock, `Refuelled +${bought.fuel} fuel for ${bought.spent} CR`);
            playCoin(audio);
          }
        } else if (b.id.startsWith('sell:')) {
          const resource = b.id.slice(5);
          const held = state.ship.cargo[resource] || 0;
          if (held > 0) {
            const earned = sellCargo(state.ship, state.tradeWorld, resource, held);
            recordSell(state.missions, resource, held);
            recordDeliver(state.missions, resource, held);
            logDiscovery(state.missions, state.sol, state.clock, `Sold ${held} ${resource} at ${state.tradeWorld.name} (+${earned} CR)`);
            playCoin(audio);
            completeMissions({ type: 'sell', resource });
            completeMissions({ type: 'deliver', resource, station: state.tradeWorld.id });
            completeMissions({ type: 'credits' });
          }
        } else if (b.id.startsWith('buy:')) {
          const key = b.id.slice(4);
          if (buyUpgrade(state.ship, key)) {
            logDiscovery(state.missions, state.sol, state.clock, `Upgraded ${key} to Mk${state.ship.upgrades[key] + 1}`);
            playCoin(audio);
          }
        }
        return;
      }
    }
    return;
  }
  if (state.mode === 'map') {
    const scale = 0.13;
    const cx = VIEW_W / 2, cy = 400;
    for (const w of state.world.worlds) {
      const sx = cx + w.x * scale;
      const sy = cy + w.y * scale;
      if (Math.hypot(click.x - sx, click.y - sy) < Math.max(12, w.radius * scale * 1.4) + 6) {
        state.waypoint = w.id;
        logDiscovery(state.missions, state.sol, state.clock, `Waypoint set: ${w.name}`);
        return;
      }
    }
    return;
  }
  if (state.mode === 'playing') {
    // Click a world to set a waypoint.
    for (const w of state.world.worlds) {
      const sx = w.x - state.cam.x + VIEW_W / 2;
      const sy = w.y - state.cam.y + VIEW_H / 2;
      if (Math.hypot(click.x - sx, click.y - sy) < w.radius + 12) {
        state.waypoint = w.id;
        logDiscovery(state.missions, state.sol, state.clock, `Waypoint set: ${w.name}`);
        return;
      }
    }
    // Click empty space clears the waypoint.
    state.waypoint = null;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;

  if (state.mode === 'title') {
    if (consumePress(input, 'Enter') || consumePress(input, 'NumpadEnter')) {
      state.mode = 'playing';
      logDiscovery(state.missions, 1, 0, `Launched from Helion Gate — chart ${WORLDS.length} worlds`);
    }
  } else if (state.mode === 'playing') {
    if (consumePress(input, 'KeyP')) { state.mode = 'paused'; }
    else if (consumePress(input, 'KeyM')) { state.mode = 'map'; }
    else if (consumePress(input, 'KeyN')) { audio.enabled = !audio.enabled; }
    else if (consumePress(input, 'KeyF')) {
      const near = nearestInteractable();
      if (near && near.world.kind === 'station' && near.gap < 150) {
        state.mode = 'trade';
        state.tradeWorld = near.world;
        playCoin(audio);
      }
    }
    const click = consumeClick(input);
    if (click) handleClick(click);
    update(dt);
  } else if (state.mode === 'trade') {
    if (consumePress(input, 'KeyF') || consumePress(input, 'Escape')) {
      state.mode = 'playing';
      state.tradeWorld = null;
    }
    const click = consumeClick(input);
    if (click) handleClick(click);
    // Trade freezes the ship, but the clock still runs.
    state.clock += dt;
    if (state.clock >= SOL_SECONDS) {
      state.clock = 0;
      state.sol += 1;
      for (const w of state.world.worlds) if (w.kind === 'station') rollPrices(w, state.seed, state.sol);
    }
  } else if (state.mode === 'map') {
    if (consumePress(input, 'KeyM') || consumePress(input, 'Escape')) state.mode = 'playing';
    const click = consumeClick(input);
    if (click) handleClick(click);
  } else if (state.mode === 'paused') {
    if (consumePress(input, 'KeyP')) state.mode = 'playing';
  } else if (state.mode === 'gameover' || state.mode === 'victory') {
    if (consumePress(input, 'KeyR')) {
      const fresh = newGame(state.seed);
      Object.assign(state, fresh);
      state.shot = shot;
      if (shot) applyShot(state, shot);
    }
  }

  render(state, ctx, now);
  requestAnimationFrame(frame);
}

// Track E as a held key (keyup is not in the input module's key map).
window.addEventListener('keyup', (event) => {
  if (event.code === 'KeyE') input.eHeld = false;
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyE' && !event.repeat) input.eHeld = true;
});

requestAnimationFrame(frame);
