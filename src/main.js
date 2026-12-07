import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TOUR, ARI, AR } from './data.js';
import { ROOM, ROOMS, WALL_H, T, findPath, roomAt, clampToRoom } from './layout.js';
import { buildMuseum } from './museum.js';
import { Player } from './player.js';
import { createUI, TOUCH, textTitle } from './ui.js';
import { createMission } from './mission.js';
import { createStudy } from './study.js';
import { S, save } from './progress.js';
import { RM } from './fx.js';

const TORCH = 22;
const canvas = document.getElementById('scene');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch {
  document.getElementById('loading').textContent = 'Din webbläsare kan tyvärr inte visa 3D-grafik (WebGL saknas).';
  throw new Error('WebGL is not available');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0509');
scene.fog = new THREE.Fog('#0b0509', 16, 46);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.05, 120);
scene.add(camera);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
scene.add(new THREE.HemisphereLight('#8f80c4', '#2e1a12', 0.55));

// The visitor's torch
const torch = new THREE.SpotLight('#ffe9c7', S.light ? TORCH : 0, 24, 0.42, 0.6, 1.3);
torch.position.set(0.2, -0.15, 0.1);
torch.target.position.set(0, -0.1, -1);
camera.add(torch, torch.target);

const ringGeo = new THREE.RingGeometry(0.2, 0.27, 48);
ringGeo.rotateX(-Math.PI / 2);
const ringMat = () => new THREE.MeshBasicMaterial({ color: '#fbe7ad', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
const hoverRing = new THREE.Mesh(ringGeo, ringMat());
const marker = new THREE.Mesh(ringGeo, ringMat());
hoverRing.visible = marker.visible = false;
scene.add(hoverRing, marker);

let museum, player, pickList;
let focus = null; // { kind: 'art', id } | { kind: 'text', key }
let entered = false;
let target = null;

const ui = createUI({
  entered: () => { entered = true; player.enabled = true; canvas.focus(); },
  close: closeFocus,
  step,
  focusArt,
  focusText,
  walkToRoom,
  walkToPoint,
  startTour,
  startMission,
  toggleLight,
  answerBonus: (ok, x, y) => mission.answer(ok, x, y),
  nextMission,
  openStudy,
  joy: (x, y) => player?.setJoy(x, y),
});
const mission = createMission({ addXP: ui.addXP, toast: ui.toast, onNextRequest: nextMission });
const study = createStudy({
  addXP: ui.addXP,
  onClose: () => { museum.refresh(); canvas.focus(); },
});

// ---------------------------------------------------------------------------
// Moving between things

const _c = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4();

// Camera pose that frames a painting or wall text in the part of the screen not covered by the panel.
function framingPose(item) {
  const obj = item.group || item.mesh;
  obj.updateWorldMatrix(true, false);
  _c.set(0, 0, item.group ? 0.055 : 0).applyMatrix4(obj.matrixWorld);
  _n.set(0, 0, 1).transformDirection(obj.matrixWorld);
  _u.set(0, 1, 0).transformDirection(obj.matrixWorld);
  _r.crossVectors(_u, _n);
  const rect = ui.viewRect(), W = innerWidth, H = innerHeight;
  const f = 1 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const fill = 0.86;
  let d = Math.max((item.hT * f * H) / (2 * fill * rect.h), (item.wT * f * H) / (2 * fill * rect.w), 0.9);
  const room = ROOM[item.room];
  const maxD = item.ceiling ? WALL_H - 1.1 : (Math.abs(_n.x) > 0.5 ? room.x1 - room.x0 : room.z1 - room.z0) - T - 0.6;
  d = Math.min(d, maxD);
  const wpp = (2 * d) / f / H;
  const dx = rect.x + rect.w / 2 - W / 2, dy = rect.y + rect.h / 2 - H / 2;
  const pos = _c.clone().addScaledVector(_n, d).addScaledVector(_r, -dx * wpp).addScaledVector(_u, dy * wpp);
  const cl = clampToRoom(item.room, pos.x, pos.z, 0.4);
  pos.x = cl.x; pos.z = cl.z;
  const quat = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_r, _u, _n));
  return { pos, quat };
}

function travel(item, onArrive) {
  const pose = framingPose(item);
  target = { x: pose.pos.x, z: pose.pos.z };
  const done = () => { target = null; onArrive(); };
  if (RM) {
    ui.fade(() => { player.setPose(pose.pos, pose.quat); done(); });
    return;
  }
  player.walkTo(findPath(player.floorPos(), target), {
    approach: 1.6,
    onArrive: () => {
      const d = camera.position.distanceTo(pose.pos);
      player.toPose(pose.pos, pose.quat, Math.min(1.4, 0.5 + d * 0.28), done);
    },
  });
}

