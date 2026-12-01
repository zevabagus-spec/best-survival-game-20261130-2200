// The interface, painted in the vale's own materials: bark-brown panels with
// bone-coloured lettering and ember accents, the same palette as the world
// it floats over. Four meters — health, hunger, warmth, stamina — because
// those are the four ways the vale kills you; a pack of five slots; a day
// dial; and the crafting panel, which is the game's whole plan on one board.
import { DAY, RECIPES, HUD as HUDCFG, PALETTE, KEEPER } from './config.js';
import { clamp } from './random.js';
import { RECIPE_IDS, canAfford } from './crafting.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.84) {
  ctx.fillStyle = `rgba(34,24,15,${alpha})`;
  ctx.strokeStyle = PALETTE.barkEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function phaseName(dayTime) {
  if (dayTime < DAY.dawnEnd) return 'Dawn';
  if (dayTime < 0.34) return 'Morning';
  if (dayTime < 0.5) return 'Midday';
  if (dayTime < DAY.duskStart) return 'Afternoon';
  if (dayTime < DAY.nightStart) return 'Dusk — build the fire';
  if (dayTime < DAY.nightEnd) return 'Night — stay in the light';
  return 'First light';
}

export class Hud {
  /** Draw everything that is not the world. Transform: 1 unit = 1 CSS px. */
  draw(ctx, game, w, h) {
    if (game.screen === 'play') {
      this.drawMeters(ctx, game);
      this.drawDayDial(ctx, game, w);
      this.drawWeatherPill(ctx, game, w);
      this.drawPack(ctx, game, w, h);
      this.drawControlsHint(ctx, game, h);
      if (game.craftOpen) this.drawCraftPanel(ctx, game, w, h);
    }
    if (game.toastTimer > 0 && game.screen === 'play') this.drawToast(ctx, game, w);
    if (game.screen === 'title') this.drawTitle(ctx, game, w, h);
    if (game.screen === 'over') this.drawEndScreen(ctx, game, w, h, false);
    if (game.screen === 'win') this.drawEndScreen(ctx, game, w, h, true);
  }

