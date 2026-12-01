// Screenshot scenes, staged behind ?shot=hearth|night|craft|storm. Each one
// builds a real game state through the game's own functions — a seeded world,
// a stocked pack, buildings placed by the world's own addBuilding, creatures
// placed at hunting distance — then renders one frame. Nothing is drawn that
// the game cannot draw in play; the scenes are moments a real run passes
// through, framed.
import { mulberry32 } from './random.js';

function creature(kind, x, y, hp) {
  return {
    kind, x, y, hp, maxHp: hp,
    state: 'hunt', wanderAngle: 0, wanderTimer: 0, attackCooldown: 0,
    hitFlash: 0, held: false, chargeX: 0, chargeY: 0, chargeTimer: 0,
    windupTimer: 0, phase: Math.random() * 6, dead: false,
  };
}

function stock(game, scene) {
  const p = game.player;
  p.health = scene.health;
  p.hunger = scene.hunger;
  p.warmth = scene.warmth;
  p.inventory = { ...scene.inventory };
  p.torch = Boolean(scene.torch);
  p.x = game.world.hearth.x - 78;
  p.y = game.world.hearth.y + 96;
  p.facing = -Math.PI / 3.2;
  game.day = scene.day;
  game.dayTime = scene.dayTime;
  game.nightNumber = scene.night ?? 0;
  game.nightSpawned = Boolean(scene.night);
  game.raining = Boolean(scene.raining);
  game.stormy = Boolean(scene.stormy);
  game.fog = scene.fog ?? 0;
  game.craftOpen = Boolean(scene.craftOpen);
  game.screen = 'play';
  game.updateDaylight();
  if (scene.toast) game.showToast(scene.toast, 99);
  if (game.raining) game.effects.seedRain(120);
}

function buildCamp(game, { palisades = 0, snare = false } = {}) {
  const h = game.world.hearth;
  game.world.addBuilding('campfire', h.x, h.y);
  if (palisades >= 1) game.world.addBuilding('palisade', h.x + 128, h.y + 46);
  if (palisades >= 2) game.world.addBuilding('palisade', h.x - 128, h.y + 46);
  if (snare) game.world.addBuilding('snare', h.x + 205, h.y - 60);
  // Embers already in the air: the fire has been burning a while.
  for (let i = 0; i < 16; i += 1) {
    game.effects.ember(h.x, h.y);
    game.effects.update(0.12);
  }
}

const SCENES = {
  // The cover: late golden afternoon of day 3. The camp is real — fire,
  // two palisades, a snare — the pack holds meat as well as wood, a wolf
  // prowls the treeline and a boar grazes into frame. Dusk is minutes away.
  hearth(game) {
    stock(game, {
      day: 3, dayTime: 0.565, health: 88, hunger: 74, warmth: 84,
      inventory: { wood: 9, stone: 6, berry: 5, mushroom: 3, meat: 2 },
      toast: 'Dusk is coming — and the pack is already circling.',
    });
    buildCamp(game, { palisades: 2, snare: true });
    const p = game.player;
    const rng = mulberry32(game.seed + 31);
    game.creatures.creatures.push(creature('wolf', p.x + 330 + rng() * 40, p.y - 190, 70));
    game.creatures.creatures.push(creature('boar', p.x - 320, p.y + 215, 95));
    const tree = game.world.nearestNode(p.x, p.y, 420);
    if (tree) {
      p.gatherTarget = tree;
      p.gatherProgress = 0.6;
    }
    game.effects.floater(p.x - 30, p.y - 60, '+1 pinewood', '#ffe9a8');
  },
  // Night 3: the fire's glow is a wall, and on the other side of it — a
  // wraith and two wolves, held at the light's edge. Warmth is falling.
  night(game) {
    stock(game, {
      day: 3, dayTime: 0.845, night: 3, health: 66, hunger: 54, warmth: 37, torch: true,
      inventory: { wood: 5, stone: 3, berry: 3, mushroom: 2, meat: 1 },
      toast: 'Night 3. The wraiths have found the vale.',
    });
    buildCamp(game, { palisades: 1 });
    const p = game.player;
    game.creatures.creatures.push(creature('wraith', p.x + 235, p.y - 120, 55));
    game.creatures.creatures.push(creature('wolf', p.x - 255, p.y - 60, 70));
    game.creatures.creatures.push(creature('wolf', p.x + 120, p.y + 265, 46));
  },
  // Morning of day 2, the crafting board open: every recipe, its cost in
  // have/need colours, and its reason. The camp behind it is already built.
  craft(game) {
    stock(game, {
      day: 2, dayTime: 0.3, health: 92, hunger: 70, warmth: 96, craftOpen: true,
      inventory: { wood: 12, stone: 7, berry: 6, mushroom: 4, meat: 2 },
    });
    buildCamp(game, { palisades: 1, snare: true });
    const p = game.player;
    // Left of the keeper, in the open — the crafting panel owns the right.
    game.creatures.creatures.push(creature('boar', p.x - 400, p.y - 30, 95));
  },
  // A storm at dusk on day 4: rain streaks, fog on the low ground, a
  // lightning flash caught mid-frame, the keeper mid-gather at a pine while
  // two wolves close through the wet dark. Warmth is the emergency.
  storm(game) {
    stock(game, {
      day: 4, dayTime: 0.64, raining: true, stormy: true, fog: 0.55,
      health: 74, hunger: 47, warmth: 43,
      inventory: { wood: 6, stone: 4, berry: 2, mushroom: 5, meat: 1 },
      toast: 'Storm over the vale. Gather fast — burn faster.',
    });
    buildCamp(game, { palisades: 2 });
    const p = game.player;
    const tree = game.world.nearestNode(p.x, p.y, 420);
    if (tree) {
      p.gatherTarget = tree;
      p.gatherProgress = 0.5;
    }
    game.creatures.creatures.push(creature('wolf', p.x + 300, p.y - 150, 70));
    game.creatures.creatures.push(creature('wolf', p.x - 290, p.y + 190, 58));
    game.effects.flash = 0.55;
  },
};

/** Stage the named scene on a fresh game; returns the screen to draw. */
export function stageShot(name, game) {
  const scene = SCENES[name] ?? SCENES.hearth;
  game.reset();
  scene(game);
  return 'play';
}