function focusArt(id, at, { guide = false } = {}) {
  let m = null;
  if (mission.finding && !guide) {
    const res = mission.check(id, at?.x ?? innerWidth / 2, at?.y ?? innerHeight / 2);
    if (res?.found) m = { pts: res.pts, quiz: res.quiz, last: mission.isLast };
  }
  focus = { kind: 'art', id };
  marker.visible = false;
  ui.openArt(id, { nav: !mission.active, mission: m });
  travel(museum.arts.get(id), () => { if (focus?.kind === 'art' && focus.id === id) ui.arrived(); });
}

function focusText(key) {
  focus = { kind: 'text', key };
  marker.visible = false;
  ui.openText(key);
  travel(museum.texts.get(key), () => { if (focus?.key === key) ui.arrived(); });
}

function openStudy(tab) {
  if (focus) closeFocus();
  marker.visible = false;
  hoverRing.visible = false;
  ui.tip(null);
  ui.hideHint();
  study.open(tab);
}

function closeFocus() {
  const ceiling = focus?.kind === 'art' && museum.arts.get(focus.id).ceiling;
  focus = null;
  target = null;
  ui.closePanel();
  player.release();
  // Coming back from the ceiling painting: don't leave the visitor staring at the ceiling.
  if (ceiling) player.levelOut();
}

// Dragging the view while the camera is held on a painting lets go of the painting.
function onLook() {
  if (focus || player.mode !== 'walk') closeFocus();
  marker.visible = false;
  ui.hideHint();
}

function step(dir) {
  if (focus?.kind !== 'art') return;
  const i = TOUR.indexOf(focus.id);
  focusArt(TOUR[(i + dir + TOUR.length) % TOUR.length]);
}

function walkToPoint(x, z) {
  const r = roomAt(x, z);
  if (!r) return;
  if (focus) closeFocus();
  const p = clampToRoom(r.id, x, z, 0.45);
  target = p;
  marker.position.set(p.x, 0.012, p.z);
  marker.visible = true;
  const done = () => { marker.visible = false; target = null; };
  if (RM) { ui.fade(() => { player.teleport(p.x, p.z, player.yaw); done(); }); return; }
  player.walkTo(findPath(player.floorPos(), p), { onArrive: done });
}

function walkToRoom(id) {
  const r = ROOM[id];
  walkToPoint((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
}

function startTour() {
  if (mission.active) mission.stop();
  ui.toast('Guidad tur – bläddra med pilarna i panelen.');
  focusArt(TOUR[0]);
}

function startMission() {
  if (focus) closeFocus();
  document.getElementById('summary').hidden = true;
  mission.start();
  ui.toast('Läs ledtråden och leta upp rätt tavla!');
}

function nextMission() {
  closeFocus();
  mission.next();
}

function toggleLight() {
  S.light = !S.light;
  save();
  torch.intensity = S.light ? TORCH : 0;
  ui.lightIcon();
}

// ---------------------------------------------------------------------------
// Input

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickList, false)[0];
  return hit ? { ...hit.object.userData, point: hit.point, distance: hit.distance, uv: hit.uv } : null;
}

// A click on a thumbnail of the timeline wall leads to that painting.
const timelineArt = (h) => (h?.kind === 'text' && h.key === 'timeline' && h.uv ? museum.timelineArt(h.uv) : null);
const STUDY_TIPS = { quiz: ['Quiz & prov', 'Klicka för att testa dig själv'], begrepp: ['Begreppen', 'Klicka för att öva på orden'], ord: ['Ordlistan', 'Klicka för att läsa'] };

function onTap(x, y) {
  ui.tip(null);
  const h = pick(x, y);
  if (h?.kind === 'study') return openStudy(h.tab);
  const tl = timelineArt(h);
  if (tl) return focusArt(tl, { x, y }, { guide: true });
  if (h?.kind === 'art') return focusArt(h.id, { x, y });
  if (h?.kind === 'text') return focusText(h.key);
  if (h?.kind === 'floor') return walkToPoint(h.point.x, h.point.z);
  if (focus) closeFocus();
}

