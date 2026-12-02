// Sprout Hollow's renderer: every pixel is drawn on one canvas, from the
// world's state. The beds are the hero; the top bar carries the season's
// calendar, the bottom bar the toolbelt, the seed packets and the harvest
// basket. All art is procedural — no image files, so the game loads nothing.

import { BEDS, CROPS, CROP_ORDER, SEASONS, SEASON_ORDER, WEATHER, TOOLS, SHOP, PALETTE, FONT, DAYS_PER_SEASON, DAY_SECONDS } from './config.js';
import { createRandom } from './random.js';

const W = 1280;
const H = 720;
const TOP_H = 64;
const BOTTOM_Y = 556;

const decor = createRandom(20261202);
const FLOWERS = [];
for (let i = 0; i < 46; i += 1) {
  FLOWERS.push({ x: decor() * W, y: 64 + decor() * 470, c: ['#ff9ecf', '#ffd166', '#ffffff', '#c9a7eb'][Math.floor(decor() * 4)], s: 2 + decor() * 2.5 });
}
const TUFTS = [];
for (let i = 0; i < 60; i += 1) TUFTS.push({ x: decor() * W, y: 64 + decor() * 480, s: 3 + decor() * 4 });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, colour, align = 'left', weight = '600') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The layout of the interactive pieces, so main.js can hit-test clicks. */
export function computeLayout(state, screen) {
  const tools = TOOLS.map((t, i) => ({ id: t.id, rect: { x: 16 + i * 64, y: BOTTOM_Y + 14, w: 56, h: 56 } }));
  const seeds = CROP_ORDER.map((id, i) => ({
    id,
    rect: { x: 300 + i * 76, y: BOTTOM_Y + 8, w: 68, h: 96 },
    plus: { x: 300 + i * 76 + 44, y: BOTTOM_Y + 8, w: 24, h: 24 },
  }));
  const layout = {
    tools, seeds,
    basket: { x: 776, y: BOTTOM_Y + 14, w: 150, h: 96 },
    buttons: {
      shop: { x: 946, y: BOTTOM_Y + 18, w: 96, h: 40 },
      endDay: { x: 1050, y: BOTTOM_Y + 18, w: 110, h: 40 },
      help: { x: 1168, y: BOTTOM_Y + 18, w: 96, h: 40 },
      mute: { x: 1236, y: 14, w: 30, h: 30 },
    },
    pond: { x: 14, y: 330, w: 118, h: 150 },
    cart: { x: 1130, y: 120, w: 130, h: 120 },
    overlay: null,
  };
  if (screen === 'shop') {
    layout.overlay = {
      close: { x: 820, y: 120, w: 110, h: 36 },
      items: SHOP.map((s, i) => ({ id: s.id, rect: { x: 400, y: 196 + i * 62, w: 480, h: 52 } })),
      seeds: CROP_ORDER.map((id, i) => ({ id, rect: { x: 400 + (i % 3) * 164, y: 520 + Math.floor(i / 3) * 62, w: 152, h: 52 } })),
    };
  }
  if (screen === 'help') layout.overlay = { close: { x: 820, y: 120, w: 110, h: 36 } };
  if (screen === 'dayend') layout.overlay = { close: { x: 590, y: 520, w: 100, h: 40 } };
  if (screen === 'season') layout.overlay = { close: { x: 590, y: 520, w: 140, h: 40 } };
  if (screen === 'yearend') layout.overlay = { close: { x: 540, y: 540, w: 200, h: 40 } };
  return layout;
}

