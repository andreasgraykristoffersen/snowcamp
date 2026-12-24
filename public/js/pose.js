// Keyframe emotes. A pose is 19 numbers, all zero when standing normally:
// left hand xyz, right hand xyz, left foot xyz, right foot xyz, body xyz, bow, turn, lean, size
import * as THREE from 'three';

export const SIZE = 19;
// Extra parts an emote can add. Each part adds seven numbers: xyz from what it sticks to, bow, turn, lean, size
export const SHAPES = ['Ball', 'Block', 'Stick', 'Cone', 'Tube', 'Ring', 'Eye', 'Wing', 'Star', 'Heart'], EXTRA = 7, MAX_PARTS = 20;
export const STICKS = ['Left hand', 'Right hand', 'Left foot', 'Right foot', 'Body', 'Head'];
export const NEW_AT = [[0, 0.14, 0.12], [0, 0.14, 0.12], [0, 0.1, 0.2], [0, 0.1, 0.2], [0, 0.1, 0.62], [0, 0.62, 0]]; // where a new part starts
export const PARTS = [['Left hand', 0], ['Right hand', 3], ['Left foot', 6], ['Right foot', 9], ['Body', 12]];
export const REST = [[0.537, 0.806, 0], [-0.537, 0.806, 0], [0.18, 0.15, 0], [-0.18, 0.15, 0]];
export const zero = () => Array(SIZE).fill(0);
export const sizeOf = (e) => SIZE + (e.parts?.length ?? 0) * EXTRA;
const mix = (a, b, f) => a + (b - a) * f;

export function samplePose(e, t, out = zero()) {
  const k = e.keys, n = k.length;
  let i = 0; while (i < n && k[i][0] <= t) i++;
  let a = k[i - 1], b = k[i], ta, tb;
  if (e.loop && n > 1) { ta = a ? a[0] : k[n - 1][0] - e.length; tb = b ? b[0] : k[0][0] + e.length; a ??= k[n - 1]; b ??= k[0]; }
  else { a ??= k[0]; b ??= k[n - 1]; ta = a[0]; tb = b[0]; }
  let f = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0; f = f * f * (3 - 2 * f);
  const many = Math.min(a.length, b.length) - 1; out.length = many;
  for (let j = 0; j < many; j++) out[j] = mix(a[j + 1], b[j + 1], f);
  return out;
}