let hoverXY = null, hoverDirty = false, lastHover = 0;
function onHover(x, y) {
  hoverXY = x == null ? null : { x, y };
  hoverDirty = true;
}
function processHover(now) {
  if (!hoverDirty || now - lastHover < 60) return;
  hoverDirty = false;
  lastHover = now;
  hoverRing.visible = false;
  let info = null, pointer = false;
  if (hoverXY && (player.mode === 'walk' || player.mode === 'fixed')) {
    const h = pick(hoverXY.x, hoverXY.y);
    const tl = timelineArt(h);
    if (tl) {
      const a = ARI[tl];
      info = { title: a.t, sub: `${AR[a.a].n}, ${a.yl} – klicka för att gå till tavlan` };
      pointer = true;
    } else if (h?.kind === 'art') {
      const a = ARI[h.id];
      info = { title: a.t, sub: `${AR[a.a].n}, ${a.yl} – klicka för att titta närmare` };
      pointer = true;
    } else if (h?.kind === 'study') {
      const [title, sub] = STUDY_TIPS[h.tab];
      info = { title, sub };
      pointer = true;
    } else if (h?.kind === 'text') {
      info = { title: textTitle(h.key), sub: 'Klicka för att läsa' };
      pointer = true;
    } else if (h?.kind === 'floor' && player.mode === 'walk' && h.distance < 30) {
      hoverRing.position.set(h.point.x, 0.012, h.point.z);
      hoverRing.visible = true;
      pointer = true;
    }
  }
  canvas.classList.toggle('pointer', pointer);
  ui.tip(info, hoverXY?.x, hoverXY?.y);
}

function onKey(e) {
  if (study.isOpen || !document.getElementById('lvup').hidden || !document.getElementById('summary').hidden) return false;
  if (e.target.closest?.('input, textarea, select')) return false;
  if (e.code === 'KeyL') { toggleLight(); return false; }
  if (e.code === 'KeyM') { document.getElementById('btn-map').click(); return false; }
  if (e.code === 'Escape') { if (focus || player.mode !== 'walk') closeFocus(); return false; }
  if (ui.isOpen()) {
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      if (focus?.kind === 'art' && !mission.active) { e.preventDefault(); step(e.code === 'ArrowRight' ? 1 : -1); }
      return false;
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') return false;
  }
  if (/^(Key[WASDQERF]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
    if (focus || player.mode !== 'walk') closeFocus();
    marker.visible = false;
    ui.hideHint();
  }
  return true;
}

// ---------------------------------------------------------------------------

const _p = new THREE.Vector3();
const _e = new THREE.Euler();
function projectFocus(u, v) {
  const info = museum.arts.get(focus.id);
  _p.set((u - 0.5) * info.w, (0.5 - v) * info.h, 0.06).applyMatrix4(info.group.matrixWorld).project(camera);
  return { x: ((_p.x + 1) / 2) * innerWidth, y: ((1 - _p.y) / 2) * innerHeight, on: _p.z > -1 && _p.z < 1 };
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (study.isOpen && museum) renderer.render(scene, camera);
  if (focus && player.mode === 'fixed') {
    const pose = framingPose(focus.kind === 'art' ? museum.arts.get(focus.id) : museum.texts.get(focus.key));
    player.setPose(pose.pos, pose.quat);
  }
});

async function fontsReady() {
  if (!document.fonts) return;
  const faces = ['800 64px Cinzel', '600 64px Cinzel', '400 32px Figtree', '600 32px Figtree', '800 32px Figtree', 'italic 400 32px Figtree', 'italic 600 32px Figtree'];
  await Promise.race([Promise.allSettled(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
}

async function init() {
  await fontsReady();
  museum = buildMuseum(scene, {
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    onProgress: (n, total) => ui.setLoading(n, total),
    isSeen: (id) => !!S.seen[id],
    progress: () => ({ box: S.box, best: S.best, miss: S.miss }),
  });
  pickList = [...museum.blockers, ...museum.interactives];
  player = new Player(camera, canvas, { onTap, onHover, onKey, onLook, reduceMotion: RM });
  renderer.compile(scene, camera);
  ui.setRoom(ROOMS[0], false);
  ui.ready();

  let last = performance.now(), lastRoom = null;
  const frame = (dt, now) => {
    // The study overlay covers the whole screen: leave the museum as it is until it closes.
    if (study.isOpen) return;
    const t = now / 1000;
    if (entered && player.moving && (player.mode !== 'walk' || focus)) {
      closeFocus();
      marker.visible = false;
      ui.hideHint();
    }
    player.update(dt);
    museum.update(dt, t);
    marker.scale.setScalar(1 + 0.12 * Math.sin(t * 5));
    processHover(now);
    if (focus?.kind === 'art') ui.updateHotspots(projectFocus);
    const pos = camera.position;
    const room = roomAt(pos.x, pos.z);
    if (room) ui.setRoom(room, entered);
    if (room && room.id !== lastRoom) {
      lastRoom = room.id;
      if (room.id === 'stud') museum.refresh();
    }
    const yaw = player.mode === 'walk' || player.mode === 'auto' ? player.yaw : _e.setFromQuaternion(camera.quaternion, 'YXZ').y;
    ui.drawMap(pos.x, pos.z, yaw, room?.id, mission.hintRoom, target, t);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    frame(dt, now);
  });
}

init();
