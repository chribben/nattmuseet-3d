// DOM side of the museum: HUD, info panel, hotspots, minimap, XP, intro and audio guide.
import { EP, EPI, AR, ARI, LV, TOUR, CHAIN } from './data.js';
import { ROOMS, DOORS, HANG, BOUNDS, roomOfArt, facePoint } from './layout.js';
import { S, save, lvOf, seenCount } from './progress.js';
import { sTap, sOk, sNo, sLv, sRoom, burst, rain, floatText } from './fx.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const IMG = (id) => `${import.meta.env.BASE_URL}img/${id}.jpg`;
export const TOUCH = matchMedia('(pointer: coarse)').matches;

const ICON = {
  sndOn: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7l-1.2-1.2a3.3 3.3 0 0 0 0-4.6zM18 6a8.5 8.5 0 0 1 0 12l-1.2-1.2a6.8 6.8 0 0 0 0-9.6z"/></svg>',
  sndOff: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 9l1.2-1.2L19.5 10l2.3-2.2L23 9l-2.3 2.3L23 13.5l-1.2 1.2-2.3-2.2-2.3 2.2L16 13.5l2.3-2.2z"/></svg>',
  light: '<svg viewBox="0 0 24 24"><path d="M6 2h12l-2 6H8zM8.5 9.5h7l-1.5 3v9.5h-4v-9.5z"/></svg>',
};

export const TEXT_TITLES = {
  title: 'Välkommen till nattmuseet',
  mnemonic: 'Minnesknep för ordningen',
  chain: 'Varje stil svarar den förra',
  map: 'Museets karta',
  mission: 'Nattuppdraget',
  'note:upp': 'Visste du att…',
  timeline: 'Tidsresan',
};
export const textTitle = (key) => TEXT_TITLES[key] || `${EPI[key.slice(3)].n} – om epoken`;