// Short way to write a pose: hands and feet are offsets from standing
export function pose(p = {}) {
  const o = zero();
  [p.l, p.r, p.lf, p.rf, [p.x || 0, p.y || 0, p.z || 0]].forEach((v, i) => v && v.forEach((n, k) => (o[i * 3 + k] = n)));
  o[15] = p.bow || 0; o[16] = p.turn || 0; o[17] = p.lean || 0; o[18] = p.size || 0;
  return o;
}
const T = Math.PI * 2, UP = [-0.1, 0.85, 0.05], UPR = [0.1, 0.85, 0.05];
export const READY = {
  'Arms up': { l: UP, r: UPR }, 'Left arm': { l: UP }, 'Right arm': { r: UPR }, 'Arms out': { l: [0.3, 0.32, 0], r: [-0.3, 0.32, 0] },
  'Lean left': { lean: -0.38, l: [0.2, 0.15, 0] }, 'Lean right': { lean: 0.38, r: [-0.2, 0.15, 0] }, Jump: { y: 0.65, l: [0.1, 0.5, 0], r: [-0.1, 0.5, 0], lf: [0, -0.1, 0], rf: [0, -0.1, 0] },
  Duck: { size: -0.3, l: [0, -0.1, 0.3], r: [0, -0.1, 0.3] }, Spin: { turn: T, l: [0.2, 0.2, 0], r: [-0.2, 0.2, 0] }, Clap: { l: [-0.45, 0.15, 0.62], r: [0.45, 0.15, 0.62] },
  Bow: { bow: 0.8, z: 0.1, l: [0, 0, -0.1], r: [0, 0, -0.1] }, Kick: { rf: [0, 0.35, 0.6], bow: -0.2, l: [0.1, 0.2, 0.2] },
};
const make = (name, emoji, length, loop, ...keys) => ({ name, emoji, length, loop, keys: keys.map(([t, p]) => [t, ...pose(p)]) });
const FL = [0.12, 0.1, 0.35], FR = [-0.12, 0.1, 0.35];
export const BUILT_IN = [
  make('Wave', '👋', 2, false, [0, {}], [0.25, { r: [-0.05, 0.75, 0] }], [0.5, { r: [0.2, 0.85, 0] }], [0.75, { r: [-0.05, 0.75, 0] }], [1, { r: [0.2, 0.85, 0] }], [1.25, { r: [-0.05, 0.75, 0] }], [1.5, { r: [0.2, 0.85, 0] }], [2, {}]),
  make('Dance', '🕺', 1.6, true, [0, { lean: -0.25, x: 0.12, l: [0.1, 0.6, 0.1], rf: [0, 0.12, 0] }], [0.4, { y: -0.02, size: -0.1, turn: 0.4 }], [0.8, { lean: 0.25, x: -0.12, r: [-0.1, 0.6, 0.1], lf: [0, 0.12, 0] }], [1.2, { y: -0.02, size: -0.1, turn: -0.4 }]),
  make('Cheer', '🎉', 1.8, false, [0, {}], [0.3, { size: -0.15 }], [0.6, { y: 0.6, l: UP, r: UPR }], [0.9, { size: -0.12, l: UP, r: UPR }], [1.2, { y: 0.6, l: UP, r: UPR }], [1.5, { l: UP, r: UPR }], [1.8, {}]),
  make('Clap', '👏', 0.5, true, [0, { l: [-0.45, 0.15, 0.62], r: [0.45, 0.15, 0.62] }], [0.25, { l: [-0.1, 0.15, 0.55], r: [0.1, 0.15, 0.55] }]),
  make('Bow', '🙇', 1.8, false, [0, {}], [0.5, READY.Bow], [1.2, READY.Bow], [1.8, {}]),
  make('Backflip', '🤸', 1.3, false, [0, {}], [0.25, { size: -0.25 }], [0.55, { y: 1.1, bow: -T * 0.45, l: FL, r: FR }], [0.9, { y: 0.5, bow: -T * 0.92 }], [1.05, { size: -0.2, bow: -T }], [1.3, { bow: -T }]),
  make('Disco', '🪩', 1.2, true, [0, { r: [-0.05, 0.95, 0.1], l: [0, -0.1, 0.1], lean: 0.15 }], [0.6, { r: [0.75, -0.15, 0.55], l: [0, -0.1, 0.1], lean: -0.15 }]),
  make('Robot', '🤖', 2, true, [0, { l: [0, 0.25, 0.5], turn: 0.5 }], [0.45, { l: [0, 0.25, 0.5], turn: 0.5 }], [0.5, { l: [0, 0.25, 0.5], r: [0, 0.6, 0.1], turn: 0 }], [0.95, { l: [0, 0.25, 0.5], r: [0, 0.6, 0.1], turn: 0 }], [1, { r: [0, 0.25, 0.5], turn: -0.5 }], [1.45, { r: [0, 0.25, 0.5], turn: -0.5 }], [1.5, { r: [0, 0.25, 0.5], l: [0, 0.6, 0.1] }], [1.95, { r: [0, 0.25, 0.5], l: [0, 0.6, 0.1] }]),
  make('Floss', '🪥', 0.8, true, [0, { l: [0.05, -0.1, 0.45], r: [1.1, -0.1, 0.5], x: -0.14, lean: -0.12 }], [0.4, { r: [-0.05, -0.1, 0.45], l: [-1.1, -0.1, 0.5], x: 0.14, lean: 0.12 }]),
  make('Sleep', '😴', 3, true, [0, { bow: -1.5, y: -0.36, l: [-0.1, 0, 0.1], r: [0.1, 0, 0.1] }], [1.5, { bow: -1.5, y: -0.36, size: 0.05, l: [-0.1, 0, 0.1], r: [0.1, 0, 0.1] }]),
  make('Push-ups', '💪', 1.2, true, [0, { bow: 1.45, y: -0.1, l: [-0.1, 0.25, 0.62], r: [0.1, 0.25, 0.62] }], [0.6, { bow: 1.45, y: -0.36, l: [0.05, 0.25, 0.35], r: [-0.05, 0.25, 0.35] }]),
  make('Laugh', '😂', 0.5, true, [0, { bow: -0.25, l: [-0.25, 0, 0.45], r: [0.25, 0, 0.45] }], [0.25, { bow: -0.1, y: 0.05, l: [-0.25, 0, 0.45], r: [0.25, 0, 0.45] }]),
  make('Point', '👉', 1.6, false, [0, {}], [0.3, { r: [0.1, 0.3, 0.8], lean: -0.05 }], [1.2, { r: [0.1, 0.3, 0.8], lean: -0.05 }], [1.6, {}]),
  make('Spin', '🌀', 1, true, [0, { l: [0.25, 0.3, 0], r: [-0.25, 0.3, 0] }], [0.25, { turn: T * 0.25, l: [0.25, 0.3, 0], r: [-0.25, 0.3, 0] }], [0.5, { turn: T * 0.5, l: [0.25, 0.3, 0], r: [-0.25, 0.3, 0] }], [0.75, { turn: T * 0.75, l: [0.25, 0.3, 0], r: [-0.25, 0.3, 0] }], [0.999, { turn: T, l: [0.25, 0.3, 0], r: [-0.25, 0.3, 0] }]),
  make('Swim', '🏊', 1.4, true, [0, { bow: 1.35, y: 0.1, l: [-0.2, 0.75, 0.1], r: [0.1, -0.1, 0], lf: [0, 0, 0.15], rf: [0, 0, -0.15] }], [0.7, { bow: 1.35, y: 0.1, r: [0.2, 0.75, 0.1], l: [-0.1, -0.1, 0], lf: [0, 0, -0.15], rf: [0, 0, 0.15] }]),
  make('Shrug', '🤷', 1.4, false, [0, {}], [0.3, { l: [0.15, 0.3, 0.2], r: [-0.15, 0.3, 0.2], lean: 0.15 }], [1, { l: [0.15, 0.3, 0.2], r: [-0.15, 0.3, 0.2], lean: 0.15 }], [1.4, {}]),
];

