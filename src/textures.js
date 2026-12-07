// Canvas-drawn textures: wall texts, plaques, signs, floor and night sky.
import * as THREE from 'three';
import { EP, EPI, AR, ART, CHAIN, TL, GN, G, QUIZ_MODES } from './data.js';
import { ROOMS, DOORS, ROOM, BOUNDS, HANG } from './layout.js';

export const FT = 'Cinzel, Georgia, serif';
export const FB = 'Figtree, system-ui, sans-serif';
const GOLD = '#e4c06e', GOLD2 = '#fbe7ad', INK = '#f7ede2', MUT = '#d6c2b8', LAPIS = '#7d97ff';

let maxAniso = 4;
export const setMaxAnisotropy = (a) => { maxAniso = a; };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, { srgb = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wrapLines(g, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const test = line ? line + ' ' + word : word;
    if (line && g.measureText(test).width > maxW) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// Largest font size (<= max) at which text fits in maxW.
function fitFont(g, text, weight, family, max, maxW) {
  let s = max;
  for (; s > 10; s -= 2) {
    g.font = `${weight} ${s}px ${family}`;
    if (g.measureText(text).width <= maxW) break;
  }
  return s;
}

function goldFill(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, GOLD2); gr.addColorStop(0.55, GOLD); gr.addColorStop(1, '#b98a33');
  return gr;
}

function plate(g, w, h, r = 28, alpha = 0.34) {
  g.fillStyle = `rgba(12,4,8,${alpha})`;
  g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill();
  g.strokeStyle = 'rgba(228,192,110,.55)'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, r - 8); g.stroke();
}

function diamond(g, x, y, s, color) {
  g.fillStyle = color;
  g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill();
}

function spaced(g, px) {
  if ('letterSpacing' in g) g.letterSpacing = px + 'px';
}

// ---------------------------------------------------------------------------

export function parquetTexture() {
  const S = 1024, rows = 12, ph = S / rows;
  const [c, g] = canvas(S, S);
  const R = rng(11);
  for (let r = 0; r < rows; r++) {
    let x = -R() * 400;
    while (x < S) {
      const len = 320 + R() * 320;
      const l = 17 + R() * 10, h = 22 + R() * 8, s = 42 + R() * 14;
      for (const ox of [0, S]) {
        const px = x - ox;
        g.fillStyle = `hsl(${h} ${s}% ${l}%)`;
        g.fillRect(px, r * ph, len, ph);
        for (let k = 0; k < 7; k++) {
          const gy = r * ph + 4 + R() * (ph - 8);
          g.strokeStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,220,180'},${0.05 + R() * 0.07})`;
          g.lineWidth = 1 + R() * 2;
          g.beginPath(); g.moveTo(px, gy);
          g.bezierCurveTo(px + len * 0.3, gy + (R() - 0.5) * 8, px + len * 0.7, gy + (R() - 0.5) * 8, px + len, gy + (R() - 0.5) * 4);
          g.stroke();
        }
        g.fillStyle = 'rgba(10,4,2,.75)';
        g.fillRect(px, r * ph, 3, ph);
      }
      x += len;
    }
    g.fillStyle = 'rgba(10,4,2,.8)';
    g.fillRect(0, r * ph, S, 3);
  }
  return toTexture(c, { repeat: true });
}

export function ceilingTexture() {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#6a5560'; g.fillRect(0, 0, S, S);
  const p = 34, w = S - p * 2;
  const gr = g.createLinearGradient(p, p, p + w, p + w);
  gr.addColorStop(0, '#4c3a44'); gr.addColorStop(1, '#5a4752');
  g.fillStyle = gr; g.fillRect(p, p, w, w);
  g.strokeStyle = 'rgba(255,230,200,.18)'; g.lineWidth = 4; g.strokeRect(p + 2, p + 2, w - 4, w - 4);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(p + 22, p + 22, w - 44, w - 44);
  return toTexture(c, { repeat: true });
}

export function glowTexture() {
  const S = 256;
  const [c, g] = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,.5)');
  gr.addColorStop(0.65, 'rgba(255,255,255,.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return toTexture(c, { srgb: false });
}

