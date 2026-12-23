// The camper: a small round creature in a snowsuit, with hats, faces and moves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = [
  ['Red', 0xe5482d], ['Orange', 0xf59a2c], ['Yellow', 0xf6cb45], ['Green', 0x3f9f6b],
  ['Ice blue', 0x5cb3e6], ['Blue', 0x3c62d6], ['Purple', 0x8656cf], ['Pink', 0xee7fae],
];
export const HATS = ['None', 'Bobble hat', 'Antlers', 'Elf hat', 'Ear muffs', 'Crown', 'Head lamp'];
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

const sphere = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz).translate(x, y, z);
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const mesh = (parent, geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; parent.add(x); return x; };

// Shared shapes and colours
const FUR = mat(0xfff3e0, { roughness: 1, emissive: 0xffe0c0, emissiveIntensity: 0.16 }), SKIN = mat(0xffe9d2, { emissive: 0xffc9a0, emissiveIntensity: 0.3 }), DARK = mat(0x1d2338, { roughness: 0.35 }), BOOT = mat(0x2a3050), WHITE = mat(0xf6f9ff);
const G = {
  body: new THREE.LatheGeometry([[0.001, 0.2], [0.33, 0.2], [0.45, 0.3], [0.5, 0.5], [0.46, 0.75], [0.36, 0.98], [0.26, 1.1], [0.001, 1.12]].map((p) => new THREE.Vector2(...p)), 28),
  hood: sphere(0.45, 0, 0, -0.03),
  face: sphere(0.38, 0, 0, 0.12),
  picture: new THREE.SphereGeometry(0.386, 24, 24, Math.PI / 2 - 0.92, 1.84, Math.PI / 2 - 0.92, 1.84).translate(0, 0, 0.12),
  ring: mergeGeometries(Array.from({ length: 17 }, (_, i) => { const a = (i / 17) * 6.283; return new THREE.IcosahedronGeometry(0.1, 1).translate(Math.cos(a) * 0.355, Math.sin(a) * 0.355, 0.21); })),
  hem: new THREE.TorusGeometry(0.44, 0.065, 8, 26).rotateX(Math.PI / 2).translate(0, 0.3, 0),
  zip: new THREE.CapsuleGeometry(0.022, 0.5, 3, 6).rotateX(-0.2).translate(0, 0.72, 0.46),
  eye: new THREE.SphereGeometry(0.052, 12, 10).scale(1, 1.35, 0.6),
  smile: new THREE.TorusGeometry(0.085, 0.018, 6, 14, Math.PI).rotateZ(Math.PI).translate(0, -0.09, 0.49),
  cheeks: mergeGeometries([-1, 1].map((s) => new THREE.SphereGeometry(0.05, 10, 8).scale(1, 0.7, 0.3).rotateY(s * 0.6).translate(s * 0.215, -0.075, 0.425))),
  sleeve: new THREE.CapsuleGeometry(0.12, 0.26, 5, 12).translate(0, -0.2, 0),
  mitten: sphere(0.145, 0, -0.45, 0, 1, 1.05, 1),
  boot: sphere(0.19, 0, -0.1, 0.06, 0.85, 0.72, 1.25),
};