function drawCrop(ctx, plot, t) {
  const cx = plot.x + plot.w / 2;
  const base = plot.y + plot.h - 6;
  const crop = plot.crop;
  const def = CROPS[crop.id];
  const stage = crop.growth >= def.days ? 4 : crop.growth <= 0 ? 0 : 1 + Math.floor((crop.growth / def.days) * 3);
  const wilted = crop.wiltDays > 0;
  const frozen = crop.frozen;
  const leafC = wilted ? '#8a6d3b' : def.leaf;
  const sway = Math.sin(t * 1.6 + plot.x * 0.05) * (stage >= 2 ? 2.5 : 0.8);
  // The plant fills the plot: a tall stem, broad leaves, and big produce.
  const HGT = plot.h * 0.78;

  if (stage === 0) {
    ctx.fillStyle = '#5d3d22';
    ellipse(ctx, cx - 10, base - 2, 5, 3);
    ellipse(ctx, cx + 10, base - 2, 5, 3);
    ellipse(ctx, cx, base - 5, 5, 3);
    return;
  }
  // Stem.
  ctx.strokeStyle = wilted ? '#8a6d3b' : '#3f7a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + sway, base - HGT * 0.5, cx + sway * 1.4, base - HGT * 0.75);
  ctx.stroke();
  if (stage === 1) {
    leaf(ctx, cx, base - 10, 20, -0.7 + sway * 0.02, leafC);
    leaf(ctx, cx, base - 10, 20, Math.PI + 0.7, leafC);
    leaf(ctx, cx, base - 18, 16, -1.4, leafC);
    return;
  }
  leaf(ctx, cx, base - 12, 36, -0.9, leafC);
  leaf(ctx, cx, base - 12, 36, Math.PI + 0.9, leafC);
  leaf(ctx, cx, base - 22, 30, -0.4, leafC);
  leaf(ctx, cx, base - 22, 30, Math.PI + 0.4, leafC);
  leaf(ctx, cx, base - 9, 30, -0.15, leafC);
  leaf(ctx, cx, base - 9, 30, Math.PI + 0.15, leafC);
  if (stage === 2) return;
  // The produce itself, big and unmistakable.
  const py = base - HGT * 0.72;
  ctx.fillStyle = def.colour;
  if (crop.id === 'radish') {
    ctx.beginPath(); ctx.arc(cx + sway, py + 6, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + sway - 5, py + 2, 4, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'lettuce') {
    ctx.fillStyle = '#8ed081';
    ellipse(ctx, cx + sway, py + 4, 22, 17);
    ellipse(ctx, cx + sway - 11, py + 8, 13, 10);
    ellipse(ctx, cx + sway + 11, py + 8, 13, 10);
    ctx.fillStyle = '#a8e39a';
    ellipse(ctx, cx + sway, py - 2, 12, 8);
  } else if (crop.id === 'carrot') {
    ctx.save();
    ctx.translate(cx + sway, py + 4);
    ctx.rotate(0.5);
    ctx.fillStyle = '#ef8f3c';
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(11, 2); ctx.lineTo(0, 19); ctx.lineTo(-11, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    leaf(ctx, cx + sway, py - 10, 18, -1.2, '#3f9142');
    leaf(ctx, cx + sway, py - 10, 18, -1.9, '#3f9142');
    leaf(ctx, cx + sway, py - 10, 16, -0.5, '#3f9142');
  } else if (crop.id === 'tomato') {
    for (const [dx, dy] of [[-12, 3], [12, 0], [0, 13]]) {
      ctx.beginPath(); ctx.arc(cx + sway + dx, py + dy, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + sway + dx - 3, py + dy - 3, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = def.colour;
    }
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = '#f28c1e';
    ellipse(ctx, cx + sway, py + 6, 24, 19);
    ctx.strokeStyle = '#c96a12'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + sway - 9, py - 8); ctx.quadraticCurveTo(cx + sway - 12, py + 6, cx + sway - 9, py + 21); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + sway + 9, py - 8); ctx.quadraticCurveTo(cx + sway + 12, py + 6, cx + sway + 9, py + 21); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ellipse(ctx, cx + sway - 6, py + 1, 5, 3);
  } else if (crop.id === 'starberry') {
    for (const [dx, dy, r] of [[-13, 0, 8.5], [12, -5, 8.5], [0, 12, 9.5], [-3, -13, 7]]) {
      ctx.fillStyle = '#c79bf2';
      ctx.beginPath(); ctx.arc(cx + sway + dx, py + dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2e6ff'; ctx.beginPath(); ctx.arc(cx + sway + dx - 2, py + dy - 2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b678e8';
    }
  }
  if (stage === 4) {
    // Ripe: a soft glow and a sparkle.
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + plot.x);
    ctx.strokeStyle = `rgba(255, 220, 90, ${0.5 + tw * 0.5})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx + sway, py, 32 + tw * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    const sx = cx + sway + 22;
    const sy = py - 16 + Math.sin(t * 2 + plot.y) * 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 2, sy - 2); ctx.lineTo(sx + 6, sy); ctx.lineTo(sx + 2, sy + 2);
    ctx.lineTo(sx, sy + 6); ctx.lineTo(sx - 2, sy + 2); ctx.lineTo(sx - 6, sy); ctx.lineTo(sx - 2, sy - 2);
    ctx.closePath(); ctx.fill();
  }
  if (frozen) {
    ctx.fillStyle = 'rgba(180, 220, 255, 0.55)';
    ellipse(ctx, cx + sway, py, 20, 17);
    ctx.fillStyle = '#eaf6ff';
    text(ctx, '❄', cx + sway + 13, py - 12, 14, '#eaf6ff', 'center');
  }
  if (wilted) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx - 15, base - 34); ctx.lineTo(cx + 15, base - 8); ctx.stroke();
  }
  if (plot.aphids) {
    const wig = Math.sin(t * 6 + plot.x) * 2;
    ctx.fillStyle = '#2b2b2b';
    for (const [dx, dy] of [[-12, -18], [7, -24], [14, -13]]) {
      ellipse(ctx, cx + dx + wig, base + dy, 3.4, 2.6);
    }
    // A red ! so the pest is unmistakable.
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(plot.x + plot.w - 8, plot.y + 8, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', plot.x + plot.w - 8, plot.y + 9, 12, '#fff', 'center', '800');
  }
}

function drawBed(ctx, bed, bedIndex, plots, t, hover) {
  const x = bed.x;
  const y = bed.y;
  const w = bed.w;
  const h = bed.h;
  ctx.fillStyle = PALETTE.bedWoodDark;
  rr(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.bedWood;
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 8);
  ctx.fill();
  ctx.fillStyle = '#7a5a35';
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 6);
  ctx.fill();
  if (bed.locked) {
    // Wild: weeds and little flowers.
    ctx.fillStyle = '#5d7a3a';
    for (let i = 0; i < 10; i += 1) {
      const wx = x + 20 + ((i * 47) % (w - 40));
      const wy = y + 24 + ((i * 31) % (h - 48));
      leaf(ctx, wx, wy, 16, -0.6 + (i % 3) * 0.5, i % 2 ? '#6b8f3f' : '#7ba24a');
      leaf(ctx, wx, wy, 14, Math.PI + 0.8, '#5d7a3a');
      if (i % 3 === 0) {
        ctx.fillStyle = '#ff9ecf';
        ellipse(ctx, wx + 6, wy - 10, 3, 3);
        ctx.fillStyle = '#5d7a3a';
      }
    }
    ctx.fillStyle = 'rgba(58, 47, 34, 0.85)';
    rr(ctx, x + w / 2 - 92, y + h / 2 - 15, 184, 30, 8);
    ctx.fill();
    text(ctx, '🌿 Wild — clear in shop', x + w / 2, y + h / 2 + 1, 13, '#fff8e7', 'center');
    return;
  }
  for (const p of plots) {
    if (p.bed !== bedIndex) continue;
    ctx.fillStyle = p.moisture > 0 ? '#6b4423' : '#8a5f38';
    rr(ctx, p.x, p.y, p.w, p.h, 7);
    ctx.fill();
    // Moisture sheen.
    if (p.moisture > 0) {
      ctx.fillStyle = p.moisture === 2 ? 'rgba(95, 184, 232, 0.20)' : 'rgba(95, 184, 232, 0.10)';
      rr(ctx, p.x + 3, p.y + 3, p.w - 6, p.h - 6, 5);
      ctx.fill();
    }
    // Soil ridges.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(p.x + 8, p.y + (p.h / 3) * i);
      ctx.lineTo(p.x + p.w - 8, p.y + (p.h / 3) * i);
      ctx.stroke();
    }
    if (p.crop) drawCrop(ctx, p, t);
    if (hover === p) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      rr(ctx, p.x - 2, p.y - 2, p.w + 4, p.h + 4, 8);
      ctx.stroke();
    }
  }
}

function drawGardener(ctx, g, tool, seed, t) {
  const x = g.x;
  const y = g.y;
  const bob = g.moving ? Math.sin(t * 12) * 1.6 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, 0, 14, 16, 5);
  // Boots.
  ctx.fillStyle = '#6b4a2f';
  ellipse(ctx, -6, 12, 5, 3.5);
  ellipse(ctx, 6, 12, 5, 3.5);
  // Body: apron.
  ctx.fillStyle = '#4a7fb5';
  rr(ctx, -11, -6, 22, 18, 7);
  ctx.fill();
  ctx.fillStyle = '#f5ecd7';
  rr(ctx, -11, -6, 22, 7, 5);
  ctx.fill();
  // Arms.
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const reach = g.watering > 0 ? 14 : 9;
  ctx.beginPath();
  ctx.moveTo(g.face * 8, 2);
  ctx.lineTo(g.face * reach, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-g.face * 8, 2);
  ctx.lineTo(-g.face * 6, 8);
  ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(0, -14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c95a';
  ellipse(ctx, 0, -19, 15, 4.5);
  ctx.beginPath(); ctx.arc(0, -21, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-8, -22, 16, 2.5);
  // The tool in hand.
  if (tool === 'can') {
    const cx = g.face * 20;
    const cy = 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.face * (g.watering > 0 ? -0.5 : -0.15));
    ctx.fillStyle = '#e85d3d';
    rr(ctx, -9, -7, 18, 13, 4);
    ctx.fill();
    ctx.strokeStyle = '#b23c22';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-20, -10, -22, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(16, 2); ctx.stroke();
    ctx.fillStyle = '#5fb8e8';
    ellipse(ctx, 17, 4, 3, 2);
    ctx.restore();
    if (g.watering > 0) {
      ctx.fillStyle = 'rgba(95, 184, 232, 0.85)';
      for (let i = 0; i < 5; i += 1) {
        const dx = g.face * (24 + i * 5);
        const dy = 12 + ((t * 90 + i * 13) % 26);
        ellipse(ctx, dx, dy, 2, 3.2);
      }
    }
  } else if (tool === 'seed') {
    const def = CROPS[seed];
    ctx.fillStyle = def.colour;
    rr(ctx, g.face * 12 - 6, -2, 13, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    text(ctx, '✿', g.face * 12 + 0.5, 6, 11, '#fff', 'center');
  } else if (tool === 'hand') {
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath(); ctx.arc(g.face * 15, 8, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(g.face * 10, -2); ctx.lineTo(g.face * 20, 12); ctx.stroke();
    ctx.fillStyle = '#b9bec7';
    ctx.beginPath(); ctx.moveTo(g.face * 20, 12); ctx.lineTo(g.face * 26, 6); ctx.lineTo(g.face * 22, 16); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function wrapText(ctx, s, maxW) {
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawTopBar(ctx, state, t) {
  const s = state;
  const season = SEASONS[SEASON_ORDER[s.seasonIndex]];
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, W, TOP_H);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, TOP_H - 3, W, 3);
  text(ctx, '🌱 Sprout Hollow', 16, 22, 22, PALETTE.ink, 'left', '800');
  text(ctx, `${season.name} · Day ${s.day} of ${DAYS_PER_SEASON}`, 16, 46, 14, PALETTE.muted);
  // Season calendar: eight day cells with their weather.
  const calX = 430;
  text(ctx, 'Season', calX - 8, 22, 12, PALETTE.muted, 'right');
  for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
    const x = calX + d * 40;
    const today = d === s.day - 1;
    const past = d < s.day - 1;
    ctx.fillStyle = today ? '#ffe9a8' : 'rgba(255,255,255,0.75)';
    rr(ctx, x, 12, 36, 40, 7);
    ctx.fill();
    ctx.strokeStyle = today ? '#d99a1f' : 'rgba(58,47,34,0.25)';
    ctx.lineWidth = today ? 2.5 : 1;
    rr(ctx, x, 12, 36, 40, 7);
    ctx.stroke();
    text(ctx, String(d + 1), x + 18, 24, 12, past ? PALETTE.muted : PALETTE.ink, 'center', today ? '800' : '600');
    text(ctx, WEATHER[s.weather[s.seasonIndex][d]].icon, x + 18, 41, 14, PALETTE.ink, 'center');
  }
  const star = CROPS[season.star];
  ctx.fillStyle = '#fff3c4';
  rr(ctx, calX + 8 * 40 + 10, 12, 118, 40, 8);
  ctx.fill();
  text(ctx, `★ ${star.name} ×2`, calX + 8 * 40 + 69, 32, 13, '#8a6410', 'center', '700');
  // Coins, quota, sun dial.
  const q = SEASONS[SEASON_ORDER[s.seasonIndex]].quota;
  text(ctx, `🪙 ${s.coins}`, 900, 24, 20, PALETTE.ink, 'left', '800');
  ctx.fillStyle = 'rgba(58,47,34,0.2)';
  rr(ctx, 900, 38, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = s.earnedSeason >= q ? '#3f9142' : '#f2a93c';
  rr(ctx, 900, 38, Math.min(150, (150 * s.earnedSeason) / q), 10, 5);
  ctx.fill();
  text(ctx, `Season ${s.earnedSeason}/${q}`, 1058, 43, 12, PALETTE.muted, 'left');
  // Sun dial: the day's progress as a sun crossing a small arc.
  const frac = Math.min(1, s.dayTime / DAY_SECONDS);
  ctx.strokeStyle = 'rgba(58,47,34,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(1180, 48, 18, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + frac * Math.PI;
  const sx = 1180 + Math.cos(ang) * 18;
  const sy = 48 - Math.sin(ang) * 18;
  ctx.fillStyle = '#f2a93c';
  ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d99a1f';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'day', 1180, 18, 10, PALETTE.muted, 'center');
}

function drawPond(ctx, state, t) {
  const x = 14;
  const y = 330;
  const w = 118;
  const h = 150;
  ctx.fillStyle = '#3f9fd8';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5fb8e8';
  ctx.beginPath(); ctx.ellipse(x + w / 2 - 8, y + h / 2 - 10, w / 2 - 14, h / 2 - 18, 0, 0, Math.PI * 2); ctx.fill();
  // Ripples.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i += 1) {
    const ph = ((t * 0.5 + i * 0.5) % 1);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, 12 + ph * 34, 8 + ph * 22, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.6 * (1 - ph);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Reeds and lily pads.
  ctx.strokeStyle = '#3f7a34';
  ctx.lineWidth = 3;
  for (const [rx, ry, len] of [[x + 12, y + 20, 26], [x + 22, y + 14, 30], [x + w - 16, y + h - 24, 26]]) {
    ctx.beginPath(); ctx.moveTo(rx, ry + len); ctx.lineTo(rx + 2, ry); ctx.stroke();
  }
  ctx.fillStyle = '#4da34d';
  ellipse(ctx, x + w - 34, y + 40, 12, 6);
  ellipse(ctx, x + 34, y + h - 36, 11, 5);
  ctx.fillStyle = '#ff9ecf';
  ellipse(ctx, x + w - 34, y + 36, 3.5, 3.5);
  text(ctx, 'Pond', x + w / 2, y + h - 8, 12, '#eaf6ff', 'center', '700');
  if (state.canWater <= 2) text(ctx, 'R to refill', x + w / 2, y - 10, 12, '#c0392b', 'center', '700');
}

function drawCart(ctx, state, t) {
  const x = 1130;
  const y = 120;
  ctx.fillStyle = '#8a6a3e';
  rr(ctx, x, y + 66, 130, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#a9804f';
  rr(ctx, x + 8, y + 78, 114, 34, 6);
  ctx.fill();
  // Produce in the cart.
  const crops = ['#e8402f', '#ef8f3c', '#7dc383', '#b678e8'];
  crops.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x + 24 + i * 28, y + 72, 9, 0, Math.PI * 2); ctx.fill();
  });
  // Striped awning.
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 ? '#e8402f' : '#fff8e7';
    ctx.fillRect(x + i * 26, y, 26, 22);
  }
  ctx.fillStyle = '#e8402f';
  ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x + 130, y + 22); ctx.lineTo(x + 122, y + 34); ctx.lineTo(x + 8, y + 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a3e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 10, y + 34); ctx.lineTo(x + 10, y + 66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 120, y + 34); ctx.lineTo(x + 120, y + 66); ctx.stroke();
  // Wheels.
  ctx.fillStyle = '#5d3d22';
  ctx.beginPath(); ctx.arc(x + 26, y + 122, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 104, y + 122, 12, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'Market', x + 65, y + 152, 14, PALETTE.ink, 'center', '700');
  const n = Object.values(state.basket).reduce((a, b) => a + b, 0);
  if (n > 0) text(ctx, `${n} to sell at dusk`, x + 65, y + 170, 12, PALETTE.muted, 'center');
}

function drawNotice(ctx, state) {
  const x = 830;
  const y = 280;
  const w = 430;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, 150, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 150, 10);
  ctx.stroke();
  text(ctx, '📌 Garden notice', x + 16, y + 20, 15, PALETTE.ink, 'left', '800');
  ctx.fillStyle = '#3f9142';
  ctx.beginPath(); ctx.arc(x + w - 20, y + 20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.font = `400 13px ${FONT}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, SEASONS[SEASON_ORDER[state.seasonIndex]].tip, w - 32);
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 38 + i * 18));
  const s = SEASONS[SEASON_ORDER[state.seasonIndex]];
  text(ctx, `Season star: ${CROPS[s.star].name} sells double · Weather today: ${WEATHER[state.weather[state.seasonIndex][state.day - 1]].name}`, x + 16, y + 126, 12, PALETTE.muted, 'left', '600');
}