// Light wash of a picture light: brightest just above the painting, fading down and out.
export function washTexture() {
  const W = 256, H = 256;
  const [c, g] = canvas(W, H);
  g.save();
  g.translate(W / 2, H * 0.2);
  g.scale(1, 1.45);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.55);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.75, 'rgba(255,255,255,.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(-W, -H, W * 2, H * 2);
  g.restore();
  return toTexture(c, { srgb: false });
}

export function skyTexture(seed, moon) {
  const S = 512;
  const [c, g] = canvas(S, S);
  const R = rng(seed);
  const gr = g.createRadialGradient(S * 0.5, S * 0.45, 20, S * 0.5, S * 0.5, S * 0.75);
  gr.addColorStop(0, '#17245a'); gr.addColorStop(1, '#070a1c');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const r = R() < 0.92 ? 0.6 + R() * 1.2 : 1.6 + R() * 1.6;
    g.fillStyle = `rgba(255,${235 + R() * 20 | 0},${200 + R() * 55 | 0},${0.35 + R() * 0.65})`;
    g.beginPath(); g.arc(R() * S, R() * S, r, 0, 7); g.fill();
  }
  if (moon) {
    const mx = S * 0.68, my = S * 0.32;
    const halo = g.createRadialGradient(mx, my, 10, mx, my, 120);
    halo.addColorStop(0, 'rgba(255,244,214,.55)'); halo.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = halo; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(mx, my, 34, 0, 7); g.fill();
    g.fillStyle = 'rgba(160,150,120,.35)';
    [[-10, -8, 7], [9, 6, 9], [-4, 14, 5]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, 7); g.fill(); });
  }
  g.strokeStyle = '#120a0e'; g.lineWidth = 14;
  g.strokeRect(7, 7, S - 14, S - 14);
  g.lineWidth = 9;
  g.beginPath(); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke();
  return toTexture(c);
}

export function plaqueTexture(a) {
  const W = 512, H = 256;
  const [c, g] = canvas(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#f7e3a8'); gr.addColorStop(1, '#c99a46');
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 16); g.fill();
  g.strokeStyle = 'rgba(60,35,5,.4)'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 10); g.stroke();
  g.fillStyle = '#2c1a06';
  g.textBaseline = 'top';
  g.font = `800 36px ${FB}`;
  let lines = wrapLines(g, a.t, W - 64);
  if (lines.length > 2) { g.font = `800 30px ${FB}`; lines = wrapLines(g, a.t, W - 64).slice(0, 2); }
  let y = lines.length > 1 ? 34 : 50;
  for (const l of lines) { g.fillText(l, 32, y); y += 40; }
  y += 10;
  g.font = `600 27px ${FB}`;
  g.fillText(AR[a.a].n, 32, y);
  g.font = `400 25px ${FB}`;
  g.fillStyle = '#4a3010';
  g.fillText(`${a.yl} · ${EPI[a.ep].n}`, 32, y + 36);
  return toTexture(c);
}

export function epochTexture(epId) {
  const e = EPI[epId], room = ROOMS.find((r) => r.ep === epId);
  const W = 1024, H = 1408, X = 92, MW = W - X - 70;
  const [c, g] = canvas(W, H);
  plate(g, W, H);
  g.fillStyle = e.c; g.fillRect(40, 70, 12, H - 140);
  g.textBaseline = 'alphabetic';
  g.fillStyle = MUT; g.font = `600 34px ${FB}`; spaced(g, 6);
  g.fillText(`SAL ${room.no}`, X, 130);
  spaced(g, 0);
  const s = fitFont(g, e.n.toUpperCase(), 800, FT, 104, MW);
  g.font = `800 ${s}px ${FT}`;
  g.fillStyle = goldFill(g, 150, 150 + s);
  g.fillText(e.n.toUpperCase(), X, 150 + s);
  let y = 150 + s + 64;
  g.fillStyle = e.c; g.font = `600 40px ${FB}`;
  for (const l of wrapLines(g, e.yrs, MW)) { g.fillText(l, X, y); y += 48; }
  y += 14;
  g.fillStyle = 'rgba(228,192,110,.6)'; g.fillRect(X, y, MW, 3);
  y += 66;
  g.fillStyle = GOLD2; g.font = `italic 600 42px ${FB}`;
  for (const l of wrapLines(g, e.short, MW)) { g.fillText(l, X, y); y += 54; }
  y += 26;
  g.font = `400 33px ${FB}`;
  for (const f of e.feat) {
    const lines = wrapLines(g, f, MW - 46);
    if (y + lines.length * 42 > H - 150) break;
    diamond(g, X + 12, y - 11, 10, e.c);
    g.fillStyle = INK;
    for (const l of lines) { g.fillText(l, X + 46, y); y += 42; }
    y += 16;
  }
  g.fillStyle = GOLD; g.font = `600 30px ${FB}`;
  g.fillText('Klicka för minnesknep och mer  ›', X, H - 86);
  return toTexture(c);
}

