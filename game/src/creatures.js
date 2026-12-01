// The vale's creatures, three dangers told apart at a glance and one small
// mercy. Ember wolves hunt in packs at night and will not cross firelight.
// Ash boars graze by day and charge in a straight line when provoked. Hollow
// wraiths drift in from the third night, faster than wolves and frailer, and
// light is the only wall they truly fear. Fireflies own the safe dark.
import { CREATURES, NIGHTS, WORLD } from './config.js';
import { mulberry32, clamp, distance, ringPoint } from './random.js';

function makeCreature(kind, x, y, rng) {
  const spec = CREATURES[kind];
  return {
    kind, x, y,
    hp: spec.health,
    maxHp: spec.health,
    state: 'wander',
    wanderAngle: rng() * Math.PI * 2,
    wanderTimer: 1 + rng() * 2,
    attackCooldown: 0,
    hitFlash: 0,
    held: false,          // caught in a snare
    chargeX: 0, chargeY: 0, chargeTimer: 0, windupTimer: 0,
    phase: rng() * Math.PI * 2, // bob / drift phase
    dead: false,
  };
}

export class CreaturePack {
  constructor(seed) {
    this.rng = mulberry32(seed ^ 0x5eed);
    this.creatures = [];
    this.boarsSpawned = false;
  }

  spawnBoars(playerX, playerY) {
    for (let i = 0; i < NIGHTS.boarsInVale; i += 1) {
      const spot = ringPoint(this.rng, WORLD.width / 2, WORLD.height / 2, 420, 900);
      if (distance(spot.x, spot.y, playerX, playerY) < 320) continue;
      this.creatures.push(makeCreature('boar', clamp(spot.x, 60, WORLD.width - 60), clamp(spot.y, 60, WORLD.height - 60), this.rng));
    }
    this.boarsSpawned = true;
  }

  /** Night falls: the pack comes out of the treeline. Returns what came. */
  spawnNight(nightNumber, playerX, playerY) {
    const wolves = Math.min(NIGHTS.wolfMax, NIGHTS.wolfBase + NIGHTS.wolfPerNight * (nightNumber - 1));
    const wraiths = nightNumber >= NIGHTS.wraithFromNight
      ? Math.min(NIGHTS.wraithMax, nightNumber - NIGHTS.wraithFromNight + 1)
      : 0;
    for (let i = 0; i < wolves; i += 1) this.spawnOne('wolf', playerX, playerY);
    for (let i = 0; i < wraiths; i += 1) this.spawnOne('wraith', playerX, playerY);
    return { wolves, wraiths };
  }

  spawnOne(kind, playerX, playerY) {
    const spot = ringPoint(this.rng, playerX, playerY, 430, 560);
    const c = makeCreature(kind, clamp(spot.x, 40, WORLD.width - 40), clamp(spot.y, 40, WORLD.height - 40), this.rng);
    this.creatures.push(c);
    return c;
  }

  /** Dawn: the night hunters melt away; boars remain. */
  clearNightHunters() {
    this.creatures = this.creatures.filter((c) => c.kind === 'boar' || c.dead);
  }

  /**
   * Move and bite. Returns events for the game to answer:
   * { type: 'bite', damage, kind } and { type: 'trapped', kind }.
   */
  update(dt, isNight, keeper, world, effects) {
    const events = [];
    for (const c of this.creatures) {
      if (c.dead) continue;
      c.phase += dt * 3;
      c.hitFlash = Math.max(0, c.hitFlash - dt * 5);
      c.attackCooldown = Math.max(0, c.attackCooldown - dt);
      if (c.held) {
        c.hp -= dt * 9; // the snare's cord saws and worries
        if (c.hp <= 0) c.dead = true;
        continue;
      }
      const spec = CREATURES[c.kind];
      const distToKeeper = distance(c.x, c.y, keeper.x, keeper.y);
      const glow = world.fireGlowAt(c.x, c.y, 1);
      const inGlow = glow > 0.25;
      // Snares: a hunting creature that blunders into one is held.
      if (c.kind !== 'boar') {
        for (const b of world.buildings) {
          if (b.kind === 'snare' && !b.caught && distance(c.x, c.y, b.x, b.y) < 30) {
            b.caught = c;
            b.catchTimer = 4.5;
            c.held = true;
            events.push({ type: 'trapped', kind: c.kind });
            break;
          }
        }
        if (c.held) continue;
      }
      if (c.kind === 'boar') this.updateBoar(c, dt, keeper, distToKeeper, events);
      else this.updateHunter(c, dt, keeper, distToKeeper, isNight, inGlow, spec, events);
      // Palisades block: a creature pressing a wall chews it instead of passing.
      for (const b of world.buildings) {
        if (b.kind !== 'palisade') continue;
        const d = distance(c.x, c.y, b.x, b.y);
        if (d < spec.radius + 24 && d > 0.01) {
          const push = (spec.radius + 24 - d);
          c.x += ((c.x - b.x) / d) * push;
          c.y += ((c.y - b.y) / d) * push;
          b.hp -= dt * 7;
          if (effects && Math.random() < dt * 5) effects.spark(b.x, b.y - 12, '#c9a86a');
        }
      }
      c.x = clamp(c.x, spec.radius, WORLD.width - spec.radius);
      c.y = clamp(c.y, spec.radius, WORLD.height - spec.radius);
    }
    this.creatures = this.creatures.filter((c) => !c.dead);
    return events;
  }

