// The character: a round bean with floating hands, shoes, hats and a face.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXTRA, SIZE, applyPose, samplePose, zero } from './pose.js';
import { ModelBody, getModel } from './model.js';

export const COLORS = [['Yellow', '#f4b634'], ['Coral', '#f27257'], ['Blue', '#5fb0e8'], ['Green', '#7fca62'], ['Purple', '#b18be8'], ['Pink', '#f28fb8'], ['Teal', '#3dc0ad'], ['Cream', '#f3ead6']];
export const HATS = ['None', 'Cap', 'Beanie', 'Crown', 'Cat ears', 'Sprout', 'Top hat', 'Party hat', 'Headphones', 'Horns'];
export const PLAIN = { body: '#5fb0e8', hands: null, shoes: '#1c1a20', hatc: '#f27257', hat: 0, face: null, model: null };
export const STATE = { idle: 0, walk: 1, sit: 2, slide: 3, air: 4 };

export const MOVES = {
  armsup: ['Arms up', { l: [0, 2.8], r: [0, 2.8], y: 0.08 }],
  leftarm: ['Left arm', { l: [0, 2.6], r: [0, 0.4], lean: 0.12 }],
  rightarm: ['Right arm', { l: [0, 0.4], r: [0, 2.6], lean: -0.12 }],
  armsout: ['Arms out', { l: [0, 1.55], r: [0, 1.55] }],
  leanleft: ['Lean left', { l: [0, 1.1], r: [0, 0.3], lean: -0.38 }],
  leanright: ['Lean right', { l: [0, 0.3], r: [0, 1.1], lean: 0.38 }],
  jump: ['Jump', { l: [0, 2], r: [0, 2], hop: 1 }],
  duck: ['Duck', { l: [-0.6, 0.5], r: [-0.6, 0.5], squash: 0.68 }],
  spin: ['Spin', { l: [0, 1.2], r: [0, 1.2], spin: 1 }],
  clap: ['Clap', { l: [-1.5, 0.2], r: [-1.5, 0.2], clap: 1 }],
  bow: ['Bow', { l: [0.4, 0.3], r: [0.4, 0.3], bow: 0.8 }],
  kick: ['Kick', { l: [0.5, 0.6], r: [-0.7, 0.6], kick: -1.2, lean: 0.1 }],
};
const HIDDEN = { wavea: [0, { l: [0, 0.25], r: [0, 2.1] }], waveb: [0, { l: [0, 0.25], r: [0, 2.9] }] };

