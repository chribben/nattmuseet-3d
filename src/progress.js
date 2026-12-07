// Saved progress. Same storage key and shape as the original 2D museum, so progress is shared
// when both versions are served from the same site.
import { ART, LV } from './data.js';

const KEY = 'nattmuseet-ludvig-v1';
export const S = { xp: 0, seen: {}, box: {}, miss: {}, best: {}, snd: true, light: true };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) Object.assign(S, JSON.parse(raw));
} catch { /* private mode or corrupt data: start fresh */ }

export const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked */ }
};

export const lvOf = (xp) => {
  let i = 0;
  LV.forEach((l, k) => { if (xp >= l[0]) i = k; });
  return i;
};

export const seenCount = () => ART.filter((a) => S.seen[a.id]).length;
