// The study hall's overlay: "Quiz & prov", "Begreppen" (flashcards and opposites) and "Ordlistan".
// Ported from the original Ludvigs nattmuseum; progress (S.box, S.miss, S.best) is shared with it.
import { AS, EP, EPI, AR, ART, ARI, GN, G, OPP, QB, QUIZ_MODES } from './data.js';
import { S, save } from './progress.js';
import { tone, sOk, sNo, sTap, sLv, burst, rain, RM } from './fx.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const IMG = (id) => `${import.meta.env.BASE_URL}img/${id}.jpg`;
const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// ---------------------------------------------------------------------------
// Question makers. Every question has a key so a missed one can be asked again later ("Mina missar").

const ARTKEYS = Object.keys(AR);

const qWho = (id) => {
  const a = ARI[id] || pick(ART);
  const wrong = shuf(ARTKEYS.filter((k) => k !== a.a)).slice(0, 3).map((k) => AR[k].n);
  const opts = shuf([AR[a.a].n, ...wrong]);
  return { key: 'who:' + a.id, type: 'mc', p: 'Vem målade det här verket?', img: a.id, opts, a: opts.indexOf(AR[a.a].n), why: `${a.t} (${a.yl}) av ${AR[a.a].n}, ${EPI[a.ep].n.toLowerCase()}. ${a.k}` };
};

const epOpts = (c) => shuf([c, ...shuf(EP.filter((e) => e.id !== c)).slice(0, 3).map((e) => e.id)]);

const qEp = (k) => {
  let kind, id;
  if (k) [kind, id] = k.split('|');
  else {
    kind = Math.random() < 0.5 ? 'a' : 'f';
    if (kind === 'a') id = String(pick(ART).id);
    else { const e = pick(EP); id = e.id + '.' + ((Math.random() * e.feat.length) | 0); }
  }
  if (kind === 'a') {
    const a = ARI[+id], o = epOpts(a.ep);
    return { key: 'ep:a|' + id, type: 'mc', p: 'Vilken epok hör målningen till?', img: a.id, opts: o.map((x) => EPI[x].n), a: o.indexOf(a.ep), why: `${a.t} av ${AR[a.a].n} (${a.yl}) – ${EPI[a.ep].n.toLowerCase()}, ${EPI[a.ep].yrs}.` };
  }
  const [eid, fi] = id.split('.'), e = EPI[eid], o = epOpts(eid);
  return { key: 'ep:f|' + id, type: 'mc', p: `Vilken epok passar in? ”${e.feat[+fi]}”`, opts: o.map((x) => EPI[x].n), a: o.indexOf(eid), why: `${e.n} (${e.yrs}): ${e.short}` };
};

const qTerm = (k) => {
  let dir, i;
  if (k) { [dir, i] = k.split('|'); i = +i; } else { dir = Math.random() < 0.55 ? 'd' : 't'; i = (Math.random() * G.length) | 0; }
  const c = G[i];
  const noOpp = (x) => x.d.replace(/ Motsats: [^.]+\./, '');
  let same = G.filter((x) => x !== c && x.g === c.g);
  if (same.length < 3) same = same.concat(shuf(G.filter((x) => x !== c && x.g !== c.g)).slice(0, 3 - same.length));
  const o = shuf([c, ...shuf(same).slice(0, 3)]);
  return dir === 'd'
    ? { key: 'term:d|' + i, type: 'mc', p: `Vilket begrepp beskrivs? ”${noOpp(c)}”`, opts: o.map((x) => x.t), a: o.indexOf(c), why: `${c.t}: ${c.d}` }
    : { key: 'term:t|' + i, type: 'mc', p: `Vad betyder ${c.t.toLowerCase()}?`, opts: o.map(noOpp), a: o.indexOf(c), why: `${c.t}: ${c.d}` };
};

const qFact = (id) => {
  const f = QB.find((x) => x.id === id) || pick(QB);
  const o = shuf([f.a, ...f.w]);
  return { key: 'fact:' + f.id, type: 'mc', p: f.q, img: f.img, opts: o, a: o.indexOf(f.a), why: f.why };
};

