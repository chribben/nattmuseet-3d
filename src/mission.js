// "Nattuppdraget": scavenger hunt – read a clue, find the painting in the museum, answer a bonus question in it.
import { ART, ARI, AR, EPI } from './data.js';
import { roomOfArt } from './layout.js';
import { S, save } from './progress.js';
import { sOk, sNo, rain, sLv } from './fx.js';

const ROUND = 5;
const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function clueFor(a) {
  const kinds = ['k', 'artist'];
  if (a.hs.length) kinds.push('detail');
  const kind = pick(kinds), r = AR[a.a];
  if (kind === 'artist') return `Hitta verket av ${r.n} (${r.l}, ${r.c}).`;
  if (kind === 'detail') return `Hitta målningen där du ser det här: ”${pick(a.hs)[2]}”`;
  return `Hitta verket: ”${a.k}”`;
}

export function createMission({ addXP, toast, onEnd, onNextRequest }) {
  const card = document.getElementById('mission-card');
  const sum = document.getElementById('summary');
  let M = null;

  const render = () => {
    if (!M) { card.hidden = true; card.innerHTML = ''; return; }
    const m = M.list[M.i];
    card.hidden = false;
    card.innerHTML = `<div class="mc-top"><b>Nattuppdraget</b><span>Uppdrag ${M.i + 1} av ${M.list.length}</span><span class="mc-pts">${M.earned} p</span></div>
      <p class="mc-clue">${esc(m.clue)}</p>
      ${M.hint ? `<p class="mc-hint">Ledtråd: verket hänger i ${esc(roomLabel(m.id))}.</p>` : ''}
      ${M.phase === 'find' ? `<div class="mc-btns">${M.hint ? '' : '<button data-a="hint">Ledtråd</button>'}<button data-a="quit">Avsluta</button></div>` : `<div class="mc-btns"><button data-a="next">${M.i === M.list.length - 1 ? 'Se resultatet' : 'Nästa uppdrag →'}</button><button data-a="quit">Avsluta</button></div>`}`;
  };
  const roomLabel = (id) => { const r = roomOfArt(id); return `Sal ${r.no} – ${r.n}`; };

  card.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'hint' && M) { M.hint = true; render(); }
    if (a === 'next') onNextRequest?.();
    if (a === 'quit') api.stop();
  });

  const api = {
    get active() { return !!M; },
    get finding() { return !!M && M.phase === 'find'; },
    get isLast() { return !!M && M.i === M.list.length - 1; },
    get target() { return M ? M.list[M.i].id : null; },
    get hintRoom() { return M && M.hint ? roomOfArt(M.list[M.i].id).id : null; },
    start() {
      const list = shuf(ART).slice(0, ROUND).map((a) => ({ id: a.id, clue: clueFor(a), found: false, bonus: null }));
      M = { list, i: 0, phase: 'find', wrong: 0, hint: false, earned: 0, max: list.reduce((s, m) => s + 20 + (ARI[m.id].hs.length ? 10 : 0), 0) };
      sum.hidden = true;
      render();
    },
    stop() {
      M = null;
      render();
      onEnd?.();
    },
    // Called when the player picks a painting. Returns the bonus question, if any.
    check(id, x, y) {
      if (!M || M.phase !== 'find') return null;
      const m = M.list[M.i];
      if (id !== m.id) {
        M.wrong++;
        sNo();
        const a = ARI[id];
        toast(`Inte den här – det är ”${a.t}” (${EPI[a.ep].n.toLowerCase()}). Leta vidare!`);
        return { found: false };
      }
      const pts = M.hint ? 10 : Math.max(10, 20 - 5 * M.wrong);
      m.found = true;
      M.earned += pts;
      M.phase = 'bonus';
      sOk();
      addXP(pts, x, y);
      render();
      const a = ARI[id];
      if (!a.hs.length) return { found: true, pts, quiz: null };
      const qi = (Math.random() * a.hs.length) | 0;
      return { found: true, pts, quiz: { q: a.hs[qi][3], answer: qi, why: a.hs[qi][2] } };
    },
    answer(ok, x, y) {
      if (!M) return;
      const m = M.list[M.i];
      m.bonus = ok;
      if (ok) { M.earned += 10; addXP(10, x, y); }
      render();
    },
    next() {
      if (!M) return;
      M.i++;
      M.wrong = 0; M.hint = false; M.phase = 'find';
      if (M.i < M.list.length) { render(); return; }
      const pct = Math.round((M.earned / M.max) * 100), st = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;
      const prev = S.best.natt;
      if (prev === undefined || pct > prev) S.best.natt = pct;
      save();
      const msg = ['Bra start – gå en runda till i museet och försök igen!', 'Du är på väg! Titta noga på detaljerna.', 'Starkt! Nattvakten är imponerad.', 'Fenomenalt! Du hittar i museet som en mästare.'][st];
      sum.innerHTML = `<div class="card end"><div class="stars">${[0, 1, 2].map((i) => `<span class="${i < st ? '' : 'off'}">★</span>`).join('')}</div>
        <div class="score">${M.earned} / ${M.max}</div><p class="endmsg">${msg}</p>${prev !== undefined && pct > prev ? '<p class="pb">Nytt personbästa!</p>' : ''}
        <ul class="sumlist">${M.list.map((m) => { const a = ARI[m.id]; return `<li><b>${m.found ? '✓' : '✗'}</b> ${esc(a.t)} <span>– ${esc(AR[a.a].n)}${m.bonus === true ? ' · bonus ✓' : m.bonus === false ? ' · bonus ✗' : ''}</span></li>`; }).join('')}</ul>
        <div class="fbtns"><button class="big" data-a="close">Fortsätt utforska</button><button class="big g" data-a="again">Nytt nattuppdrag</button></div></div>`;
      sum.hidden = false;
      sum.querySelector('[data-a="again"]').focus();
      if (st >= 2) { rain(); sLv(); }
      if (st === 3) addXP(50, innerWidth / 2, innerHeight / 2);
      M = null;
      render();
    },
  };

  sum.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'close') { sum.hidden = true; onEnd?.(); }
    if (a === 'again') api.start();
  });

  return api;
}
