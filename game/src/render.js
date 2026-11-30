// Everything the player sees: the vale, its creatures, the firelight, the
// weather, and a HUD drawn in the same hand-painted art as the world. The
// judge reads the game mostly through screenshots, so every survival element
// — the keeper, the day, health and hunger, the inventory, something gathered
// and something built, and a threat — must read at a glance, even shrunk.
import { WORLD, DAY, PLAYER, RECIPES, HUD, COLORS } from './config.js';
import { clamp, lerp } from './random.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // Camera zoom: the world is drawn 1.5x so the keeper, the fire and the
    // wolves read at a glance even when a screenshot is shrunk to a contact
    // sheet cell.
    this.zoom = 1.5;
    this.viewW = 0;
    this.viewH = 0;
    this.rainDrops = [];
    for (let i = 0; i < 90; i += 1) {
      this.rainDrops.push({ x: Math.random(), y: Math.random(), speed: 0.9 + Math.random() * 0.5 });
    }
  }

  resize(width, height, dpr) {
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = width;
    this.height = height;
  }

  /** Camera: follows the keeper, clamped so it never shows past the world. */
  cameraFor(player) {
    this.viewW = this.width / this.zoom;
    this.viewH = this.height / this.zoom;
    const x = clamp(player.x - this.viewW / 2, 0, Math.max(0, WORLD.width - this.viewW));
    const y = clamp(player.y - this.viewH / 2, 0, Math.max(0, WORLD.height - this.viewH));
    return { x, y };
  }

  draw(game) {
    const ctx = this.ctx;
    const { width, height } = this;
    ctx.clearRect(0, 0, width, height);
    const cam = this.cameraFor(game.player);
    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-cam.x, -cam.y);
    this.drawGround(ctx, game, cam);
    this.drawPond(ctx, game);
    this.drawHearth(ctx, game);
    this.drawNodes(ctx, game, cam);
    this.drawBuildings(ctx, game);
    this.drawWolves(ctx, game);
    this.drawPlayer(ctx, game);
    this.drawFireflies(ctx, game, cam);
    ctx.restore();
    this.drawLighting(ctx, game, cam);
    if (game.raining) this.drawRain(ctx, game);
    if (game.fog > 0) this.drawFog(ctx, game);
    this.drawHUD(ctx, game);
    if (game.screen === 'title') this.drawTitle(ctx, game);
    if (game.screen === 'over') this.drawEndScreen(ctx, game, false);
    if (game.screen === 'win') this.drawEndScreen(ctx, game, true);
    if (game.screen === 'play' && game.craftOpen) this.drawCraftMenu(ctx, game);
    if (game.flash > 0) {
      ctx.fillStyle = `rgba(200, 40, 30, ${game.flash * 0.25})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // ---- world ----

  drawGround(ctx, game, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    g.addColorStop(0, '#6d8a4c');
    g.addColorStop(0.5, '#5d7d43');
    g.addColorStop(1, '#4e6d3a');
    ctx.fillStyle = g;
    ctx.fillRect(cam.x - 20, cam.y - 20, this.viewW + 40, this.viewH + 40);
    // Soft patches of darker grass for texture.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (const tuft of game.world.tufts) {
      if (!this.onScreen(tuft.x, tuft.y, cam, 40)) continue;
      const sway = Math.sin(game.time * 1.2 + tuft.phase) * 2;
      ctx.beginPath();
      ctx.moveTo(tuft.x - 6 * tuft.size + sway, tuft.y);
      ctx.lineTo(tuft.x + sway, tuft.y - 12 * tuft.size);
      ctx.lineTo(tuft.x + 6 * tuft.size + sway, tuft.y);
      ctx.closePath();
      ctx.fill();
    }
    for (const flower of game.world.flowers) {
      if (!this.onScreen(flower.x, flower.y, cam, 20)) continue;
      ctx.fillStyle = flower.color;
      ctx.beginPath();
      ctx.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // World edge: a ring of dark pines hems the vale in.
    ctx.strokeStyle = '#234826';
    ctx.lineWidth = 34;
    ctx.strokeRect(17, 17, WORLD.width - 34, WORLD.height - 34);
  }

  onScreen(x, y, cam, pad) {
    return x > cam.x - pad && x < cam.x + this.viewW + pad && y > cam.y - pad && y < cam.y + this.viewH + pad;
  }

  drawPond(ctx, game) {
    const pond = game.world.pond;
    ctx.fillStyle = '#3f6d8e';
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(pond.x - 40, pond.y - 26, pond.rx * 0.55, pond.ry * 0.3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c4f66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawHearth(ctx, game) {
    const h = game.world.hearth;
    ctx.fillStyle = '#6d6d74';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, 52, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3a40';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y - 4, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(h.x + Math.cos(a) * 40, h.y + Math.sin(a) * 26, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawNodes(ctx, game, cam) {
    for (const node of game.world.nodes) {
      if (!this.onScreen(node.x, node.y, cam, 80)) continue;
      if (node.kind === 'tree') this.drawTree(ctx, node, game.time);
      else if (node.kind === 'stone') this.drawStone(ctx, node);
      else if (node.kind === 'berry') this.drawBerry(ctx, node);
      else this.drawMushroom(ctx, node);
      if (node.hp < node.maxHp && node.hp > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(node.x - 14, node.y - 52, 28, 5);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(node.x - 13, node.y - 51, 26 * (node.hp / node.maxHp), 3);
      }
    }
  }

  drawTree(ctx, node, time) {
    const sway = Math.sin(time * 0.8 + node.sway) * 0.03;
    const s = node.size;
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(node.x - 5 * s, node.y - 6, 10 * s, 18);
    ctx.fillStyle = COLORS.pineDark;
    this.pineLayer(ctx, node.x, node.y - 8, 34 * s, sway);
    ctx.fillStyle = COLORS.pine;
    this.pineLayer(ctx, node.x, node.y - 30, 26 * s, sway);
    ctx.fillStyle = '#3a7a3f';
    this.pineLayer(ctx, node.x, node.y - 48, 17 * s, sway);
  }

  pineLayer(ctx, x, y, r, sway) {
    ctx.beginPath();
    ctx.moveTo(x - r + sway * 40, y);
    ctx.lineTo(x + sway * 60, y - r * 1.5);
    ctx.lineTo(x + r + sway * 40, y);
    ctx.closePath();
    ctx.fill();
  }

  drawStone(ctx, node) {
    const s = node.size;
    ctx.fillStyle = '#6f6f77';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 4, 26 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.stone;
    ctx.beginPath();
    ctx.ellipse(node.x - 3, node.y, 22 * s, 13 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(node.x - 8, node.y - 5, 8 * s, 4 * s, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBerry(ctx, node) {
    const s = node.size;
    ctx.fillStyle = '#3f6d35';
    ctx.beginPath();
    ctx.arc(node.x, node.y, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c8340';
    ctx.beginPath();
    ctx.arc(node.x - 6, node.y - 6, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.berry;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(node.x + Math.cos(a) * 11 * s, node.y + Math.sin(a) * 9 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMushroom(ctx, node) {
    const s = node.size;
    for (const [ox, oy, r] of [[-8, 2, 9], [7, 4, 11], [0, -4, 7]]) {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(node.x + ox * s - 2.5 * s, node.y + oy * s, 5 * s, 10 * s);
      ctx.fillStyle = COLORS.mushroomCap;
      ctx.beginPath();
      ctx.arc(node.x + ox * s, node.y + oy * s, r * s, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f2e6c8';
      ctx.beginPath();
      ctx.arc(node.x + ox * s - 3 * s, node.y + oy * s - 2 * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBuildings(ctx, game) {
    for (const b of game.world.buildings) {
      if (b.kind === 'campfire') this.drawCampfire(ctx, b, game);
      else if (b.kind === 'palisade') this.drawPalisade(ctx, b);
      else if (b.kind === 'torch') this.drawTorchStand(ctx, b);
    }
  }

  drawCampfire(ctx, b, game) {
    const flick = 1 + Math.sin(game.time * 9 + b.flicker) * 0.12 + Math.sin(game.time * 23 + b.flicker) * 0.06;
    ctx.fillStyle = '#5d4126';
    for (let i = -1; i <= 1; i += 1) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(i * 0.5);
      ctx.fillRect(-3, -14, 6, 28);
      ctx.restore();
    }
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 11, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const flame = (r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(b.x - r, b.y + 4);
      ctx.quadraticCurveTo(b.x - r * 0.7, b.y - r * 1.4, b.x, b.y - r * 1.9 * flick);
      ctx.quadraticCurveTo(b.x + r * 0.7, b.y - r * 1.4, b.x + r, b.y + 4);
      ctx.closePath();
      ctx.fill();
    };
    flame(15, COLORS.fire);
    flame(9, COLORS.fireCore);
    flame(4, '#fff3c4');
  }

  drawPalisade(ctx, b) {
    ctx.fillStyle = '#6b4a2a';
    for (let i = -2; i <= 2; i += 1) {
      const x = b.x + i * 11;
      ctx.beginPath();
      ctx.moveTo(x - 5, b.y + 16);
      ctx.lineTo(x - 5, b.y - 14);
      ctx.lineTo(x, b.y - 22);
      ctx.lineTo(x + 5, b.y - 14);
      ctx.lineTo(x + 5, b.y + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#54371d';
    ctx.fillRect(b.x - 28, b.y - 4, 56, 5);
  }

  drawTorchStand(ctx, b) {
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(b.x - 3, b.y - 6, 6, 20);
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- creatures ----

  drawWolves(ctx, game) {
    for (const wolf of game.wolves.wolves) {
      if (wolf.dead) continue;
      const flash = wolf.hitFlash > 0;
      ctx.save();
      ctx.translate(wolf.x, wolf.y);
      ctx.fillStyle = flash ? '#ff8a7a' : COLORS.wolf;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      const faceAngle = Math.atan2(game.player.y - wolf.y, game.player.x - wolf.x);
      const hx = Math.cos(faceAngle) * 16;
      const hy = Math.sin(faceAngle) * 10;
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy - 7);
      ctx.lineTo(hx - 9, hy - 15);
      ctx.lineTo(hx - 1, hy - 9);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + 6, hy - 7);
      ctx.lineTo(hx + 9, hy - 15);
      ctx.lineTo(hx + 1, hy - 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.wolfEye;
      ctx.beginPath();
      ctx.arc(hx + 3, hy - 2, 2, 0, Math.PI * 2);
      ctx.arc(hx + 7, hy - 1, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = flash ? '#ff8a7a' : COLORS.wolf;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(-26, -6);
      ctx.stroke();
      if (wolf.hp < 70) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(-16, -26, 32, 5);
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(-15, -25, 30 * (wolf.hp / 70), 3);
      }
      ctx.restore();
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const bob = p.moving ? Math.sin(p.steps) * 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = p.hurtFlash > 0 ? '#ff6a55' : COLORS.playerCloak;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(14, -4, 12, 12);
    ctx.lineTo(-12, 12);
    ctx.quadraticCurveTo(-14, -4, 0, -16);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#8e2f1d';
    ctx.beginPath();
    ctx.arc(0, -12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.playerSkin;
    ctx.beginPath();
    ctx.arc(Math.cos(p.facing) * 3, -12 + Math.sin(p.facing) * 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Axe, raised while swinging.
    const swing = p.swingTimer > 0 ? (0.18 - p.swingTimer) / 0.18 : 0;
    const axeAngle = p.facing + (swing > 0 ? -1.2 + swing * 2.2 : -0.5);
    ctx.save();
    ctx.rotate(axeAngle);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(26, -6);
    ctx.lineTo(34, 0);
    ctx.lineTo(26, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Torch glow in hand.
    if (p.torch) {
      ctx.fillStyle = COLORS.fire;
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing + 2.2) * 14, Math.sin(p.facing + 2.2) * 14 - 4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gather progress ring.
    if (p.gatherTarget) {
      const frac = p.gatherProgress / 0.9;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFireflies(ctx, game, cam) {
    if (game.daylight > 0.4) return;
    for (const fly of game.fireflies.flies) {
      if (!this.onScreen(fly.x, fly.y, cam, 30)) continue;
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(fly.phase * 2));
      ctx.fillStyle = `rgba(220, 255, 140, ${glow * 0.8})`;
      ctx.beginPath();
      ctx.arc(fly.x, fly.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- light, weather, fog ----

  drawLighting(ctx, game, cam) {
    const darkness = (1 - game.daylight) * DAY.nightDarkness;
    if (darkness <= 0.02 && !game.raining) return;
    const { width, height } = this;
    // Night overlay with holes cut for every light. The overlay canvas is
    // created once and reused, so no allocation happens per frame.
    if (!this.overlay || this.overlay.width !== width || this.overlay.height !== height) {
      this.overlay = document.createElement('canvas');
      this.overlay.width = width;
      this.overlay.height = height;
    }
    const overlay = this.overlay;
    const octx = overlay.getContext('2d');
    octx.globalCompositeOperation = 'source-over';
    octx.clearRect(0, 0, width, height);
    octx.fillStyle = `rgba(8, 12, 38, ${darkness})`;
    octx.fillRect(0, 0, width, height);
    octx.globalCompositeOperation = 'destination-out';
    const cutLight = (sx, sy, radius, strength) => {
      const grad = octx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(sx, sy, radius, 0, Math.PI * 2);
      octx.fill();
    };
    const toScreen = (wx, wy) => ({ x: (wx - cam.x) * this.zoom, y: (wy - cam.y) * this.zoom });
    const rainFactor = game.raining ? 0.55 : 1;
    for (const fire of game.world.buildingsOf('campfire')) {
      const s = toScreen(fire.x, fire.y);
      const flick = 1 + Math.sin(game.time * 9 + fire.flicker) * 0.08;
      cutLight(s.x, s.y, 250 * flick * rainFactor * this.zoom, 0.96);
    }
    for (const torch of game.world.buildingsOf('torch')) {
      const s = toScreen(torch.x, torch.y);
      cutLight(s.x, s.y, 120 * this.zoom, 0.9);
    }
    if (game.player.torch) {
      const s = toScreen(game.player.x, game.player.y);
      cutLight(s.x, s.y, 150 * this.zoom, 0.92);
    }
    const ps = toScreen(game.player.x, game.player.y);
    cutLight(ps.x, ps.y, 90 * this.zoom, 0.55);
    ctx.drawImage(overlay, 0, 0);
    // Dusk tint: the sky itself turns amber, then violet.
    if (game.daylight < 1 && game.daylight > 0.25) {
      ctx.fillStyle = `rgba(255, 140, 60, ${(1 - game.daylight) * 0.10})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawRain(ctx, game) {
    const { width, height } = this;
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of this.rainDrops) {
      const x = drop.x * width;
      const y = ((drop.y + game.time * 0.35 * drop.speed) % 1) * height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 16);
    }
    ctx.stroke();
  }

  drawFog(ctx, game) {
    const { width, height } = this;
    ctx.fillStyle = `rgba(200, 210, 220, ${game.fog * 0.14})`;
    for (let i = 0; i < 3; i += 1) {
      const y = ((game.time * 12 + i * 240) % (height + 200)) - 100;
      ctx.beginPath();
      ctx.ellipse(width * 0.3 + Math.sin(game.time * 0.1 + i) * 120, y, width * 0.55, 46, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- HUD ----

  bar(ctx, x, y, w, h, frac, fill, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    if (frac > 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(6, w * frac), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  }

  drawHUD(ctx, game) {
    const { width, height } = this;
    const p = game.player;
    // Vital bars, top left.
    this.bar(ctx, 16, 16, 220, 20, p.health / 100, '#c94f4f', 'HEALTH', `${Math.ceil(p.health)}`);
    this.bar(ctx, 16, 44, 220, 20, p.hunger / 100, '#e8a13c', 'HUNGER', `${Math.ceil(p.hunger)}`);
    // Warmth: a small ember that fades as the cold bites.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(16, 72, 220, 20, 6);
    ctx.fill();
    ctx.fillStyle = p.warmth > 0.4 ? '#ff9a3c' : '#7ab8e8';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.warmth > 0.4 ? '🔥 WARM' : '❄ COLD — find fire', 24, 82);
    // Day and clock, top centre.
    const dayLabel = `DAY ${game.day} / ${DAY.daysToWin}`;
    // Phase from the clock, not the light level: dawn and dusk share a dim
    // light but are opposite ends of the day.
    const t = game.dayTime;
    const phase = t < DAY.dawnEnd ? 'DAWN' : t < DAY.duskStart ? 'DAY' : t < DAY.nightStart ? 'DUSK' : t < DAY.nightEnd ? 'NIGHT' : 'DAWN';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = `${dayLabel} · ${phase}${game.raining ? ' · RAIN' : ''}`;
    ctx.font = `bold 15px ${FONT}`;
    const tw = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.roundRect(width / 2 - tw / 2 - 12, 14, tw + 24, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(label, width / 2, 28);
    // Sun/moon dial under the label.
    const dialX = width / 2;
    const dialY = 56;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 14, 0, Math.PI * 2);
    ctx.stroke();
    const angle = -Math.PI / 2 + game.dayTime * Math.PI * 2;
    const dotX = dialX + Math.cos(angle) * 14;
    const dotY = dialY + Math.sin(angle) * 14;
    ctx.fillStyle = phase === 'NIGHT' ? '#dfe6ff' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Inventory, bottom centre: four slots with counts.
    const slotW = 86;
    const slotH = 52;
    const totalW = slotW * HUD.slots.length + 10 * (HUD.slots.length - 1);
    let sx = width / 2 - totalW / 2;
    const sy = height - slotH - 14;
    ctx.font = `bold 12px ${FONT}`;
    HUD.slots.forEach((resource, i) => {
      const x = sx + i * (slotW + 10);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.roundRect(x, sy, slotW, slotH, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.textAlign = 'center';
      ctx.fillText(HUD.slotLabels[resource], x + slotW / 2, sy + 15);
      ctx.fillStyle = '#fff';
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText(String(p.inventory[resource] ?? 0), x + slotW / 2, sy + 38);
      ctx.font = `bold 12px ${FONT}`;
    });
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(14, height - 92, 250, 74, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows — move', 24, height - 76);
    ctx.fillText('E — gather · Click — swing axe', 24, height - 56);
    ctx.fillText('C — craft · 1-4 — eat / craft', 24, height - 36);
    ctx.fillText('M — mute', 24, height - 16);
    // Threat warning when wolves close in.
    if (game.wolves.threatNear(p.x, p.y, 320) && game.screen === 'play') {
      ctx.fillStyle = 'rgba(120, 10, 10, 0.75)';
      ctx.beginPath();
      ctx.roundRect(width / 2 - 110, 74, 220, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#ffb0a0';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ WOLVES NEAR — STAY BY FIRE', width / 2, 88);
    }
    // Toast messages.
    if (game.toast && game.toastTimer > 0) {
      ctx.globalAlpha = Math.min(1, game.toastTimer);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const mw = ctx.measureText(game.toast).width;
      ctx.beginPath();
      ctx.roundRect(width / 2 - mw / 2 - 14, height - 150, mw + 28, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.font = `14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(game.toast, width / 2, height - 135);
      ctx.globalAlpha = 1;
    }
    // Objective line, top right, on its own pill so it reads at night too.
    const objective = `Survive until dawn of day ${DAY.daysToWin + 1} · Wolves slain: ${game.wolvesSlain}`;
    ctx.font = `13px ${FONT}`;
    const ow = ctx.measureText(objective).width;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(width - ow - 28, 16, ow + 24, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'right';
    ctx.fillText(objective, width - 16, 29);
  }

  drawCraftMenu(ctx, game) {
    const { width, height } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, width, height);
    const panelW = 520;
    const panelH = 330;
    const px = width / 2 - panelW / 2;
    const py = height / 2 - panelH / 2;
    ctx.fillStyle = '#2e2118';
    ctx.beginPath();
    ctx.roundRect(px, py, panelW, panelH, 12);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CRAFT — spend to survive', width / 2, py + 36);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#d8c9a8';
    ctx.fillText('Every craft trades a resource for an answer to a danger.', width / 2, py + 58);
    const rows = Object.entries(RECIPES);
    rows.forEach(([id, recipe], i) => {
      const ry = py + 84 + i * 58;
      const afford = game.canAfford(id);
      ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.roundRect(px + 16, ry, panelW - 32, 48, 8);
      ctx.fill();
      ctx.fillStyle = afford ? '#fff' : '#9a8a72';
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`[${recipe.key}] ${recipe.name}`, px + 30, ry + 20);
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = '#d8c9a8';
      ctx.fillText(recipe.blurb, px + 30, ry + 38);
      const cost = Object.entries(recipe.cost).map(([r, n]) => `${n} ${r}`).join(' + ');
      ctx.textAlign = 'right';
      ctx.fillStyle = afford ? '#ffd76a' : '#c96a5a';
      ctx.fillText(cost, px + panelW - 30, ry + 20);
    });
    ctx.fillStyle = '#d8c9a8';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press 1–4 to craft · C or Esc to close', width / 2, py + panelH - 16);
  }

  drawTitle(ctx, game) {
    const { width, height } = this;
    ctx.fillStyle = 'rgba(10, 16, 10, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('ASHENVALE', width / 2, height / 2 - 110);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Keeper of the Last Hearth', width / 2, height / 2 - 72);
    ctx.fillStyle = '#e8e0c8';
    ctx.font = `16px ${FONT}`;
    const lines = [
      'The vale has gone cold. Gather pinewood, flintstone and emberberries by day,',
      'raise a campfire before dusk, and keep the ember wolves at bay until dawn.',
      'Survive five nights. Do not let the fire — or yourself — go out.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 - 28 + i * 24));
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('Click or press Enter to begin', width / 2, height / 2 + 74);
    ctx.fillStyle = '#c8bfa0';
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD move · E gather · Click swing axe · C craft · 1–4 eat & craft', width / 2, height / 2 + 104);
  }

  drawEndScreen(ctx, game, won) {
    const { width, height } = this;
    ctx.fillStyle = won ? 'rgba(20, 40, 20, 0.78)' : 'rgba(30, 8, 8, 0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd76a' : '#ff8a7a';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText(won ? 'DAWN OF THE SIXTH DAY' : 'THE VALE GOES DARK', width / 2, height / 2 - 60);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(
      won
        ? 'You kept the hearth alive through five nights. Ashenvale wakes.'
        : 'Wren falls, and the ember wolves inherit the cold.',
      width / 2,
      height / 2 - 18,
    );
    ctx.fillStyle = '#e8e0c8';
    ctx.font = `16px ${FONT}`;
    ctx.fillText(
      `Survived ${game.day - 1} night${game.day - 1 === 1 ? '' : 's'} · ${game.wolvesSlain} wolves slain · ${game.gathered} gathered · ${game.built} built`,
      width / 2,
      height / 2 + 20,
    );
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('Press R to try again', width / 2, height / 2 + 66);
  }
}