  updateHunter(c, dt, keeper, distToKeeper, isNight, inGlow, spec, events) {
    const huntsAt = c.kind === 'wraith' ? isNight : true;
    const canSmell = distToKeeper < spec.smellRange;
    if (huntsAt && canSmell && !inGlow) {
      c.state = 'hunt';
      const speed = c.kind === 'wolf' ? (isNight ? spec.nightSpeed : spec.daySpeed) : spec.driftSpeed;
      const angle = Math.atan2(keeper.y - c.y, keeper.x - c.x);
      c.x += Math.cos(angle) * speed * dt;
      c.y += Math.sin(angle) * speed * dt;
      if (distToKeeper < spec.attackRange && c.attackCooldown <= 0) {
        c.attackCooldown = spec.attackCooldown;
        events.push({ type: 'bite', damage: spec.damage, kind: c.kind });
      }
    } else if (inGlow) {
      // Held at the firelight's edge: circle the light, snap, wait for it to die.
      c.state = 'prowl';
      const angle = Math.atan2(c.y - keeper.y, c.x - keeper.x) + dt * 0.35;
      const hold = spec.fireAvoidRadius + 26;
      const tx = keeper.x + Math.cos(angle) * hold * 0.9;
      const ty = keeper.y + Math.sin(angle) * hold * 0.9;
      const step = (c.kind === 'wolf' ? CREATURES.wolf.nightSpeed : 60) * dt;
      const d = distance(c.x, c.y, tx, ty);
      if (d > 1) {
        c.x += ((tx - c.x) / d) * Math.min(step, d);
        c.y += ((ty - c.y) / d) * Math.min(step, d);
      }
    } else {
      c.state = 'wander';
      c.wanderTimer -= dt;
      if (c.wanderTimer <= 0) {
        c.wanderTimer = 1.5 + this.rng() * 2.5;
        c.wanderAngle = this.rng() * Math.PI * 2;
      }
      const speed = c.kind === 'wolf' ? CREATURES.wolf.daySpeed : 30;
      c.x += Math.cos(c.wanderAngle) * speed * dt;
      c.y += Math.sin(c.wanderAngle) * speed * dt;
    }
  }

  updateBoar(c, dt, keeper, distToKeeper, events) {
    const spec = CREATURES.boar;
    if (c.state === 'windup') {
      c.windupTimer -= dt;
      if (c.windupTimer <= 0) {
        c.state = 'charge';
        c.chargeTimer = 0.85;
        const angle = Math.atan2(keeper.y - c.y, keeper.x - c.x);
        c.chargeX = Math.cos(angle);
        c.chargeY = Math.sin(angle);
      }
      return;
    }
    if (c.state === 'charge') {
      c.chargeTimer -= dt;
      c.x += c.chargeX * spec.chargeSpeed * dt;
      c.y += c.chargeY * spec.chargeSpeed * dt;
      if (distToKeeper < spec.attackRange && c.attackCooldown <= 0) {
        c.attackCooldown = spec.attackCooldown;
        events.push({ type: 'bite', damage: spec.damage, kind: 'boar' });
        c.state = 'graze';
      }
      if (c.chargeTimer <= 0) c.state = 'graze';
      return;
    }
    // Grazing: ambling and rooting, until the keeper crowds it or hurts it.
    c.state = 'graze';
    c.wanderTimer -= dt;
    if (c.wanderTimer <= 0) {
      c.wanderTimer = 2 + this.rng() * 3;
      c.wanderAngle = this.rng() * Math.PI * 2;
    }
    c.x += Math.cos(c.wanderAngle) * spec.grazeSpeed * dt;
    c.y += Math.sin(c.wanderAngle) * spec.grazeSpeed * dt;
    if (distToKeeper < 120 && c.attackCooldown <= 0) {
      c.state = 'windup';
      c.windupTimer = 0.55;
    }
  }

  /** Damage from the keeper's axe, with a knockback shove away from the swing. Returns true when the creature dies. */
  strike(c, damage, fromX, fromY) {
    c.hp -= damage;
    c.hitFlash = 1;
    if (!c.held && fromX !== undefined) {
      const d = distance(c.x, c.y, fromX, fromY) || 1;
      const shove = c.kind === 'boar' ? 7 : 13;
      c.x += ((c.x - fromX) / d) * shove;
      c.y += ((c.y - fromY) / d) * shove;
    }
    if (c.kind === 'boar' && !c.held) {
      c.state = 'windup';
      c.windupTimer = 0.3;
    }
    if (c.hp <= 0) {
      c.dead = true;
      return true;
    }
    return false;
  }
}

/** Fireflies: the safe dark made visible. Pure ambience, cheap to run. */
export class Fireflies {
  constructor(seed) {
    const rng = mulberry32(seed ^ 0xf17e);
    this.flies = [];
    for (let i = 0; i < 46; i += 1) {
      this.flies.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        phase: rng() * Math.PI * 2,
        speed: 0.4 + rng() * 0.9,
      });
    }
  }

  update(dt) {
    for (const f of this.flies) {
      f.phase += dt * f.speed;
      f.x += Math.cos(f.phase * 1.7) * dt * 9;
      f.y += Math.sin(f.phase * 2.3) * dt * 7;
    }
  }
}