const HUNTS = ART.filter((a) => a.hs.length > 2).flatMap((a) => a.hs.map((h, i) => a.id + '.' + i));
const qHunt = (k) => {
  const [aid, i] = (k || pick(HUNTS)).split('.').map(Number), a = ARI[aid], h = a.hs[i];
  return { key: 'hunt:' + aid + '.' + i, type: 'hunt', p: h[3], img: aid, a: i, why: h[2], sub: `${a.t} – ${AR[a.a].n}` };
};

const qOrder = (kind) => {
  if (kind === 'ep') {
    return { key: '', type: 'order', p: 'Tryck på epokerna i tidsordning – den äldsta först.', items: EP.map((e) => ({ l: e.n, s: e.yrs })), why: 'Rosa Bananer Rullar Runt Rymden Ikväll – och upplysningstiden mellan rokoko och romantik.' };
  }
  const it = shuf(ART).slice(0, 5).sort((a, b) => a.y - b.y).map((a) => ({ l: a.t, s: `${AR[a.a].n}, ${a.yl}`, img: a.id }));
  return { key: '', type: 'order', p: 'Häng upp verken i tidsordning – det äldsta först.', items: it, why: it.map((x) => x.s.split(', ').pop()).join(' → ') };
};

const fromKey = (k) => {
  const i = k.indexOf(':'), t = k.slice(0, i), r = k.slice(i + 1);
  return t === 'who' ? qWho(+r) : t === 'ep' ? qEp(r) : t === 'term' ? qTerm(r) : t === 'fact' ? qFact(r) : t === 'hunt' ? qHunt(r) : null;
};

const uniq = (n, f) => {
  const out = [], seen = new Set();
  for (let guard = 0; out.length < n && guard < 200; guard++) {
    const q = f();
    if (!seen.has(q.key)) { seen.add(q.key); out.push(q); }
  }
  return out;
};

const MAKE = {
  master: () => shuf([...uniq(3, () => qWho()), ...uniq(3, () => qEp()), ...uniq(3, () => qTerm()), ...uniq(4, () => qFact()), ...uniq(1, () => qHunt()), qOrder('ep')]),
  who: () => shuf(ART).slice(0, 10).map((a) => qWho(a.id)),
  epoch: () => uniq(10, () => qEp()),
  term: () => uniq(10, () => qTerm()),
  fact: () => shuf(QB).slice(0, 10).map((f) => qFact(f.id)),
  hunt: () => shuf(HUNTS).slice(0, 8).map(qHunt),
  order: () => [qOrder('ep'), qOrder('art'), qOrder('art')],
  miss: () => shuf(Object.keys(S.miss)).slice(0, 12).map(fromKey).filter(Boolean),
};
const MODES = QUIZ_MODES.map((m) => ({ ...m, mk: MAKE[m.id] }));

// ---------------------------------------------------------------------------