const HAT = {
  1(g, c) {
    mesh(g, new THREE.SphereGeometry(0.485, 26, 12, 0, 6.3, 0, 1.45).translate(0, 0.12, 0.02), c);
    mesh(g, new THREE.TorusGeometry(0.47, 0.08, 8, 30).rotateX(1.571).translate(0, 0.23, 0.02), WHITE);
    mesh(g, sphere(0.14, 0, 0.64, -0.02), WHITE);
  },
  2(g) {
    const parts = [];
    for (const s of [-1, 1]) {
      const add = (h, x, y, r) => parts.push(new THREE.CapsuleGeometry(0.038, h, 3, 7).rotateZ(-s * r).translate(s * x, y, 0));
      add(0.42, 0.28, 0.6, 0.45); add(0.2, 0.48, 0.66, 1.15); add(0.18, 0.3, 0.86, -0.2);
    }
    mesh(g, mergeGeometries(parts), mat(0x8a5a37));
  },
  3(g) {
    mesh(g, new THREE.ConeGeometry(0.37, 0.72, 20).translate(0, 0.62, 0).rotateX(-0.12), mat(0x2f8a5b));
    mesh(g, new THREE.TorusGeometry(0.36, 0.08, 8, 24).rotateX(1.571).translate(0, 0.27, -0.03), mat(0xe5482d));
    mesh(g, sphere(0.09, 0, 1.0, -0.12), mat(0xffd257, { metalness: 0.5, roughness: 0.3 }));
  },
  4(g, c) {
    mesh(g, new THREE.TorusGeometry(0.47, 0.035, 8, 24, Math.PI), DARK);
    mesh(g, mergeGeometries([sphere(0.18, -0.47, 0, 0, 0.6), sphere(0.18, 0.47, 0, 0, 0.6)]), c);
  },
  5(g) {
    const gold = mat(0xffcd4a, { metalness: 0.65, roughness: 0.28, side: THREE.DoubleSide });
    mesh(g, new THREE.CylinderGeometry(0.31, 0.29, 0.17, 24, 1, true).translate(0, 0.44, 0), gold);
    mesh(g, mergeGeometries(Array.from({ length: 6 }, (_, i) => new THREE.ConeGeometry(0.075, 0.2, 4).translate(0, 0.6, 0.3).rotateY((i * 6.283) / 6))), gold);
  },
  6(g) {
    mesh(g, new THREE.TorusGeometry(0.43, 0.035, 6, 26).rotateX(1.571).translate(0, 0.17, -0.02), DARK);
    mesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 16).rotateX(1.571).translate(0, 0.25, 0.43), DARK);
    mesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.13, 16).rotateX(1.571).translate(0, 0.25, 0.44), new THREE.MeshBasicMaterial({ color: 0xfff2b8, toneMapped: false }));
  },
};

const damp = (a, b, k) => a + (b - a) * k;