const R = 0.42, TOP = 1.2; // body radius, and where the round top starts
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const mesh = (parent, geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; parent.add(x); return x; };
const sphere = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 22, 16).translate(x, y, z);
const ring = (r, t, y, x = 0) => new THREE.TorusGeometry(r, t, 10, 34).rotateX(Math.PI / 2 + x).translate(0, y, 0);
const BLACK = mat(0x15141a, { roughness: 0.25 }), WHITE = mat(0xffffff);
// A flat picture bent around the front of the body
function patch(size, cy) {
  const g = new THREE.PlaneGeometry(size, size, 24, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + cy, r = y <= TOP ? R : Math.sqrt(Math.max(0, R * R - (y - TOP) ** 2));
    p.setXYZ(i, x, y, Math.sqrt(Math.max(0, r * r - x * x)) + 0.008);
  }
  g.computeVertexNormals();
  return g;
}
const G = {
  body: new THREE.CapsuleGeometry(R, 0.63, 14, 34).translate(0, 0.885, 0),
  hand: sphere(0.125, 0, -0.42, 0),
  shoe: new THREE.SphereGeometry(0.17, 22, 16).scale(1, 0.86, 1.18).translate(0, -0.005, 0.05),
  eye: new THREE.SphereGeometry(0.06, 16, 14).scale(1, 1.3, 0.55),
  shine: new THREE.SphereGeometry(0.016, 8, 8),
  smile: new THREE.TorusGeometry(0.098, 0.02, 8, 22, Math.PI).rotateZ(Math.PI).translate(0, 1.055, 0.418),
  picture: patch(0.66, 1.1),
};
// Hats sit on the round top; y is measured from its centre
const HAT = {
  1(g, c) { mesh(g, new THREE.SphereGeometry(0.44, 28, 14, 0, 6.3, 0, 1.25).translate(0, 0.03, 0), c); mesh(g, new THREE.CylinderGeometry(0.31, 0.31, 0.035, 28).scale(1, 1, 1.15).translate(0, 0.19, 0.34), c); mesh(g, sphere(0.04, 0, 0.475, 0), c); },
  2(g, c) { mesh(g, new THREE.SphereGeometry(0.45, 28, 14, 0, 6.3, 0, 1.3).translate(0, 0.05, 0), c); mesh(g, ring(0.425, 0.065, 0.2), c); mesh(g, sphere(0.11, 0, 0.57, 0), WHITE); },
  3(g, c) { const m = c.clone(); m.metalness = 0.5; m.roughness = 0.3; m.side = THREE.DoubleSide; g.userData.own = m; mesh(g, new THREE.CylinderGeometry(0.31, 0.3, 0.17, 26, 1, true).translate(0, 0.4, 0), m); mesh(g, mergeGeometries(Array.from({ length: 6 }, (_, i) => new THREE.ConeGeometry(0.09, 0.2, 4).translate(0, 0.55, 0.29).rotateY((i * 6.283) / 6))), m); },
  4(g, c) { for (const s of [-1, 1]) { mesh(g, new THREE.ConeGeometry(0.13, 0.27, 4).rotateY(0.785).scale(1, 1, 0.55).translate(0, 0.52, 0).rotateZ(-s * 0.5), c); } },
  5(g) { const m = mat(0x55a845); mesh(g, new THREE.CylinderGeometry(0.02, 0.026, 0.24, 8).translate(0, 0.52, 0), m); for (const s of [-1, 1]) mesh(g, new THREE.SphereGeometry(0.13, 14, 10).scale(1, 0.28, 0.55).translate(s * 0.13, 0, 0).rotateZ(s * 0.4).translate(0, 0.62, 0), m); },
  6(g, c) { mesh(g, new THREE.CylinderGeometry(0.44, 0.44, 0.04, 30).translate(0, 0.3, 0), BLACK); mesh(g, new THREE.CylinderGeometry(0.3, 0.27, 0.45, 30).translate(0, 0.53, 0), BLACK); mesh(g, new THREE.CylinderGeometry(0.285, 0.28, 0.09, 30).translate(0, 0.37, 0), c); },
  7(g, c) { mesh(g, new THREE.ConeGeometry(0.24, 0.55, 26).translate(0, 0.62, 0), c); mesh(g, ring(0.215, 0.025, 0.4), WHITE); mesh(g, ring(0.13, 0.02, 0.6), WHITE); mesh(g, sphere(0.07, 0, 0.91, 0), WHITE); },
  8(g, c) { mesh(g, new THREE.TorusGeometry(0.46, 0.035, 10, 30, Math.PI), BLACK); for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.15, 0.15, 0.12, 22).rotateZ(1.571).translate(s * 0.46, -0.02, 0), c); },
  9(g, c) { for (const s of [-1, 1]) mesh(g, new THREE.TorusGeometry(0.17, 0.05, 10, 16, 1.7).rotateZ(s > 0 ? -0.5 : 1.94).translate(s * 0.2, 0.36, 0), c); },
};

