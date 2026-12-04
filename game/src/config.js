// Starfall Cartographer — world data: the Vey Reach system.
// Every world, resource, faction and mission is named here; the rest of the
// game reads this file and never hard-codes a world of its own.

export const SYSTEM_NAME = 'Vey Reach';
export const SHIP_NAME = 'SSV Cartographer';
export const SOL_SECONDS = 180; // one in-game day lasts 180 real seconds
export const WORLD_COUNT = 12;
export const RESOURCE_COUNT = 6;
export const MISSION_COUNT = 14;
export const FACTION_COUNT = 3;

export const RESOURCES = {
  ferrum:   { name: 'Ferrum',    unit: 't',  basePrice: 6,  color: '#c98f4e' },
  helium3:  { name: 'Helium-3',  unit: 'can', basePrice: 14, color: '#7fd4ff' },
  cryo:     { name: 'Cryo Crystal', unit: 'shard', basePrice: 22, color: '#b8f1ff' },
  bio:      { name: 'Bio Sample', unit: 'vial', basePrice: 18, color: '#8dff9e' },
  platinum: { name: 'Platinum',  unit: 'ingot', basePrice: 30, color: '#e8e8f0' },
  artifact: { name: 'Artifact',  unit: 'relic', basePrice: 55, color: '#ffb347' },
};

export const FACTIONS = {
  helion:   { name: 'Helion Cartel',  color: '#ffb347', home: 'helion-gate' },
  drifters: { name: 'Free Drifters', color: '#8dff9e', home: 'driftwood' },
  archive:  { name: 'Vey Archive',   color: '#b8a6ff', home: 'archive-spire' },
};

// Worlds: id, name, kind, position in the system, radius, palette, the two
// resources it yields, its anomaly, and which faction claims it.
export const WORLDS = [
  { id: 'helion-gate', name: 'Helion Gate', kind: 'station', x: 0, y: -1500, radius: 90,
    colors: ['#ffb347', '#8a5a1e'], resources: ['ferrum', 'helium3'],
    anomaly: 'Trade beacon: prices here set the system standard.', faction: 'helion' },
  { id: 'vey-prime', name: 'Vey Prime', kind: 'gas-giant', x: 900, y: -800, radius: 190,
    colors: ['#e8a34c', '#c96f2e', '#f2d09a'], resources: ['helium3', 'cryo'],
    anomaly: 'Storm bands hum at 41 Hz. Something answers.', faction: null, rings: true },
  { id: 'kestrel', name: 'Kestrel', kind: 'rocky', x: -1100, y: -600, radius: 110,
    colors: ['#9a6a4a', '#6b4530', '#c98f4e'], resources: ['ferrum', 'platinum'],
    anomaly: 'Singing stones: the ridges vibrate when scanned.', faction: null },
  { id: 'miras-veil', name: "Mira's Veil", kind: 'ice-moon', x: 1500, y: 300, radius: 95,
    colors: ['#b8f1ff', '#7fb8d4', '#e8fbff'], resources: ['cryo', 'helium3'],
    anomaly: 'A frozen ocean. Sonar shows a city grid below the ice.', faction: null },
  { id: 'tannhauser', name: 'Tannhauser Reef', kind: 'asteroid-field', x: -1700, y: 500, radius: 150,
    colors: ['#8a8a9a', '#5a5a6a', '#e8e8f0'], resources: ['platinum', 'ferrum'],
    anomaly: 'Wreck of the freighter Long Night, split in three.', faction: null },
  { id: 'hollow-choir', name: 'The Hollow Choir', kind: 'anomaly-site', x: 400, y: 1400, radius: 120,
    colors: ['#b8a6ff', '#6a4a9a', '#2a1a4a'], resources: ['artifact', 'cryo'],
    anomaly: 'A derelict ring that broadcasts a choir of dead voices.', faction: 'archive' },
  { id: 'driftwood', name: 'Driftwood Station', kind: 'station', x: -600, y: 1300, radius: 85,
    colors: ['#8dff9e', '#2e6b3a'], resources: ['bio', 'ferrum'],
    anomaly: 'A station built from salvaged hulls, held by drifters.', faction: 'drifters' },
  { id: 'emberfall', name: 'Emberfall', kind: 'volcanic', x: 1900, y: -1300, radius: 130,
    colors: ['#ff5a2e', '#8a1e00', '#ffb347'], resources: ['platinum', 'cryo'],
    anomaly: 'Lava rivers spell old survey marks in the ash.', faction: null },
  { id: 'quiet-garden', name: 'Quiet Garden', kind: 'garden', x: -1900, y: -1400, radius: 140,
    colors: ['#8dff9e', '#2e8a4a', '#4ac98f'], resources: ['bio', 'cryo'],
    anomaly: 'Bioluminescent forests. The spores glow when touched.', faction: null },
  { id: 'rust-choir', name: 'Rust Choir', kind: 'dead-world', x: 300, y: 1900, radius: 115,
    colors: ['#9a4a3a', '#5a2a20', '#c98f6a'], resources: ['ferrum', 'artifact'],
    anomaly: 'A dead colony. Its beacons still blink in sequence.', faction: null },
  { id: 'pale-choir', name: 'Pale Choir', kind: 'frozen', x: -1400, y: 1700, radius: 125,
    colors: ['#d4e8ff', '#8aa8c8', '#ffffff'], resources: ['cryo', 'platinum'],
    anomaly: 'Cryo crystals grow in perfect, impossible lattices.', faction: null },
  { id: 'archive-spire', name: 'Archive Spire', kind: 'station', x: 1200, y: 1700, radius: 80,
    colors: ['#b8a6ff', '#4a3a8a'], resources: ['artifact', 'bio'],
    anomaly: 'The Archive keeps every chart the Reach ever made.', faction: 'archive' },
];

