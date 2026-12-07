// Floor plan of the museum. Units are metres; +x is east, +z is south (north = -z).
// Eight rooms form a ring, walked in epoch order: foyer → ren → bar → rok → upp → rom → rea → imp → foyer.
// The core of the ring is the study hall (quiz, glossary and timeline), entered from the impressionism room.

export const T = 0.3; // wall thickness
export const WALL_H = 5.2;
export const DOOR_W = 2.6;
export const DOOR_H = 3.4;
export const EYE = 1.62;
export const RADIUS = 0.32; // player collision radius

export const ROOMS = [
  { id: 'foyer', n: 'Entréhallen', short: 'Entré', ep: null, no: 0, x0: -18, x1: -6, z0: 8, z1: 20, wall: '#3c1b2d', c: '#e4c06e',
    sub: 'Start, karta och nattuppdrag', sign: 'Utgång och karta', mapSub: 'Start' },
  { id: 'ren', n: 'Renässansen', short: 'Renässans', ep: 'ren', no: 1, x0: -18, x1: -6, z0: -8, z1: 8, wall: '#232a52' },
  { id: 'bar', n: 'Barocken', short: 'Barock', ep: 'bar', no: 2, x0: -18, x1: -6, z0: -20, z1: -8, wall: '#43191a' },
  { id: 'rok', n: 'Rokokon', short: 'Rokoko', ep: 'rok', no: 3, x0: -6, x1: 6, z0: -20, z1: -8, wall: '#4d2638' },
  { id: 'upp', n: 'Upplysningstiden', short: 'Upplysning', ep: 'upp', no: 4, x0: 6, x1: 18, z0: -20, z1: -8, wall: '#3c3317' },
  { id: 'rom', n: 'Romantiken', short: 'Romantik', ep: 'rom', no: 5, x0: 6, x1: 18, z0: -8, z1: 8, wall: '#133a37' },
  { id: 'rea', n: 'Realismen', short: 'Realism', ep: 'rea', no: 6, x0: 6, x1: 18, z0: 8, z1: 20, wall: '#3a2a1d' },
  { id: 'imp', n: 'Impressionismen', short: 'Impression.', ep: 'imp', no: 7, x0: -6, x1: 6, z0: 8, z1: 20, wall: '#203a24' },
  { id: 'stud', n: 'Studiesalen', short: 'Studiesalen', ep: null, no: 0, x0: -6, x1: 6, z0: -8, z1: 8, wall: '#2a2236', c: '#b8a6e8',
    sub: 'Quiz, begrepp och tidslinje', sign: 'Quiz, begrepp och tidslinje', mapSub: 'Quiz · begrepp' },
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const BOUNDS = { x0: -18, x1: 18, z0: -20, z1: 20 };

// axis 'z': the boundary is the line z = at and the door is centred on x = c.
// axis 'x': the boundary is the line x = at and the door is centred on z = c.
export const DOORS = [
  { a: 'foyer', b: 'ren', axis: 'z', at: 8, c: -12 },
  { a: 'ren', b: 'bar', axis: 'z', at: -8, c: -12 },
  { a: 'bar', b: 'rok', axis: 'x', at: -6, c: -14 },
  { a: 'rok', b: 'upp', axis: 'x', at: 6, c: -14 },
  { a: 'upp', b: 'rom', axis: 'z', at: -8, c: 12 },
  { a: 'rom', b: 'rea', axis: 'z', at: 8, c: 12 },
  { a: 'rea', b: 'imp', axis: 'x', at: 6, c: 14 },
  { a: 'imp', b: 'foyer', axis: 'x', at: -6, c: 14 },
  { a: 'imp', b: 'stud', axis: 'z', at: 8, c: 0 },
];

// side: N/S/E/W wall (at = x for N/S walls, z for E/W walls) or C = ceiling.
// boost enlarges paintings that have a room of their own.
export const HANG = [
  { art: 1, room: 'ren', side: 'W', at: 4.6 },
  { art: 3, room: 'ren', side: 'W', at: -0.2 },
  { art: 6, room: 'ren', side: 'W', at: -4.9 },
  { art: 2, room: 'ren', side: 'E', at: 2.3 },
  { art: 4, room: 'ren', side: 'E', at: -2.6 },
  { art: 5, room: 'ren', side: 'C', x: -12, z: -3.6, boost: 1.3 },
  { art: 8, room: 'bar', side: 'W', at: -14 },
  { art: 7, room: 'bar', side: 'N', at: -12 },
  { art: 10, room: 'rok', side: 'N', at: -2.6 },
  { art: 9, room: 'rok', side: 'N', at: 2.6 },
  { art: 11, room: 'upp', side: 'E', at: -14, boost: 1.25 },
  { art: 12, room: 'rom', side: 'E', at: 0, boost: 1.3 },
  { art: 13, room: 'rea', side: 'S', at: 12.4, boost: 1.15 },
  { art: 15, room: 'imp', side: 'S', at: 2.4 },
  { art: 14, room: 'imp', side: 'S', at: -2.4 },
];

// Approximate real sizes in cm (height, width) – only used to give the paintings believable relative sizes.
const REAL = { 1: [200, 185], 2: [82, 60], 3: [173, 279], 4: [77, 53], 5: [280, 570], 6: [500, 770], 7: [318, 276], 8: [168, 209], 9: [45, 55], 10: [70, 119], 11: [183, 244], 12: [260, 325], 13: [361, 598], 14: [89, 93], 15: [95, 73] };

export function paintingSize(id, aspect, boost = 1) {
  const [h, w] = REAL[id];
  const area = (1 + 1.25 * Math.sqrt((h / 100) * (w / 100))) * boost;
  return { w: Math.sqrt(area * aspect), h: Math.sqrt(area / aspect), fw: 0.09 + 0.035 * Math.sqrt(area) };
}

// Wall texts. key 'ep:<id>' is the epoch introduction of that room.
export const TEXTS = [
  { key: 'title', room: 'foyer', side: 'W', at: 14, y: 2.45, w: 5.4, h: 2.7 },
  { key: 'mnemonic', room: 'foyer', side: 'N', at: -15.55, y: 2.05, w: 3.4, h: 1.9 },
  { key: 'chain', room: 'foyer', side: 'N', at: -8.45, y: 2.05, w: 3.4, h: 1.9 },
  { key: 'map', room: 'foyer', side: 'E', at: 10.45, y: 2.0, w: 2.3, h: 2.3 * 40 / 36 },
  { key: 'mission', room: 'foyer', side: 'E', at: 17.55, y: 2.0, w: 2.6, h: 1.95 },
  { key: 'ep:ren', room: 'ren', side: 'E', at: 5.9, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'ep:bar', room: 'bar', side: 'E', at: -10.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'ep:rok', room: 'rok', side: 'S', at: -3.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'ep:upp', room: 'upp', side: 'S', at: 8.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'note:upp', room: 'upp', side: 'N', at: 12, y: 2.1, w: 3.2, h: 1.4 },
  { key: 'ep:rom', room: 'rom', side: 'W', at: -5.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'ep:rea', room: 'rea', side: 'W', at: 10.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'ep:imp', room: 'imp', side: 'N', at: 3.4, y: 1.9, w: 1.6, h: 2.2 },
  { key: 'timeline', room: 'stud', side: 'N', at: 0, y: 2.5, w: 10, h: 2.8 },
  { key: 'study:begrepp', room: 'stud', side: 'W', at: -0.6, y: 2.05, w: 3.6, h: 2.5 },
  { key: 'study:quiz', room: 'stud', side: 'E', at: -0.6, y: 2.05, w: 3.6, h: 2.5 },
];

// Reading desk with the glossary in the study hall; the book faces south, towards the door.
export const LECTERN = { x: 0, z: 3.4, w: 0.9, d: 0.6 };

// Benches: long axis along x or z.
export const BENCHES = [
  { x: -14.3, z: 0.4, axis: 'z' },
  { x: -12.4, z: -15.6, axis: 'x' },
  { x: 0, z: -15.4, axis: 'x' },
  { x: 14.6, z: -14, axis: 'z' },
  { x: 14.6, z: 0, axis: 'z' },
  { x: 12.4, z: 16.4, axis: 'x' },
  { x: 0, z: 16.6, axis: 'x' },
];
export const BENCH = { len: 1.9, depth: 0.5, h: 0.45 };

// Floor medallion under the ceiling painting.
export const MEDALLION = { x: -12, z: -3.6, r: 0.75, art: 5 };

export const START = { x: -12, z: 17.2, yaw: 0 };

// ---------------------------------------------------------------------------

export function facePoint(room, side, along, y = 0) {
  const r = ROOM[room];
  switch (side) {
    case 'N': return { x: along, y, z: r.z0 + T / 2, nx: 0, nz: 1 };
    case 'S': return { x: along, y, z: r.z1 - T / 2, nx: 0, nz: -1 };
    case 'W': return { x: r.x0 + T / 2, y, z: along, nx: 1, nz: 0 };
    case 'E': return { x: r.x1 - T / 2, y, z: along, nx: -1, nz: 0 };
  }
  throw new Error('bad side ' + side);
}

// Range of the inner face along its axis.
export function faceRange(room, side) {
  const r = ROOM[room];
  return side === 'N' || side === 'S' ? [r.x0 + T / 2, r.x1 - T / 2] : [r.z0 + T / 2, r.z1 - T / 2];
}

export function doorsOnSide(room, side) {
  const r = ROOM[room];
  return DOORS.filter((d) => {
    if (d.a !== room && d.b !== room) return false;
    if (d.axis === 'z') return (side === 'S' && r.z1 === d.at) || (side === 'N' && r.z0 === d.at);
    return (side === 'E' && r.x1 === d.at) || (side === 'W' && r.x0 === d.at);
  });
}

// Solid wall intervals of a side once the door openings are cut out.
export function solidIntervals(room, side) {
  let parts = [faceRange(room, side)];
  for (const d of doorsOnSide(room, side)) {
    const o0 = d.c - DOOR_W / 2, o1 = d.c + DOOR_W / 2;
    parts = parts.flatMap(([a, b]) => {
      if (o1 <= a || o0 >= b) return [[a, b]];
      const out = [];
      if (o0 > a) out.push([a, o0]);
      if (o1 < b) out.push([o1, b]);
      return out;
    });
  }
  return parts;
}

export function roomAt(x, z) {
  return ROOMS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || null;
}

export const roomOfArt = (id) => ROOM[HANG.find((h) => h.art === id).room];

export function nearestRoom(x, z) {
  let best = null, bd = Infinity;
  for (const r of ROOMS) {
    const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1);
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

export function clampToRoom(room, x, z, margin = 0.5) {
  const r = ROOM[room];
  return {
    x: Math.min(Math.max(x, r.x0 + T / 2 + margin), r.x1 - T / 2 - margin),
    z: Math.min(Math.max(z, r.z0 + T / 2 + margin), r.z1 - T / 2 - margin),
  };
}

// Waypoints from a to b, passing straight through the door openings between rooms.
export function findPath(from, to) {
  const ra = (roomAt(from.x, from.z) || nearestRoom(from.x, from.z)).id;
  const rb = (roomAt(to.x, to.z) || nearestRoom(to.x, to.z)).id;
  if (ra === rb) return [{ x: to.x, z: to.z }];
  const prev = { [ra]: null };
  const queue = [ra];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === rb) break;
    for (const d of DOORS) {
      const nxt = d.a === cur ? d.b : d.b === cur ? d.a : null;
      if (nxt && !(nxt in prev)) { prev[nxt] = { room: cur, door: d }; queue.push(nxt); }
    }
  }
  const steps = [];
  for (let r = rb; prev[r]; r = prev[r].room) steps.unshift({ from: prev[r].room, to: r, door: prev[r].door });
  const pts = [];
  for (const s of steps) {
    const d = s.door, R = ROOM[s.to];
    // +1 when the next room lies on the positive side of the boundary.
    const sign = d.axis === 'z' ? (R.z0 === d.at ? 1 : -1) : (R.x0 === d.at ? 1 : -1);
    const off = 1.1;
    if (d.axis === 'z') {
      pts.push({ x: d.c, z: d.at - sign * off }, { x: d.c, z: d.at + sign * off });
    } else {
      pts.push({ x: d.at - sign * off, z: d.c }, { x: d.at + sign * off, z: d.c });
    }
  }
  pts.push({ x: to.x, z: to.z });
  return pts;
}

// Line segments the player collides with (wall faces, door jambs, benches).
export function collisionSegments() {
  const segs = [];
  for (const r of ROOMS) {
    for (const side of ['N', 'S', 'E', 'W']) {
      for (const [a, b] of solidIntervals(r.id, side)) {
        const p = facePoint(r.id, side, a), q = facePoint(r.id, side, b);
        segs.push([p.x, p.z, q.x, q.z]);
      }
    }
  }
  for (const d of DOORS) {
    for (const e of [d.c - DOOR_W / 2, d.c + DOOR_W / 2]) {
      if (d.axis === 'z') segs.push([e, d.at - T / 2, e, d.at + T / 2]);
      else segs.push([d.at - T / 2, e, d.at + T / 2, e]);
    }
  }
  {
    const { x, z, w, d } = LECTERN;
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    segs.push([x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]);
  }
  for (const b of BENCHES) {
    const hx = (b.axis === 'x' ? BENCH.len : BENCH.depth) / 2, hz = (b.axis === 'x' ? BENCH.depth : BENCH.len) / 2;
    const x0 = b.x - hx, x1 = b.x + hx, z0 = b.z - hz, z1 = b.z + hz;
    segs.push([x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]);
  }
  return segs;
}
