// Builds the 3D museum from the floor plan in layout.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AS, ARI } from './data.js';
import {
  ROOMS, ROOM, DOORS, HANG, TEXTS, BENCHES, BENCH, MEDALLION, LECTERN, T, WALL_H, DOOR_W, DOOR_H,
  facePoint, faceRange, solidIntervals, doorsOnSide, paintingSize,
} from './layout.js';
import * as TX from './textures.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const yawOf = (nx, nz) => Math.atan2(nx, nz);
const SIDES = ['N', 'S', 'E', 'W'];

function doorSide(room, d) {
  const r = ROOM[room];
  if (d.axis === 'z') return r.z1 === d.at ? 'S' : 'N';
  return r.x1 === d.at ? 'E' : 'W';
}

// Gilded frame: a bevelled rectangular ring whose opening is exactly w × h.
function frameGeometry(w, h, fw) {
  const bs = Math.min(0.035, fw * 0.3);
  const ow = w / 2 + fw - bs, oh = h / 2 + fw - bs;
  const iw = w / 2 + bs, ih = h / 2 + bs;
  const s = new THREE.Shape();
  s.moveTo(-ow, -oh); s.lineTo(ow, -oh); s.lineTo(ow, oh); s.lineTo(-ow, oh); s.lineTo(-ow, -oh);
  const hole = new THREE.Path();
  hole.moveTo(-iw, -ih); hole.lineTo(-iw, ih); hole.lineTo(iw, ih); hole.lineTo(iw, -ih); hole.lineTo(-iw, -ih);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: bs, bevelSegments: 3, curveSegments: 1 });
}

