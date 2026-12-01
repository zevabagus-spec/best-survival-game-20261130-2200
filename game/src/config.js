// Ashenvale — every balance number in one place. The rest of the game reads
// its tuning from here, so the feel of a day, a night, or a wolf pack can be
// changed without hunting through the systems that use the numbers.

export const WORLD = {
  width: 2600,
  height: 1900,
  // Ground is drawn in tiles of this size; the checker of two greens plus the
  // per-tile shade from the world seed is what gives the vale its texture.
  tile: 52,
};

export const DAY = {
  // Seconds of real play in one full day. Long enough to cross the vale and
  // gather, short enough that dusk is always on your mind.
  lengthSeconds: 160,
  dawnEnd: 0.12,     // daylight ramps up until this fraction of the day
  duskStart: 0.60,   // ... and starts to fall here
  nightStart: 0.72,  // wolves and wraiths hunt from here
  nightEnd: 0.97,    // ... until here, when dawn breaks
  nightDarkness: 0.86,
  daysToWin: 5,      // survive this many dawns to win
};

export const KEEPER = {
  radius: 16,
  walkSpeed: 176,
  rainSpeed: 148,        // soaked clothes are heavy
  sprintBonus: 62,       // shift, while stamina lasts
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  hungerDrainDay: 0.5,
  hungerDrainNight: 0.9, // the cold burns calories
  warmthDrainNight: 1.15,
  warmthDrainRain: 0.8,  // on top of the night drain while it rains
  warmthGainNearFire: 6.5,
  staminaDrainSprint: 16,
  staminaRegen: 11,
  healthDrainStarving: 2.4,
  healthDrainFreezing: 1.9,
  warmthRadius: 185,     // how close a fire must be to warm you
  gatherRange: 68,
  gatherSeconds: 0.85,
  attackDamage: 34,
  attackRange: 62,
  attackArc: 2.0,
  attackCooldown: 0.42,
  attackStamina: 9,
};

// What grows and lies in the vale, and what the keeper takes from it.
export const NODES = {
  pine:     { count: 32, yield: 3, resource: 'wood',     regrowSeconds: 95,  hits: 3, label: 'Pine' },
  flint:    { count: 16, yield: 2, resource: 'stone',    regrowSeconds: 130, hits: 3, label: 'Flint rock' },
  berry:    { count: 13, yield: 2, resource: 'berry',    regrowSeconds: 55,  hits: 2, label: 'Emberberry bush' },
  mushroom: { count: 12, yield: 2, resource: 'mushroom', regrowSeconds: 80,  hits: 1, label: 'Chanterelle patch' },
};

// Every recipe spends one resource to answer a danger: wood answers the cold,
// stone answers teeth, food answers the belly. `needsFire` recipes only work
// beside a campfire — the fire is a tool, not just a light.
export const RECIPES = {
  campfire: {
    name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, build: 'campfire', needsFire: false,
    blurb: 'Warmth and light. Wolves and wraiths will not cross its glow.',
  },
  torch: {
    name: 'Torch', key: '2', cost: { wood: 2 }, build: 'torch', needsFire: false,
    blurb: 'A carried light. Small, but the dark steps back wherever you walk.',
  },
  palisade: {
    name: 'Palisade', key: '3', cost: { wood: 6 }, build: 'palisade', needsFire: false,
    blurb: 'A stout wall segment. Teeth must chew through it before they reach you.',
  },
  snare: {
    name: 'Snare trap', key: '4', cost: { wood: 4, stone: 2 }, build: 'snare', needsFire: false,
    blurb: 'A loop of green wood and cord. The first wolf to step in is held and hurt.',
  },
  stew: {
    name: 'Ember stew', key: '5', cost: { berry: 2, mushroom: 1, wood: 1 }, build: null, needsFire: true,
    blurb: 'Cooked at a fire: fills the belly and mends scrapes. Raw mushrooms only bite back.',
  },
  roast: {
    name: 'Roast meat', key: '6', cost: { meat: 1, wood: 1 }, build: null, needsFire: true,
    blurb: 'Wolf or boar, roasted on the coals. The deepest hunger answer there is.',
  },
  bandage: {
    name: 'Poultice', key: '7', cost: { mushroom: 2 }, build: null, needsFire: false,
    blurb: 'Crushed chanterelle on a wound. Slow healing, anywhere, no fire needed.',
  },
};