// Station price multipliers per resource: each station pays a premium for
// some goods and a discount for others, so routes are a decision.
export const STATION_PRICES = {
  'helion-gate':   { ferrum: 1.10, helium3: 1.25, cryo: 0.90, bio: 0.85, platinum: 1.00, artifact: 1.15 },
  'driftwood':     { ferrum: 0.95, helium3: 0.90, cryo: 1.05, bio: 1.30, platinum: 0.95, artifact: 1.00 },
  'archive-spire': { ferrum: 0.85, helium3: 1.00, cryo: 1.20, bio: 1.10, platinum: 1.05, artifact: 1.40 },
};

export const UPGRADES = {
  engine:  { name: 'Engine',  levels: [ { cost: 60, thrust: 1.35 }, { cost: 140, thrust: 1.75 } ] },
  shield:  { name: 'Shield',  levels: [ { cost: 70, storm: true }, { cost: 150, storm: true, armor: 0.5 } ] },
  cargo:   { name: 'Cargo Hold', levels: [ { cost: 55, capacity: 40 }, { cost: 130, capacity: 80 } ] },
  scanner: { name: 'Scanner', levels: [ { cost: 50, range: 1.6, second: true }, { cost: 120, range: 2.2, second: true } ] },
};

export const BASE_CARGO = 20;
export const BASE_FUEL = 100;
export const BASE_HULL = 100;
export const FUEL_PRICE = 1; // 1 credit buys 2 fuel
export const SCAN_TIME = 1.5;
export const MINE_RATE = 0.5; // units per second of the primary resource

// The 14 missions, in three faction chains. Each mission's `goal` is checked
// on game events; `reward` pays in credits and faction reputation.
export const MISSIONS = [
  { id: 'h1', faction: 'helion', name: 'First Haul', text: 'Deliver 6 Ferrum to Helion Gate.',
    goal: { type: 'deliver', resource: 'ferrum', amount: 6, station: 'helion-gate' }, reward: 45, rep: 10 },
  { id: 'h2', faction: 'helion', name: 'Three Worlds', text: 'Chart any 3 worlds.',
    goal: { type: 'chart', amount: 3 }, reward: 60, rep: 10 },
  { id: 'h3', faction: 'helion', name: 'Helium Run', text: 'Deliver 5 Helium-3 to Helion Gate.',
    goal: { type: 'deliver', resource: 'helium3', amount: 5, station: 'helion-gate' }, reward: 80, rep: 15 },
  { id: 'h4', faction: 'helion', name: 'Platinum Standard', text: 'Sell 4 Platinum anywhere.',
    goal: { type: 'sell', resource: 'platinum', amount: 4 }, reward: 100, rep: 15 },
  { id: 'h5', faction: 'helion', name: 'Cartel Ledger', text: 'Reach 400 credits in one Sol.',
    goal: { type: 'credits', amount: 400 }, reward: 120, rep: 20 },
  { id: 'd1', faction: 'drifters', name: 'Garden Run', text: 'Deliver 4 Bio Samples to Driftwood.',
    goal: { type: 'deliver', resource: 'bio', amount: 4, station: 'driftwood' }, reward: 50, rep: 10 },
  { id: 'd2', faction: 'drifters', name: 'Pirate Bounty', text: 'Destroy 2 pirate ships.',
    goal: { type: 'kill', amount: 2 }, reward: 90, rep: 15 },
  { id: 'd3', faction: 'drifters', name: 'Reef Salvage', text: 'Mine 8 Platinum at Tannhauser Reef.',
    goal: { type: 'mine', resource: 'platinum', amount: 8, world: 'tannhauser' }, reward: 85, rep: 15 },
  { id: 'd4', faction: 'drifters', name: 'Six Worlds', text: 'Chart any 6 worlds.',
    goal: { type: 'chart', amount: 6 }, reward: 75, rep: 10 },
  { id: 'd5', faction: 'drifters', name: 'Storm Rider', text: 'Survive a solar storm without a shield.',
    goal: { type: 'storm', amount: 1 }, reward: 110, rep: 20 },
  { id: 'a1', faction: 'archive', name: 'The Choir Calls', text: 'Scan The Hollow Choir.',
    goal: { type: 'scan', world: 'hollow-choir' }, reward: 70, rep: 10 },
  { id: 'a2', faction: 'archive', name: 'First Relic', text: 'Mine 2 Artifacts anywhere.',
    goal: { type: 'mine', resource: 'artifact', amount: 2 }, reward: 120, rep: 15 },
  { id: 'a3', faction: 'archive', name: 'Nine Worlds', text: 'Chart any 9 worlds.',
    goal: { type: 'chart', amount: 9 }, reward: 100, rep: 15 },
  { id: 'a4', faction: 'archive', name: 'Grand Survey', text: 'Chart all 12 worlds of Vey Reach.',
    goal: { type: 'chart', amount: 12 }, reward: 200, rep: 25 },
];
