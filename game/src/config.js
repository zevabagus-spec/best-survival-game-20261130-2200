// Ashenvale — tuning constants. One place holds every number the rest of the
// game balances against, so a balance change never means hunting through files.
export const WORLD = {
  width: 2400,
  height: 1800,
  tile: 48,
};

export const DAY = {
  // One full day in seconds of real play: long enough to gather, short enough
  // that night always feels near.
  lengthSeconds: 150,
  dawnEnd: 0.12,
  duskStart: 0.62,
  nightStart: 0.72,
  nightEnd: 0.97,
  // How dark the night overlay gets (0 = noon, 1 = pitch black).
  nightDarkness: 0.82,
  // Survive this many dawns to win.
  daysToWin: 5,
};

export const PLAYER = {
  radius: 16,
  speed: 170,
  rainSpeed: 145,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains slowly in the day, faster at night (cold burns calories).
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.95,
  healthDrainStarving: 2.2,
  healthDrainFreezing: 1.6,
  // How close the player must be to a fire to count as warm.
  warmthRadius: 170,
  gatherRange: 64,
  gatherSeconds: 0.9,
  attackDamage: 34,
  attackRange: 58,
  attackArc: 1.9,
  attackCooldown: 0.45,
};

export const NODES = {
  tree: { count: 26, yield: 3, resource: 'wood', regrowSeconds: 90, hp: 3 },
  stone: { count: 14, yield: 2, resource: 'stone', regrowSeconds: 120, hp: 3 },
  berry: { count: 12, yield: 2, resource: 'berry', regrowSeconds: 60, hp: 2 },
  mushroom: { count: 10, yield: 2, resource: 'mushroom', regrowSeconds: 75, hp: 1 },
};

// Recipes: what each craft costs and what it gives. Every craft spends one
// resource to answer a danger — wood for warmth, stone for safety, food for life.
export const RECIPES = {
  campfire: {
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    build: 'campfire',
    blurb: 'Light and warmth. Wolves keep their distance; cold cannot reach you here.',
  },
  torch: {
    name: 'Torch',
    key: '2',
    cost: { wood: 2 },
    build: 'torch',
    blurb: 'A small light you carry. Pushes the dark back a little wherever you walk.',
  },
  palisade: {
    name: 'Palisade',
    key: '3',
    cost: { wood: 6 },
    build: 'palisade',
    blurb: 'A stout wooden wall. Wolves must chew through it before they reach you.',
  },
  stew: {
    name: 'Berry stew',
    key: '4',
    cost: { berry: 2, mushroom: 1, wood: 1 },
    build: null,
    blurb: 'Cooked over a fire it fills the belly and mends scrapes. Raw mushrooms only bite back.',
  },
};

export const WOLF = {
  radius: 15,
  speedDay: 55,
  speedNight: 132,
  health: 70,
  damage: 12,
  attackRange: 34,
  attackCooldown: 1.1,
  // Wolves will not step inside a campfire's glow.
  fireAvoidRadius: 150,
  // How far a wolf can smell the player at night.
  smellRange: 520,
  // One more wolf each night, capped.
  baseCount: 2,
  perNight: 1,
  maxCount: 7,
};

export const WEATHER = {
  // A rain front rolls in at a random point of the day and lasts this long.
  rainChancePerDay: 0.55,
  rainSeconds: 35,
  // Rain halves a campfire's light and slowly soaks the player cold.
  fireLightRainFactor: 0.55,
};

export const HUD = {
  // Inventory slots shown along the bottom of the screen.
  slots: ['wood', 'stone', 'berry', 'mushroom'],
  slotLabels: { wood: 'Pinewood', stone: 'Flintstone', berry: 'Emberberry', mushroom: 'Mushroom' },
};

export const COLORS = {
  grassDay: '#5d7d43',
  grassNight: '#2c3d2a',
  dirt: '#7a5c38',
  pine: '#2e5d33',
  pineDark: '#234826',
  trunk: '#5d4126',
  stone: '#8d8d94',
  berry: '#c94f6d',
  mushroomCap: '#d97b2f',
  water: '#3f6d8e',
  fire: '#ff9a3c',
  fireCore: '#ffd76a',
  wolf: '#4a4a55',
  wolfEye: '#ff5a3c',
  playerCloak: '#b8452e',
  playerSkin: '#e8b98a',
};