export function titleTexture() {
  const W = 2048, H = 1024;
  const [c, g] = canvas(W, H);
  g.textAlign = 'center';
  g.fillStyle = MUT; g.font = `600 46px ${FB}`; spaced(g, 14);
  g.fillText('VÄLKOMMEN TILL', W / 2, 190);
  spaced(g, 0);
  const s = fitFont(g, 'Ludvigs nattmuseum', 800, FT, 190, W - 160);
  g.font = `800 ${s}px ${FT}`;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowOffsetY = 6;
  g.fillStyle = goldFill(g, 240, 240 + s);
  g.fillText('Ludvigs nattmuseum', W / 2, 220 + s);
  g.shadowColor = 'transparent';
  g.fillStyle = GOLD; g.fillRect(W / 2 - 520, 520, 1040, 4);
  diamond(g, W / 2, 522, 16, GOLD2);
  g.fillStyle = INK; g.font = `600 64px ${FB}`;
  g.fillText('Konsthistoria från renässans till impressionism', W / 2, 650);
  g.fillStyle = GOLD2; g.font = `italic 400 56px ${FB}`;
  g.fillText('Museet har stängt – nu är det din tur.', W / 2, 760);
  g.fillStyle = MUT; g.font = `400 44px ${FB}`;
  g.fillText('Femton mästerverk · sju epoker · sexhundra år', W / 2, 870);
  return toTexture(c);
}

export function mnemonicTexture() {
  const W = 1600, H = 894;
  const [c, g] = canvas(W, H);
  plate(g, W, H);
  g.textAlign = 'center';
  g.fillStyle = GOLD; g.font = `800 56px ${FT}`;
  g.fillText('Minnesknep för ordningen', W / 2, 140);
  const rows = [['Rosa', 'Bananer', 'Rullar'], ['Runt', 'Rymden', 'Ikväll']];
  g.textAlign = 'left';
  rows.forEach((words, i) => {
    const y = 300 + i * 120;
    const parts = words.map((w) => [w[0], w.slice(1) + ' ']);
    const big = `800 104px ${FT}`, small = `800 80px ${FT}`;
    let total = 0;
    for (const [a, b] of parts) { g.font = big; total += g.measureText(a).width; g.font = small; total += g.measureText(b).width; }
    let x = (W - total) / 2;
    for (const [a, b] of parts) {
      g.font = big; g.fillStyle = LAPIS; g.fillText(a, x, y); x += g.measureText(a).width;
      g.font = small; g.fillStyle = GOLD2; g.fillText(b, x, y); x += g.measureText(b).width;
    }
  });
  g.textAlign = 'center';
  g.fillStyle = INK; g.font = `600 40px ${FB}`;
  g.fillText('Renässans · Barock · Rokoko · Romantik · Realism · Impressionism', W / 2, 600);
  g.fillStyle = MUT; g.font = `400 34px ${FB}`;
  let y = 690;
  for (const l of wrapLines(g, 'Upplysningstiden är ingen målarstil utan en tidsperiod med nya idéer – den kommer mellan rokokon och romantiken.', W - 260)) { g.fillText(l, W / 2, y); y += 46; }
  return toTexture(c);
}