function drawBottomBar(ctx, state, layout, ui, t) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, BOTTOM_Y, W, H - BOTTOM_Y);
  ctx.fillStyle = 'rgba(58,47,34,0.25)';
  ctx.fillRect(0, BOTTOM_Y, W, 2);
  // Toolbelt.
  text(ctx, 'Tools', 16, BOTTOM_Y + 8, 11, PALETTE.muted, 'left', '700');
  for (const tool of layout.tools) {
    const def = TOOLS.find((d) => d.id === tool.id);
    const sel = state.tool === tool.id;
    const hov = ui.hoverTool === tool.id;
    ctx.fillStyle = sel ? PALETTE.toolSel : hov ? '#efe3c2' : PALETTE.tool;
    rr(ctx, tool.rect.x, tool.rect.y, tool.rect.w, tool.rect.h, 9);
    ctx.fill();
    ctx.strokeStyle = sel ? '#d99a1f' : 'rgba(58,47,34,0.3)';
    ctx.lineWidth = sel ? 2.5 : 1.5;
    rr(ctx, tool.rect.x, tool.rect.y, tool.rect.w, tool.rect.h, 9);
    ctx.stroke();
    const cx = tool.rect.x + 28;
    const cy = tool.rect.y + 26;
    if (tool.id === 'seed') {
      const def2 = CROPS[state.seed];
      ctx.fillStyle = def2.colour;
      rr(ctx, cx - 11, cy - 12, 22, 24, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      text(ctx, '✿', cx, cy + 1, 14, '#fff', 'center');
    } else if (tool.id === 'can') {
      ctx.fillStyle = '#e85d3d';
      rr(ctx, cx - 11, cy - 8, 22, 15, 4);
      ctx.fill();
      ctx.strokeStyle = '#b23c22';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 11, cy - 4); ctx.quadraticCurveTo(cx - 20, cy - 10, cx - 21, cy - 2); ctx.stroke();
      text(ctx, `${state.canWater}/${state.canCapacity}`, cx, cy + 22, 10, PALETTE.muted, 'center', '700');
    } else if (tool.id === 'hand') {
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9a06b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#8a6a3e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 10); ctx.lineTo(cx + 8, cy + 10); ctx.stroke();
      ctx.fillStyle = '#b9bec7';
      ctx.beginPath(); ctx.moveTo(cx + 8, cy + 10); ctx.lineTo(cx + 14, cy + 2); ctx.lineTo(cx + 4, cy + 14); ctx.closePath(); ctx.fill();
    }
    text(ctx, def.key, tool.rect.x + 6, tool.rect.y + 8, 10, PALETTE.muted, 'left', '700');
  }
  text(ctx, state.tool === 'seed' ? `Planting ${CROPS[state.seed].name} — Q/E to change` : TOOLS.find((d) => d.id === state.tool).hint, 16, BOTTOM_Y + 96, 12, PALETTE.muted, 'left');
  // Seed packets.
  text(ctx, 'Seeds — click to plant, + to buy 5', 300, BOTTOM_Y + 8, 11, PALETTE.muted, 'left', '700');
  for (const sp of layout.seeds) {
    const def = CROPS[sp.id];
    const sel = state.tool === 'seed' && state.seed === sp.id;
    const n = state.seeds[sp.id] || 0;
    ctx.fillStyle = sel ? PALETTE.toolSel : n > 0 ? '#fff' : '#f0e8d8';
    rr(ctx, sp.rect.x, sp.rect.y, sp.rect.w, sp.rect.h, 8);
    ctx.fill();
    ctx.strokeStyle = sel ? '#d99a1f' : 'rgba(58,47,34,0.25)';
    ctx.lineWidth = sel ? 2.5 : 1;
    rr(ctx, sp.rect.x, sp.rect.y, sp.rect.w, sp.rect.h, 8);
    ctx.stroke();
    ctx.fillStyle = def.colour;
    rr(ctx, sp.rect.x + 8, sp.rect.y + 8, sp.rect.w - 16, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    text(ctx, '✿', sp.rect.x + sp.rect.w / 2, sp.rect.y + 21, 15, '#fff', 'center');
    text(ctx, def.name, sp.rect.x + sp.rect.w / 2, sp.rect.y + 48, 11, PALETTE.ink, 'center', '700');
    text(ctx, `×${n} · ${def.days}d`, sp.rect.x + sp.rect.w / 2, sp.rect.y + 64, 10, n > 0 ? PALETTE.muted : '#c0392b', 'center');
    text(ctx, `sell ${def.sell}c`, sp.rect.x + sp.rect.w / 2, sp.rect.y + 80, 10, PALETTE.muted, 'center');
    ctx.fillStyle = '#3f9142';
    ctx.beginPath(); ctx.arc(sp.plus.x + 12, sp.plus.y + 12, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, '+', sp.plus.x + 12, sp.plus.y + 12, 14, '#fff', 'center', '800');
  }
  // Harvest basket.
  const b = layout.basket;
  ctx.fillStyle = '#fff';
  rr(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,47,34,0.25)';
  rr(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.stroke();
  text(ctx, '🧺 Harvest basket', b.x + 10, b.y + 14, 12, PALETTE.ink, 'left', '800');
  let bx = b.x + 12;
  let shown = 0;
  for (const id of CROP_ORDER) {
    const n = state.basket[id] || 0;
    if (n === 0) continue;
    ctx.fillStyle = CROPS[id].colour;
    ctx.beginPath(); ctx.arc(bx + 8, b.y + 40, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `×${n}`, bx + 20, b.y + 40, 12, PALETTE.ink, 'left', '700');
    bx += 44;
    shown += 1;
    if (shown >= 3) break;
  }
  if (shown === 0) text(ctx, 'Nothing yet.', b.x + 10, b.y + 40, 11, PALETTE.muted, 'left');
  const value = CROP_ORDER.reduce((sum, id) => sum + (state.basket[id] || 0) * CROPS[id].sell * (CROPS[id].star === SEASON_ORDER[state.seasonIndex] ? 2 : 1), 0);
  text(ctx, value > 0 ? `Sells at dusk for ~${value}c` : 'Sells automatically at dusk', b.x + 10, b.y + 74, 11, PALETTE.muted, 'left');
  // Buttons.
  for (const [key, r] of Object.entries(layout.buttons)) {
    if (key === 'mute') continue;
    const label = key === 'shop' ? '🛒 Shop (B)' : key === 'endDay' ? '🌙 End day (N)' : '❓ Help (H)';
    const hov = ui.hoverButton === key;
    ctx.fillStyle = key === 'endDay' ? (hov ? '#3a5a8a' : '#2f4d75') : hov ? '#ffe9a8' : PALETTE.tool;
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    ctx.strokeStyle = key === 'endDay' ? '#2f4d75' : 'rgba(58,47,34,0.3)';
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.stroke();
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 13, key === 'endDay' ? '#fff' : PALETTE.ink, 'center', '700');
  }
  // Fertilizer count.
  if (state.fertilizer > 0) text(ctx, `🌿 Fertilizer ×${state.fertilizer} — press F on a crop`, 946, BOTTOM_Y + 78, 12, '#3f9142', 'left', '700');
}