// Every call makes an emote nobody has seen before
const A = 'Wobbly Sneaky Turbo Fancy Jelly Rocket Sleepy Spicy Cosmic Bouncy Royal Silly Frozen Electric Tiny Mega Dizzy Funky Crispy Magic'.split(' '), B = 'Noodle Penguin Potato Banana Shuffle Wiggle Waffle Cactus Llama Pickle Taco Goose Stomp Twist Pancake Yeti Zombie Panda Muffin Shrimp'.split(' ');
const E = [...'🍌🐧🥔🌮🦙🥒🧇🌵🐼🧟🥞🦆🍤🧁🚀⚡🔥✨🎈🦩🐸🦖👽🍕'];
export function randomEmote() {
  const r = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], n = 3 + Math.floor(r(0, 4)), beat = r(0.22, 0.5), full = Math.random() < 0.25 ? pick([-1, 1]) * T : 0, side = pick([15, 16, 17]);
  const keys = Array.from({ length: n }, (_, i) => {
    const p = zero();
    for (const [o, s] of [[0, 1], [3, -1]]) if (Math.random() < 0.85) { p[o] = s * r(-0.45, 0.35); p[o + 1] = r(-0.3, 0.95); p[o + 2] = r(-0.35, 0.65); if (Math.abs(REST[o / 3][0] + p[o]) < 0.48 && Math.abs(p[o + 2]) < 0.46) p[o + 2] = 0.55; }
    for (const o of [6, 9]) if (Math.random() < 0.4) { p[o + 1] = r(0, 0.35); p[o + 2] = r(-0.3, 0.5); }
    p[12] = r(-0.25, 0.25); p[13] = Math.random() < 0.4 ? r(0.1, 0.8) : 0; p[15] = r(-0.45, 0.45); p[16] = r(-0.7, 0.7); p[17] = r(-0.35, 0.35); p[18] = Math.random() < 0.4 ? r(-0.3, 0.3) : 0;
    if (full) p[side] = (full * i) / n;
    return [+(i * beat).toFixed(3), ...p.map((v) => +v.toFixed(3))];
  });
  const length = +(n * beat).toFixed(3);
  if (full) { const end = [...keys[0]]; end[0] = +(length - 0.002).toFixed(3); end[side + 1] = +full.toFixed(3); keys.push(end); }
  const e = { name: `${pick(A)} ${pick(B)}`, emoji: pick(E), length, loop: true, keys };
  if (Math.random() < 0.55) { // some come with silly extras
    const color = () => '#' + new THREE.Color().setHSL(Math.random(), 0.75, 0.6).getHexString(), many = 1 + Math.floor(r(0, 3)); e.parts = [];
    for (let k = 0; k < many; k++) {
      const s = Math.floor(r(0, SHAPES.length)), to = Math.floor(r(0, 6)), at = NEW_AT[to], turn = r(-1, 1), wob = r(0, 0.25), big = r(-0.2, 0.9), full2 = Math.random() < 0.3 ? T : 0;
      e.parts.push({ s, to, c: color() }); keys.forEach((q, i) => q.push(at[0], +(at[1] + (i % 2) * wob).toFixed(3), at[2], 0, +(turn + (full2 * i) / keys.length).toFixed(3), +(turn * (i % 2)).toFixed(3), +big.toFixed(3)));
    }
    if (Math.random() < 0.4) e.paint = STICKS.map((_, i) => (i < 5 && Math.random() < 0.5 ? color() : null));
  }
  return e;
}