export function chainTexture() {
  const W = 1600, H = 894;
  const [c, g] = canvas(W, H);
  plate(g, W, H);
  g.textAlign = 'center';
  g.fillStyle = GOLD; g.font = `800 56px ${FT}`;
  g.fillText('Varje stil svarar den förra', W / 2, 140);
  const colW = (W - 160) / 4;
  CHAIN.forEach(([n, sub, col], i) => {
    const row = i < 4 ? 0 : 1, k = i % 4;
    const cx = 80 + colW * k + colW / 2, cy = 300 + row * 280;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.roundRect(cx - colW / 2 + 22, cy - 80, colW - 44, 170, 18); g.fill();
    g.fillStyle = col; g.fillRect(cx - colW / 2 + 22, cy - 80, colW - 44, 8);
    g.fillStyle = col; g.font = `800 40px ${FB}`;
    g.fillText(n, cx, cy);
    g.fillStyle = MUT; g.font = `400 28px ${FB}`;
    wrapLines(g, sub, colW - 70).forEach((l, j) => g.fillText(l, cx, cy + 46 + j * 34));
    g.fillStyle = GOLD; g.font = `800 44px ${FB}`;
    if (i < CHAIN.length - 1 && k < 3) g.fillText('→', cx + colW / 2, cy + 4);
    if (row === 1 && k === 0) g.fillText('→', 56, cy + 4);
  });
  return toTexture(c);
}

export function noteTexture() {
  const W = 1600, H = 700;
  const [c, g] = canvas(W, H);
  plate(g, W, H);
  g.textAlign = 'center';
  g.fillStyle = GOLD; g.font = `800 58px ${FT}`;
  g.fillText('Visste du att…', W / 2, 150);
  g.fillStyle = INK; g.font = `400 46px ${FB}`;
  let y = 270;
  for (const l of wrapLines(g, 'Upplysningstiden är ingen målarstil utan en tidsperiod med nya idéer – den kommer mellan rokokon och romantiken.', W - 240)) { g.fillText(l, W / 2, y); y += 62; }
  g.fillStyle = EPI.upp.c; g.font = `italic 600 42px ${FB}`;
  g.fillText('Förnuftet ska råda framför känslor och vidskepelse.', W / 2, y + 50);
  return toTexture(c);
}

export function missionTexture() {
  const W = 1300, H = 975;
  const [c, g] = canvas(W, H);
  plate(g, W, H, 30, 0.45);
  g.textAlign = 'center';
  g.fillStyle = MUT; g.font = `600 36px ${FB}`; spaced(g, 10);
  g.fillText('NATTVAKTENS', W / 2, 150);
  spaced(g, 0);
  const s = fitFont(g, 'Nattuppdraget', 800, FT, 120, W - 160);
  g.font = `800 ${s}px ${FT}`;
  g.fillStyle = goldFill(g, 170, 170 + s);
  g.fillText('Nattuppdraget', W / 2, 160 + s);
  g.fillStyle = INK; g.font = `400 42px ${FB}`;
  let y = 400;
  for (const l of wrapLines(g, 'Du får ledtrådar – hitta rätt tavla i museet och lös bonusfrågan i målningen.', W - 220)) { g.fillText(l, W / 2, y); y += 56; }
  const bw = 620, bh = 120, by = H - 290;
  const gr = g.createLinearGradient(0, by, 0, by + bh);
  gr.addColorStop(0, '#f6df98'); gr.addColorStop(1, '#c3923f');
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(W / 2 - bw / 2, by, bw, bh, 22); g.fill();
  g.fillStyle = '#2c1a06'; g.font = `800 50px ${FB}`;
  g.fillText('Klicka för att starta', W / 2, by + 78);
  g.fillStyle = MUT; g.font = `400 32px ${FB}`;
  g.fillText('5 uppdrag · XP för varje fynd', W / 2, H - 80);
  return toTexture(c);
}