// The three dangers of the vale, told apart at a glance: the grey wolf runs
// low and fast, the ash boar is broad and russet and charges in a line, the
// hollow wraith is pale, tall, and drifts — and it fears light most of all.
export const CREATURES = {
  wolf: {
    radius: 15, daySpeed: 52, nightSpeed: 138, health: 70, damage: 12,
    attackRange: 36, attackCooldown: 1.1, fireAvoidRadius: 165, smellRange: 560,
    meat: 1, scoreName: 'Ember wolf',
  },
  boar: {
    radius: 19, grazeSpeed: 34, chargeSpeed: 215, health: 95, damage: 16,
    attackRange: 40, attackCooldown: 1.4, fireAvoidRadius: 90, smellRange: 150,
    meat: 2, scoreName: 'Ash boar',
  },
  wraith: {
    radius: 17, driftSpeed: 96, health: 55, damage: 18,
    attackRange: 42, attackCooldown: 1.3, fireAvoidRadius: 235, smellRange: 700,
    meat: 0, scoreName: 'Hollow wraith',
  },
};

export const NIGHTS = {
  // Wolves on night N: base + perNight * (N-1), capped. Wraiths join from
  // night 3 — the vale gets worse the longer you keep the hearth.
  wolfBase: 2, wolfPerNight: 1, wolfMax: 8,
  wraithFromNight: 3, wraithMax: 3,
  boarsInVale: 3,
};

export const WEATHER = {
  rainChancePerDay: 0.6,
  rainSeconds: 38,
  stormChance: 0.35,        // of rain fronts, the share that bring lightning
  fireLightRainFactor: 0.55,
  lightningEveryMin: 4.5,   // seconds between strikes in a storm, roughly
  lightningEveryVar: 3.5,
};

export const HUD = {
  // The pack along the bottom of the screen, in draw order.
  slots: ['wood', 'stone', 'berry', 'mushroom', 'meat'],
  slotLabels: {
    wood: 'Pinewood', stone: 'Flintstone', berry: 'Emberberry',
    mushroom: 'Chanterelle', meat: 'Meat',
  },
  slotKeys: { berry: '1', mushroom: '2', meat: '3' },
};

// The vale's palette. The HUD is painted from the same bark, ember and bone
// tones as the world, so the interface reads as part of the place.
export const PALETTE = {
  grassA: '#5f7f42', grassB: '#57753c', grassNight: '#26382a',
  dirt: '#7b5c37', ash: '#9a8f7d',
  pine: '#2f6136', pineDark: '#22492a', pineTrunk: '#5d4126',
  stone: '#8f8f96', stoneDark: '#6d6d74',
  berry: '#d6536f', berryLeaf: '#3d6b35',
  mushroomCap: '#dd8438', mushroomStem: '#e8d9b0',
  water: '#406f8f', waterDeep: '#33597a',
  fire: '#ff9a3c', fireCore: '#ffd76a', ember: '#ff6a2a',
  wolf: '#4c4c58', wolfBelly: '#63636f', wolfEye: '#ff5a3c',
  boar: '#7a4a30', boarDark: '#5f3823', boarTusk: '#e8e0cc',
  wraith: '#cfd6de', wraithCore: '#8fa3b8', wraithEye: '#bfe8ff',
  cloak: '#b8452e', cloakDark: '#93331f', skin: '#e8b98a', hair: '#4a2f1d',
  bark: '#2c2016', barkEdge: '#4a3421', bone: '#efe3c8', boneDim: '#b8a888',
  health: '#c9403d', hunger: '#e09a3c', warmth: '#e2703a', stamina: '#7fae4c',
};
