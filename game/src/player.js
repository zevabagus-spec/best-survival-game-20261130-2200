// The keeper: Wren, last warden of the vale. Movement, gathering, hunger,
// health, warmth, and the slow arithmetic of staying alive.
import { WORLD, PLAYER } from './config.js';
import { clamp } from './random.js';

export class Keeper {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.facing = -Math.PI / 2;
    this.health = PLAYER.maxHealth;
    this.hunger = PLAYER.maxHunger;
    this.inventory = { wood: 0, stone: 0, berry: 0, mushroom: 0 };
    this.torch = false;
    this.warmth = 1;
    this.attackCooldown = 0;
    this.swingTimer = 0;
    this.hurtFlash = 0;
    this.gatherTarget = null;
    this.gatherProgress = 0;
    this.steps = 0;
    this.moving = false;
  }

  /** Move with the input vector, clamped to the world and out of the pond. */
  move(move, dt, world, raining) {
    const speed = raining ? PLAYER.rainSpeed : PLAYER.speed;
    this.moving = move.x !== 0 || move.y !== 0;
    if (!this.moving) return;
    const nx = clamp(this.x + move.x * speed * dt, 24, WORLD.width - 24);
    const ny = clamp(this.y + move.y * speed * dt, 24, WORLD.height - 24);
    if (!world.inPond(nx, ny, 10)) {
      this.x = nx;
      this.y = ny;
    } else if (!world.inPond(nx, this.y, 10)) {
      this.x = nx;
    } else if (!world.inPond(this.x, ny, 10)) {
      this.y = ny;
    }
    this.facing = Math.atan2(move.y, move.x);
    this.steps += dt * speed * 0.06;
  }

  /** Face the mouse: the axe swings where the player looks. */
  aimAt(worldX, worldY) {
    const dx = worldX - this.x;
    const dy = worldY - this.y;
    if (Math.hypot(dx, dy) > 4) this.facing = Math.atan2(dy, dx);
  }

  /**
   * Hold-to-gather: stand near a node and work it down. Returns the resource
   * gained when a node is finished, or null while still working.
   */
  gather(world, dt, sounds) {
    const node = world.nearestNode(this.x, this.y, PLAYER.gatherRange);
    if (!node) {
      this.gatherTarget = null;
      this.gatherProgress = 0;
      return null;
    }
    if (this.gatherTarget !== node) {
      this.gatherTarget = node;
      this.gatherProgress = 0;
    }
    this.gatherProgress += dt;
    if (this.gatherProgress >= PLAYER.gatherSeconds) {
      this.gatherProgress = 0;
      this.gatherTarget = null;
      sounds.chop();
      const got = world.harvest(node);
      if (got) {
        this.inventory[got.resource] += got.amount;
        sounds.pickup();
        return got;
      }
    }
    return null;
  }

  /** One tick of the body's needs. Returns 'starving' | 'freezing' | null. */
  tickNeeds(dt, isNight, nearFire, raining) {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3);
    const drain = isNight ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
    this.hunger = Math.max(0, this.hunger - drain * dt);
    let trouble = null;
    if (this.hunger <= 0) {
      this.health -= PLAYER.healthDrainStarving * dt;
      trouble = 'starving';
    }
    const warm = nearFire || this.torch;
    if (isNight && !warm) {
      this.warmth = Math.max(0, this.warmth - dt * 0.045);
      if (this.warmth <= 0.25) {
        this.health -= PLAYER.healthDrainFreezing * dt;
        trouble = 'freezing';
      }
    } else if (nearFire) {
      this.warmth = Math.min(1, this.warmth + dt * 0.3);
    }
    if (raining && !nearFire) {
      this.warmth = Math.max(0, this.warmth - dt * 0.02);
    }
    this.health = clamp(this.health, 0, PLAYER.maxHealth);
    return trouble;
  }

  hurt(amount, sounds) {
    this.health = Math.max(0, this.health - amount);
    this.hurtFlash = 1;
    sounds.hurt();
  }

  get alive() {
    return this.health > 0;
  }
}