export function mapTexture() {
  const W = 1024, H = 1138, sc = 22;
  const [c, g] = canvas(W, H);
  plate(g, W, H, 26, 0.5);
  g.textAlign = 'center';
  g.fillStyle = GOLD; g.font = `800 54px ${FT}`;
  g.fillText('Museets karta', W / 2, 96);
  const ox = (W - (BOUNDS.x1 - BOUNDS.x0) * sc) / 2, oz = 136;
  const P = (x, z) => [ox + (x - BOUNDS.x0) * sc, oz + (z - BOUNDS.z0) * sc];
  for (const r of ROOMS) {
    const [x0, z0] = P(r.x0, r.z0), [x1, z1] = P(r.x1, r.z1);
    const col = r.ep ? EPI[r.ep].c : r.c;
    g.fillStyle = col + '40';
    g.fillRect(x0 + 5, z0 + 5, x1 - x0 - 10, z1 - z0 - 10);
    g.strokeStyle = col; g.lineWidth = 5;
    g.strokeRect(x0 + 5, z0 + 5, x1 - x0 - 10, z1 - z0 - 10);
    g.fillStyle = INK; g.font = `800 30px ${FB}`;
    g.fillText(r.ep ? `Sal ${r.no}` : r.short, (x0 + x1) / 2, (z0 + z1) / 2 - 8);
    g.fillStyle = col; g.font = `600 26px ${FB}`;
    g.fillText(r.ep ? r.short : r.mapSub, (x0 + x1) / 2, (z0 + z1) / 2 + 28);
  }
  g.fillStyle = '#1a0b12';
  for (const d of DOORS) {
    const half = 1.3;
    if (d.axis === 'z') { const [x0, z0] = P(d.c - half, d.at - 0.6), [x1, z1] = P(d.c + half, d.at + 0.6); g.fillRect(x0, z0, x1 - x0, z1 - z0); }
    else { const [x0, z0] = P(d.at - 0.6, d.c - half), [x1, z1] = P(d.at + 0.6, d.c + half); g.fillRect(x0, z0, x1 - x0, z1 - z0); }
  }
  // The map hangs on the east wall of the foyer.
  const [px, pz] = P(-7.2, 10.45);
  g.fillStyle = '#ff8585';
  g.beginPath(); g.arc(px, pz, 14, 0, 7); g.fill();
  g.font = `800 26px ${FB}`; g.fillStyle = INK;
  g.fillText('Du är här', px, pz + 48);
  g.fillStyle = MUT; g.font = `400 28px ${FB}`;
  g.fillText(`${HANG.length} verk · följ salarna medsols`, W / 2, H - 52);
  return toTexture(c);
}

export function doorSignTexture(roomId) {
  const r = ROOM[roomId], e = r.ep ? EPI[r.ep] : null;
  const W = 1024, H = 236;
  const [c, g] = canvas(W, H);
  g.textAlign = 'center';
  const name = r.n.toUpperCase();
  const s = fitFont(g, name, 800, FT, 84, W - 220);
  g.font = `800 ${s}px ${FT}`;
  g.fillStyle = goldFill(g, 30, 30 + s);
  g.fillText(name, W / 2, 40 + s * 0.85);
  const tw = g.measureText(name).width;
  const col = e ? e.c : r.c;
  diamond(g, W / 2 - tw / 2 - 44, 40 + s * 0.5, 14, col);
  diamond(g, W / 2 + tw / 2 + 44, 40 + s * 0.5, 14, col);
  g.fillStyle = col; g.font = `600 38px ${FB}`;
  g.fillText(e ? `Sal ${r.no} · ${e.yrs}` : r.sign, W / 2, H - 34);
  return toTexture(c);
}

export function medallionTexture() {
  const S = 512;
  const [c, g] = canvas(S, S);
  const gr = g.createRadialGradient(S * 0.4, S * 0.35, 20, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#fff0bf'); gr.addColorStop(0.5, '#d9ad55'); gr.addColorStop(1, '#7a5418');
  g.fillStyle = gr;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, 7); g.fill();
  g.strokeStyle = 'rgba(60,35,5,.7)'; g.lineWidth = 8;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 28, 0, 7); g.stroke();
  g.fillStyle = '#2c1a06';
  g.beginPath(); g.moveTo(S / 2, 84); g.lineTo(S / 2 + 56, 170); g.lineTo(S / 2 - 56, 170); g.closePath(); g.fill();
  g.textAlign = 'center';
  g.font = `800 74px ${FT}`;
  g.fillText('TITTA UPP!', S / 2, 286);
  g.font = `600 38px ${FB}`;
  g.fillText('Adams skapelse', S / 2, 350);
  g.font = `400 30px ${FB}`;
  g.fillText('Michelangelo, i taket', S / 2, 396);
  return toTexture(c);
}

export function exitTexture() {
  const W = 512, H = 160;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#0d8a45'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#e9fff1'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = '#f2fff6'; g.textAlign = 'center'; g.font = `800 78px ${FB}`;
  g.fillText('UTGÅNG', W / 2, 108);
  return toTexture(c);
}

