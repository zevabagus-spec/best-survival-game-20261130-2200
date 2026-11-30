// Crafting and building: recipes, costs, and what each craft does to the
// world. Every recipe spends one resource to answer a danger.
import { RECIPES, PLAYER } from './config.js';

export const CRAFT_KEYS = Object.keys(RECIPES);

/** Can the player afford this recipe with the inventory given? */
export function canAfford(recipeId, inventory) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return false;
  return Object.entries(recipe.cost).every(([resource, amount]) => (inventory[resource] ?? 0) >= amount);
}

/** Take the cost out of the inventory. Call only after canAfford. */
export function payCost(recipeId, inventory) {
  const recipe = RECIPES[recipeId];
  for (const [resource, amount] of Object.entries(recipe.cost)) {
    inventory[resource] -= amount;
  }
}

/**
 * Craft a recipe. Buildings go into the world in front of the player; stew is
 * eaten at once (it must be cooked, so it only works beside a fire).
 * Returns { ok, message }.
 */
export function craft(recipeId, game) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return { ok: false, message: 'No such craft.' };
  if (!canAfford(recipeId, game.player.inventory)) {
    const missing = Object.entries(recipe.cost)
      .filter(([resource, amount]) => (game.player.inventory[resource] ?? 0) < amount)
      .map(([resource, amount]) => `${amount - (game.player.inventory[resource] ?? 0)} more ${resource}`)
      .join(', ');
    return { ok: false, message: `Need ${missing}.` };
  }
  if (recipeId === 'stew') {
    if (!game.world.nearFire(game.player.x, game.player.y, 220)) {
      return { ok: false, message: 'Stew must be cooked beside a campfire.' };
    }
    payCost(recipeId, game.player.inventory);
    game.player.hunger = Math.min(100, game.player.hunger + 45);
    game.player.health = Math.min(100, game.player.health + 18);
    return { ok: true, message: 'Berry stew: warm, sweet, mending.' };
  }
  if (recipeId === 'torch') {
    payCost(recipeId, game.player.inventory);
    game.player.torch = true;
    return { ok: true, message: 'Torch lit. The dark steps back a little.' };
  }
  payCost(recipeId, game.player.inventory);
  const angle = game.player.facing;
  const x = game.player.x + Math.cos(angle) * 56;
  const y = game.player.y + Math.sin(angle) * 56;
  const building = game.world.addBuilding(recipe.build, x, y);
  if (recipe.build === 'campfire') {
    game.player.warmth = 1;
    return { ok: true, message: 'Campfire built. Light, warmth, and wolves kept at bay.' };
  }
  return { ok: true, message: `${recipe.name} raised.` };
}

/** Eating straight from the pack: berries fill, raw mushrooms bite back. */
export function eatFromPack(resource, player) {
  if ((player.inventory[resource] ?? 0) <= 0) return { ok: false, message: `No ${resource} to eat.` };
  player.inventory[resource] -= 1;
  if (resource === 'berry') {
    player.hunger = Math.min(100, player.hunger + 14);
    return { ok: true, message: 'Emberberry: sweet and warming.' };
  }
  if (resource === 'mushroom') {
    player.hunger = Math.min(100, player.hunger + 8);
    player.health = Math.max(1, player.health - 6);
    return { ok: true, message: 'Raw mushroom: filling, but it stings. Cook it in stew instead.' };
  }
  return { ok: false, message: `You cannot eat ${resource}.` };
}

/** The player's attack: a short axe swing toward the mouse. */
export function attack(player, wolves, sounds) {
  if (player.attackCooldown > 0) return 0;
  player.attackCooldown = PLAYER.attackCooldown;
  player.swingTimer = 0.18;
  sounds.swing();
  const kills = wolves.swing(player.x, player.y, player.facing, PLAYER.attackRange, PLAYER.attackDamage);
  if (kills > 0) sounds.wolfDie();
  else if (wolves.wolves.some((w) => !w.dead && Math.hypot(w.x - player.x, w.y - player.y) < PLAYER.attackRange + 30)) {
    sounds.hit();
  }
  return kills;
}