export class Avatar {
  constructor(look) {
    this.group = new THREE.Group();     // where the camper stands
    this.root = new THREE.Group();      // everything that tilts and hops
    this.group.add(this.root);
    this.suit = mat(0xffffff);
    this.trim = mat(0xffffff);
    const r = this.root;
    mesh(r, G.body, this.suit); mesh(r, G.hem, FUR); mesh(r, G.zip, FUR);
    this.head = new THREE.Group(); this.head.position.y = 1.36; r.add(this.head);
    mesh(this.head, G.hood, this.suit); mesh(this.head, G.face, SKIN); mesh(this.head, G.ring, FUR);
    this.drawn = new THREE.Group(); this.head.add(this.drawn);
    this.eyes = [-1, 1].map((s) => { const e = mesh(this.drawn, G.eye, DARK); e.position.set(s * 0.13, 0.03, 0.475); return e; });
    mesh(this.drawn, G.smile, DARK); mesh(this.drawn, G.cheeks, mat(0xff9d8a));
    this.arms = [1, -1].map((s) => {
      const a = new THREE.Group(); a.position.set(s * 0.37, 0.96, 0); r.add(a);
      mesh(a, G.sleeve, this.suit); mesh(a, G.mitten, this.trim);
      return a;
    });
    this.legs = [1, -1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.2, 0.25, 0); r.add(l); mesh(l, G.boot, BOOT); return l; });
    this.hat = null;
    this.pose = { lx: 0, lz: 0.25, rx: 0, rz: 0.25, lean: 0, bow: 0, y: 0, squash: 1, legL: 0, legR: 0 };
    this.phase = Math.random() * 6; this.emote = null; this.throwing = 0; this.spinY = 0; this.blink = 2;
    this.setLook(look);
  }

  setLook(look) {
    this.look = look;
    this.suit.color.setHex(COLORS[look.color][1]); this.suit.emissive.copy(this.suit.color); this.suit.emissiveIntensity = 0.22;
    this.trim.color.setHex(COLORS[(look.color + 5) % COLORS.length][1]);
    if (this.hat) this.head.remove(this.hat);
    this.hat = null;
    if (HAT[look.hat]) { this.hat = new THREE.Group(); HAT[look.hat](this.hat, this.trim); this.head.add(this.hat); }
    if (this.pic) { this.head.remove(this.pic); this.pic.material.map?.dispose(); this.pic.material.dispose(); this.pic = null; }
    this.drawn.visible = true;
    if (look.face) {
      const img = new Image();
      img.onload = () => {
        if (this.look !== look) return;
        const c = document.createElement('canvas'); c.width = c.height = 160;
        const x = c.getContext('2d');
        x.beginPath(); x.arc(80, 80, 79, 0, 7); x.clip(); x.drawImage(img, 0, 0, 160, 160);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        this.pic = new THREE.Mesh(G.picture, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45 }));
        this.head.add(this.pic);
        this.drawn.visible = false;
      };
      img.src = look.face;
    }
  }

  play(emote) { this.emote = { moves: emote.moves, speed: emote.speed || 1, t: 0 }; }
  stop() { this.emote = null; }
  throwBall() { this.throwing = 0.32; }

  update(dt, state, speed = 0) {
    this.phase += dt * (state === STATE.walk ? 5 + speed * 1.15 : 1.8);
    const s = Math.sin(this.phase), T = { lx: 0, lz: 0.25 + s * 0.03, rx: 0, rz: 0.25 + s * 0.03, lean: 0, bow: 0, y: 0, squash: 1 + s * 0.012, legL: 0, legR: 0 };
    let hop = 0, spin = 0, rate = 14;
    if (state === STATE.walk) {
      const k = Math.min(1, 0.45 + speed / 11);
      Object.assign(T, { lx: s * k, rx: -s * k, legL: -s * k, legR: s * k, bow: 0.05 + speed * 0.012, lean: s * 0.05, squash: 1 });
      hop = Math.abs(Math.cos(this.phase)) * 0.09 * k;
    } else if (state === STATE.sit) Object.assign(T, { legL: -1.35, legR: -1.35, lx: -0.5, rx: -0.5, y: 0.12 });
    else if (state === STATE.slide) Object.assign(T, { bow: 1.45, lz: 2.5, rz: 2.5, legL: 1, legR: 1, y: 0.4 });
    else if (state === STATE.air) Object.assign(T, { lz: 1.7, rz: 1.7, legL: -0.4, legR: 0.4 });

    if (this.emote && (state === STATE.idle || state === STATE.sit)) {
      const e = this.emote;
      e.t += dt * e.speed * 2.2;
      if (e.t >= e.moves.length) this.emote = null;
      else {
        const m = (MOVES[e.moves[e.t | 0]] || HIDDEN[e.moves[e.t | 0]])[1], f = e.t % 1;
        T.lx = m.l[0]; T.lz = m.l[1]; T.rx = m.r[0]; T.rz = m.r[1];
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
      T.rz = 0.15; T.rx = this.throwing > 0.18 ? -3.1 : -0.9; rate = 34;
    }
    const k = 1 - Math.exp(-rate * dt), p = this.pose;
    for (const key in T) p[key] = damp(p[key], T[key], k);
    this.arms[0].rotation.set(p.lx, 0, p.lz); this.arms[1].rotation.set(p.rx, 0, -p.rz);
    this.legs[0].rotation.x = p.legL; this.legs[1].rotation.x = p.legR;
    // Turn first, then bow, then lean
    this.root.rotation.set(p.bow, spin, p.lean, 'YXZ');
    this.root.position.y = p.y + hop;
    this.root.scale.set(1 + (1 - p.squash) * 0.5, p.squash, 1 + (1 - p.squash) * 0.5);
    this.blink -= dt;
    const shut = this.blink < 0.12;
    this.eyes.forEach((e) => (e.scale.y = shut ? 0.1 : 1));
    if (this.blink < 0) this.blink = 2 + Math.random() * 4;
  }

  dispose() { this.suit.dispose(); this.trim.dispose(); this.pic?.material.map?.dispose(); this.pic?.material.dispose(); this.group.removeFromParent(); }
}