export function doorLeafTexture() {
  const W = 512, H = 1024;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#2a140c'; g.fillRect(0, 0, W, H);
  const panel = (x, y, w, h) => {
    g.fillStyle = '#331a10'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,210,150,.12)'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.strokeRect(x + 14, y + 14, w - 28, h - 28);
  };
  for (const ox of [0, W / 2]) {
    panel(ox + 34, 50, W / 2 - 68, 430);
    panel(ox + 34, 530, W / 2 - 68, 440);
  }
  g.fillStyle = '#0c0503'; g.fillRect(W / 2 - 3, 0, 6, H);
  g.fillStyle = '#d9ad55';
  g.beginPath(); g.roundRect(W / 2 - 34, 500, 18, 90, 8); g.fill();
  g.beginPath(); g.roundRect(W / 2 + 16, 500, 18, 90, 8); g.fill();
  return toTexture(c);
}

// ---------------------------------------------------------------------------
// Study hall

const IMG_URL = (id) => `${import.meta.env.BASE_URL}img/${id}.jpg`;
const laneName = (e) => e.n.replace(/en$|n$/, '').replace('Upplysningstid', 'Upplysning');

function pill(g, cx, y, text, w = 620, h = 96) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#f6df98'); gr.addColorStop(1, '#c3923f');
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(cx - w / 2, y, w, h, h / 2); g.fill();
  g.fillStyle = '#2c1a06'; g.font = `800 ${Math.round(h * 0.42)}px ${FB}`; g.textAlign = 'center';
  g.fillText(text, cx, y + h * 0.65);
}

