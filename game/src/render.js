// The renderer: everything the eye meets in the vale. A camera that leans
// toward the keeper's aim (so danger shows before it arrives), ground and
// pond, pines and flint and berry bushes, the buildings, the keeper and the
// three creatures — each drawn so it can be told from the others at a glance —
// then the dark itself, punched through by firelight, and the weather.
import { WORLD, DAY, PALETTE, CREATURES } from './config.js';
import { clamp } from './random.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 960;
    this.height = 540;
    this.dpr = 1;
    // The world is shown at this many world-units across; height follows the
    // window's aspect. ~1180 units keeps the keeper large and the fire's glow
    // a meaningful fraction of the screen.
    this.viewWidth = 1180;
    this.lightCanvas = document.createElement('canvas');
    this.camera = { x: 0, y: 0 };
  }

  resize(width, height, dpr) {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  get zoom() {
    return this.width / this.viewWidth;
  }

  get viewHeight() {
    return this.viewWidth * (this.height / this.width);
  }

  /**
   * The camera centres on the keeper, leaned toward the aim point — the
   * screen shows more of where the keeper looks than of what is behind.
   */
  cameraFor(keeper, aimX, aimY) {
    const lean = 0.16;
    const cx = keeper.x + (aimX - keeper.x) * lean;
    const cy = keeper.y + (aimY - keeper.y) * lean;
    const vw = this.viewWidth;
    const vh = this.viewHeight;
    return {
      x: clamp(cx - vw / 2, 0, Math.max(0, WORLD.width - vw)),
      y: clamp(cy - vh / 2, 0, Math.max(0, WORLD.height - vh)),
    };
  }

  draw(game) {
    const { ctx } = this;
    const keeper = game.player;
    const aim = game.aimPoint ?? { x: keeper.x + Math.cos(keeper.facing) * 120, y: keeper.y + Math.sin(keeper.facing) * 120 };
    const cam = this.cameraFor(keeper, aim.x, aim.y);
    const shake = game.effects.shakeOffset();
    cam.x += shake.x;
    cam.y += shake.y;
    this.camera = cam;
    const zoom = this.zoom * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10160e';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(zoom, 0, 0, zoom, -cam.x * zoom, -cam.y * zoom);

    this.drawGround(game, cam);
    this.drawPond(game);
    // Painter's order: everything that stands on the ground, by its feet.
    const standers = [];
    for (const node of game.world.nodes) standers.push({ y: node.y, kind: 'node', ref: node });
    for (const b of game.world.buildings) standers.push({ y: b.y + 6, kind: 'building', ref: b });
    for (const c of game.creatures.creatures) standers.push({ y: c.y, kind: 'creature', ref: c });
    standers.push({ y: keeper.y, kind: 'keeper', ref: keeper });
    standers.sort((a, b) => a.y - b.y);
    for (const s of standers) {
      if (s.kind === 'node') this.drawNode(game, s.ref);
      else if (s.kind === 'building') this.drawBuilding(game, s.ref);
      else if (s.kind === 'creature') this.drawCreature(game, s.ref);
      else this.drawKeeper(game, keeper);
    }
    this.drawParticles(game);
    this.drawFloaters(game);
    this.drawDarkness(game, cam);
    this.drawWeather(game, cam);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawGround(game, cam) {
    const { ctx } = this;
    const tile = WORLD.tile;
    const x0 = Math.max(0, Math.floor(cam.x / tile) - 1);
    const y0 = Math.max(0, Math.floor(cam.y / tile) - 1);
    const x1 = Math.min(Math.ceil(WORLD.width / tile), Math.ceil((cam.x + this.viewWidth) / tile) + 1);
    const y1 = Math.min(Math.ceil(WORLD.height / tile), Math.ceil((cam.y + this.viewHeight) / tile) + 1);
    const cols = Math.ceil(WORLD.width / tile);
    for (let ty = y0; ty < y1; ty += 1) {
      for (let tx = x0; tx < x1; tx += 1) {
        const shade = game.world.tileShade[ty * cols + tx] ?? 0.5;
        const base = (tx + ty) % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
        ctx.fillStyle = base;
        ctx.globalAlpha = 0.82 + shade * 0.18;
        ctx.fillRect(tx * tile, ty * tile, tile + 1, tile + 1);
      }
    }
    ctx.globalAlpha = 1;
    // The worn dirt of the hearth clearing.
    const h = game.world.hearth;
    const dirt = ctx.createRadialGradient(h.x, h.y, 20, h.x, h.y, 190);
    dirt.addColorStop(0, 'rgba(123,92,55,0.85)');
    dirt.addColorStop(0.75, 'rgba(123,92,55,0.45)');
    dirt.addColorStop(1, 'rgba(123,92,55,0)');
    ctx.fillStyle = dirt;
    ctx.fillRect(h.x - 190, h.y - 190, 380, 380);
    // Scattered ash flecks near the hearth — the vale's name, on the ground.
    ctx.fillStyle = 'rgba(154,143,125,0.5)';
    for (let i = 0; i < 14; i += 1) {
      const a = i * 2.39;
      const r = 30 + ((i * 53) % 130);
      ctx.fillRect(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r * 0.8, 3, 2);
    }
  }

  drawPond(game) {
    const { ctx } = this;
    const p = game.world.pond;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const water = ctx.createRadialGradient(0, 0, 10, 0, 0, p.rx);
    water.addColorStop(0, PALETTE.water);
    water.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    // Shimmer: two pale arcs that slide with time.
    ctx.strokeStyle = 'rgba(220,240,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i += 1) {
      const off = Math.sin(game.time * 0.7 + i * 2.1) * 26;
      ctx.beginPath();
      ctx.arc(off, (i - 0.5) * 44, 52 - i * 12, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawNode(game, node) {
    const { ctx } = this;
    if (node.amount <= 0) {
      // A spent node: stump, bare rock, picked bush — it will regrow.
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(node.x, node.y + 4, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.pineTrunk;
      if (node.kind === 'pine') ctx.fillRect(node.x - 4, node.y - 6, 8, 10);
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(node.x, node.y + 6, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    const sway = Math.sin(game.time * 1.1 + node.sway) * 2.2;
    if (node.kind === 'pine') {
      ctx.fillStyle = PALETTE.pineTrunk;
      ctx.fillRect(node.x - 4, node.y - 14, 8, 16);
      for (let tier = 0; tier < 3; tier += 1) {
        const w = 30 - tier * 7;
        const yBase = node.y - 10 - tier * 15;
        ctx.fillStyle = tier === 1 ? PALETTE.pine : PALETTE.pineDark;
        ctx.beginPath();
        ctx.moveTo(node.x - w / 2 + sway * (tier + 1) * 0.4, yBase);
        ctx.lineTo(node.x + w / 2 + sway * (tier + 1) * 0.4, yBase);
        ctx.lineTo(node.x + sway * (tier + 1) * 0.55, yBase - 20);
        ctx.closePath();
        ctx.fill();
      }
    } else if (node.kind === 'flint') {
      ctx.fillStyle = PALETTE.stone;
      ctx.beginPath();
      ctx.moveTo(node.x - 17, node.y + 4);
      ctx.lineTo(node.x - 10, node.y - 13);
      ctx.lineTo(node.x + 3, node.y - 19);
      ctx.lineTo(node.x + 16, node.y - 6);
      ctx.lineTo(node.x + 13, node.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.beginPath();
      ctx.moveTo(node.x + 3, node.y - 19);
      ctx.lineTo(node.x + 16, node.y - 6);
      ctx.lineTo(node.x + 2, node.y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'berry') {
      ctx.fillStyle = PALETTE.berryLeaf;
      ctx.beginPath(); ctx.arc(node.x, node.y - 8, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(node.x - 12, node.y - 3, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(node.x + 12, node.y - 3, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      const spots = [[-8, -14], [5, -18], [11, -6], [-13, -5], [0, -8], [7, -11]];
      for (const [sx, sy] of spots) {
        ctx.beginPath(); ctx.arc(node.x + sx, node.y + sy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (node.kind === 'mushroom') {
      for (const [ox, s] of [[-9, 0.8], [0, 1.15], [10, 0.9]]) {
        ctx.fillStyle = PALETTE.mushroomStem;
        ctx.fillRect(node.x + ox - 2.5 * s, node.y - 8 * s, 5 * s, 9 * s);
        ctx.fillStyle = PALETTE.mushroomCap;
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y - 8 * s, 8.5 * s, Math.PI, 0);
        ctx.fill();
      }
    }
    // The gather ring: how close this node is to yielding.
    if (game.player.gatherTarget === node && game.player.gatherProgress > 0) {
      ctx.strokeStyle = 'rgba(255,233,168,0.9)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 16, 15, -Math.PI / 2, -Math.PI / 2 + game.player.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  drawBuilding(game, b) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 7, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (b.kind === 'campfire') {
      ctx.fillStyle = PALETTE.stoneDark;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 19, b.y + Math.sin(a) * 8, 4.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = PALETTE.pineTrunk;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(b.x - 11, b.y + 4); ctx.lineTo(b.x + 10, b.y - 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.x - 9, b.y - 4); ctx.lineTo(b.x + 11, b.y + 4); ctx.stroke();
      const flick = 1 + Math.sin(b.flicker) * 0.14 + Math.sin(b.flicker * 2.7) * 0.07;
      const rainDim = game.raining ? 0.62 : 1;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 8 * flick, 8.5, 13 * flick * rainDim, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 5 * flick, 4.4, 7.5 * flick * rainDim, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'palisade') {
      const hurt = b.hp < 30;
      for (let i = -2; i <= 2; i += 1) {
        const x = b.x + i * 11;
        ctx.fillStyle = i % 2 === 0 ? '#6d4c2c' : '#7d5834';
        ctx.fillRect(x - 5, b.y - 30, 10, 36);
        ctx.beginPath();
        ctx.moveTo(x - 5, b.y - 30);
        ctx.lineTo(x, b.y - 39);
        ctx.lineTo(x + 5, b.y - 30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(60,38,20,0.85)';
      ctx.fillRect(b.x - 27, b.y - 22, 54, 4.6);
      if (hurt) {
        ctx.strokeStyle = 'rgba(30,20,12,0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(b.x - 14, b.y - 28); ctx.lineTo(b.x - 8, b.y - 12); ctx.lineTo(b.x - 15, b.y - 2); ctx.stroke();
      }
    } else if (b.kind === 'snare') {
      ctx.strokeStyle = '#8a6d42';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.x - 3, b.y + 5); ctx.lineTo(b.x + 2, b.y - 20); ctx.stroke();
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 3, 13, 4.6, 0, 0, Math.PI * 2); ctx.stroke();
      if (b.caught) {
        ctx.beginPath();
        ctx.moveTo(b.x + 2, b.y - 18);
        ctx.lineTo(b.caught.x, b.caught.y - 6);
        ctx.stroke();
      }
    }
  }

  drawCreature(game, c) {
    if (c.kind === 'wolf') this.drawWolf(game, c);
    else if (c.kind === 'boar') this.drawBoar(game, c);
    else this.drawWraith(game, c);
    // A pip of health over anything the keeper has hurt.
    if (c.hp < c.maxHp && !c.dead) {
      const { ctx } = this;
      const w = 34;
      ctx.fillStyle = 'rgba(10,10,10,0.55)';
      ctx.fillRect(c.x - w / 2, c.y - 40, w, 4.6);
      ctx.fillStyle = c.kind === 'wraith' ? '#bfe8ff' : '#e05a4e';
      ctx.fillRect(c.x - w / 2 + 0.7, c.y - 39.3, (w - 1.4) * clamp(c.hp / c.maxHp, 0, 1), 3.2);
    }
    if (c.hitFlash > 0) {
      const { ctx } = this;
      ctx.fillStyle = `rgba(255,255,255,${c.hitFlash * 0.45})`;
      ctx.beginPath(); ctx.arc(c.x, c.y - 8, CREATURES[c.kind].radius + 5, 0, Math.PI * 2); ctx.fill();
    }
    if (c.held) {
      const { ctx } = this;
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('SNARED', c.x, c.y - 48);
    }
  }

  drawWolf(game, c) {
    const { ctx } = this;
    const bob = Math.sin(c.phase * 2.2) * 1.6;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 6, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 6 + bob * 0.3, 20, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.wolfBelly;
    ctx.beginPath(); ctx.ellipse(c.x + 1, c.y - 2 + bob * 0.3, 15, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    // Head, ears, tail — the silhouette reads before the colour does.
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath(); ctx.arc(c.x + 19, c.y - 12 + bob * 0.3, 8.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x + 13, c.y - 18 + bob * 0.3); ctx.lineTo(c.x + 16, c.y - 25 + bob * 0.3); ctx.lineTo(c.x + 19, c.y - 18 + bob * 0.3);
    ctx.moveTo(c.x + 21, c.y - 18 + bob * 0.3); ctx.lineTo(c.x + 25, c.y - 24 + bob * 0.3); ctx.lineTo(c.x + 27, c.y - 17 + bob * 0.3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.wolf;
    ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(c.x - 18, c.y - 8 + bob * 0.3); ctx.quadraticCurveTo(c.x - 27, c.y - 13, c.x - 29, c.y - 5 + bob); ctx.stroke();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath(); ctx.arc(c.x + 22, c.y - 13 + bob * 0.3, 1.9, 0, Math.PI * 2); ctx.fill();
  }

  drawBoar(game, c) {
    const { ctx } = this;
    const windup = c.state === 'windup';
    const shake = windup ? Math.sin(game.time * 40) * 1.6 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.27)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 8, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.boar;
    ctx.beginPath(); ctx.ellipse(c.x + shake, c.y - 6, 26, 14.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.boarDark;
    ctx.beginPath(); ctx.ellipse(c.x + 8 + shake, c.y - 9, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    // Bristle ridge along the spine.
    ctx.strokeStyle = PALETTE.boarDark;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    for (let i = 0; i <= 6; i += 1) {
      const x = c.x - 14 + i * 4.6 + shake;
      const y = c.y - 19 + Math.sin(i * 1.4) * 1.6;
      if (i === 0) ctx.moveTo(x, y + 5); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Snout and tusks at the front.
    ctx.fillStyle = PALETTE.boarDark;
    ctx.beginPath(); ctx.arc(c.x + 25 + shake, c.y - 6, 8.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.boarTusk;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(c.x + 27 + shake, c.y - 1); ctx.quadraticCurveTo(c.x + 33 + shake, c.y + 1, c.x + 32 + shake, c.y - 6); ctx.stroke();
    ctx.fillStyle = '#1d1410';
    ctx.beginPath(); ctx.arc(c.x + 18 + shake, c.y - 11, 2, 0, Math.PI * 2); ctx.fill();
    if (windup) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('!', c.x, c.y - 34);
    }
  }

  drawWraith(game, c) {
    const { ctx } = this;
    const drift = Math.sin(c.phase * 1.4) * 4;
    ctx.fillStyle = 'rgba(160,190,220,0.16)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 8, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    // A tall pale shroud with a torn, waving hem — nothing else in the vale
    // is this shape or this colour.
    ctx.fillStyle = 'rgba(207,214,222,0.88)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 38 + drift);
    ctx.quadraticCurveTo(c.x + 14, c.y - 30 + drift, c.x + 12, c.y - 8 + drift);
    for (let i = 0; i < 4; i += 1) {
      const x = c.x + 12 - (i + 0.5) * 6;
      ctx.quadraticCurveTo(x + 2, c.y + 2 + Math.sin(c.phase * 3 + i) * 3, x - 1, c.y - 6 + drift);
    }
    ctx.quadraticCurveTo(c.x - 14, c.y - 28 + drift, c.x, c.y - 38 + drift);
    ctx.fill();
    ctx.fillStyle = PALETTE.wraithCore;
    ctx.beginPath(); ctx.arc(c.x, c.y - 27 + drift, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.wraithEye;
    ctx.beginPath(); ctx.arc(c.x - 2.6, c.y - 27 + drift, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + 2.6, c.y - 27 + drift, 1.6, 0, Math.PI * 2); ctx.fill();
  }

  drawKeeper(game, k) {
    const { ctx } = this;
    const bob = k.moving ? Math.sin(k.stepPhase) * 1.8 : Math.sin(game.time * 2) * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(k.x, k.y + 8, 16, 5.6, 0, 0, Math.PI * 2); ctx.fill();
    // The cloak: a rust-red teardrop swung toward the facing.
    ctx.save();
    ctx.translate(k.x, k.y + bob * 0.4);
    ctx.rotate(k.facing + Math.PI / 2);
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.quadraticCurveTo(-13, 2, -9, -8);
    ctx.quadraticCurveTo(-4, -15, 0, -15);
    ctx.quadraticCurveTo(4, -15, 9, -8);
    ctx.quadraticCurveTo(13, 2, 0, 15);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.quadraticCurveTo(-9, 0, -6, -8);
    ctx.quadraticCurveTo(0, -12, 6, -8);
    ctx.quadraticCurveTo(9, 0, 0, 11);
    ctx.fill();
    ctx.restore();
    // Head and hair.
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath(); ctx.arc(k.x, k.y - 6 + bob * 0.4, 7.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.hair;
    ctx.beginPath(); ctx.arc(k.x, k.y - 9 + bob * 0.4, 7.2, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    // The axe, and its swing arc while it falls.
    const ax = k.x + Math.cos(k.facing) * 17;
    const ay = k.y + Math.sin(k.facing) * 17 + bob * 0.4;
    ctx.strokeStyle = PALETTE.pineTrunk;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(k.x, k.y + bob * 0.4); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = PALETTE.stone;
    ctx.beginPath(); ctx.arc(ax, ay, 4.6, 0, Math.PI * 2); ctx.fill();
    if (k.swingTimer > 0) {
      ctx.strokeStyle = 'rgba(255,240,210,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(k.x, k.y, 44, k.facing - 0.9, k.facing + 0.55);
      ctx.stroke();
    }
    // A lit torch rides the other hand: a small flame, always drawn so its
    // light hole in the darkness has a visible source.
    if (k.torch) {
      const tx = k.x + Math.cos(k.facing + 2.2) * 14;
      const ty = k.y + Math.sin(k.facing + 2.2) * 14;
      ctx.strokeStyle = PALETTE.pineTrunk;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(k.x, k.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath(); ctx.ellipse(tx, ty - 4, 3.6, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath(); ctx.ellipse(tx, ty - 3, 1.8, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (k.hurtTimer > 0.25) {
      ctx.fillStyle = `rgba(220,60,40,${(k.hurtTimer - 0.25) * 0.9})`;
      ctx.beginPath(); ctx.arc(k.x, k.y - 4, 17, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawParticles(game) {
    const { ctx } = this;
    for (const p of game.effects.particles) {
      ctx.globalAlpha = game.effects.particleAlpha(p);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(game) {
    const { ctx } = this;
    ctx.font = `bold 13.5px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of game.effects.floaters) {
      const alpha = clamp(1.25 - f.age / f.life, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(16,12,6,0.85)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Night is a sheet of dark laid over the world with holes cut where the
   * light is: campfires wide, a torch narrow, the keeper a candle's worth.
   * Whatever the dark covers is still drawn — it is simply not seen, which is
   * the whole danger of the vale after dusk.
   */
  drawDarkness(game, cam) {
    const darkness = (1 - game.daylight) * DAY.nightDarkness;
    if (darkness <= 0.02) return;
    const { ctx } = this;
    const lc = this.lightCanvas;
    const w = Math.ceil(this.viewWidth);
    const h = Math.ceil(this.viewHeight);
    if (lc.width !== w || lc.height !== h) { lc.width = w; lc.height = h; }
    const lctx = lc.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(7,9,24,${darkness})`;
    lctx.fillRect(0, 0, w, h);
    lctx.globalCompositeOperation = 'destination-out';
    const rainFactor = game.raining ? 0.62 : 1;
    const cut = (x, y, radius, strength) => {
      const gx = x - cam.x;
      const gy = y - cam.y;
      const grad = lctx.createRadialGradient(gx, gy, 4, gx, gy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
    };
    for (const b of game.world.buildings) {
      if (b.kind !== 'campfire' || !b.lit) continue;
      const flick = 1 + Math.sin(b.flicker) * 0.05;
      cut(b.x, b.y, 305 * rainFactor * flick, 0.97);
    }
    const k = game.player;
    if (k.torch) cut(k.x, k.y, 158, 0.9);
    cut(k.x, k.y, 66, 0.55);
    for (const c of game.creatures.creatures) {
      if (c.kind === 'wraith') cut(c.x, c.y, 44, 0.4); // wraiths carry their own cold light
    }
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(lc, 0, 0, this.width, this.height);
    ctx.restore();
    // Fireflies live in the dark layer: drawn after it, never dimmed by it.
    if (game.daylight < 0.55) {
      ctx.save();
      ctx.setTransform(this.zoom * this.dpr, 0, 0, this.zoom * this.dpr, -cam.x * this.zoom * this.dpr, -cam.y * this.zoom * this.dpr);
      ctx.fillStyle = '#ffe98a';
      for (const f of game.fireflies.flies) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(f.phase * 2));
        ctx.globalAlpha = tw * (0.55 - game.daylight);
        ctx.beginPath(); ctx.arc(f.x, f.y, 1.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  drawWeather(game, cam) {
    const { ctx } = this;
    // Fog: slow pale banks that drift across the low ground after rain.
    if (game.fog > 0.03) {
      ctx.save();
      ctx.setTransform(this.zoom * this.dpr, 0, 0, this.zoom * this.dpr, -cam.x * this.zoom * this.dpr, -cam.y * this.zoom * this.dpr);
      ctx.fillStyle = `rgba(214,222,226,${0.13 * game.fog})`;
      for (let i = 0; i < 7; i += 1) {
        const fx = cam.x + ((i * 331 + game.time * 14) % (this.viewWidth + 320)) - 160;
        const fy = cam.y + ((i * 197) % Math.max(1, this.viewHeight)) + Math.sin(game.time * 0.3 + i) * 16;
        ctx.beginPath(); ctx.ellipse(fx, fy, 190, 42, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (game.raining) {
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.strokeStyle = 'rgba(190,214,235,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const d of game.effects.rainDrops) {
        const x = d.x * this.width;
        const y = d.y * this.height;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4.5, y + 13);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (game.effects.flash > 0.02) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(235,242,255,${game.effects.flash * 0.5})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }
    // Hurt and cold vignettes: the frame itself reports the keeper's state.
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const k = game.player;
    if (k.health < 32) {
      const pulse = 0.24 + 0.1 * Math.sin(game.time * 5);
      const grad = ctx.createRadialGradient(this.width / 2, this.height / 2, this.height * 0.36, this.width / 2, this.height / 2, this.height * 0.78);
      grad.addColorStop(0, 'rgba(160,20,10,0)');
      grad.addColorStop(1, `rgba(160,20,10,${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (k.warmth < 26) {
      const grad = ctx.createRadialGradient(this.width / 2, this.height / 2, this.height * 0.4, this.width / 2, this.height / 2, this.height * 0.8);
      grad.addColorStop(0, 'rgba(140,190,235,0)');
      grad.addColorStop(1, `rgba(140,190,235,${0.3 * (1 - k.warmth / 26)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    ctx.restore();
  }
}
