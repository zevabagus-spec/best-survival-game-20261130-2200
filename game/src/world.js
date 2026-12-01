// The vale itself: where the pines, flint, berries and mushrooms stand, the
// pond in the south-east, the hearth clearing at the centre, and every thing
// the keeper builds. The world owns placement and regrowth; it does not know
// how anything is drawn or who is hungry.
import { WORLD, NODES } from './config.js';
import { mulberry32, clamp, distance, randRange } from './random.js';

const NODE_KINDS = Object.keys(NODES);

export class World {
  constructor(seed) {
    this.seed = seed;
    const rng = mulberry32(seed);
    // The hearth clearing: a worn dirt circle near the centre where the game
    // begins and the first campfire belongs.
    this.hearth = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.pond = { x: WORLD.width * 0.78, y: WORLD.height * 0.74, rx: 210, ry: 130 };
    this.nodes = [];
    this.buildings = [];
    // A shade value per ground tile, fixed at birth, so the grass checker is
    // the same on every visit and in every screenshot.
    this.tileShade = [];
    const cols = Math.ceil(WORLD.width / WORLD.tile);
    const rows = Math.ceil(WORLD.height / WORLD.tile);
    for (let i = 0; i < cols * rows; i += 1) this.tileShade.push(rng());
    this.scatterNodes(rng);
  }

  scatterNodes(rng) {
    for (const kind of NODE_KINDS) {
      const spec = NODES[kind];
      let placed = 0;
      let guard = 0;
      while (placed < spec.count && guard < 900) {
        guard += 1;
        const x = randRange(rng, 70, WORLD.width - 70);
        const y = randRange(rng, 70, WORLD.height - 70);
        if (distance(x, y, this.hearth.x, this.hearth.y) < 150) continue; // keep the clearing clear
        if (this.inPond(x, y, 30)) continue;
        if (this.nodes.some((n) => distance(x, y, n.x, n.y) < 74)) continue;
        this.nodes.push({
          kind, x, y,
          hitsLeft: spec.hits,
          amount: spec.yield,
          regrowTimer: 0,
          sway: rng() * Math.PI * 2,
        });
        placed += 1;
      }
    }
  }

  inPond(x, y, pad = 0) {
    const dx = (x - this.pond.x) / (this.pond.rx + pad);
    const dy = (y - this.pond.y) / (this.pond.ry + pad);
    return dx * dx + dy * dy < 1;
  }

  /** Movement collision for a circle: the pond's deep middle pushes you back to its rim. */
  collide(x, y, radius) {
    const nx = clamp(x, radius, WORLD.width - radius);
    const ny = clamp(y, radius, WORLD.height - radius);
    if (!this.inPond(nx, ny, -radius * 0.4)) return { x: nx, y: ny };
    // Scale the point out of the deep water along its own line from the
    // pond's centre, until it sits on the wadeable rim.
    const dx = nx - this.pond.x;
    const dy = ny - this.pond.y;
    const ex = dx / (this.pond.rx - radius * 0.4);
    const ey = dy / (this.pond.ry - radius * 0.4);
    const len = Math.hypot(ex, ey) || 1;
    return {
      x: this.pond.x + (ex / len) * (this.pond.rx - radius * 0.4),
      y: this.pond.y + (ey / len) * (this.pond.ry - radius * 0.4),
    };
  }

  /** The nearest gatherable node within range of a point, or null. */
  nearestNode(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of this.nodes) {
      if (node.amount <= 0) continue;
      const d = distance(x, y, node.x, node.y);
      if (d < bestDist) { best = node; bestDist = d; }
    }
    return best;
  }

  /** Take one hit's worth from a node. Returns the resource gained, or null. */
  strikeNode(node) {
    if (!node || node.amount <= 0) return null;
    node.hitsLeft -= 1;
    if (node.hitsLeft > 0) return null;
    node.amount -= 1;
    node.hitsLeft = NODES[node.kind].hits;
    if (node.amount <= 0) node.regrowTimer = NODES[node.kind].regrowSeconds;
    return NODES[node.kind].resource;
  }

  addBuilding(kind, x, y) {
    const building = {
      kind, x, y,
      hp: kind === 'palisade' ? 60 : kind === 'snare' ? 1 : 9999,
      lit: kind === 'campfire',
      caught: null,      // snare: the creature it holds
      catchTimer: 0,
      flicker: Math.random() * Math.PI * 2,
    };
    this.buildings.push(building);
    return building;
  }

  buildingsOf(kind) {
    return this.buildings.filter((b) => b.kind === kind);
  }

  /** Is a point inside any campfire's warming glow? */
  nearFire(x, y, radius) {
    return this.buildings.some((b) => b.kind === 'campfire' && b.lit && distance(x, y, b.x, b.y) < radius);
  }

  /** The strongest firelight level at a point: 1 at a fire's heart, 0 beyond. */
  fireGlowAt(x, y, rainFactor) {
    let glow = 0;
    for (const b of this.buildings) {
      if (b.kind !== 'campfire' || !b.lit) continue;
      const reach = 300 * rainFactor;
      const d = distance(x, y, b.x, b.y);
      if (d < reach) glow = Math.max(glow, 1 - d / reach);
    }
    return glow;
  }

  update(dt, effects) {
    for (const node of this.nodes) {
      if (node.amount <= 0) {
        node.regrowTimer -= dt;
        if (node.regrowTimer <= 0) {
          node.amount = NODES[node.kind].yield;
          node.hitsLeft = NODES[node.kind].hits;
        }
      }
    }
    // Snares hold their catch and wear it down; a spent snare is gone.
    for (const b of this.buildings) {
      if (b.kind === 'campfire') b.flicker += dt * 9;
      if (b.kind === 'snare' && b.caught) {
        b.catchTimer -= dt;
        if (effects && Math.random() < dt * 6) {
          effects.spark(b.caught.x, b.caught.y - 10, '#c9b458');
        }
        if (b.catchTimer <= 0) {
          b.caught.held = false;
          b.caught = null;
          b.spent = true;
        }
      }
    }
    this.buildings = this.buildings.filter((b) => !b.spent && b.hp > 0);
  }
}