// The time band from the original "Tidsresan": the 15 paintings hung on their year above the epochs.
// Drawn in a 3600 × 1080 design space. hits gives each thumbnail's rectangle in uv space so a click
// on the wall can be turned into a painting.
export function timelineTexture(isSeen) {
  const DW = 3600, DH = 1080, k = 5 / 6;
  const [c, g] = canvas(DW * k, DH * k);
  const tex = toTexture(c);
  const Y0 = 1290, Y1 = 1930, X0 = 150, X1 = DW - 150;
  const X = (y) => X0 + ((y - Y0) / (Y1 - Y0)) * (X1 - X0);
  const AXIS = 860, T = 124, STEP = 168;
  const tiers = [];
  const items = ART.slice().sort((a, b) => a.y - b.y).map((a) => {
    let t = 0;
    while (tiers[t] !== undefined && a.y - tiers[t] < 30) t++;
    tiers[t] = a.y;
    return { a, x: X(a.y), top: AXIS - 36 - T - t * STEP };
  });
  const hits = items.map(({ a, x, top }) => ({
    id: a.id, u0: (x - T / 2 - 12) / DW, u1: (x + T / 2 + 12) / DW, v0: 1 - (top + T + 14) / DH, v1: 1 - (top - 46) / DH,
  }));
  const imgs = new Map();

  const draw = () => {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, DW, DH);
    plate(g, DW, DH, 34, 0.42);
    g.textAlign = 'left';
    g.font = `800 84px ${FT}`; g.fillStyle = goldFill(g, 40, 118);
    g.fillText('Tidsresan', X0, 122);
    g.fillStyle = MUT; g.font = `400 38px ${FB}`;
    g.fillText('Sexhundra år på en vägg', X0, 180);
    g.textAlign = 'right'; g.fillStyle = GOLD; g.font = `600 36px ${FB}`;
    g.fillText('Klicka på en tavla så går du till den  ›', X1, 122);

    for (const { a, x, top } of items) {
      const sg = g.createLinearGradient(0, top + T, 0, AXIS);
      sg.addColorStop(0, 'rgba(228,192,110,.9)'); sg.addColorStop(1, 'rgba(228,192,110,.15)');
      g.fillStyle = sg; g.fillRect(x - 1.5, top + T + 8, 3, AXIS - top - T - 8);
      const fg = g.createLinearGradient(x - T / 2, top, x + T / 2, top + T);
      fg.addColorStop(0, '#8a6420'); fg.addColorStop(0.4, '#f6df98'); fg.addColorStop(0.7, '#9b712a'); fg.addColorStop(1, '#f2d98e');
      g.fillStyle = fg; g.fillRect(x - T / 2 - 8, top - 8, T + 16, T + 16);
      const img = imgs.get(a.id);
      if (img) {
        const s = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, x - T / 2, top, T, T);
      } else {
        g.fillStyle = '#120709'; g.fillRect(x - T / 2, top, T, T);
      }
      g.textAlign = 'center'; g.fillStyle = INK; g.font = `600 30px ${FB}`;
      g.fillText(a.yl.slice(0, 4), x, top - 18);
      if (isSeen(a.id)) {
        g.fillStyle = '#6ad8a1';
        g.beginPath(); g.arc(x + T / 2 + 2, top - 2, 20, 0, 7); g.fill();
        g.fillStyle = '#10301f'; g.font = `800 26px ${FB}`;
        g.fillText('✓', x + T / 2 + 2, top + 7);
      }
    }

    g.fillStyle = GOLD; g.fillRect(X0 - 40, AXIS - 2, X1 - X0 + 80, 4);
    g.textAlign = 'center'; g.font = `600 32px ${FB}`;
    for (let y = 1300; y <= 1900; y += 100) {
      g.fillRect(X(y) - 1.5, AXIS, 3, 16);
      g.fillText(String(y), X(y), AXIS + 52);
    }

    const lane = (x0, x1, row, fill, text, color) => {
      const y = 930 + row * 60, h = 50;
      g.fillStyle = fill;
      g.beginPath(); g.roundRect(x0, y, x1 - x0, h, 12); g.fill();
      const s = fitFont(g, text, 800, FB, 30, x1 - x0 - 20);
      g.fillStyle = color; g.font = `800 ${s}px ${FB}`;
      g.fillText(text, (x0 + x1) / 2, y + 35);
    };
    g.save();
    g.beginPath(); g.roundRect(X(1300), 930, X(1400) - X(1300), 50, 12); g.clip();
    g.fillStyle = 'rgba(125,151,255,.22)'; g.fillRect(X(1300), 930, X(1400) - X(1300), 50);
    g.strokeStyle = 'rgba(125,151,255,.45)'; g.lineWidth = 10;
    for (let x = X(1300) - 60; x < X(1400); x += 28) { g.beginPath(); g.moveTo(x, 990); g.lineTo(x + 60, 930); g.stroke(); }
    g.restore();
    g.textAlign = 'center';
    lane(X(1300), X(1400), 0, 'rgba(0,0,0,0)', 'Giotto banar väg', INK);
    for (const e of EP) {
      const [from, to, row] = TL[e.id];
      lane(X(from), X(to), row, e.c, laneName(e), '#1a0d12');
    }
    tex.needsUpdate = true;
  };

  let pending = items.length;
  for (const { a } of items) {
    const img = new Image();
    img.onload = () => { imgs.set(a.id, img); if (--pending === 0) draw(); };
    img.onerror = () => { if (--pending === 0) draw(); };
    img.src = IMG_URL(a.id);
  }
  draw();
  return { tex, hits, draw };
}