// Paintings are unlit; a soft gradient fakes the picture light above them.
function paintingMaterial(map, lit) {
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  if (lit) {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float pl = distance(vMapUv, vec2(0.5, 1.25));
        diffuseColor.rgb *= mix(1.06, 0.8, smoothstep(0.35, 1.3, pl));`);
    };
  }
  return m;
}

function textTexture(key, dyn) {
  if (dyn[key]) return dyn[key].tex;
  switch (key) {
    case 'title': return TX.titleTexture();
    case 'mnemonic': return TX.mnemonicTexture();
    case 'chain': return TX.chainTexture();
    case 'map': return TX.mapTexture();
    case 'mission': return TX.missionTexture();
    case 'note:upp': return TX.noteTexture();
    default: return TX.epochTexture(key.slice(3));
  }
}

export function buildMuseum(scene, { maxAnisotropy = 4, onProgress, isSeen = () => false, progress = () => ({}) } = {}) {
  TX.setMaxAnisotropy(maxAnisotropy);
  // Wall texts that show the visitor's progress and are redrawn by refresh().
  const dyn = {
    timeline: TX.timelineTexture(isSeen),
    'study:begrepp': TX.studyBoardTexture('begrepp'),
    'study:quiz': TX.studyBoardTexture('quiz'),
  };
  const root = new THREE.Group();
  scene.add(root);

  const buckets = new Map();
  const put = (mat, geo, x, y, z, ry = 0, rx = 0) => {
    geo.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), V3(1, 1, 1)));
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(geo);
  };

  const ceilTex = TX.ceilingTexture();
  const M = {
    ceiling: new THREE.MeshStandardMaterial({ map: ceilTex, color: '#8a6f7c', roughness: 1 }),
    cornice: new THREE.MeshStandardMaterial({ color: '#3a1f2b', roughness: 0.8 }),
    base: new THREE.MeshStandardMaterial({ color: '#1e0f0b', roughness: 0.55 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c99a4a', metalness: 0.9, roughness: 0.35 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8a94c', metalness: 1, roughness: 0.27 }),
    stone: new THREE.MeshStandardMaterial({ color: '#cfc3b8', roughness: 0.35 }),
    jamb: new THREE.MeshStandardMaterial({ color: '#2b1820', roughness: 0.9 }),
    leather: new THREE.MeshStandardMaterial({ color: '#4a1d26', roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: '#17110e', metalness: 0.6, roughness: 0.4 }),
  };
  const wallMats = Object.fromEntries(ROOMS.map((r) => [r.id, new THREE.MeshStandardMaterial({ color: r.wall, roughness: 0.95 })]));
  const glowTex = TX.glowTexture(), washTex = TX.washTexture();
  const glowMat = (map, opacity, color = '#ffd9a6') => new THREE.MeshBasicMaterial({
    map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });

  // Floor
  const parquet = TX.parquetTexture();
  parquet.repeat.set(18, 20);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 40), new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.48, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.userData = { kind: 'floor' };
  root.add(floor);

  // Walls, mouldings and ceilings
  for (const r of ROOMS) {
    for (const side of SIDES) {
      const [f0, f1] = faceRange(r.id, side);
      const n = facePoint(r.id, side, 0);
      const ry = yawOf(n.nx, n.nz);
      for (const [a, b] of solidIntervals(r.id, side)) {
        const p = facePoint(r.id, side, (a + b) / 2);
        put(wallMats[r.id], new THREE.PlaneGeometry(b - a, WALL_H), p.x, WALL_H / 2, p.z, ry);
        put(M.base, new THREE.BoxGeometry(b - a, 0.18, 0.03), p.x + n.nx * 0.015, 0.09, p.z + n.nz * 0.015, ry);
      }
      for (const d of doorsOnSide(r.id, side)) {
        const p = facePoint(r.id, side, d.c);
        put(wallMats[r.id], new THREE.PlaneGeometry(DOOR_W, WALL_H - DOOR_H), p.x, (WALL_H + DOOR_H) / 2, p.z, ry);
      }
      const pc = facePoint(r.id, side, (f0 + f1) / 2);
      put(M.brass, new THREE.BoxGeometry(f1 - f0, 0.06, 0.04), pc.x + n.nx * 0.02, WALL_H - 0.34, pc.z + n.nz * 0.02, ry);
      put(M.cornice, new THREE.BoxGeometry(f1 - f0, 0.24, 0.1), pc.x + n.nx * 0.05, WALL_H - 0.12, pc.z + n.nz * 0.05, ry);
    }
    const ceil = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0);
    const uv = ceil.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (r.x1 - r.x0)) / 3, (uv.getY(i) * (r.z1 - r.z0)) / 3);
    put(M.ceiling, ceil, (r.x0 + r.x1) / 2, WALL_H, (r.z0 + r.z1) / 2, 0, Math.PI / 2);
  }

  // Door openings: casings, jambs, thresholds and signs naming the next room
  for (const d of DOORS) {
    for (const room of [d.a, d.b]) {
      const side = doorSide(room, d);
      const p = facePoint(room, side, d.c);
      const ry = yawOf(p.nx, p.nz);
      for (const s of [-1, 1]) {
        const q = facePoint(room, side, d.c + s * (DOOR_W / 2 + 0.07));
        put(M.brass, new THREE.BoxGeometry(0.14, DOOR_H + 0.14, 0.05), q.x + p.nx * 0.025, (DOOR_H + 0.14) / 2, q.z + p.nz * 0.025, ry);
      }
      put(M.brass, new THREE.BoxGeometry(DOOR_W + 0.28, 0.14, 0.05), p.x + p.nx * 0.025, DOOR_H + 0.07, p.z + p.nz * 0.025, ry);
      const other = room === d.a ? d.b : d.a;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.576), new THREE.MeshBasicMaterial({ map: TX.doorSignTexture(other), transparent: true, toneMapped: false }));
      sign.position.set(p.x + p.nx * 0.03, DOOR_H + 0.74, p.z + p.nz * 0.03);
      sign.rotation.y = ry;
      root.add(sign);
    }
    if (d.axis === 'z') {
      put(M.jamb, new THREE.PlaneGeometry(T, DOOR_H), d.c - DOOR_W / 2, DOOR_H / 2, d.at, Math.PI / 2);
      put(M.jamb, new THREE.PlaneGeometry(T, DOOR_H), d.c + DOOR_W / 2, DOOR_H / 2, d.at, -Math.PI / 2);
      put(M.jamb, new THREE.PlaneGeometry(DOOR_W, T), d.c, DOOR_H, d.at, 0, Math.PI / 2);
      put(M.stone, new THREE.BoxGeometry(DOOR_W, 0.012, T + 0.04), d.c, 0.006, d.at);
    } else {
      put(M.jamb, new THREE.PlaneGeometry(T, DOOR_H), d.at, DOOR_H / 2, d.c - DOOR_W / 2, 0);
      put(M.jamb, new THREE.PlaneGeometry(T, DOOR_H), d.at, DOOR_H / 2, d.c + DOOR_W / 2, Math.PI);
      put(M.jamb, new THREE.PlaneGeometry(DOOR_W, T), d.at, DOOR_H, d.c, Math.PI / 2, Math.PI / 2);
      put(M.stone, new THREE.BoxGeometry(DOOR_W, 0.012, T + 0.04), d.at, 0.006, d.c, Math.PI / 2);
    }
  }

  // Closed main entrance with an exit sign
  {
    const p = facePoint('foyer', 'S', -12);
    const ry = yawOf(p.nx, p.nz);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.3), new THREE.MeshStandardMaterial({ map: TX.doorLeafTexture(), roughness: 0.6 }));
    leaf.position.set(p.x + p.nx * 0.02, 1.65, p.z + p.nz * 0.02);
    leaf.rotation.y = ry;
    root.add(leaf);
    for (const s of [-1, 1]) {
      const q = facePoint('foyer', 'S', -12 + s * 1.27);
      put(M.brass, new THREE.BoxGeometry(0.14, 3.44, 0.06), q.x + p.nx * 0.03, 1.72, q.z + p.nz * 0.03, ry);
    }
    put(M.brass, new THREE.BoxGeometry(2.68, 0.14, 0.06), p.x + p.nx * 0.03, 3.37, p.z + p.nz * 0.03, ry);
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({ map: TX.exitTexture(), toneMapped: false }));
    exit.position.set(p.x + p.nx * 0.04, 3.8, p.z + p.nz * 0.04);
    exit.rotation.y = ry;
    const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), glowMat(glowTex, 0.4, '#38ff8a'));
    exitGlow.position.set(p.x + p.nx * 0.03, 3.8, p.z + p.nz * 0.03);
    exitGlow.rotation.y = ry;
    root.add(exit, exitGlow);
  }

  // Paintings
  const loader = new THREE.TextureLoader();
  const arts = new Map();
  const interactives = [];
  let loaded = 0;
  for (const h of HANG) {
    const a = ARI[h.art];
    const { w, h: hh, fw } = paintingSize(h.art, AS[h.art], h.boost);
    const wT = w + 2 * fw, hT = hh + 2 * fw;
    const ceiling = h.side === 'C';
    const g = new THREE.Group();
    let yc = WALL_H;
    if (ceiling) {
      g.position.set(h.x, WALL_H - 0.005, h.z);
      g.rotation.x = Math.PI / 2;
    } else {
      yc = Math.max(1.62, hT / 2 + 0.8);
      const p = facePoint(h.room, h.side, h.at);
      g.position.set(p.x, yc, p.z);
      g.rotation.y = yawOf(p.nx, p.nz);
    }
    root.add(g);
    const tex = loader.load(`${import.meta.env.BASE_URL}img/${h.art}.jpg`, () => { loaded++; onProgress?.(loaded, HANG.length); });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    const ud = { kind: 'art', id: h.art };
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), paintingMaterial(tex, !ceiling));
    pm.position.z = 0.055;
    const frame = new THREE.Mesh(frameGeometry(w, hh, fw), M.gold);
    frame.position.z = 0.03;
    pm.userData = frame.userData = ud;
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(wT + 1.7, hT + 1.5), glowMat(ceiling ? glowTex : washTex, ceiling ? 0.32 : 0.5));
    wash.position.set(0, ceiling ? 0 : 0.35, 0.012);
    g.add(pm, frame, wash);
    interactives.push(pm, frame);
    if (!ceiling) {
      const L = Math.min(Math.max(wT * 0.55, 0.5), 1.6), ly = hT / 2 + 0.2;
      const parts = [];
      const bar = new THREE.CylinderGeometry(0.04, 0.04, L, 20);
      bar.rotateZ(Math.PI / 2); bar.translate(0, ly, 0.3);
      parts.push(bar);
      for (const s of [-1, 1]) {
        const arm = new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8);
        arm.rotateX(Math.PI / 2); arm.translate(s * L * 0.3, ly, 0.15);
        const mount = new THREE.BoxGeometry(0.09, 0.09, 0.02);
        mount.translate(s * L * 0.3, ly, 0.01);
        parts.push(arm, mount);
      }
      g.add(new THREE.Mesh(mergeGeometries(parts), M.brass));
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.012, 0.04), new THREE.MeshBasicMaterial({ color: '#fff1cc', toneMapped: false }));
      strip.position.set(0, ly - 0.04, 0.3);
      g.add(strip);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), new THREE.MeshBasicMaterial({ map: TX.plaqueTexture(a), toneMapped: false, color: '#e6ddd0' }));
      plaque.position.set(wT / 2 + 0.36, 1.32 - yc, 0.012);
      plaque.userData = ud;
      g.add(plaque);
      interactives.push(plaque);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(wT + 1.4, 2.6), glowMat(glowTex, 0.14));
      pool.position.set(0, 0.005 - yc, 1.25);
      pool.rotation.x = -Math.PI / 2;
      g.add(pool);
    }
    arts.set(h.art, { id: h.art, group: g, mesh: pm, w, h: hh, wT, hT, room: h.room, side: h.side, ceiling });
  }

  // Floor medallion under the ceiling painting
  {
    const m = new THREE.Mesh(new THREE.CircleGeometry(MEDALLION.r, 64), new THREE.MeshBasicMaterial({ map: TX.medallionTexture(), transparent: true, toneMapped: false, color: '#c9b48a' }));
    m.position.set(MEDALLION.x, 0.008, MEDALLION.z);
    m.rotation.x = -Math.PI / 2;
    m.userData = { kind: 'art', id: MEDALLION.art };
    root.add(m);
    interactives.push(m);
  }

  // Wall texts
  const texts = new Map();
  for (const t of TEXTS) {
    const p = facePoint(t.room, t.side, t.at);
    const ry = yawOf(p.nx, p.nz);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), new THREE.MeshBasicMaterial({ map: textTexture(t.key, dyn), transparent: true, toneMapped: false, color: '#ece4da' }));
    m.position.set(p.x + p.nx * 0.02, t.y, p.z + p.nz * 0.02);
    m.rotation.y = ry;
    m.userData = t.key.startsWith('study:') ? { kind: 'study', tab: t.key.slice(6) } : { kind: 'text', key: t.key };
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(t.w + 1.4, t.h + 1.2), glowMat(washTex, 0.28));
    wash.position.set(p.x + p.nx * 0.012, t.y + 0.3, p.z + p.nz * 0.012);
    wash.rotation.y = ry;
    root.add(m, wash);
    interactives.push(m);
    texts.set(t.key, { key: t.key, mesh: m, wT: t.w, hT: t.h, room: t.room, side: t.side });
  }

  // Reading desk with the glossary book in the study hall
  {
    const { x, z, w, d } = LECTERN;
    const H = 1.08, tilt = 0.3;
    put(M.leather, new THREE.BoxGeometry(w + 0.14, 0.06, d + 0.12), x, 0.03, z);
    put(M.base, new THREE.BoxGeometry(w * 0.55, H - 0.12, d * 0.55), x, (H - 0.12) / 2 + 0.06, z);
    const top = new THREE.BoxGeometry(w, 0.05, d);
    top.rotateX(tilt);
    put(M.base, top, x, H, z);
    put(M.brass, new THREE.BoxGeometry(w, 0.03, 0.03), x, H - Math.sin(tilt) * d / 2 + 0.03, z + Math.cos(tilt) * d / 2);
    const book = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, d * 0.86), new THREE.MeshBasicMaterial({ map: TX.bookTexture(), toneMapped: false, color: '#e8dcc6' }));
    book.position.set(x, H + 0.035, z);
    book.rotation.set(-Math.PI / 2 + tilt, 0, 0, 'YXZ');
    book.userData = { kind: 'study', tab: 'ord' };
    const cover = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.02, d * 0.9), M.leather);
    cover.position.set(x, H + 0.02, z);
    cover.rotation.x = tilt;
    cover.userData = book.userData;
    root.add(book, cover);
    interactives.push(book, cover);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), glowMat(glowTex, 0.18));
    pool.position.set(x, 0.006, z + 0.3);
    pool.rotation.x = -Math.PI / 2;
    root.add(pool);
  }

  // Benches
  for (const b of BENCHES) {
    const ry = b.axis === 'x' ? 0 : Math.PI / 2;
    put(M.leather, new THREE.BoxGeometry(BENCH.len, 0.12, BENCH.depth), b.x, BENCH.h - 0.06, b.z, ry);
    for (const s of [-1, 1]) {
      const o = s * (BENCH.len / 2 - 0.14);
      put(M.metal, new THREE.BoxGeometry(0.06, BENCH.h - 0.12, BENCH.depth - 0.08), b.x + (b.axis === 'x' ? o : 0), (BENCH.h - 0.12) / 2, b.z + (b.axis === 'z' ? o : 0), ry);
    }
  }

  // Skylights with a night sky, and a warm ceiling lamp per room
  const skyStars = TX.skyTexture(3, false), skyMoon = TX.skyTexture(5, true);
  for (const r of ROOMS) {
    const cx = (r.x0 + r.x1) / 2, cz = r.id === 'ren' ? 3.6 : (r.z0 + r.z1) / 2;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: r.id === 'foyer' ? skyMoon : skyStars, toneMapped: false, color: '#aab3e0' }));
    sky.position.set(cx, WALL_H - 0.006, cz);
    sky.rotation.x = Math.PI / 2;
    root.add(sky);
    for (const [dx, dz, lx, lz] of [[0, -1.66, 3.48, 0.14], [0, 1.66, 3.48, 0.14], [-1.66, 0, 0.14, 3.48], [1.66, 0, 0.14, 3.48]]) {
      put(M.base, new THREE.BoxGeometry(lx, 0.14, lz), cx + dx, WALL_H - 0.07, cz + dz);
    }
    const lamp = new THREE.PointLight('#ffcf9e', 9, 15, 1.6);
    lamp.position.set((r.x0 + r.x1) / 2, WALL_H - 1.0, (r.z0 + r.z1) / 2);
    root.add(lamp);
  }

  // Merge all static pieces per material
  const blockers = [floor];
  for (const [mat, geos] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.userData = { kind: 'wall' };
    root.add(mesh);
    blockers.push(mesh);
    geos.forEach((g) => g.dispose());
  }

  // Floating gold dust
  const N = 760;
  const pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = ROOMS[i % ROOMS.length];
    pos[i * 3] = r.x0 + 0.6 + Math.random() * (r.x1 - r.x0 - 1.2);
    pos[i * 3 + 1] = Math.random() * WALL_H;
    pos[i * 3 + 2] = r.z0 + 0.6 + Math.random() * (r.z1 - r.z0 - 1.2);
    speed[i] = 0.04 + Math.random() * 0.1;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({
    size: 0.05, map: glowTex, color: '#f3d78a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  dust.frustumCulled = false;
  root.add(dust);

  const update = (dt, t) => {
    for (let i = 0; i < N; i++) {
      let y = pos[i * 3 + 1] + speed[i] * dt;
      if (y > WALL_H - 0.4) y = 0.15;
      pos[i * 3 + 1] = y;
      pos[i * 3] += Math.sin(t * 0.5 + i) * 0.04 * dt;
    }
    pg.attributes.position.needsUpdate = true;
  };

  // Redraw the progress shown on the walls of the study hall.
  const refresh = () => {
    dyn.timeline.draw();
    const p = progress();
    dyn['study:begrepp'].draw(p);
    dyn['study:quiz'].draw(p);
  };
  refresh();

  // Painting id under a point of the timeline wall, given the hit's uv.
  const timelineArt = (uv) => dyn.timeline.hits.find((h) => uv.x >= h.u0 && uv.x <= h.u1 && uv.y >= h.v0 && uv.y <= h.v1)?.id ?? null;

  return { root, arts, texts, floor, blockers, interactives, dust, update, refresh, timelineArt };
}