export function createUI(api) {
  document.body.classList.toggle('touch', TOUCH);
  const panel = $('#panel'), body = $('#p-body'), layer = $('#hs-layer');
  let P = null; // what the panel shows

  // ---------------- XP & levels ----------------
  const renderXP = () => {
    const i = lvOf(S.xp), cur = LV[i], nx = LV[i + 1];
    $('#lvname').textContent = cur[1];
    $('#medal').textContent = cur[1][0];
    $('#xpbar').style.width = nx ? ((S.xp - cur[0]) / (nx[0] - cur[0])) * 100 + '%' : '100%';
    $('#xptxt').textContent = `${S.xp} XP · ${seenCount()}/${TOUR.length} verk utforskade`;
    $('.plaque').title = nx ? `${nx[0] - S.xp} XP kvar till ${nx[1]}` : 'Högsta titeln!';
  };
  const addXP = (n, x = innerWidth / 2, y = innerHeight / 2) => {
    const before = lvOf(S.xp);
    S.xp += n;
    save();
    renderXP();
    floatText(x, y, '+' + n);
    const after = lvOf(S.xp);
    if (after > before) {
      const l = LV[after];
      $('#lvmedal').textContent = l[1][0];
      $('#lvt').textContent = l[1];
      $('#lvd').textContent = l[2];
      $('#lvup').hidden = false;
      sLv(); rain();
      $('#lvok').focus();
    }
  };
  $('#lvok').onclick = () => { $('#lvup').hidden = true; };

  // ---------------- HUD buttons ----------------
  const sndIcon = () => { $('#btn-snd').innerHTML = S.snd ? ICON.sndOn : ICON.sndOff; $('#btn-snd').setAttribute('aria-pressed', S.snd); };
  $('#btn-snd').onclick = () => { S.snd = !S.snd; save(); sndIcon(); sTap(); };
  const lightIcon = () => { const b = $('#btn-light'); b.innerHTML = ICON.light; b.classList.toggle('on', !!S.light); b.setAttribute('aria-pressed', !!S.light); };
  $('#btn-light').onclick = () => api.toggleLight();
  $('#btn-help').onclick = () => showIntro(true);
  $('#btn-tour').onclick = () => api.startTour();
  $('#btn-hunt').onclick = () => api.startMission();
  $('#btn-study').onclick = () => api.openStudy('quiz');
  const mapbox = $('#mapbox');
  const setMap = (on) => { mapbox.classList.toggle('off', !on); $('#btn-map').classList.toggle('on', on); };
  setMap(!TOUCH && innerWidth >= 900);
  $('#btn-map').onclick = () => setMap(mapbox.classList.contains('off'));
  sndIcon(); lightIcon(); renderXP();

  const hint = $('#hint');
  hint.innerHTML = TOUCH
    ? 'Styrspak – gå · dra – titta runt, upp och ner · tryck på tavlor och golv'
    : '<kbd>W A S D</kbd> gå · <kbd>←</kbd> <kbd>→</kbd> vrid · <kbd>R</kbd> <kbd>F</kbd> titta upp och ner · dra eller scrolla med musen · klicka på tavlor och golv';
  let hintTimer = 0;
  const hideHint = () => hint.classList.add('off');

  // ---------------- Intro ----------------
  $('#howto').innerHTML = (TOUCH
    ? ['<b>Styrspaken</b> nere till vänster – gå', '<b>Dra med fingret</b> – titta runt, upp och ner', '<b>Tryck på en tavla</b> – gå fram och titta närmare', '<b>Tryck på golvet</b> – gå dit', 'Leta efter <b>lysande punkter</b> i målningarna – de gömmer hemligheter', '<b>Quiz &amp; begrepp</b> – öva inför provet']
    : ['<b>W A S D</b> eller <b>piltangenterna</b> – gå och vrid (håll <b>Shift</b> för att springa)', '<b>Dra med musen</b> – titta runt · <b>R</b> <b>F</b> eller <b>scrollhjulet</b> – titta upp och ner', '<b>Klicka på en tavla</b> – gå fram och titta närmare', '<b>Klicka på golvet</b> eller på kartan – gå dit', '<b>Quiz &amp; begrepp</b> – öva inför provet, i Studiesalen eller med knappen', '<b>L</b> – ficklampa · <b>Esc</b> – tillbaka · <b>←</b> <b>→</b> – bläddra bland verken']
  ).map((x) => `<li>${x}</li>`).join('');
  const intro = $('#intro');
  const showIntro = (again) => {
    intro.hidden = false;
    intro.classList.remove('out');
    if (again) $('#enter').textContent = 'Tillbaka till museet';
    $('#enter').focus();
  };
  const hideIntro = () => {
    intro.classList.add('out');
    setTimeout(() => { intro.hidden = true; }, 600);
    api.entered();
    clearTimeout(hintTimer);
    hint.classList.remove('off');
    hintTimer = setTimeout(hideHint, 30000);
  };
  $('#enter').onclick = () => { sTap(); hideIntro(); };
  $('#intro-tour').onclick = () => { hideIntro(); api.startTour(); };
  $('#intro-hunt').onclick = () => { hideIntro(); api.startMission(); };
  const setLoading = (n, total) => {
    $('#loading').textContent = n < total ? `Hänger upp tavlorna… ${n}/${total}` : 'Alla tavlor är på plats. Välkommen in!';
  };
  const ready = () => {
    ['#enter', '#intro-tour', '#intro-hunt'].forEach((s) => { $(s).disabled = false; });
    $('#enter').focus();
  };

  // ---------------- Room, banner, toast, tooltip ----------------
  let curRoom = null;
  const setRoom = (r, announce) => {
    if (!r || r.id === curRoom) return;
    curRoom = r.id;
    const e = r.ep ? EPI[r.ep] : null;
    $('#room-name').textContent = r.n;
    $('#room-name').style.color = e ? e.c : '';
    $('#room-sub').textContent = e ? `Sal ${r.no} · ${e.yrs}` : r.sub;
    if (announce && (e || r.id === 'stud')) {
      const b = $('#banner');
      b.innerHTML = e
        ? `<small>Sal ${r.no}</small><b>${e.n}</b><span style="color:${e.c}">${e.yrs}</span>`
        : `<small>Testa dig själv</small><b>${r.n}</b><span style="color:${r.c}">${r.sub}</span>`;
      b.classList.remove('show');
      void b.offsetWidth;
      b.classList.add('show');
      sRoom();
    }
  };
  let toastTimer = 0;
  const toast = (msg, ms = 3000) => {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), ms);
  };
  const tipEl = $('#tip');
  const tip = (info, x, y) => {
    if (!info) { tipEl.hidden = true; return; }
    tipEl.innerHTML = `<b>${esc(info.title)}</b><span>${esc(info.sub)}</span>`;
    tipEl.hidden = false;
    tipEl.style.left = Math.min(x + 16, innerWidth - tipEl.offsetWidth - 8) + 'px';
    tipEl.style.top = Math.min(y + 18, innerHeight - tipEl.offsetHeight - 8) + 'px';
  };
  const fade = (cb) => {
    const f = $('#fade');
    f.classList.add('on');
    setTimeout(() => { cb(); f.classList.remove('on'); }, 320);
  };

  // ---------------- Audio guide (speech synthesis) ----------------
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const listenBtn = $('#p-listen');
  let voice = null, speakText = '', speaking = false;
  const updateListen = () => {
    listenBtn.hidden = !voice || !speakText;
    listenBtn.classList.toggle('on', speaking);
    listenBtn.textContent = speaking ? 'Tyst' : 'Lyssna';
  };
  const findVoice = () => { voice = synth?.getVoices().find((v) => /^sv/i.test(v.lang)) || null; updateListen(); };
  if (synth) { findVoice(); synth.addEventListener?.('voiceschanged', findVoice); }
  const stopSpeech = () => { if (synth && speaking) synth.cancel(); speaking = false; updateListen(); };
  listenBtn.onclick = () => {
    if (speaking) return stopSpeech();
    const u = new SpeechSynthesisUtterance(speakText);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.98;
    u.onend = u.onerror = () => { speaking = false; updateListen(); };
    synth.cancel();
    synth.speak(u);
    speaking = true;
    updateListen();
  };

  // ---------------- Panel ----------------
  const openPanel = () => {
    panel.inert = false;
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('panel-open');
    $('#p-close').focus({ preventScroll: true });
  };
  const closePanel = () => {
    P = null;
    stopSpeech();
    panel.classList.remove('open');
    panel.inert = true;
    panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('panel-open');
    layer.innerHTML = '';
    layer.classList.remove('live');
  };
  $('#p-close').onclick = () => api.close();
  $('#p-prev').onclick = () => api.step(-1);
  $('#p-next').onclick = () => api.step(1);

  const artBtn = (a) => `<button class="art" data-art="${a.id}"><img src="${IMG(a.id)}" alt=""><div><b>${esc(a.t)}</b><span>${esc(AR[a.a].n)} · ${a.yl}</span></div>${S.seen[a.id] ? '<em aria-label="Utforskad">✓</em>' : ''}</button>`;
  const roomBtn = (r) => {
    if (!r.ep) return `<button class="art" data-room="${r.id}"><i class="sw" style="background:${r.c}"></i><div><b>${r.n}</b><span>${r.sub}</span></div></button>`;
    const e = EPI[r.ep], n = HANG.filter((h) => h.room === r.id).length;
    return `<button class="art" data-room="${r.id}"><i class="sw" style="background:${e.c}"></i><div><b>Sal ${r.no} · ${r.n}</b><span>${e.yrs} · ${n} verk</span></div></button>`;
  };
  const roomList = () => `<div class="list">${ROOMS.filter((r) => r.ep || r.id === 'stud').map(roomBtn).join('')}</div>`;

  const artHTML = (a, mission) => {
    const e = EPI[a.ep], r = AR[a.a], room = roomOfArt(a.id);
    return `${a.hs.length || mission ? '<div class="hstext" id="hst"></div>' : ''}
      <span class="tag" style="background:${e.c}">${e.n}</span><span class="tag" style="background:#cfc3b8">Sal ${room.no}</span>
      <h3>${esc(a.t)}</h3><div class="meta">${esc(r.n)} · ${a.yl}</div>
      <p>${esc(a.d)}</p><p class="k"><b>Känn igen den:</b> ${esc(a.k)}</p>
      <div class="who"><b>${esc(r.n)}</b> <span class="mut">(${r.l}), ${r.c}</span><p>${esc(r.b)}</p></div>
      <div class="pfoot">Verk ${TOUR.indexOf(a.id) + 1} av ${TOUR.length} i rundturen${a.id === 5 ? ' · en takmålning – titta upp!' : ''}</div>`;
  };

  const renderHst = () => {
    const el = $('#hst');
    if (!el || !P || P.kind !== 'art') return;
    const a = ARI[P.id], m = P.mission;
    el.className = 'hstext';
    if (m) {
      let h = `<b style="color:var(--ok)">Rätt tavla! +${m.pts} XP</b>`;
      if (m.quiz && !P.answered) {
        h += `<br>Bonusfråga: ${esc(m.quiz.q)}<span class="count">${P.arrived ? 'Klicka på rätt punkt i målningen.' : 'Gå fram till målningen…'}</span>`;
      } else {
        if (m.quiz) {
          h += `<br><b style="color:${P.ok ? 'var(--ok)' : 'var(--bad)'}">${P.ok ? 'Rätt! +10 XP' : 'Inte riktigt.'}</b> ${esc(m.quiz.why)}`;
          el.classList.add(P.ok ? 'ok' : 'bad');
        } else el.classList.add('ok');
        h += `<button class="big g" id="mnext">${m.last ? 'Se resultatet' : 'Nästa uppdrag →'}</button>`;
      }
      el.innerHTML = h;
      $('#mnext')?.addEventListener('click', () => api.nextMission());
      return;
    }
    const n = a.hs.length;
    el.innerHTML = P.cur === undefined
      ? `Klicka på de lysande punkterna i målningen – ${n} hemligheter gömmer sig där.${P.arrived ? '' : '<span class="count">Gå fram till målningen…</span>'}`
      : `<b style="color:var(--gold2)">${P.cur + 1}.</b> ${esc(a.hs[P.cur][2])}<span class="count">${P.found.size === n ? 'Alla hemligheter hittade!' : `Hittade ${P.found.size} av ${n}`}</span>`;
  };

  const openArt = (id, { nav = true, mission = null } = {}) => {
    const a = ARI[id];
    stopSpeech();
    P = { kind: 'art', id, arrived: false, found: new Set(), mission, answered: false };
    $('.pnav').hidden = !nav;
    body.innerHTML = artHTML(a, mission);
    body.scrollTop = 0;
    speakText = `${a.t}. ${AR[a.a].n}, ${a.yl}. ${a.d} Känn igen den: ${a.k}`;
    updateListen();
    layer.classList.remove('live');
    layer.innerHTML = a.hs.map((h, i) => `<button class="hs" data-i="${i}" aria-label="${mission ? 'Punkt' : 'Detalj'} ${i + 1}"><span>${mission ? '' : i + 1}</span></button>`).join('');
    P.hsEls = [...layer.children];
    renderHst();
    openPanel();
  };

  const textHTML = (key) => {
    if (key.startsWith('ep:')) {
      const id = key.slice(3), e = EPI[id], room = ROOMS.find((r) => r.ep === id);
      const arts = TOUR.map((x) => ARI[x]).filter((a) => a.ep === id);
      return `<span class="tag" style="background:${e.c}">Sal ${room.no}</span><h3>${e.n}</h3><div class="yrs" style="color:${e.c}">${e.yrs}</div>
        <p class="short">${esc(e.short)}</p><ul class="feat" style="--c:${e.c}">${e.feat.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <div class="trick"><b>Minnesknep</b>${esc(e.trick)}</div><p class="react"><b style="color:var(--gold)">Reaktion: </b>${esc(e.react)}</p>
        <div class="chips">${e.keys.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>
        <h4>Verk i salen</h4><div class="list">${arts.map(artBtn).join('')}</div>`;
    }
    switch (key) {
      case 'title':
        return `<h3>${TEXT_TITLES.title}</h3><p>Museet har stängt och du har det för dig själv. Salarna hänger i tidsordning – gå medsols från renässansen till impressionismen, så går du genom sexhundra år av konsthistoria.</p>
          <p class="mut">Gå fram till en tavla för att läsa om den och leta efter de lysande punkterna – varje nytt verk ger XP. Prova också <b>Nattuppdraget</b> på väggen till höger. I <b>Studiesalen</b> mitt i museet finns tidslinjen, quizen och begreppen.</p>
          <h4>Salarna</h4>${roomList()}`;
      case 'mnemonic':
        return `<h3>${TEXT_TITLES.mnemonic}</h3><p class="mn"><u>R</u>osa <u>B</u>ananer <u>R</u>ullar <u>R</u>unt <u>R</u>ymden <u>I</u>kväll</p>
          <p>Renässans · Barock · Rokoko · Romantik · Realism · Impressionism.</p>
          <p class="mut">Upplysningstiden är ingen målarstil utan en tidsperiod med nya idéer – den kommer mellan rokokon och romantiken.</p><h4>Gå till salarna</h4>${roomList()}`;
      case 'chain':
        return `<h3>${TEXT_TITLES.chain}</h3><div class="chain">${CHAIN.map(([n, s, c]) => `<div class="link" style="--c:${c}"><b>${n}</b>${s}</div>`).join('')}</div>
          <h4>Reaktionerna</h4>${EP.map((e) => `<p><b style="color:${e.c}">${e.n}:</b> ${esc(e.react)}</p>`).join('')}`;
      case 'map':
        return `<h3>${TEXT_TITLES.map}</h3><p class="mut">Välj en sal så går du dit. Kartan finns också i hörnet av skärmen.</p>${roomList()}`;
      case 'timeline':
        return `<h3>${TEXT_TITLES.timeline}</h3><p>Tavlorna hänger på sitt rätta år, ovanför epokerna. Klicka på en tavla på väggen – eller i listan – så går du till den.</p>
          ${EP.map((e) => `<h4 style="color:${e.c}">${e.n} <span class="mut tl-yrs">${e.yrs}</span></h4><div class="list">${TOUR.map((x) => ARI[x]).filter((a) => a.ep === e.id).map(artBtn).join('')}</div>`).join('')}`;
      case 'mission':
        return `<h3>${TEXT_TITLES.mission}</h3><p>Nattvakten ger dig fem ledtrådar. Läs ledtråden, leta upp rätt tavla i museet och klicka på den. Hittar du rätt får du en bonusfråga där du ska klicka på rätt ställe i målningen.</p>
          <p class="mut">Rätt tavla direkt ger 20 XP, rätt bonussvar 10 XP till. Behöver du en ledtråd visar den vilken sal tavlan hänger i.${S.best.natt !== undefined ? ` Ditt bästa: ${S.best.natt} %.` : ''}</p>
          <button class="big g" data-act="mission" style="width:100%">Starta Nattuppdraget</button>`;
      default:
        return `<h3>${TEXT_TITLES['note:upp']}</h3><p>Upplysningstiden är ingen målarstil utan en tidsperiod med nya idéer – den kommer mellan rokokon och romantiken.</p>
          <p class="mut">${esc(EPI.upp.feat.join('. '))}.</p><button class="big" data-text="ep:upp" style="width:100%">Läs om upplysningstiden</button>`;
    }
  };

  const openText = (key) => {
    stopSpeech();
    P = { kind: 'text', key, arrived: false };
    $('.pnav').hidden = true;
    body.innerHTML = textHTML(key);
    body.scrollTop = 0;
    const e = key.startsWith('ep:') ? EPI[key.slice(3)] : null;
    speakText = e ? `${e.n}, ${e.yrs}. ${e.short} ${e.feat.join('. ')}. Minnesknep: ${e.trick}` : body.innerText;
    updateListen();
    layer.innerHTML = '';
    openPanel();
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.art) api.focusArt(+b.dataset.art);
    else if (b.dataset.room) api.walkToRoom(b.dataset.room);
    else if (b.dataset.text) api.focusText(b.dataset.text);
    else if (b.dataset.act === 'mission') api.startMission();
  });

  const arrived = () => {
    if (!P) return;
    P.arrived = true;
    if (P.kind !== 'art') return;
    layer.classList.add('live');
    if (!S.seen[P.id]) {
      S.seen[P.id] = 1;
      save();
      const r = $('#p-body h3').getBoundingClientRect();
      setTimeout(() => addXP(15, r.left + 60, r.top + 10), 250);
    }
    renderHst();
  };

  layer.addEventListener('click', (e) => {
    const b = e.target.closest('.hs');
    if (!b || !P || P.kind !== 'art' || !P.arrived) return;
    const i = +b.dataset.i, a = ARI[P.id], r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const m = P.mission;
    if (m) {
      if (!m.quiz || P.answered) return;
      P.answered = true;
      P.ok = i === m.quiz.answer;
      P.hsEls.forEach((x, k) => { if (k === m.quiz.answer) { x.classList.add('ok'); x.querySelector('span').textContent = '✓'; } });
      if (!P.ok) { b.classList.add('no'); sNo(); } else { sOk(); burst(cx, cy, 50); }
      api.answerBonus(P.ok, cx, cy);
      renderHst();
      return;
    }
    P.hsEls.forEach((x) => x.classList.remove('act'));
    b.classList.add('act', 'found');
    sTap();
    P.found.add(i);
    P.cur = i;
    renderHst();
    if (P.found.size === a.hs.length && !S.seen['h' + P.id]) {
      S.seen['h' + P.id] = 1;
      addXP(10, cx, cy);
      burst(cx, cy, 40);
      sOk();
    }
  });

  const updateHotspots = (project) => {
    if (!P || P.kind !== 'art' || !P.arrived) return;
    const a = ARI[P.id];
    P.hsEls.forEach((b, i) => {
      const p = project(a.hs[i][0] / 100, a.hs[i][1] / 100);
      b.style.transform = `translate(${p.x}px, ${p.y}px)`;
      b.style.display = p.on ? '' : 'none';
    });
  };

  // Visible part of the screen when the panel is open (right side on desktop, bottom sheet on phones).
  const viewRect = () => {
    const W = innerWidth, H = innerHeight;
    if (W >= 900) return { x: 0, y: 64, w: W - Math.min(460, W * 0.42), h: H - 76 };
    return { x: 0, y: 66, w: W, h: H * 0.48 - 72 };
  };

  // ---------------- Minimap ----------------
  const mm = $('#minimap'), mc = mm.getContext('2d');
  const MW = 172, MH = 191, SC = MW / (BOUNDS.x1 - BOUNDS.x0);
  const dpr = Math.min(2, devicePixelRatio || 1);
  mm.width = MW * dpr; mm.height = MH * dpr;
  mc.setTransform(dpr, 0, 0, dpr, 0, 0);
  const MX = (x) => (x - BOUNDS.x0) * SC, MZ = (z) => (z - BOUNDS.z0) * SC;
  const artPts = HANG.map((h) => {
    if (h.side === 'C') return { id: h.art, x: h.x, z: h.z };
    const p = facePoint(h.room, h.side, h.at);
    return { id: h.art, x: p.x + p.nx * 0.6, z: p.z + p.nz * 0.6 };
  });
  const drawMap = (px, pz, yaw, roomId, hintRoom, target, t) => {
    if (mapbox.classList.contains('off')) return;
    mc.clearRect(0, 0, MW, MH);
    mc.textAlign = 'center';
    for (const r of ROOMS) {
      const c = r.ep ? EPI[r.ep].c : r.c;
      const x = MX(r.x0) + 1.5, y = MZ(r.z0) + 1.5, w = (r.x1 - r.x0) * SC - 3, h = (r.z1 - r.z0) * SC - 3;
      mc.fillStyle = c + (r.id === roomId ? '55' : '1e');
      mc.fillRect(x, y, w, h);
      mc.strokeStyle = c;
      mc.lineWidth = r.id === roomId ? 2 : 1;
      mc.strokeRect(x, y, w, h);
      if (r.id === hintRoom) {
        mc.strokeStyle = `rgba(255,255,255,${0.45 + 0.45 * Math.sin(t * 6)})`;
        mc.lineWidth = 3;
        mc.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
      }
      mc.fillStyle = 'rgba(247,237,226,.85)';
      mc.font = '600 9px Figtree, sans-serif';
      mc.fillText(r.short, x + w / 2, y + h / 2 + 3);
    }
    mc.fillStyle = '#2a1520';
    for (const d of DOORS) {
      if (d.axis === 'z') mc.fillRect(MX(d.c - 1.3), MZ(d.at) - 2.5, 2.6 * SC, 5);
      else mc.fillRect(MX(d.at) - 2.5, MZ(d.c - 1.3), 5, 2.6 * SC);
    }
    for (const p of artPts) {
      mc.fillStyle = S.seen[p.id] ? '#6ad8a1' : '#e4c06e';
      mc.fillRect(MX(p.x) - 2, MZ(p.z) - 2, 4, 4);
    }
    if (target) {
      mc.strokeStyle = '#fbe7ad';
      mc.lineWidth = 1.5;
      mc.beginPath(); mc.arc(MX(target.x), MZ(target.z), 4, 0, 7); mc.stroke();
    }
    mc.save();
    mc.translate(MX(px), MZ(pz));
    mc.rotate(-yaw);
    mc.fillStyle = '#ff8585';
    mc.beginPath(); mc.moveTo(0, -7); mc.lineTo(5, 5); mc.lineTo(0, 2.5); mc.lineTo(-5, 5); mc.closePath(); mc.fill();
    mc.restore();
  };
  mm.addEventListener('click', (e) => {
    const r = mm.getBoundingClientRect();
    api.walkToPoint(BOUNDS.x0 + ((e.clientX - r.left) / r.width) * (BOUNDS.x1 - BOUNDS.x0), BOUNDS.z0 + ((e.clientY - r.top) / r.height) * (BOUNDS.z1 - BOUNDS.z0));
  });

  // ---------------- Joystick (touch) ----------------
  const joy = $('#joy'), knob = $('#knob');
  let jid = null, jc = null;
  const joyMove = (e) => {
    let dx = e.clientX - jc.x, dy = e.clientY - jc.y;
    const d = Math.hypot(dx, dy), max = jc.r - 14;
    if (d > max) { dx *= max / d; dy *= max / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    api.joy(dx / max, dy / max);
  };
  joy.addEventListener('pointerdown', (e) => {
    if (jid !== null) return;
    jid = e.pointerId;
    joy.setPointerCapture(jid);
    const r = joy.getBoundingClientRect();
    jc = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    joyMove(e);
    hideHint();
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) joyMove(e); });
  const joyEnd = (e) => {
    if (e.pointerId !== jid) return;
    jid = null;
    knob.style.transform = '';
    api.joy(0, 0);
  };
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);

  return {
    addXP, toast, tip, fade, setRoom, setLoading, ready, showIntro, hideHint, lightIcon, renderXP,
    openArt, openText, closePanel, arrived, updateHotspots, viewRect, drawMap, setMap,
    isOpen: () => !!P,
    get showing() { return P; },
  };
}
