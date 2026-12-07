// Sound effects and confetti, ported from the original.
import { S } from './progress.js';

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

let AC = null;
export const tone = (f, d = 0.18, type = 'sine', wait = 0, vol = 0.12) => {
  if (!S.snd) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + wait;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(vol, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, s + d);
    o.connect(g).connect(AC.destination);
    o.start(s); o.stop(s + d + 0.05);
  } catch { /* audio unavailable */ }
};
export const sOk = () => [784, 988, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', i * 0.07, 0.1));
export const sNo = () => { tone(196, 0.35, 'sine', 0, 0.12); tone(165, 0.4, 'sine', 0.12, 0.1); };
export const sLv = () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, 'triangle', i * 0.09, 0.09));
export const sTap = () => tone(1200, 0.08, 'sine', 0, 0.05);
export const sRoom = () => { tone(523, 0.7, 'triangle', 0, 0.04); tone(784, 0.8, 'triangle', 0.1, 0.035); };

const fx = document.getElementById('fx');
const fc = fx.getContext('2d');
let P = [], running = false;
const COLS = ['#fbe7ad', '#e4c06e', '#7d97ff', '#ffa9cf', '#56c7b8', '#a6e38a', '#ff8a5c', '#ffffff'];
const pick = (a) => a[(Math.random() * a.length) | 0];

const fit = () => {
  const r = devicePixelRatio || 1;
  fx.width = innerWidth * r; fx.height = innerHeight * r;
  fc.setTransform(r, 0, 0, r, 0, 0);
};
addEventListener('resize', fit);
fit();

const star = (x, y, r) => {
  fc.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.38 : r;
    fc.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  fc.closePath(); fc.fill();
};

const loop = () => {
  fc.clearRect(0, 0, innerWidth, innerHeight);
  P = P.filter((p) => p.l > 0);
  for (const p of P) {
    p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.99; p.r0 += p.vr; p.l -= p.dl;
    fc.globalAlpha = Math.max(0, Math.min(1, p.l));
    fc.fillStyle = p.c;
    if (p.s) star(p.x, p.y, p.z);
    else { fc.save(); fc.translate(p.x, p.y); fc.rotate(p.r0); fc.fillRect(-p.z, -p.z / 2, p.z * 2, p.z); fc.restore(); }
  }
  fc.globalAlpha = 1;
  if (P.length) requestAnimationFrame(loop); else running = false;
};
const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };

export const burst = (x, y, n = 70, big = false) => {
  if (RM) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (big ? 7 : 4.5) * (0.4 + Math.random());
    P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (big ? 4 : 2.5), g: 0.14, r0: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, z: 3 + Math.random() * 4, c: pick(COLS), l: 1.4, dl: 0.012 + Math.random() * 0.01, s: Math.random() < 0.35 });
  }
  kick();
};

export const rain = () => {
  if (RM) return;
  for (let i = 0; i < 160; i++) {
    P.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, g: 0.05, r0: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, z: 3 + Math.random() * 4, c: pick(COLS), l: 2.6, dl: 0.008, s: Math.random() < 0.3 });
  }
  kick();
};

export const floatText = (x, y, txt) => {
  const f = document.createElement('div');
  f.className = 'float';
  f.textContent = txt;
  f.style.left = x - 20 + 'px';
  f.style.top = y - 10 + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1200);
};