export function createStudy({ addXP, onClose }) {
  const root = $('#study'), body = $('#s-body');
  const xp = (n, el) => addXP(n, ...mid(el));
  let tab = null;
  const built = {};

  // ---------------- Quiz & prov ----------------
  const quiz = $('#s-quiz');
  const Q = { m: null, list: [], i: 0, ok: 0, res: [], missed: [], combo: 1, done: false };

  const renderModes = () => {
    const nm = Object.keys(S.miss).length;
    quiz.innerHTML = `<div class="s-intro"><h2>Quiz &amp; prov</h2><p class="mut">Rätt svar i rad bygger upp en kombo som ger mer XP. Svarar du fel hamnar frågan i ”Mina missar” så att du kan öva på just den.</p></div>
      <div class="modes">${MODES.map((m, i) => {
        const b = S.best[m.id];
        const extra = m.id === 'miss' ? (nm ? `${nm} frågor att öva på` : 'Inga missar än – snyggt!') : b !== undefined ? `Bästa: ${b} %` : 'Inte spelat än';
        const off = m.id === 'miss' && !nm;
        return `<button class="mode${i ? '' : ' hero'}" data-m="${m.id}"${off ? ' disabled' : ''}><b>${esc(m.n)}</b><span>${esc(m.d)}</span><small>${extra}</small></button>`;
      }).join('')}</div>`;
  };

  const start = (id) => {
    const m = MODES.find((x) => x.id === id);
    const list = m.mk();
    if (!list.length) return;
    Object.assign(Q, { m, list, i: 0, ok: 0, res: [], missed: [], combo: 1 });
    sTap();
    renderQ();
  };

  const dots = () => `<div class="dots">${Q.list.map((_, i) => `<i class="${Q.res[i] === true ? 'ok' : Q.res[i] === false ? 'no' : i === Q.i ? 'cur' : ''}"></i>`).join('')}</div>`;
  const head = () => `<div class="qhead"><span>${esc(Q.m.n)} · fråga ${Q.i + 1} av ${Q.list.length}</span><span class="combo">${Q.combo > 1 ? 'Kombo ×' + Q.combo : ''}</span></div>`;
  const frame = (id, wide, inner = '') => `<div class="qimg${wide ? ' wide' : ''}" style="max-width:min(${wide ? 620 : 420}px, calc(${wide ? 52 : 36}vh * ${AS[id]} + 24px))"><div class="gilt"><img src="${IMG(id)}" alt="">${inner}</div></div>`;
  const hsAt = (h) => `left:calc(12px + (100% - 24px) * ${h[0] / 100});top:calc(12px + (100% - 24px) * ${h[1] / 100})`;

  const renderQ = () => {
    const q = Q.list[Q.i];
    Q.done = false;
    let html = '';
    if (q.type === 'mc') {
      html = `<h3 class="qp">${esc(q.p)}</h3>${q.img ? frame(q.img, false) : ''}<div class="opts">${q.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
    } else if (q.type === 'hunt') {
      const a = ARI[q.img];
      html = `<h3 class="qp">${esc(q.p)}</h3><p class="mut qsub">${esc(q.sub)}</p>${frame(q.img, true, a.hs.map((h, i) => `<button class="hs" data-i="${i}" style="${hsAt(h)}" aria-label="Punkt ${i + 1}"><span></span></button>`).join(''))}`;
    } else {
      Q.pos = 0; Q.err = 0;
      const order = shuf(q.items.map((_, i) => i));
      html = `<h3 class="qp">${esc(q.p)}</h3><div class="slots">${q.items.map((_, i) => `<div class="slot" data-slot="${i}">${i + 1}.</div>`).join('')}</div>
        <div class="pool">${order.map((i) => { const x = q.items[i]; return `<button class="opt" data-i="${i}">${x.img ? `<img src="${IMG(x.img)}" alt="">` : ''}<span>${esc(x.l)}</span></button>`; }).join('')}</div>`;
    }
    quiz.innerHTML = `<div class="qwrap">${head()}${dots()}<div class="qcard">${html}<div class="qwhy"></div></div><div class="qfoot"><button class="big" data-q="quit">Avsluta</button></div></div>`;
    body.scrollTop = 0;
  };

  const answer = (ok, el, extra = '') => {
    if (Q.done) return;
    Q.done = true;
    const q = Q.list[Q.i];
    Q.res[Q.i] = ok;
    if (ok) {
      Q.ok++;
      const pts = 10 * Q.combo;
      Q.combo = Math.min(5, Q.combo + 1);
      sOk();
      const [x, y] = mid(el);
      burst(x, y, Q.combo >= 4 ? 110 : 60, Q.combo >= 4);
      xp(pts, el);
      if (q.key) delete S.miss[q.key];
    } else {
      Q.combo = 1;
      sNo();
      if (q.key) S.miss[q.key] = (S.miss[q.key] || 0) + 1;
      Q.missed.push(q);
    }
    save();
    const last = Q.i + 1 >= Q.list.length;
    $('.qwhy', quiz).innerHTML = `<div class="why${ok ? '' : ' bad'}"><b style="color:${ok ? 'var(--ok)' : 'var(--bad)'}">${ok ? pick(['Rätt!', 'Snyggt!', 'Mästerligt!', 'Helt rätt!', 'Bravo!']) : 'Inte riktigt.'}</b>${esc(q.why)}${extra ? `<br><span class="mut">${esc(extra)}</span>` : ''}</div>
      <button class="big g qnext" data-q="next">${last ? 'Se resultatet' : 'Nästa fråga'}</button>`;
    $('.qhead', quiz).outerHTML = head();
    $('.dots', quiz).outerHTML = dots();
    const next = $('[data-q="next"]', quiz);
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
  };

  const end = () => {
    const pct = Math.round((Q.ok / Q.list.length) * 100), st = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;
    const prev = S.best[Q.m.id];
    if (Q.m.id !== 'miss' && (prev === undefined || pct > prev)) S.best[Q.m.id] = pct;
    save();
    const msg = ['Bra start – gå en runda i museet och försök igen!', 'Du är på väg! Öva på missarna nedan.', 'Starkt! Nästan mästare.', 'Fenomenalt! Leonardo hade varit stolt.'][st];
    quiz.innerHTML = `<div class="qwrap"><div class="qcard end"><div class="stars">${[0, 1, 2].map((i) => `<span class="${i < st ? '' : 'off'}">★</span>`).join('')}</div>
      <div class="score">${Q.ok} / ${Q.list.length}</div><p class="endmsg">${msg}</p>${Q.m.id !== 'miss' && prev !== undefined && pct > prev ? '<p class="pb">Nytt personbästa!</p>' : ''}
      ${Q.missed.length ? `<div class="misslist"><h4>Det här ska du repetera</h4>${Q.missed.map((q) => `<div><b>${esc(q.p)}</b><br>${esc(q.why)}</div>`).join('')}</div>` : ''}
      <div class="fbtns"><button class="big" data-q="menu">Till quizmenyn</button><button class="big g" data-q="again">Spela igen</button></div></div></div>`;
    body.scrollTop = 0;
    $('[data-q="again"]', quiz).focus({ preventScroll: true });
    if (st >= 2) { rain(); sLv(); }
    if (st === 3) xp(50, $('.score', quiz));
  };

  quiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.m) return start(b.dataset.m);
    const act = b.dataset.q;
    if (act === 'quit' || act === 'menu') { Q.m = null; renderModes(); body.scrollTop = 0; return; }
    if (act === 'again') return start(Q.m.id);
    if (act === 'next') {
      Q.i++;
      if (Q.i < Q.list.length) renderQ(); else end();
      return;
    }
    if (!Q.m || Q.done) return;
    const q = Q.list[Q.i], card = $('.qcard', quiz);
    if (q.type === 'mc' && b.classList.contains('opt')) {
      const i = +b.dataset.i;
      card.querySelectorAll('.opts .opt').forEach((x, k) => { x.disabled = true; if (k === q.a) x.classList.add('ok'); });
      if (i !== q.a) b.classList.add('no');
      answer(i === q.a, b);
    } else if (q.type === 'hunt' && b.classList.contains('hs')) {
      const ok = +b.dataset.i === q.a;
      card.querySelectorAll('.hs').forEach((x, k) => {
        x.style.animation = 'none';
        if (k === q.a) { x.classList.add('ok'); x.querySelector('span').textContent = '✓'; }
      });
      if (!ok) b.classList.add('no');
      answer(ok, b);
    } else if (q.type === 'order' && b.classList.contains('opt')) {
      const i = +b.dataset.i;
      if (i === Q.pos) {
        const x = q.items[i], s = $(`[data-slot="${i}"]`, card);
        s.classList.add('f');
        s.innerHTML = `${x.img ? `<img src="${IMG(x.img)}" alt="">` : ''}<span><b>${esc(x.l)}</b> <span class="mut">${esc(x.s)}</span></span>`;
        b.remove();
        Q.pos++;
        tone(600 + Q.pos * 90, 0.15, 'triangle');
        if (Q.pos === q.items.length) answer(Q.err === 0, s, Q.err ? `${Q.err} fel på vägen – försök igen senare för fullpott.` : '');
      } else {
        Q.err++;
        sNo();
        b.classList.add('shake', 'no');
        setTimeout(() => b.classList.remove('shake', 'no'), 450);
      }
    }
  });

  // ---------------- Begreppen: flashcards, mastery and opposites ----------------
  const beg = $('#s-begrepp');
  const box = (t) => S.box[t] || 0;
  let gF = 0, deck = [], cur = null, oSel = null, oDone = 0;

  const buildBegrepp = () => {
    beg.innerHTML = `<div class="s-intro"><h2>Begreppen</h2><p class="mut">Vänd korten, säg svaret högt för dig själv och var ärlig: kunde du det? Korten du inte kan kommer tillbaka oftare.</p></div>
      <div class="fc">
        <div>
          <div class="pills" id="gpills">${['Alla', ...GN.slice(1)].map((n, i) => `<button class="pill" data-g="${i}">${esc(n)}</button>`).join('')}</div>
          <button class="flip" id="flip" aria-label="Vänd kortet"><div class="in"><div class="face a" id="fa"></div><div class="face b" id="fb"></div></div></button>
          <div class="fbtns"><button class="big n" id="fno">Öva mer</button><button class="big y" id="fyes">Kan den!</button></div>
          <label class="tgl"><input type="checkbox" id="rev"> Visa förklaringen först och gissa ordet</label>
        </div>
        <div class="card"><h3>Hur mycket kan du?</h3><p class="mut">Ett kort räknas som kunnat när du tryckt ”Kan den!” två gånger.</p><div id="mast"></div></div>
      </div>
      <div class="card opp-card"><h3>Motsatsparen</h3><p class="mut">Många begrepp kommer i par. Tryck på ett ord till vänster och sedan på dess motsats.</p><div class="opp" id="opp"></div><button class="big" id="oppreset">Blanda om</button></div>`;

    $('#flip', beg).onclick = () => { $('#flip', beg).classList.toggle('f'); tone(660, 0.1, 'sine', 0, 0.05); };
    $('#fyes', beg).onclick = (e) => {
      if (!cur) return;
      const b = box(cur.t);
      S.box[cur.t] = Math.min(3, b + 1);
      if (b < 2 && S.box[cur.t] >= 2) { xp(5, e.currentTarget); const [x, y] = mid(e.currentTarget); burst(x, y, 25); }
      save(); sOk(); renderMast(); showCard();
    };
    $('#fno', beg).onclick = () => {
      if (!cur) return;
      S.box[cur.t] = 0;
      save();
      deck.splice(Math.min(3, deck.length), 0, cur);
      tone(330, 0.15);
      renderMast(); showCard();
    };
    $('#gpills', beg).onclick = (e) => { const p = e.target.closest('.pill'); if (!p) return; gF = +p.dataset.g; buildDeck(); showCard(); };
    $('#rev', beg).onchange = showCard;
    $('#opp', beg).onclick = onOpp;
    $('#oppreset', beg).onclick = renderOpp;
    buildDeck(); showCard(); renderMast(); renderOpp();
  };

  const buildDeck = () => { deck = shuf(G.filter((x) => !gF || x.g === gF)).sort((a, b) => box(a.t) - box(b.t)); };

  const showCard = () => {
    if (!deck.length) buildDeck();
    cur = deck.shift();
    const rev = $('#rev', beg).checked, flip = $('#flip', beg), wasFlipped = flip.classList.contains('f');
    flip.classList.remove('f');
    const gn = `<div class="gn">${esc(GN[cur.g])}</div>`, t = `<div class="t">${esc(cur.t)}</div>`, d = `<div class="d">${esc(cur.d)}</div>`;
    const c = cur;
    // Wait for the card to turn back before showing the next one, so its answer is not revealed.
    setTimeout(() => {
      $('#fa', beg).innerHTML = gn + (rev ? d : t) + '<div class="hint">Tryck för att vända</div>';
      $('#fb', beg).innerHTML = gn + (rev ? t : d) + `<div class="hint">${'★'.repeat(box(c.t))}${'☆'.repeat(3 - box(c.t))}</div>`;
    }, wasFlipped && !RM ? 280 : 0);
    beg.querySelectorAll('#gpills .pill').forEach((p) => p.classList.toggle('on', +p.dataset.g === gF));
  };

  const renderMast = () => {
    $('#mast', beg).innerHTML = GN.slice(1).map((n, i) => {
      const it = G.filter((x) => x.g === i + 1), k = it.filter((x) => box(x.t) >= 2).length;
      return `<div class="mrow"><div><div>${esc(n)}</div><div class="bar"><i style="width:${(k / it.length) * 100}%"></i></div></div><em>${k} / ${it.length}</em></div>`;
    }).join('');
  };

  const renderOpp = () => {
    oSel = null; oDone = 0;
    const L = shuf(OPP), R = shuf(OPP);
    $('#opp', beg).innerHTML = L.map((p, i) => `<button class="ob" data-s="l" data-k="${esc(p[0])}">${esc(p[0])}</button><button class="ob" data-s="r" data-k="${esc(R[i][0])}">${esc(R[i][1])}</button>`).join('');
  };

  const shake = (b) => { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); };
  function onOpp(e) {
    const b = e.target.closest('.ob');
    if (!b || b.classList.contains('done')) return;
    if (b.dataset.s === 'l') {
      beg.querySelectorAll('#opp .sel').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel');
      oSel = b;
      sTap();
      return;
    }
    if (!oSel) return shake(b);
    if (b.dataset.k !== oSel.dataset.k) { sNo(); return shake(b); }
    [b, oSel].forEach((x) => { x.classList.remove('sel'); x.classList.add('done'); });
    oSel = null;
    oDone++;
    sOk();
    const [x, y] = mid(b);
    burst(x, y, 22);
    if (oDone === OPP.length) { xp(20, b); rain(); }
  }

  // ---------------- Ordlistan ----------------
  const ord = $('#s-ord');
  const buildOrd = () => {
    ord.innerHTML = `<div class="s-intro"><h2>Ordlistan</h2><p class="mut">Alla ord och begrepp, grupperade efter ämne.</p></div>
      <input class="search" id="gsearch" type="search" placeholder="Sök, t.ex. sfumato" aria-label="Sök i ordlistan"><div class="gl" id="glist"></div>`;
    $('#gsearch', ord).oninput = renderGl;
    renderGl();
  };
  const renderGl = () => {
    const q = $('#gsearch', ord).value.trim().toLowerCase();
    let h = '';
    GN.slice(1).forEach((n, i) => {
      const it = G.filter((x) => x.g === i + 1 && (!q || (x.t + ' ' + x.d).toLowerCase().includes(q)));
      if (it.length) h += `<h4>${esc(n)}</h4>` + it.map((x) => `<div class="gi"><b>${esc(x.t)}</b> – ${esc(x.d)}</div>`).join('');
    });
    $('#glist', ord).innerHTML = h || '<p class="mut">Inget begrepp matchar sökningen.</p>';
  };

  // ---------------- Tabs, open and close ----------------
  const TABS = { quiz: [quiz, () => { if (!Q.m) renderModes(); }], begrepp: [beg, buildBegrepp], ord: [ord, buildOrd] };
  const showTab = (t) => {
    tab = t;
    for (const [k, [el]] of Object.entries(TABS)) el.hidden = k !== t;
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === t));
    const [, build] = TABS[t];
    if (t === 'quiz') build();
    else if (!built[t]) { built[t] = true; build(); }
    if (t === 'begrepp') renderMast();
    body.scrollTop = 0;
  };
  root.querySelector('.s-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b && b.dataset.tab !== tab) { sTap(); showTab(b.dataset.tab); }
  });

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    document.body.classList.remove('study-open');
    onClose?.();
  };
  $('#s-close').onclick = close;
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  addEventListener('keydown', (e) => {
    if (root.hidden || e.code !== 'Escape' || !$('#lvup').hidden) return;
    if (e.target.id === 'gsearch' && e.target.value) return;
    e.preventDefault();
    close();
  });

  return {
    open(t = tab || 'quiz') {
      root.hidden = false;
      document.body.classList.add('study-open');
      showTab(t);
      root.querySelector(`[data-tab="${t}"]`).focus({ preventScroll: true });
    },
    close,
    get isOpen() { return !root.hidden; },
  };
}
