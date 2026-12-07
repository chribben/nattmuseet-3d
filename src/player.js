// First-person camera rig: walking with collision, click-to-walk along paths and camera tweens.
import * as THREE from 'three';
import { EYE, RADIUS, START, collisionSegments } from './layout.js';

const PITCH_MAX = 1.45;
const TILT_SPEED = 1.4; // rad/s when looking up or down with R / F
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export class Player {
  constructor(camera, canvas, { onTap, onHover, onKey, onLook, reduceMotion = false } = {}) {
    this.cam = camera;
    this.canvas = canvas;
    this.onTap = onTap;
    this.onHover = onHover;
    this.onKey = onKey;
    this.onLook = onLook; // the visitor starts looking around while the camera is held on a painting
    this.reduceMotion = reduceMotion;
    this.x = START.x; this.z = START.z; this.yaw = START.yaw; this.pitch = 0; this.camY = EYE;
    this.pitchTarget = null; // set by levelOut(): the view eases back to horizontal
    this.vx = 0; this.vz = 0; this.bob = 0; this.bobAmp = 0;
    this.mode = 'walk'; // walk | auto | pose | fixed
    this.keys = new Set();
    this.joy = { x: 0, y: 0 };
    this.path = [];
    this.segs = collisionSegments();
    this.enabled = false;
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.bindInput();
    this.applyCamera();
  }

  bindInput() {
    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', (e) => {
      if (down || !this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, type: e.pointerType };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
        down.lx = e.clientX; down.ly = e.clientY;
        if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { down.moved = true; this.onHover?.(null); }
        if (down.moved) this.look(dx, dy, down.type);
      } else if (!down && e.pointerType === 'mouse') {
        this.onHover?.(e.clientX, e.clientY);
      }
    });
    const end = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const tap = !down.moved && e.type === 'pointerup';
      down = null;
      if (tap) this.onTap?.(e.clientX, e.clientY, e.pointerType);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => this.onHover?.(null));
    // Mouse wheel or two-finger scroll tilts the view: scroll down to look down.
    c.addEventListener('wheel', (e) => {
      if (!this.enabled || e.ctrlKey || this.mode !== 'walk') return;
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      this.tilt(-d * 0.0016);
    }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      if (this.onKey?.(e) === false) return;
      if (/^(Key[WASDQERF]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)) {
        this.keys.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  // Dragging moves the scene like a photo (as in Street View): drag up to look down.
  look(dx, dy, type) {
    if (this.mode === 'fixed' || this.mode === 'pose') this.onLook?.();
    if (this.mode !== 'walk') return;
    const s = type === 'touch' ? 0.0055 : 0.0032;
    this.yaw += dx * s;
    this.tilt(dy * s);
  }

  tilt(d) {
    this.pitch = clamp(this.pitch + d, -PITCH_MAX, PITCH_MAX);
    this.pitchTarget = null;
  }

  // Ease the view back to horizontal, e.g. after looking at the ceiling painting.
  levelOut() { this.pitchTarget = 0; }

  setJoy(x, y) { this.joy.x = x; this.joy.y = y; }

  get moving() {
    return Math.hypot(this.joy.x, this.joy.y) > 0.15 || [...this.keys].some((k) => !k.startsWith('Shift'));
  }

  floorPos() {
    return this.mode === 'walk' || this.mode === 'auto' ? { x: this.x, z: this.z } : { x: this.cam.position.x, z: this.cam.position.z };
  }

  // Take over whatever pose the camera is in (after a tween) as the walking state.
  fromCamera() {
    this.x = this.cam.position.x; this.z = this.cam.position.z; this.camY = this.cam.position.y;
    this.euler.setFromQuaternion(this.cam.quaternion, 'YXZ');
    this.yaw = this.euler.y;
    this.pitch = clamp(this.euler.x, -PITCH_MAX, PITCH_MAX);
    this.vx = this.vz = 0;
    this.collide();
  }

  // Back to free walking from wherever the camera is.
  release() {
    if (this.mode === 'walk') return;
    if (this.mode !== 'auto') this.fromCamera();
    this.path = []; this.onArrive = null; this.onPose = null;
    this.mode = 'walk';
  }

  teleport(x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw; this.pitch = 0; this.pitchTarget = null; this.camY = EYE;
    this.mode = 'walk'; this.path = [];
    this.applyCamera();
  }

  walkTo(points, { onArrive, approach = 0 } = {}) {
    if (this.mode === 'pose' || this.mode === 'fixed') this.fromCamera();
    this.path = points.map((p) => ({ x: p.x, z: p.z }));
    this.onArrive = onArrive;
    this.approach = approach;
    this.autoSpeed = clamp(this.remaining() / 3.2, 2.6, 9);
    this.autoT = 0;
    this.mode = 'auto';
    if (this.remaining() <= approach + 1e-3) this.arrive();
  }

  remaining() {
    let d = 0, px = this.x, pz = this.z;
    for (const p of this.path) { d += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; }
    return d;
  }

  arrive() {
    this.mode = 'walk';
    this.path = [];
    this.vx = this.vz = 0;
    const cb = this.onArrive;
    this.onArrive = null;
    cb?.();
  }

  toPose(pos, quat, dur, onDone) {
    this.p0 = this.cam.position.clone(); this.q0 = this.cam.quaternion.clone();
    this.p1 = pos.clone(); this.q1 = quat.clone();
    this.poseT = 0; this.poseDur = dur; this.onPose = onDone;
    this.mode = 'pose';
  }

  setPose(pos, quat) {
    this.cam.position.copy(pos);
    this.cam.quaternion.copy(quat);
    this.mode = 'fixed';
  }

  update(dt) {
    if (this.mode === 'pose') return this.updatePose(dt);
    if (this.mode === 'fixed') return;
    if (this.mode === 'walk') this.updateWalk(dt); else this.updateAuto(dt);
    this.applyCamera();
  }

  updateWalk(dt) {
    const k = this.keys;
    let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.joy.y;
    let s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.joy.x;
    const turn = (k.has('ArrowLeft') || k.has('KeyQ') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyE') ? 1 : 0);
    this.yaw += turn * 1.9 * dt;
    const tilt = (k.has('KeyR') ? 1 : 0) - (k.has('KeyF') ? 1 : 0);
    if (tilt) this.tilt(tilt * TILT_SPEED * dt);
    else if (this.pitchTarget !== null) {
      this.pitch += (this.pitchTarget - this.pitch) * (1 - Math.exp(-dt * 3));
      if (Math.abs(this.pitchTarget - this.pitch) < 0.005) { this.pitch = this.pitchTarget; this.pitchTarget = null; }
    }
    const len = Math.hypot(f, s);
    if (len > 1) { f /= len; s /= len; }
    const sp = k.has('ShiftLeft') || k.has('ShiftRight') ? 5 : 2.7;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const a = 1 - Math.exp(-dt * 10);
    this.vx += ((-sin * f + cos * s) * sp - this.vx) * a;
    this.vz += ((-cos * f - sin * s) * sp - this.vz) * a;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.collide();
    this.stepBob(dt, Math.hypot(this.vx, this.vz));
  }

  updateAuto(dt) {
    this.autoT += dt;
    const remain = this.remaining();
    if (!this.path.length || remain <= this.approach + 1e-3) return this.arrive();
    const sp = this.autoSpeed * Math.min(1, this.autoT / 0.4 + 0.15) * Math.min(1, 0.3 + (remain - this.approach) / 1.8);
    let step = Math.min(sp * dt, remain - this.approach);
    while (step > 1e-6 && this.path.length) {
      const p = this.path[0];
      const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
      if (d <= step) { this.x = p.x; this.z = p.z; step -= d; this.path.shift(); }
      else { this.x += (dx / d) * step; this.z += (dz / d) * step; step = 0; }
    }
    if (this.path.length) {
      const p = this.path[0];
      const dx = p.x - this.x, dz = p.z - this.z;
      if (Math.hypot(dx, dz) > 0.05) {
        const want = Math.atan2(-dx, -dz);
        this.yaw += wrapAngle(want - this.yaw) * (1 - Math.exp(-dt * 4));
      }
    }
    this.pitch += (0 - this.pitch) * (1 - Math.exp(-dt * 3));
    this.stepBob(dt, sp);
  }

  updatePose(dt) {
    this.poseT += dt / this.poseDur;
    const t = Math.min(1, this.poseT), e = easeInOut(t);
    this.cam.position.lerpVectors(this.p0, this.p1, e);
    this.cam.quaternion.slerpQuaternions(this.q0, this.q1, e);
    if (t >= 1) {
      this.mode = 'fixed';
      const cb = this.onPose;
      this.onPose = null;
      cb?.();
    }
  }

  stepBob(dt, speed) {
    const a = 1 - Math.exp(-dt * 8);
    this.bob += speed * dt * 2.4;
    this.bobAmp += ((speed > 0.4 ? 1 : 0) - this.bobAmp) * a;
    this.camY += (EYE - this.camY) * (1 - Math.exp(-dt * 4));
  }

  applyCamera() {
    const bob = this.reduceMotion ? 0 : Math.sin(this.bob) * 0.022 * this.bobAmp;
    this.cam.position.set(this.x, this.camY + bob, this.z);
    this.euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.cam.quaternion.setFromEuler(this.euler);
  }

  collide() {
    const r = RADIUS;
    for (let it = 0; it < 3; it++) {
      for (const [ax, az, bx, bz] of this.segs) {
        const dx = bx - ax, dz = bz - az;
        const t = clamp(((this.x - ax) * dx + (this.z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        const qx = ax + dx * t, qz = az + dz * t;
        const ex = this.x - qx, ez = this.z - qz, d2 = ex * ex + ez * ez;
        if (d2 < r * r && d2 > 1e-12) {
          const d = Math.sqrt(d2);
          this.x = qx + (ex / d) * r;
          this.z = qz + (ez / d) * r;
        }
      }
    }
  }
}