// Shapes an emote can add, all about the size of a hand
const outline = (pts, d) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: d, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, 0, -d / 2);
const heart = () => { const p = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2; p.push([0.0115 * 16 * Math.sin(t) ** 3, 0.0115 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); } return p; };
const SHAPE = [
  () => sphere(0.17), () => new THREE.BoxGeometry(0.28, 0.28, 0.28), () => new THREE.CapsuleGeometry(0.035, 0.75, 6, 12), () => new THREE.ConeGeometry(0.17, 0.4, 24), () => new THREE.CylinderGeometry(0.1, 0.1, 0.45, 24, 1), () => new THREE.TorusGeometry(0.2, 0.045, 12, 32),
  () => sphere(0.14), () => outline([[0, 0.05], [0.18, 0.32], [0.62, 0.42], [0.55, 0.2], [0.42, 0.1], [0.36, -0.06], [0.22, -0.08], [0.14, -0.2], [0, -0.12]], 0.03),
  () => outline(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.23; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.06), () => outline(heart(), 0.07),
], shapeGeo = [], pupil = sphere(0.07, 0, 0, 0.09);
export function makePart({ s, c }, plain) {
  const m = new THREE.Mesh((shapeGeo[s] ??= (SHAPE[s] ?? SHAPE[0])()), mat(s === 6 ? '#ffffff' : c || plain, { side: s === 7 ? THREE.DoubleSide : THREE.FrontSide, emissiveIntensity: 0.22 })); m.material.emissive.copy(m.material.color); m.castShadow = true;
  if (s === 6) { const q = mat(c || '#15141a', { roughness: 0.2 }); m.add(new THREE.Mesh(pupil, q)); }
  return m;
}

const damp = (a, b, k) => a + (b - a) * k;