// Boards on the side walls of the study hall. They show the visitor's progress, so they can be redrawn.
export function studyBoardTexture(kind) {
  const W = 1440, H = 1000;
  const [c, g] = canvas(W, H);
  const tex = toTexture(c);
  const head = (kicker, title, intro) => {
    g.clearRect(0, 0, W, H);
    plate(g, W, H, 30, 0.45);
    g.textAlign = 'center';
    g.fillStyle = MUT; g.font = `600 32px ${FB}`; spaced(g, 10);
    g.fillText(kicker, W / 2, 104);
    spaced(g, 0);
    g.font = `800 104px ${FT}`; g.fillStyle = goldFill(g, 120, 212);
    g.fillText(title, W / 2, 212);
    g.fillStyle = INK; g.font = `400 36px ${FB}`;
    let y = 282;
    for (const l of wrapLines(g, intro, W - 280)) { g.fillText(l, W / 2, y); y += 46; }
  };
  const draw = ({ box = {}, best = {}, miss = {} } = {}) => {
    if (kind === 'begrepp') {
      head('ORD OCH BEGREPP', 'Begreppen', 'Vänd korten, para ihop motsatserna och slå upp orden i ordlistan.');
      g.textAlign = 'left';
      GN.slice(1).forEach((name, i) => {
        const it = G.filter((x) => x.g === i + 1), n = it.filter((x) => (box[x.t] || 0) >= 2).length;
        const y = 410 + i * 82, x0 = 150, x1 = W - 150;
        g.fillStyle = INK; g.font = `600 32px ${FB}`; g.textAlign = 'left';
        g.fillText(name, x0, y);
        g.fillStyle = n === it.length ? '#6ad8a1' : MUT; g.textAlign = 'right';
        g.fillText(`${n} / ${it.length}`, x1, y);
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.beginPath(); g.roundRect(x0, y + 16, x1 - x0, 14, 7); g.fill();
        if (n) {
          const bg = g.createLinearGradient(x0, 0, x1, 0);
          bg.addColorStop(0, GOLD); bg.addColorStop(1, GOLD2);
          g.fillStyle = bg;
          g.beginPath(); g.roundRect(x0, y + 16, ((x1 - x0) * n) / it.length, 14, 7); g.fill();
        }
      });
      pill(g, W / 2, 850, 'Klicka för att öva');
    } else {
      head('TESTA DIG SJÄLV', 'Quiz & prov', 'Rätt svar i rad bygger en kombo som ger mer XP.');
      const nm = Object.keys(miss).length;
      QUIZ_MODES.forEach((m, i) => {
        const col = i % 2, row = (i / 2) | 0;
        const x = 250 + col * 560, y = 400 + row * 108;
        g.textAlign = 'left';
        g.fillStyle = GOLD2; g.font = `800 34px ${FB}`;
        g.fillText(m.n, x, y);
        const b = best[m.id];
        const sub = m.id === 'miss' ? (nm ? `${nm} frågor att öva på` : 'Inga missar än') : b !== undefined ? `Bästa: ${b} %` : 'Inte spelat än';
        g.fillStyle = m.id !== 'miss' && b !== undefined ? '#6ad8a1' : MUT; g.font = `400 28px ${FB}`;
        g.fillText(sub, x, y + 38);
      });
      pill(g, W / 2, 850, 'Klicka för att starta');
    }
    tex.needsUpdate = true;
  };
  draw();
  return { tex, draw };
}

// The open glossary book on the reading desk.
export function bookTexture() {
  const W = 1024, H = 640;
  const [c, g] = canvas(W, H);
  const page = (x0, x1, flip) => {
    const gr = g.createLinearGradient(flip ? x1 : x0, 0, flip ? x0 : x1, 0);
    gr.addColorStop(0, '#f3e7cb'); gr.addColorStop(0.85, '#e5d3ab'); gr.addColorStop(1, '#a88f63');
    g.fillStyle = gr;
    g.fillRect(x0, 0, x1 - x0, H);
  };
  page(0, W / 2, false);
  page(W / 2, W, true);
  g.fillStyle = 'rgba(60,35,5,.35)'; g.fillRect(W / 2 - 2, 0, 4, H);
  const ink = '#3a2307';
  g.textAlign = 'center';
  g.fillStyle = ink; g.font = `800 62px ${FT}`;
  g.fillText('Ordlistan', W / 4, 200);
  diamond(g, W / 4, 248, 12, '#8a6420');
  g.font = `italic 400 34px ${FB}`;
  g.fillText('Ord och begrepp', W / 4, 320);
  g.font = `400 28px ${FB}`; g.fillStyle = '#6a4a20';
  g.fillText(`${G.length} begrepp i fem grupper`, W / 4, 370);
  g.fillStyle = '#8a6420'; g.font = `600 28px ${FB}`;
  g.fillText('Klicka för att läsa', W / 4, H - 90);
  g.textAlign = 'left';
  g.fillStyle = ink; g.font = `800 38px ${FT}`;
  g.fillText('Innehåll', W / 2 + 60, 140);
  g.font = `400 26px ${FB}`;
  GN.slice(1).forEach((n, i) => {
    let y = 210 + i * 78;
    for (const l of wrapLines(g, `${i + 1}. ${n}`, W / 2 - 120)) { g.fillText(l, W / 2 + 60, y); y += 32; }
  });
  return toTexture(c);
}