  drawMeters(ctx, game) {
    const k = game.player;
    const rows = [
      { label: 'HEALTH', value: k.health, max: 100, color: PALETTE.health, icon: 'heart' },
      { label: 'HUNGER', value: k.hunger, max: 100, color: PALETTE.hunger, icon: 'berry' },
      { label: 'WARMTH', value: k.warmth, max: 100, color: PALETTE.warmth, icon: 'flame' },
      { label: 'STAMINA', value: k.stamina, max: 100, color: PALETTE.stamina, icon: 'bolt' },
    ];
    panel(ctx, 14, 14, 218, 16 + rows.length * 24, 0.82);
    rows.forEach((row, i) => {
      const y = 26 + i * 24;
      this.drawIcon(ctx, row.icon, 30, y + 6, row.color);
      ctx.fillStyle = PALETTE.boneDim;
      ctx.font = `bold 9.5px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(row.label, 44, y + 3.5);
      const barX = 44;
      const barY = y + 6.5;
      const barW = 148;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.roundRect(barX, barY, barW, 7.5, 3.5); ctx.fill();
      const frac = clamp(row.value / row.max, 0, 1);
      ctx.fillStyle = row.color;
      if (frac > 0) {
        ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(7, barW * frac), 7.5, 3.5); ctx.fill();
      }
      // A low meter pulses its number — the eye should catch it unaided.
      const low = row.value < 28;
      ctx.fillStyle = low && Math.sin(game.time * 6) > 0 ? '#ff7a5c' : PALETTE.bone;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(String(Math.ceil(row.value)), 224, y + 10);
      // A lit torch earns a small flame beside the warmth it is saving.
      if (row.icon === 'flame' && game.player.torch) {
        ctx.fillStyle = PALETTE.fireCore;
        ctx.beginPath(); ctx.arc(214, y + 1, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  drawIcon(ctx, icon, x, y, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (icon === 'heart') {
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.bezierCurveTo(x - 8, y - 1, x - 4.5, y - 8, x, y - 3.4);
      ctx.bezierCurveTo(x + 4.5, y - 8, x + 8, y - 1, x, y + 7);
      ctx.fill();
    } else if (icon === 'berry') {
      ctx.beginPath(); ctx.arc(x - 3, y + 1.5, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 3.6, y + 1.5, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 0.3, y - 3, 4.4, 0, Math.PI * 2); ctx.fill();
    } else if (icon === 'flame') {
      ctx.beginPath();
      ctx.moveTo(x, y - 8.5);
      ctx.quadraticCurveTo(x + 6.4, y - 1, x + 4.6, y + 3.4);
      ctx.quadraticCurveTo(x + 3, y + 7.6, x, y + 7.6);
      ctx.quadraticCurveTo(x - 3, y + 7.6, x - 4.6, y + 3.4);
      ctx.quadraticCurveTo(x - 6.4, y - 1, x, y - 8.5);
      ctx.fill();
    } else if (icon === 'bolt') {
      ctx.beginPath();
      ctx.moveTo(x + 2.4, y - 8.5);
      ctx.lineTo(x - 4.8, y + 1.4);
      ctx.lineTo(x - 0.6, y + 1.4);
      ctx.lineTo(x - 2.4, y + 8.5);
      ctx.lineTo(x + 4.8, y - 1.4);
      ctx.lineTo(x + 0.6, y - 1.4);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawDayDial(ctx, game, w) {
    const cx = w / 2;
    panel(ctx, cx - 108, 14, 216, 46, 0.82);
    ctx.fillStyle = PALETTE.bone;
    ctx.font = `bold 14.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${game.day} OF ${DAY.daysToWin}`, cx, 34);
    ctx.fillStyle = PALETTE.boneDim;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(phaseName(game.dayTime), cx, 51);
    // The dial: a small arc the sun crosses by day, the moon by night.
    const dx = cx - 88;
    const dy = 37;
    ctx.strokeStyle = 'rgba(239,227,200,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(dx, dy, 9, 0, Math.PI * 2); ctx.stroke();
    const ang = -Math.PI / 2 + game.dayTime * Math.PI * 2;
    const night = game.dayTime >= DAY.nightStart || game.dayTime < 0.02;
    ctx.fillStyle = night ? '#cfd6de' : PALETTE.fireCore;
    ctx.beginPath(); ctx.arc(dx + Math.cos(ang) * 9, dy + Math.sin(ang) * 9, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  drawWeatherPill(ctx, game, w) {
    const lines = [];
    if (game.raining) lines.push(game.stormy ? 'Storm — lightning' : 'Rain — fires dim');
    else if (game.fog > 0.25) lines.push('Fog over the low ground');
    else lines.push('Clear skies');
    if (game.isNight) lines.push(`Night ${game.nightNumber} — the pack is out`);
    panel(ctx, w - 226, 14, 212, lines.length > 1 ? 46 : 32, 0.82);
    ctx.fillStyle = PALETTE.bone;
    ctx.font = `bold 11.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(lines[0], w - 120, 32);
    if (lines[1]) {
      ctx.fillStyle = '#ff9a7a';
      ctx.font = `11px ${FONT}`;
      ctx.fillText(lines[1], w - 120, 49);
    }
  }

  drawPack(ctx, game, w, h) {
    const slots = HUDCFG.slots;
    const slotW = 62;
    const total = slots.length * slotW + (slots.length - 1) * 7;
    const x0 = (w - total) / 2;
    const y = h - 76;
    slots.forEach((res, i) => {
      const x = x0 + i * (slotW + 7);
      panel(ctx, x, y, slotW, 62, 0.86);
      this.drawItemIcon(ctx, res, x + slotW / 2, y + 24);
      ctx.fillStyle = PALETTE.bone;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(game.player.inventory[res] ?? 0), x + slotW / 2, y + 52);
      const eatKey = HUDCFG.slotKeys[res];
      if (eatKey) {
        ctx.fillStyle = PALETTE.boneDim;
        ctx.font = `9px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(`eat ${eatKey}`, x + slotW - 5, y + 11);
      }
    });
    ctx.fillStyle = 'rgba(239,227,200,0.75)';
    ctx.font = `10.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('THE PACK', w / 2, y - 6);
  }

  drawItemIcon(ctx, res, x, y) {
    if (res === 'wood') {
      ctx.fillStyle = '#7d5834';
      ctx.beginPath(); ctx.roundRect(x - 13, y - 5, 26, 10, 5); ctx.fill();
      ctx.fillStyle = '#a97d4e';
      ctx.beginPath(); ctx.arc(x + 9, y, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7d5834';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x + 9, y, 2.2, 0, Math.PI * 2); ctx.stroke();
    } else if (res === 'stone') {
      ctx.fillStyle = PALETTE.stone;
      ctx.beginPath();
      ctx.moveTo(x - 11, y + 6); ctx.lineTo(x - 6, y - 7); ctx.lineTo(x + 4, y - 10);
      ctx.lineTo(x + 12, y - 2); ctx.lineTo(x + 9, y + 6); ctx.closePath(); ctx.fill();
    } else if (res === 'berry') {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath(); ctx.arc(x - 5, y + 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 6, y + 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.berryLeaf;
      ctx.fillRect(x - 1.4, y - 13, 2.8, 5);
    } else if (res === 'mushroom') {
      ctx.fillStyle = PALETTE.mushroomStem;
      ctx.fillRect(x - 3, y - 2, 6, 9);
      ctx.fillStyle = PALETTE.mushroomCap;
      ctx.beginPath(); ctx.arc(x, y - 2, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,210,0.8)';
      ctx.beginPath(); ctx.arc(x - 4, y - 7, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 4.4, y - 5.4, 1.4, 0, Math.PI * 2); ctx.fill();
    } else if (res === 'meat') {
      ctx.fillStyle = '#a03d31';
      ctx.beginPath(); ctx.ellipse(x - 2, y, 11, 8, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.boarTusk;
      ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(x + 5, y + 4); ctx.lineTo(x + 12, y + 9); ctx.stroke();
      ctx.fillStyle = PALETTE.boarTusk;
      ctx.beginPath(); ctx.arc(x + 13, y + 10, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawControlsHint(ctx, game, h) {
    ctx.fillStyle = 'rgba(239,227,200,0.62)';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Mouse aim · Click strike · Shift sprint · C craft · M mute', 16, h - 18);
  }

  drawToast(ctx, game, w) {
    const alpha = clamp(game.toastTimer / 0.7, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold 15.5px ${FONT}`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(game.toast).width + 34;
    panel(ctx, w / 2 - tw / 2, 72, tw, 32, 0.78);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(game.toast, w / 2, 93);
    ctx.restore();
  }

  drawCraftPanel(ctx, game, w, h) {
    const panelW = 342;
    const panelH = 44 + RECIPE_IDS.length * 52 + 8;
    const x = w - panelW - 14;
    const y = Math.max(70, (h - panelH) / 2);
    panel(ctx, x, y, panelW, panelH, 0.92);
    ctx.fillStyle = PALETTE.fireCore;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('CRAFTING — WHAT THE PACK CAN BECOME', x + 14, y + 26);
    const nearFire = game.world.nearFire(game.player.x, game.player.y, KEEPER.warmthRadius + 45);
    ctx.fillStyle = nearFire ? '#9fd48a' : '#ff9a7a';
    ctx.font = `10.5px ${FONT}`;
    ctx.fillText(nearFire ? 'Beside a fire: cooking is possible.' : 'No fire in reach: cooking recipes wait.', x + 14, y + 41);
    RECIPE_IDS.forEach((id, i) => {
      const recipe = RECIPES[id];
      const ry = y + 52 + i * 52;
      const afford = canAfford(id, game.player.inventory);
      const blocked = recipe.needsFire && !nearFire;
      ctx.fillStyle = afford && !blocked ? 'rgba(255,233,168,0.13)' : 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.roundRect(x + 8, ry, panelW - 16, 46, 6); ctx.fill();
      ctx.fillStyle = afford && !blocked ? PALETTE.fireCore : 'rgba(239,227,200,0.4)';
      ctx.font = `bold 12.5px ${FONT}`;
      ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 14, ry + 17);
      const cost = Object.entries(recipe.cost)
        .map(([res, amt]) => {
          const have = game.player.inventory[res] ?? 0;
          return `${res} ${have}/${amt}`;
        })
        .join(' · ');
      ctx.fillStyle = afford ? '#9fd48a' : '#e08a7a';
      ctx.font = `10.5px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(cost + (recipe.needsFire ? ' · at fire' : ''), x + panelW - 14, ry + 17);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(239,227,200,0.78)';
      ctx.font = `10px ${FONT}`;
      ctx.fillText(recipe.blurb, x + 14, ry + 33, panelW - 28);
    });
  }

  drawTitle(ctx, game, w, h) {
    ctx.fillStyle = 'rgba(8,10,6,0.55)';
    ctx.fillRect(0, 0, w, h);
    const pw = Math.min(620, w - 40);
    panel(ctx, (w - pw) / 2, h * 0.2, pw, 330, 0.9);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.fireCore;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('A S H E N V A L E', w / 2, h * 0.2 + 66);
    ctx.fillStyle = PALETTE.bone;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Keeper of the Last Hearth', w / 2, h * 0.2 + 94);
    ctx.fillStyle = PALETTE.boneDim;
    ctx.font = `13.5px ${FONT}`;
    const lines = [
      'The vale is generous by day and honest by night.',
      'Gather pinewood, flint, berries and meat. Build a campfire before dusk,',
      'raise palisades and snares, cook what you kill — and keep your warmth,',
      'your belly and your blood through five dawns.',
      'Wolves hunt the dark. Wraiths hunt it later. Fire is the only argument.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.2 + 128 + i * 20));
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 14.5px ${FONT}`;
    ctx.fillText('WASD move · E gather · Click strike · C craft · Shift sprint', w / 2, h * 0.2 + 248);
    ctx.fillStyle = PALETTE.bone;
    ctx.font = `bold 16px ${FONT}`;
    if (Math.sin(game.time * 2.4) > -0.3) {
      ctx.fillText('— click or press any key to take up the axe —', w / 2, h * 0.2 + 288);
    }
  }

  drawEndScreen(ctx, game, w, h, won) {
    ctx.fillStyle = won ? 'rgba(10,16,8,0.6)' : 'rgba(14,6,6,0.66)';
    ctx.fillRect(0, 0, w, h);
    const pw = Math.min(560, w - 40);
    panel(ctx, (w - pw) / 2, h * 0.26, pw, 250, 0.92);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.fireCore : '#ff7a5c';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(won ? 'FIVE DAWNS — THE VALE IS KEPT' : 'THE HEARTH WENT DARK', w / 2, h * 0.26 + 58);
    ctx.fillStyle = PALETTE.bone;
    ctx.font = `14.5px ${FONT}`;
    ctx.fillText(
      won ? 'The last hearth still burns, and the vale is yours.'
        : `Night ${Math.max(1, game.nightNumber)} claimed the keeper on day ${game.day}.`,
      w / 2, h * 0.26 + 88,
    );
    ctx.fillStyle = PALETTE.boneDim;
    ctx.font = `13.5px ${FONT}`;
    ctx.fillText(`Gathered ${game.gathered} · Built ${game.built} · Beasts slain ${game.slain} · Nights endured ${game.nightsEndured}`, w / 2, h * 0.26 + 122);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('Press R to begin again', w / 2, h * 0.26 + 168);
  }
}
