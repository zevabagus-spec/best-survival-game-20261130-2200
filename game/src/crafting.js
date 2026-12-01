// Crafting, cooking and the axe: turning the pack into answers. Every recipe
// in config.js is resolved here — its cost checked and paid, its building
// placed in the world in front of the keeper, or its meal eaten on the spot.
import { RECIPES, KEEPER, CREATURES } from './config.js';
import { clamp, distance } from './random.js';

export const RECIPE_IDS = Object.keys(RECIPES);

export function canAfford(recipeId, inventory) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return false;
  return Object.entries(recipe.cost).every(([res, amt]) => (inventory[res] ?? 0) >= amt);
}

/** A short "2 more wood" style list of what a recipe still needs. */
export function missingList(recipeId, inventory) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return '';
  return Object.entries(recipe.cost)
    .filter(([res, amt]) => (inventory[res] ?? 0) < amt)
    .map(([res, amt]) => `${amt - (inventory[res] ?? 0)} more ${res}`)
    .join(', ');
}

function payCost(recipeId, inventory) {
  for (const [res, amt] of Object.entries(RECIPES[recipeId].cost)) {
    inventory[res] -= amt;
  }
}

/**
 * Craft a recipe against the live game. Returns { ok, message, built } —
 * built is true when something new stands in the world because of it.
 */
export function craft(recipeId, game) {
  const recipe = RECIPES[recipeId];
  const keeper = game.player;
  if (!recipe) return { ok: false, message: 'No such craft.' };
  if (!canAfford(recipeId, keeper.inventory)) {
    return { ok: false, message: `Need ${missingList(recipeId, keeper.inventory)}.` };
  }
  if (recipe.needsFire && !game.world.nearFire(keeper.x, keeper.y, KEEPER.warmthRadius + 45)) {
    return { ok: false, message: `${recipe.name} must be cooked beside a campfire.` };
  }
  payCost(recipeId, keeper.inventory);
  switch (recipeId) {
    case 'torch':
      keeper.torch = true;
      return { ok: true, built: false, message: 'Torch lit. The dark steps back wherever you walk.' };
    case 'stew':
      keeper.hunger = clamp(keeper.hunger + 46, 0, KEEPER.maxHunger);
      keeper.health = clamp(keeper.health + 16, 0, KEEPER.maxHealth);
      return { ok: true, built: false, message: 'Ember stew: warm, sweet, mending.' };
    case 'roast':
      keeper.hunger = clamp(keeper.hunger + 62, 0, KEEPER.maxHunger);
      keeper.health = clamp(keeper.health + 8, 0, KEEPER.maxHealth);
      return { ok: true, built: false, message: 'Roast meat: smoke, fat and strength.' };
    case 'bandage':
      keeper.health = clamp(keeper.health + 26, 0, KEEPER.maxHealth);
      return { ok: true, built: false, message: 'Poultice pressed on. The bleeding slows.' };
    default: {
      const x = keeper.x + Math.cos(keeper.facing) * 58;
      const y = keeper.y + Math.sin(keeper.facing) * 58;
      const spot = game.world.collide(x, y, 20);
      game.world.addBuilding(recipe.build, spot.x, spot.y);
      if (recipe.build === 'campfire') {
        return { ok: true, built: true, message: 'Campfire built. Light, warmth — and teeth kept at bay.' };
      }
      return { ok: true, built: true, message: `${recipe.name} raised.` };
    }
  }
}

/**
 * Swing the axe at whatever stands in the arc ahead of the keeper: creatures
 * take damage and drop meat, and a struck tree shakes (gathering is the E key,
 * but a swing still reads as contact). Returns the list of kills.
 */
export function attack(keeper, pack, sounds, effects) {
  if (!keeper.trySwing(sounds)) return [];
  const kills = [];
  for (const c of pack.creatures) {
    if (c.dead) continue;
    const d = distance(keeper.x, keeper.y, c.x, c.y);
    if (d > KEEPER.attackRange + CREATURES[c.kind].radius) continue;
    const angle = Math.atan2(c.y - keeper.y, c.x - keeper.x);
    let diff = Math.abs(angle - keeper.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > KEEPER.attackArc / 2) continue;
    const died = pack.strike(c, KEEPER.attackDamage, keeper.x, keeper.y);
    sounds.hitFlesh();
    effects.burst(c.x, c.y, c.kind === 'wraith' ? '#bfe8ff' : '#d6536f', 7);
    effects.floater(c.x, c.y - 24, `-${KEEPER.attackDamage}`, '#ffb3a0');
    if (died) {
      kills.push(c);
      const meat = CREATURES[c.kind].meat;
      if (meat > 0) {
        keeper.inventory.meat = (keeper.inventory.meat ?? 0) + meat;
        effects.floater(c.x, c.y - 40, `+${meat} meat`, '#ffe9a8');
      }
      effects.burst(c.x, c.y, '#e8e0cc', 14);
    }
  }
  return kills;
}
