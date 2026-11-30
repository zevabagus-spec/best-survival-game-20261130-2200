// The vale's creatures. Ember wolves hunt by smell at night and shy from
// firelight; fireflies drift harmlessly and are the night's only gentle light.
import { WORLD, WOLF } from './config.js';
import { mulberry32, floatBetween, clamp } from './random.js';

export class WolfPack {
  constructor(seed) {
    this.rng = mulberry32(seed ^ 0x9e3779b9);
    this.wolves = [];
    this.howlCooldown = 0;
  }

  /** Spawn the night's wolves at the world's edge, away from the player. */
  spawnNight(nightNumber, playerX, playerY) {
    const want = Math.min(WOLF.baseCount + (nightNumber - 1) * WOLF.perNight, WOLF.maxCount);
    this.wolves = [];
    for (let i = 0; i < want; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const edge = 420 + this.rng() * 260;
      let x = clamp(playerX + Math.cos(angle) * edge, 60, WORLD.width - 60);
      let y = clamp(playerY + Math.sin(angle) * edge, 60, WORLD.height - 60);
      this.wolves.push({
        x,
        y,
        hp: WOLF.health,
        state: 'stalk',
        attackCooldown: 0,
        wanderAngle: this.rng() * Math.PI * 2,
        wanderTimer: 0,
        hitFlash: 0,
        dead: false,
      });
    }
    return this.wolves.length;
  }

  /** Move every wolf one step. Returns events for the game to act on. */
  update(dt, isNight, player, world, rain) {
    const events = [];
    this.howlCooldown -= dt;
    if (isNight && this.howlCooldown <= 0 && this.wolves.some((w) => !w.dead)) {
      this.howlCooldown = 9 + this.rng() * 8;
      events.push({ type: 'howl' });
    }
    const speed = isNight ? WOLF.speedNight : WOLF.speedDay;
    for (const wolf of this.wolves) {
      if (wolf.dead) continue;
      wolf.attackCooldown -= dt;
      wolf.hitFlash = Math.max(0, wolf.hitFlash - dt * 4);
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      const fireNear = world.nearFire(wolf.x, wolf.y, WOLF.fireAvoidRadius * (rain ? 0.7 : 1));
      const canSmell = dist < WOLF.smellRange;
      let moveX = 0;
      let moveY = 0;
      if (fireNear) {
        // Back away from the glow: wolves will not step into firelight.
        moveX = -dx / dist;
        moveY = -dy / dist;
        wolf.state = 'wary';
      } else if (isNight && canSmell) {
        moveX = dx / dist;
        moveY = dy / dist;
        wolf.state = 'hunt';
      } else {
        wolf.wanderTimer -= dt;
        if (wolf.wanderTimer <= 0) {
          wolf.wanderTimer = 1.5 + this.rng() * 2;
          wolf.wanderAngle = this.rng() * Math.PI * 2;
        }
        moveX = Math.cos(wolf.wanderAngle);
        moveY = Math.sin(wolf.wanderAngle);
        wolf.state = 'stalk';
      }
      const step = speed * dt * (wolf.state === 'hunt' ? 1 : 0.55);
      wolf.x = clamp(wolf.x + moveX * step, 30, WORLD.width - 30);
      wolf.y = clamp(wolf.y + moveY * step, 30, WORLD.height - 30);
      if (dist < WOLF.attackRange + 14 && wolf.attackCooldown <= 0 && !fireNear) {
        wolf.attackCooldown = WOLF.attackCooldown;
        events.push({ type: 'bite', damage: WOLF.damage, fromX: wolf.x, fromY: wolf.y });
      }
    }
    return events;
  }

  /** The player's axe swing: hurt every wolf inside the arc. Returns kills. */
  swing(px, py, angle, range, damage) {
    let kills = 0;
    for (const wolf of this.wolves) {
      if (wolf.dead) continue;
      const dx = wolf.x - px;
      const dy = wolf.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > range + WOLF.radius) continue;
      const toWolf = Math.atan2(dy, dx);
      let diff = Math.abs(toWolf - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.1) continue;
      wolf.hp -= damage;
      wolf.hitFlash = 1;
      if (wolf.hp <= 0) {
        wolf.dead = true;
        kills += 1;
      }
    }
    return kills;
  }

  /** Do any living wolves stand close enough to threaten the player? */
  threatNear(px, py, radius) {
    return this.wolves.some((w) => !w.dead && Math.hypot(w.x - px, w.y - py) < radius);
  }

  aliveCount() {
    return this.wolves.filter((w) => !w.dead).length;
  }
}

export class Fireflies {
  constructor(seed) {
    this.rng = mulberry32(seed ^ 0x51ab);
    this.flies = [];
    for (let i = 0; i < 42; i += 1) {
      this.flies.push({
        x: floatBetween(this.rng, 0, WORLD.width),
        y: floatBetween(this.rng, 0, WORLD.height),
        phase: this.rng() * Math.PI * 2,
        speed: 0.4 + this.rng() * 0.8,
      });
    }
  }

  update(dt) {
    for (const fly of this.flies) {
      fly.phase += dt * fly.speed;
      fly.x += Math.cos(fly.phase * 0.7) * 12 * dt;
      fly.y += Math.sin(fly.phase) * 10 * dt;
    }
  }
}
