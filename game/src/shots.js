// Screenshot scenes behind ?shot=day|night|craft|storm. Each one stages a real
// game state through the game's own functions — a seeded world, a keeper with
// a gathered pack, a built campfire, wolves closing in — then renders one
// frame. The same seed always gives the same frame, and the frame is what a
// short game really looks like: nothing is drawn that the game cannot draw.
import { DAY } from './config.js';
import { mulberry32 } from './random.js';

const SCENES = {
  // The cover: bright day, the keeper by a lit campfire, wood and berries in
  // the pack, a palisade raised, and a wolf circling at the treeline.
  day: { dayTime: 0.3, day: 2, raining: false, fog: 0, inventory: { wood: 8, stone: 5, berry: 6, mushroom: 3 }, health: 92, hunger: 78, campfire: true, palisade: true, wolves: 1, craftOpen: false, toast: 'The vale is quiet — for now.' },
  // Deep night: the fire's glow holds the dark back, three wolves at its edge.
  night: { dayTime: 0.82, day: 3, raining: false, fog: 0, inventory: { wood: 4, stone: 2, berry: 3, mushroom: 2 }, health: 64, hunger: 52, campfire: true, palisade: false, wolves: 3, craftOpen: false, toast: 'Night falls. Stay by the fire.' },
  // Dusk, crafting menu open: every recipe, its cost and its reason on screen.
  craft: { dayTime: 0.66, day: 2, raining: false, fog: 0, inventory: { wood: 11, stone: 6, berry: 5, mushroom: 4 }, health: 85, hunger: 66, campfire: true, palisade: false, wolves: 0, craftOpen: true, toast: 'Craft before the night deepens.' },
  // A rainy dusk: the keeper gathers the last wood before night, fog rolling in.
  storm: { dayTime: 0.6, day: 4, raining: true, fog: 0.7, inventory: { wood: 6, stone: 4, berry: 2, mushroom: 5 }, health: 71, hunger: 44, campfire: true, palisade: true, wolves: 2, craftOpen: false, toast: 'Rain soaks the fire. Gather fast.' },
};

/**
 * Stage the named scene on a fresh game. Returns the screen to draw ('play'
 * for every scene: the HUD is the point) — the game itself is unchanged apart
 * from the staged state.
 */
export function stageShot(name, game) {
  const scene = SCENES[name] ?? SCENES.day;
  const rng = mulberry32(game.seed + 77);
  game.reset();
  game.day = scene.day;
  game.dayTime = scene.dayTime;
  game.raining = scene.raining;
  game.fog = scene.fog;
  game.craftOpen = scene.craftOpen;
  game.screen = 'play';
  const p = game.player;
  p.health = scene.health;
  p.hunger = scene.hunger;
  p.inventory = { ...scene.inventory };
  p.torch = name === 'night' || name === 'storm';
  // The keeper stands just south-west of the hearth, axe out.
  p.x = game.world.hearth.x - 70;
  p.y = game.world.hearth.y + 90;
  p.facing = -Math.PI / 3;
  if (scene.campfire) {
    game.world.addBuilding('campfire', game.world.hearth.x, game.world.hearth.y);
  }
  if (scene.palisade) {
    game.world.addBuilding('palisade', game.world.hearth.x + 120, game.world.hearth.y + 40);
    game.world.addBuilding('palisade', game.world.hearth.x - 120, game.world.hearth.y + 40);
  }
  // A tree mid-fall beside the keeper shows gathering in progress.
  const nearTree = game.world.nearestNode(p.x, p.y, 400);
  if (nearTree) {
    p.gatherTarget = nearTree;
    p.gatherProgress = 0.55;
  }
  for (let i = 0; i < scene.wolves; i += 1) {
    const angle = -0.6 + (i / Math.max(1, scene.wolves)) * 1.8 + rng() * 0.3;
    const dist = 260 + rng() * 120;
    game.wolves.wolves.push({
      x: p.x + Math.cos(angle) * dist,
      y: p.y + Math.sin(angle) * dist,
      hp: 70 - i * 18,
      state: 'hunt',
      attackCooldown: 0,
      wanderAngle: angle,
      wanderTimer: 0,
      hitFlash: 0,
      dead: false,
    });
  }
  game.updateDaylight();
  game.showToast(scene.toast);
  return 'play';
}