export class Avatar {
  constructor(look) {
    this.group = new THREE.Group();     // where the character stands
    this.root = new THREE.Group();      // everything that tilts and hops
    this.group.add(this.root);
    this.paint = { body: mat(0xffffff), hands: mat(0xffffff), shoes: mat(0xffffff, { roughness: 0.3 }), hatc: mat(0xffffff) };
    const r = this.root, P = this.paint;
    this.bean = mesh(r, G.body, P.body);
    this.front = new THREE.Group(); r.add(this.front); // the face
    this.own = null; this.ownKey = '';
    this.head = new THREE.Group(); this.head.position.y = TOP; r.add(this.head);
    this.drawn = new THREE.Group(); this.front.add(this.drawn);
    this.eyes = [-1, 1].map((s) => { const e = mesh(this.drawn, G.eye, BLACK); e.position.set(s * 0.165, 1.2, 0.385); e.rotation.y = s * 0.4; const h = mesh(e, G.shine, WHITE); h.position.set(0.015, 0.035, 0.03); return e; });
    mesh(this.drawn, G.smile, BLACK);
    this.arms = [1, -1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.27, 1.13, 0); r.add(a); mesh(a, G.hand, P.hands); return a; });
    this.legs = [1, -1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.18, 0.15, 0); r.add(l); mesh(l, G.shoe, P.shoes); return l; });
    this.extras = new THREE.Group(); r.add(this.extras); this.bits = []; this.worn = null;
    this.hat = null;
    this.pose = { lx: 0, lz: 0.69, rx: 0, rz: 0.69, lean: 0, bow: 0, y: 0, squash: 1, legL: 0, legR: 0 };
    this.phase = Math.random() * 6; this.emote = null; this.free = 0; this.key = zero(); this.throwing = 0; this.blink = 2;
    this.setLook(look);
  }

  setLook(look) {
    const old = this.look;
    this.look = look;
    for (const k in this.paint) { this.paint[k].color.set(look[k] || look.body); this.paint[k].emissive.copy(this.paint[k].color); this.paint[k].emissiveIntensity = 0.22; }
    if (this.hat) this.head.remove(this.hat);
    this.hat = null;
    if (HAT[look.hat]) { this.hat = new THREE.Group(); HAT[look.hat](this.hat, this.paint.hatc); this.head.add(this.hat); }
    this.setModel(look.model);
    if (old && old.face === look.face) return;
    if (this.pic) { this.front.remove(this.pic); this.pic.material.map?.dispose(); this.pic.material.dispose(); this.pic = null; }
    this.drawn.visible = true;
    if (!look.face) return;
    const img = new Image();
    img.onload = () => {
      if (this.look.face !== look.face || this.pic) return;
      const c = document.createElement('canvas'); c.width = c.height = 160;
      const x = c.getContext('2d');
      x.beginPath(); x.arc(80, 80, 79, 0, 7); x.clip(); x.drawImage(img, 0, 0, 160, 160);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      this.pic = new THREE.Mesh(G.picture, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }));
      this.front.add(this.pic);
      this.drawn.visible = false;
    };
    img.src = look.face;
  }

  // A 3D file instead of the bean. The bean stays until the model has arrived.
  setModel(m) {
    const key = m ? `${m.id} ${m.tip} ${m.turn} ${m.limbs}` : '';
    if (key === this.ownKey) return this.fitModel();
    this.ownKey = key;
    if (!m) { this.own?.dispose(); this.own = null; return this.fitModel(); }
    getModel(m.id).then((data) => {
      if (this.ownKey !== key) return;
      this.own?.dispose(); this.own = new ModelBody(data, m); this.root.add(this.own.group); this.fitModel();
    }).catch(() => { if (this.ownKey === key) this.ownKey = '?'; });
  }
  fitModel() {
    const own = this.own, size = this.look.model?.size ?? 1;
    for (const o of [this.bean, this.front, ...this.arms, ...this.legs]) o.visible = !own;
    if (own) { own.group.scale.setScalar(size); own.paint(this.look.body); }
    this.head.position.y = own ? own.tall * size - 0.4 : TOP;
    this.lift = own ? own.tall * size - 1.62 : 0; // how much higher the name goes
  }

  // Put on the extra parts and colors of an emote, or take them off with null
  wear(e) {
    if (this.worn === e) return;
    this.worn = e;
    for (const b of this.bits) { this.extras.remove(b); b.material.dispose(); b.children[0]?.material.dispose(); }
    this.bits = (e?.parts ?? []).map((p) => { const b = makePart(p, this.look.body); b.userData.to = p.to; this.extras.add(b); return b; });
    this.tint?.forEach((m) => m?.dispose()); const P = this.paint, base = [P.hands, P.hands, P.shoes, P.shoes, P.body];
    this.tint = base.map((m, i) => { const c = e?.paint?.[i]; if (!c) return null; const q = m.clone(); q.color.set(c); q.emissive.set(c); return q; });
    [...this.arms.map((a) => a.children[0]), ...this.legs.map((l) => l.children[0]), this.bean].forEach((m, i) => (m.material = this.tint[i] ?? base[i]));
    if (this.own) this.own.paint(e?.paint?.[4] || this.look.body);
  }
  placeBits(p) {
    this.bits.forEach((b, i) => {
      const o = SIZE + i * EXTRA, to = b.userData.to, a = b.position;
      if (to < 2) a.set(0, -0.42 * this.arms[to].scale.y, 0).applyEuler(this.arms[to].rotation).add(this.arms[to].position); else if (to < 4) a.copy(this.legs[to - 2].position); else a.set(0, to === 4 ? 0.8 : this.head.position.y + 0.02, 0);
      a.x += p[o] || 0; a.y += p[o + 1] || 0; a.z += p[o + 2] || 0; b.rotation.set(p[o + 3] || 0, p[o + 4] || 0, p[o + 5] || 0, 'YXZ'); b.scale.setScalar(Math.max(0.05, 1 + (p[o + 6] || 0)));
    });
  }

  play(emote) { this.emote = emote.keys ? { ...emote, from: emote, t: 0 } : { moves: emote.moves, speed: emote.speed || 1, t: 0 }; }
  stop() { this.emote = null; }
  throwBall() { this.throwing = 0.32; }

  update(dt, state, speed = 0) {
    this.phase += dt * (state === STATE.walk ? 5 + speed * 1.15 : 1.8);
    const s = Math.sin(this.phase), T = { lx: 0, lz: 0.69 + s * 0.04, rx: 0, rz: 0.69 + s * 0.04, lean: 0, bow: 0, y: 0, squash: 1 + s * 0.012, legL: 0, legR: 0 };
    let hop = 0, spin = 0, rate = 14;
    if (state === STATE.walk) {
      const k = Math.min(1, 0.45 + speed / 11);
      Object.assign(T, { lx: s * k, rx: -s * k, legL: -s * k, legR: s * k, bow: 0.05 + speed * 0.012, lean: s * 0.05, squash: 1 });
      hop = Math.abs(Math.cos(this.phase)) * 0.09 * k;
    } else if (state === STATE.sit) Object.assign(T, { legL: -0.5, legR: -0.5, lx: -0.6, rx: -0.6, y: -0.02 });
    else if (state === STATE.slide) Object.assign(T, { bow: 1.45, lz: 2.5, rz: 2.5, legL: 1, legR: 1, y: 0.4 });
    else if (state === STATE.air) Object.assign(T, { lz: 1.7, rz: 1.7, legL: -0.4, legR: 0.4 });

    const calm = state === STATE.idle || state === STATE.sit;
    let keyed = false;
    if (this.emote?.keys) {
      const e = this.emote;
      if (calm) { e.t += dt; if (e.t < e.length || e.loop) { samplePose(e, e.t % e.length, this.key); keyed = true; } else this.emote = null; }
    } else if (this.emote && calm) {
      const e = this.emote;
      e.t += dt * e.speed * 2.2;
      if (e.t >= e.moves.length) this.emote = null;
      else {
        const m = (MOVES[e.moves[e.t | 0]] || HIDDEN[e.moves[e.t | 0]])[1], f = e.t % 1;
        T.lx = m.l[0]; T.lz = Math.max(0.62, m.l[1]); T.rx = m.r[0]; T.rz = Math.max(0.62, m.r[1]);
        T.lean = m.lean || 0; T.bow = m.bow || 0; T.squash = m.squash || 1; T.y += m.y || 0;
        if (m.kick) T.legR = m.kick;
        if (m.clap) T.lz = T.rz = Math.sin(f * Math.PI * 4) > 0 ? -0.55 : 0.35;
        if (m.hop) hop = Math.sin(f * Math.PI) * 0.6;
        if (m.spin) spin = f * Math.PI * 2;
        rate = 16 * Math.max(1, e.speed);
      }
    }
    if (this.throwing > 0) {
      this.throwing -= dt;
      T.rz = 0.5; T.rx = this.throwing > 0.18 ? -3.1 : -0.9; rate = 34;
    }
    const k = 1 - Math.exp(-rate * dt), p = this.pose;
    for (const key in T) p[key] = damp(p[key], T[key], k);
    this.arms[0].position.set(0.27, 1.13, 0); this.arms[1].position.set(-0.27, 1.13, 0); this.legs[0].position.x = 0.18; this.legs[1].position.x = -0.18;
    this.arms[0].rotation.set(p.lx, 0, p.lz); this.arms[1].rotation.set(p.rx, 0, -p.rz);
    this.arms[0].scale.setScalar(1 + 0.5 * Math.min(1, Math.abs(p.lx) / 1.5)); this.arms[1].scale.setScalar(1 + 0.5 * Math.min(1, Math.abs(p.rx) / 1.5));
    [p.legL, p.legR].forEach((v, i) => { const l = this.legs[i]; l.rotation.x = v * 0.6; l.position.z = -Math.sin(v) * 0.3; l.position.y = 0.15 + Math.max(0, Math.abs(v) - 0.15) * 0.16; });
    // Turn first, then bow, then lean
    this.root.rotation.set(p.bow, spin, p.lean, 'YXZ');
    this.root.position.set(0, p.y + hop, 0);
    this.root.scale.set(1 + (1 - p.squash) * 0.5, p.squash, 1 + (1 - p.squash) * 0.5);
    this.free = keyed ? damp(this.free, 1, 1 - Math.exp(-16 * dt)) : damp(this.free, 0, 1 - Math.exp(-14 * dt));
    if (!keyed && this.free < 0.01) this.free = 0;
    if (this.free) { if (!keyed) for (const i of [15, 16, 17]) this.key[i] %= Math.PI * 2; applyPose(this, this.key, this.free); }
    this.wear(keyed && (this.emote.parts?.length || this.emote.paint) ? this.emote.from : null);
    if (this.bits.length) this.placeBits(this.key);
    this.own?.aim(this.arms, this.legs);
    this.blink -= dt;
    const shut = this.blink < 0.12;
    this.eyes.forEach((e) => (e.scale.y = shut ? 0.1 : 1));
    if (this.blink < 0) this.blink = 2 + Math.random() * 4;
  }

  dispose() { this.wear(null); this.ownKey = '-'; this.own?.dispose(); for (const k in this.paint) this.paint[k].dispose(); this.pic?.material.map?.dispose(); this.pic?.material.dispose(); this.group.removeFromParent(); }
}
