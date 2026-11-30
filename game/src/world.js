// The vale itself: seeded terrain, gatherable nodes, the ruined hearth the
// player starts beside, and the pond. The world never changes shape mid-game —
// only its nodes are harvested and regrow.
import { WORLD, NODES } from './config.js';
import { mulberry32, intBetween, floatBetween } from './random.js';

export const NODE_TREE = 'tree';
export const NODE_STONE = 'stone';
export const NODE_BERRY = 'berry';
export const NODE_MUSHROOM = 'mushroom';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.nodes = [];
    this.tufts = [];
    this.flowers = [];
    this.pond = { x: WORLD.width * 0.78, y: WORLD.height * 0.72, rx: 190, ry: 120 };
    // The ruined hearth: where the keeper wakes, and the first fire's home.
    this.hearth = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.buildings = [];
    this.generate();
  }

  generate() {
    const rng = this.rng;
    const place = (kind) => {
      for (let tries = 0; tries < 40; tries += 1) {
        const x = floatBetween(rng, 90, WORLD.width - 90);
        const y = floatBetween(rng, 90, WORLD.height - 90);
        if (this.nearHearth(x, y, 190)) continue;
        if (this.inPond(x, y, 60)) continue;
        if (this.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 70)) continue;
        return { x, y };
      }
      return { x: floatBetween(rng, 120, WORLD.width - 120), y: floatBetween(rng, 120, WORLD.height - 120) };
    };
    for (const kind of [NODE_TREE, NODE_STONE, NODE_BERRY, NODE_MUSHROOM]) {
      const spec = NODES[kind];
      for (let i = 0; i < spec.count; i += 1) {
        const at = place(kind);
        this.nodes.push({
          kind,
          x: at.x,
          y: at.y,
          hp: spec.hp,
          maxHp: spec.hp,
          amount: spec.yield,
          regrow: 0,
          sway: rng() * Math.PI * 2,
          size: floatBetween(rng, 0.85, 1.25),
        });
      }
    }
    for (let i = 0; i < 260; i += 1) {
      this.tufts.push({
        x: floatBetween(rng, 20, WORLD.width - 20),
        y: floatBetween(rng, 20, WORLD.height - 20),
        size: floatBetween(rng, 0.7, 1.4),
        phase: rng() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 46; i += 1) {
      this.flowers.push({
        x: floatBetween(rng, 30, WORLD.width - 30),
        y: floatBetween(rng, 30, WORLD.height - 30),
        color: ['#e8e4c8', '#d98aa5', '#f2c14e'][intBetween(rng, 0, 2)],
      });
    }
  }

  nearHearth(x, y, radius) {
    return Math.hypot(x - this.hearth.x, y - this.hearth.y) < radius;
  }

  inPond(x, y, pad = 0) {
    const dx = (x - this.pond.x) / (this.pond.rx + pad);
    const dy = (y - this.pond.y) / (this.pond.ry + pad);
    return dx * dx + dy * dy < 1;
  }

  /** The closest live node of any kind within `range` of a point. */
  nearestNode(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of this.nodes) {
      if (node.hp <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  /** Harvest one hit from a node; returns the resource gained, or null. */
  harvest(node) {
    if (node.hp <= 0) return null;
    node.hp -= 1;
    if (node.hp > 0) return null;
    const spec = NODES[node.kind];
    node.regrow = spec.regrowSeconds;
    return { resource: spec.resource, amount: node.amount };
  }

  /** Regrow harvested nodes over time. */
  update(dt) {
    for (const node of this.nodes) {
      if (node.hp <= 0 && node.regrow > 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) node.hp = node.maxHp;
      }
    }
  }

  /** A building (campfire, torch, palisade) placed by the player. */
  addBuilding(kind, x, y) {
    const building = { kind, x, y, hp: kind === 'palisade' ? 60 : Infinity, lit: true, flicker: Math.random() * 10 };
    this.buildings.push(building);
    return building;
  }

  buildingsOf(kind) {
    return this.buildings.filter((b) => b.kind === kind);
  }

  /** Is the point inside any campfire's warm glow? */
  nearFire(x, y, radius) {
    return this.buildings.some(
      (b) => b.kind === 'campfire' && Math.hypot(b.x - x, b.y - y) < radius,
    );
  }
}