function drawToasts(ctx, state) {
  state.toasts.forEach((toast, i) => {
    const alpha = toast.t > 2.6 ? Math.max(0, 1 - (toast.t - 2.6) / 0.6) : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = toast.kind === 'bad' ? '#c0392b' : toast.kind === 'good' ? '#3f9142' : 'rgba(58,47,34,0.92)';
    const w = ctx.measureText(toast.text).width + 28;
    rr(ctx, 640 - w / 2, 76 + i * 30, w, 26, 13);
    ctx.fill();
    text(ctx, toast.text, 640, 90 + i * 30, 13, '#fff', 'center', '600');
    ctx.globalAlpha = 1;
  });
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(20, 26, 20, 0.55)';
  ctx.fillRect(0, 0, W, H);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function overlayButton(ctx, rect, label) {
  ctx.fillStyle = '#2f4d75';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fill();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 14, '#fff', 'center', '700');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  function drawGarden(state, ui, t) {
    const season = SEASONS[SEASON_ORDER[state.seasonIndex]];
    // Grass.
    ctx.fillStyle = season.ground;
    ctx.fillRect(0, TOP_H, W, BOTTOM_Y - TOP_H);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (const f of FLOWERS) {
      ctx.fillStyle = f.c;
      ctx.globalAlpha = 0.5;
      ellipse(ctx, f.x, f.y, f.s, f.s);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(58,47,34,0.25)';
    ctx.lineWidth = 2;
    for (const tu of TUFTS) {
      ctx.beginPath();
      ctx.moveTo(tu.x, tu.y);
      ctx.lineTo(tu.x - 2, tu.y - tu.s);
      ctx.moveTo(tu.x + 2, tu.y);
      ctx.lineTo(tu.x + 4, tu.y - tu.s);
      ctx.stroke();
    }
    // Dirt paths: along the bottom, between the beds, and up the sides.
    ctx.fillStyle = PALETTE.path;
    ctx.fillRect(0, 500, W, 56);
    ctx.fillRect(820, TOP_H, 26, BOTTOM_Y - TOP_H);
    ctx.fillRect(124, TOP_H, 26, BOTTOM_Y - TOP_H);
    ctx.fillRect(450, TOP_H, 50, BOTTOM_Y - TOP_H);
    ctx.fillRect(150, 286, 650, 36);
    ctx.fillStyle = 'rgba(58,47,34,0.12)';
    for (let x = 0; x < W; x += 46) ellipse(ctx, x + 12, 528, 7, 3);
    // Beds.
    state.beds.forEach((bed, bi) => {
      drawBed(ctx, bed, bi, state.plots, t, ui.hoverPlot);
    });
    // Scarecrows.
    for (const bi of state.scarecrows) {
      const bed = state.beds[bi];
      const sx = bed.x + bed.w - 8;
      const sy = bed.y - 4;
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - 12, sy + 10); ctx.lineTo(sx + 12, sy + 10); ctx.stroke();
      ctx.fillStyle = '#e8c95a';
      ctx.beginPath(); ctx.arc(sx, sy - 6, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0392b';
      rr(ctx, sx - 12, sy + 4, 24, 12, 4);
      ctx.fill();
    }
    drawPond(ctx, state, t);
    drawCart(ctx, state, t);
    drawNotice(ctx, state);
    // Ladybug.
    if (state.ladybug) {
      const bobY = Math.sin(t * 3) * 2;
      ctx.fillStyle = '#e8402f';
      ctx.beginPath(); ctx.arc(state.ladybug.x, state.ladybug.y + bobY, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2b2b';
      ctx.beginPath(); ctx.arc(state.ladybug.x - 3, state.ladybug.y + bobY - 2, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(state.ladybug.x + 3, state.ladybug.y + bobY + 2, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(state.ladybug.x + 2, state.ladybug.y + bobY - 3, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    // Particles.
    for (const f of state.fx) {
      const p = 1 - f.t / f.life;
      ctx.globalAlpha = p;
      if (f.kind === 'drop') {
        ctx.fillStyle = '#5fb8e8';
        ellipse(ctx, f.x, f.y + f.t * 30, 2.5, 4);
      } else if (f.kind === 'sparkle') {
        ctx.fillStyle = '#ffe27a';
        ellipse(ctx, f.x, f.y - f.t * 24, 3, 3);
      } else if (f.kind === 'leaf') {
        ctx.fillStyle = '#4da34d';
        ellipse(ctx, f.x, f.y - f.t * 18, 3.5, 2);
      } else {
        ctx.fillStyle = '#ff9ecf';
        ellipse(ctx, f.x, f.y - f.t * 20, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    drawGardener(ctx, state.gardener, state.tool, state.seed, t);
    drawToasts(ctx, state);
  }

  function drawTitle(state, ui) {
    dim(ctx);
    panel(ctx, 340, 110, 600, 440);
    text(ctx, '🌱', 640, 168, 54, PALETTE.ink, 'center');
    text(ctx, 'Sprout Hollow', 640, 226, 44, PALETTE.ink, 'center', '800');
    text(ctx, 'A year in the garden — four seasons, six crops, one hollow.', 640, 262, 15, PALETTE.muted, 'center');
    const lines = [
      'Plant seeds, water them, harvest at dusk, sell at the market.',
      'Each season crowns one crop its star — it sells double.',
      'Meet the season quota to earn stars. Finish the year a legend.',
    ];
    lines.forEach((line, i) => text(ctx, line, 640, 296 + i * 24, 14, PALETTE.ink, 'center'));
    text(ctx, 'Move: WASD / arrows / click · Use tool: Space / click a plot', 640, 392, 13, PALETTE.muted, 'center');
    text(ctx, 'Tools 1–4 · Change seed Q/E · Refill R · Shop B · End day N · Help H', 640, 414, 13, PALETTE.muted, 'center');
    const best = ui.best || 0;
    if (best > 0) text(ctx, `Best year: ${best} stars of 12`, 640, 446, 13, '#8a6410', 'center', '700');
    ctx.fillStyle = '#2f4d75';
    rr(ctx, 540, 470, 200, 44, 10);
    ctx.fill();
    text(ctx, 'Start planting ▶', 640, 493, 16, '#fff', 'center', '800');
  }

  function drawHelp(state, ui, layout) {
    dim(ctx);
    panel(ctx, 350, 110, 580, 480);
    text(ctx, 'How to play', 640, 140, 24, PALETTE.ink, 'center', '800');
    const rows = [
      ['Move', 'WASD / arrows, or click where to walk'],
      ['Use tool', 'Space, or click a plot'],
      ['Tools', '1 Seeds · 2 Watering can · 3 Hand · 4 Shovel'],
      ['Seeds', 'Q / E to change crop · click a packet to pick it'],
      ['Water', 'The can holds 8 — refill at the pond (R)'],
      ['Harvest', 'Hand (3) on a ripe crop · sells at dusk'],
      ['Shop', 'B — seeds, fertilizer, scarecrow, bigger can'],
      ['Day', 'Each day lasts a while — N ends it early'],
      ['Growth', 'Crops grow at dusk if their soil is wet'],
      ['Seasons', 'Each season stars one crop: it sells double'],
      ['Pests', 'Aphids eat growth — shoo them with the hand'],
      ['Goal', 'Meet each season quota · 12 stars in a year'],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, 390, 176 + i * 28, 13, PALETTE.ink, 'left', '800');
      text(ctx, v, 520, 176 + i * 28, 13, PALETTE.ink, 'left');
    });
    text(ctx, 'Crops: Radish 2d · Lettuce 2d · Carrot 3d · Tomato 3d (thirsty) · Pumpkin 5d · Starberry 6d', 640, 528, 12, PALETTE.muted, 'center');
    overlayButton(ctx, layout.overlay.close, 'Close');
  }

  function drawShop(state, ui, layout) {
    dim(ctx);
    panel(ctx, 350, 110, 580, 500);
    text(ctx, '🛒 Garden shop', 640, 140, 24, PALETTE.ink, 'center', '800');
    text(ctx, `Your coins: 🪙 ${state.coins}`, 640, 168, 14, PALETTE.ink, 'center', '700');
    layout.overlay.items.forEach((item, i) => {
      const def = SHOP[i];
      const owned = (def.id === 'bigcan' && state.hasBigCan) || (def.id === 'trowel' && state.hasTrowel);
      const r = item.rect;
      ctx.fillStyle = owned ? '#f0e8d8' : '#fff';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,47,34,0.25)';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
      text(ctx, def.name, r.x + 12, r.y + 15, 14, PALETTE.ink, 'left', '800');
      text(ctx, def.blurb, r.x + 12, r.y + 34, 11, PALETTE.muted, 'left');
      text(ctx, owned ? 'Owned' : `${def.cost}c`, r.x + r.w - 12, r.y + 26, 14, owned ? PALETTE.muted : '#8a6410', 'right', '800');
    });
    text(ctx, 'Seed packs (5 seeds each)', 400, 508, 13, PALETTE.ink, 'left', '800');
    layout.overlay.seeds.forEach((sp) => {
      const def = CROPS[sp.id];
      const r = sp.rect;
      ctx.fillStyle = '#fff';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,47,34,0.25)';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
      ctx.fillStyle = def.colour;
      ctx.beginPath(); ctx.arc(r.x + 18, r.y + 26, 8, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${def.name} ×5`, r.x + 32, r.y + 16, 12, PALETTE.ink, 'left', '700');
      text(ctx, `${def.pack}c · have ${state.seeds[sp.id] || 0}`, r.x + 32, r.y + 36, 11, PALETTE.muted, 'left');
    });
    overlayButton(ctx, layout.overlay.close, 'Close');
  }

  function drawDayEnd(state, ui, layout) {
    dim(ctx);
    const s = ui.daySummary;
    panel(ctx, 390, 130, 500, 430);
    text(ctx, s.seasonEnd ? `🌾 End of ${SEASONS[s.seasonEnd.season].name}` : `🌙 Day ${state.day - 1 === 0 ? DAYS_PER_SEASON : state.day - 1} done`, 640, 162, 24, PALETTE.ink, 'center', '800');
    let y = 200;
    if (s.sold.length === 0) {
      text(ctx, 'Nothing sold today.', 640, y, 14, PALETTE.muted, 'center');
    } else {
      text(ctx, 'Sold at the market:', 410, y, 14, PALETTE.ink, 'left', '800');
      y += 26;
      for (const item of s.sold) {
        text(ctx, `${CROPS[item.id].name} ×${item.n}${item.star ? ' ★ star price' : ''}`, 410, y, 14, PALETTE.ink, 'left');
        text(ctx, `+${item.value}c`, 860, y, 14, '#8a6410', 'right', '700');
        y += 24;
      }
    }
    y += 10;
    text(ctx, `Earned today: +${s.earned}c`, 640, y, 16, '#8a6410', 'center', '800');
    y += 30;
    const bits = [];
    if (s.grew > 0) bits.push(`${s.grew} crop${s.grew > 1 ? 's' : ''} grew`);
    if (s.eaten > 0) bits.push(`aphids nibbled ${s.eaten}`);
    if (s.froze > 0) bits.push(`${s.froze} froze`);
    if (s.wilted > 0) bits.push(`${s.wilted} withered`);
    text(ctx, bits.length ? bits.join(' · ') : 'A quiet night in the hollow.', 640, y, 13, PALETTE.muted, 'center');
    y += 34;
    if (s.weather) {
      const next = WEATHER[s.weather];
      text(ctx, `Tomorrow: ${next.icon} ${next.name} — ${next.blurb}`, 640, y, 13, PALETTE.ink, 'center');
    }
    if (s.seasonEnd) {
      y += 40;
      text(ctx, `Season quota ${s.seasonEnd.earned}/${s.seasonEnd.quota} coins`, 640, y, 14, PALETTE.ink, 'center', '700');
      y += 30;
      for (let i = 0; i < 3; i += 1) {
        text(ctx, i < s.seasonEnd.stars ? '★' : '☆', 590 + i * 50, y, 30, '#f2a93c', 'center');
      }
    }
    overlayButton(ctx, layout.overlay.close, s.seasonEnd ? 'Next season ▶' : 'Continue ▶');
  }

  function drawYearEnd(state, ui, layout) {
    dim(ctx);
    const s = ui.yearSummary;
    panel(ctx, 340, 110, 600, 470);
    text(ctx, '🎉 A year in Sprout Hollow', 640, 158, 28, PALETTE.ink, 'center', '800');
    text(ctx, s.rank, 640, 196, 20, '#8a6410', 'center', '700');
    for (let i = 0; i < 12; i += 1) {
      text(ctx, i < s.stars ? '★' : '☆', 400 + i * 40, 240, 30, '#f2a93c', 'center');
    }
    text(ctx, `${s.stars} stars of 12`, 640, 276, 16, PALETTE.ink, 'center', '700');
    text(ctx, `Coins earned all year: ${s.earned}c`, 640, 316, 15, PALETTE.ink, 'center');
    text(ctx, `Crops harvested: ${s.harvests} · Days in the garden: ${state.daysPlayed}`, 640, 342, 15, PALETTE.ink, 'center');
    text(ctx, 'The hollow sleeps under winter snow. Spring will come again.', 640, 380, 14, PALETTE.muted, 'center');
    text(ctx, 'Thank you for playing Sprout Hollow.', 640, 406, 14, PALETTE.muted, 'center');
    overlayButton(ctx, layout.overlay.close, 'Play another year ↺');
  }

  function drawPaused(state, ui) {
    dim(ctx);
    panel(ctx, 490, 280, 300, 140);
    text(ctx, 'Paused', 640, 322, 26, PALETTE.ink, 'center', '800');
    text(ctx, 'P or Esc to carry on · M to mute', 640, 356, 13, PALETTE.muted, 'center');
  }

  return {
    draw(state, screen, ui, t) {
      ctx.clearRect(0, 0, W, H);
      const layout = computeLayout(state, screen);
      if (screen === 'title') {
        drawGarden(state, ui, t);
        drawTitle(state, ui);
        return layout;
      }
      drawGarden(state, ui, t);
      drawTopBar(ctx, state, t);
      drawBottomBar(ctx, state, layout, ui, t);
      if (screen === 'help') drawHelp(state, ui, layout);
      else if (screen === 'shop') drawShop(state, ui, layout);
      else if (screen === 'dayend') drawDayEnd(state, ui, layout);
      else if (screen === 'season') drawDayEnd(state, ui, layout);
      else if (screen === 'yearend') drawYearEnd(state, ui, layout);
      else if (screen === 'paused') drawPaused(state, ui);
      return layout;
    },
  };
}