// Emotes saved by the first version were lists of moves
const OLD = { armsup: 'Arms up', leftarm: 'Left arm', rightarm: 'Right arm', armsout: 'Arms out', leanleft: 'Lean left', leanright: 'Lean right', jump: 'Jump', duck: 'Duck', spin: 'Spin', clap: 'Clap', bow: 'Bow', kick: 'Kick' };
export function upgrade(e) {
  if (e.keys) return e;
  const gap = 0.45 / (e.speed || 1), keys = [[0, ...zero()], ...e.moves.map((m, i) => [+((i + 1) * gap).toFixed(3), ...pose(READY[OLD[m]] || {})])], length = +((e.moves.length + 2) * gap).toFixed(3);
  return { name: e.name, emoji: e.emoji, length, loop: false, keys: [...keys, [length, ...zero()]] };
}

// Put a pose on an avatar; w blends it with whatever the avatar was doing
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ');
export function applyPose(av, p, w) {
  av.arms.forEach((arm, i) => {
    V.set(0, -0.42 * arm.scale.y, 0).applyEuler(arm.rotation).add(arm.position);
    W.set(REST[i][0] + p[i * 3], REST[i][1] + p[i * 3 + 1], REST[i][2] + p[i * 3 + 2]);
    arm.rotation.set(0, 0, 0); arm.scale.setScalar(1); arm.position.copy(V.lerp(W, w)); arm.position.y += 0.42;
  });
  av.legs.forEach((leg, i) => {
    leg.rotation.x *= 1 - w;
    leg.position.lerp(W.set(REST[i + 2][0] + p[i * 3 + 6], REST[i + 2][1] + p[i * 3 + 7], REST[i + 2][2] + p[i * 3 + 8]), w);
  });
  const root = av.root, s = Math.max(0.2, 1 + p[18]), c = 0.8 * s;
  EU.set(p[15], p[16], p[17]);
  W.set(0, c, 0).applyQuaternion(Q.setFromEuler(EU)).negate().add(V.set(p[12], p[13] + c, p[14])); // turn around the middle, not the feet
  root.position.lerp(W, w);
  root.rotation.set(mix(root.rotation.x, p[15], w), mix(root.rotation.y, p[16], w), mix(root.rotation.z, p[17], w), 'YXZ');
  root.scale.lerp(V.setScalar(s), w);
}
