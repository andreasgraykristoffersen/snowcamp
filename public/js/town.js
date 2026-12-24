// Neon plaza, playground, castle and farm.
import * as THREE from 'three';
import { land, clock, paint, flat, shiny, neon, ico, cone, donut, tree, torch, flowers, crate, barrel, bench, fence, random, smooth, mat, at, box, soft, cyl, ball, solid, canvasTexture, glow, sign } from './land.js';

const T = Math.PI * 2;
export function facades(seed = 5) {
  const r = random(seed);
  return ['#3c2f63', '#5a3560', '#2b2550'].map((body) => new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: canvasTexture(256, 512, (c) => {
    c.fillStyle = body; c.fillRect(0, 0, 256, 512);
    for (let y = 8; y < 504; y += 20) for (let x = 7; x < 250; x += 18) { const v = r(); if (v < 0.5) { c.fillStyle = v < 0.24 ? '#ffdf9a' : v < 0.32 ? '#ff7fd0' : v < 0.4 ? '#7fe9ff' : '#ffffff18'; c.fillRect(x, y, 10, 12); } }
  }) }));
}
export function neonSign(parent, text, x, y, z, ry, w, color = '#ff5fd2') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.25), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(1024, 256, (c) => { c.fillStyle = '#2a0f45'; c.fillRect(0, 0, 1024, 256); c.strokeStyle = color; c.lineWidth = 8; c.strokeRect(18, 18, 988, 220); c.font = '800 138px Gabarito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = color; c.shadowBlur = 34; c.fillStyle = color; c.fillText(text, 512, 138); c.shadowBlur = 12; c.fillStyle = '#ffe3f8'; c.fillText(text, 512, 138); }) }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
}
// The plaza seen through the lobby window
export function plazaView(parent, z0) {
  solid(parent, [box(70, 0.1, 34, 0, -0.35, z0 - 18)], neon(0x7a2fd0), false);
  neonSign(parent, 'NEON PLAZA', -7.4, 3.4, z0 - 11, 0.1, 6);
  solid(parent, [box(6.4, 1.8, 0.12, -7.4, 3.4, z0 - 11.1, 0, 0.1, 0), box(0.14, 3, 0.14, -9.9, 1, z0 - 11.1), box(0.14, 3, 0.14, -4.9, 1, z0 - 11.1)], paint(0x2a1a3c), false);
  solid(parent, [box(3.4, 0.5, 2, 8.4, 0, z0 - 11), box(1.6, 0.5, 1.4, 8.4, 1, z0 - 11)], neon(0x7fe9ff), false); solid(parent, [box(2.5, 0.5, 1.7, 8.4, 0.5, z0 - 11)], neon(0xff8fdc), false);
  [0xff5fb8, 0x9a5cff, 0x5fe3ff, 0xff5fd2].forEach((c, i) => solid(parent, [cyl(0.07, 0.07, 3 + i * 0.5, 8, 11.4 + i, 1.2 + i * 0.25, z0 - 12 - i)], neon(c), false));
  solid(parent, [box(1, 1.7, 0.8, 4.4, 0.7, z0 - 10)], paint(0x151320), false); solid(parent, [cyl(0.3, 0.3, 0.05, 20, 4.4, 1.05, z0 - 9.58, Math.PI / 2), cyl(0.3, 0.3, 0.05, 20, 4.4, 0.35, z0 - 9.58, Math.PI / 2)], neon(0x7fe9ff), false);
}

export function buildNeon(to) {
  const R = 30, z = land({ radius: R, seed: 12, sky: [0xffa070, 0xb8508f, 0x2a1a58], light: [0xffd6f0, 0x5a3a8a, 1.5], sun: [-18, 26, 20, 1.5, 0xffb090], ground: [0x37245e, 0x452a70], fog: [0x9a4a88, 60, 190] });
  const { rnd } = z;
  // glowing lines in the floor
  const lines = [[], []]; for (let i = 1; i <= 4; i++) lines[i % 2].push(at(new THREE.RingGeometry(i * 6 + 2, i * 6 + 2.12, 96).rotateX(-Math.PI / 2), 0, 0.03, 0));
  for (let i = 0; i < 13; i++) { const a = (i / 13) * T; lines[i % 2].push(at(new THREE.PlaneGeometry(0.1, 13).rotateX(-Math.PI / 2), Math.sin(a) * 19.5, 0.03, Math.cos(a) * 19.5, 0, a, 0)); }
  z.put(neon(0xff5fd2), ...lines[0]).put(neon(0x5fe3ff), ...lines[1]);

  // dance floor
  const N = 9, tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1.36, 0.16, 1.36), new THREE.MeshBasicMaterial({ toneMapped: false }), N * N), M = new THREE.Matrix4(), C = new THREE.Color(), hue = [0xff4fb8, 0x8a4fff, 0x3fd8ff, 0xffc23f, 0x44e08a];
  for (let i = 0; i < N * N; i++) { tiles.setMatrixAt(i, M.makeTranslation(((i % N) - 4) * 1.45, 0.06, (((i / N) | 0) - 4) * 1.45 - 3)); tiles.setColorAt(i, C.set(0)); } z.group.add(tiles);
  z.put(0x1c1430, box(13.4, 0.1, 13.4, 0, 0.04, -3)); z.plates.push({ x: 0, z: -3, w: 13.4, d: 13.4, y: 0.14 });
  let beat = -1; z.tick.push(() => { const b = Math.floor(clock() * 2); if (b === beat) return; beat = b; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, k = [x + y + b, Math.max(Math.abs(x - 4), Math.abs(y - 4)) - b, x * 3 + y * 5 + b * 7][((b >> 4) % 3)]; tiles.setColorAt(i, C.set(hue[((k % 5) + 5) % 5]).multiplyScalar((x + y + b) % 2 ? 0.95 : 0.5)); } tiles.instanceColor.needsUpdate = true; });
  // mirror ball on a frame
  z.put(0x2a2440, ...[-1, 1].map((s) => cyl(0.14, 0.2, 7.2, 12, s * 7.6, 3.6, -3)), box(15.5, 0.24, 0.24, 0, 7.2, -3), cyl(0.02, 0.02, 1.2, 6, 0, 6.6, -3)); for (const s of [-1, 1]) z.circles.push({ x: s * 7.6, z: -3, r: 0.25 });
  const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 5), new THREE.MeshStandardMaterial({ color: 0xe6e2ff, flatShading: true, metalness: 0.4, roughness: 0.15, emissive: 0x7a5fae, emissiveIntensity: 0.5 })); mirror.position.set(0, 5.3, -3); z.group.add(mirror);
  const spots = [0xff4fb8, 0x3fd8ff].map((c) => { const l = new THREE.SpotLight(c, 90, 18, 0.5, 0.6, 1.4); l.position.set(0, 7, -3); z.group.add(l, l.target); return l; });
  z.tick.push((dt, t) => { mirror.rotation.y = t * 0.6; spots.forEach((l, i) => l.target.position.set(Math.sin(t * 0.8 + i * 3) * 6, 0, -3 + Math.cos(t * 0.6 + i * 3) * 6)); });

  // DJ stage
  z.block(0x241a3c, 12, 0.5, 4.6, 0, 0, -13.4); z.put(neon(0xff5fd2), box(12.1, 0.07, 0.07, 0, 0.42, -11.08)); z.block(0x15111f, 3.4, 1.1, 1.1, 0, 0.5, -12.9);
  z.put(neon(0x5fe3ff), box(3.1, 0.07, 0.06, 0, 1.3, -12.32), box(3.1, 0.07, 0.06, 0, 0.8, -12.32)); z.put(0x8a8aa8, cyl(0.38, 0.38, 0.06, 26, -0.9, 1.64, -12.9), cyl(0.38, 0.38, 0.06, 26, 0.9, 1.64, -12.9)); z.put(neon(0xffc23f), cyl(0.12, 0.12, 0.08, 16, -0.9, 1.66, -12.9), cyl(0.12, 0.12, 0.08, 16, 0.9, 1.66, -12.9));
  const cones = []; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { z.block(0x15111f, 1.4, 2.4 - i * 0.5, 1.2, s * (4 + i * 1.4), 0.5, -13.6); for (const y of [0.6, 1.5]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24).rotateX(Math.PI / 2), neon(i ? 0xff5fd2 : 0x5fe3ff)); m.position.set(s * (4 + i * 1.4), 0.5 + y - i * 0.25, -12.98); z.group.add(m); cones.push(m); } }
  z.tick.push(() => { const f = 1 + 0.16 * Math.exp(-((clock() * 2) % 1) * 5); cones.forEach((m) => m.scale.set(f, f, 1)); });
  neonSign(z.group, 'NEON PLAZA', 0, 9.6, -15.9, 0, 13); z.put(0x1c1430, box(13.5, 3.7, 0.2, 0, 9.6, -16.05), box(0.3, 8, 0.3, -5.6, 4, -16.1), box(0.3, 8, 0.3, 5.6, 4, -16.1));

  // steps to sit on, arcade machines, palms and tubes
  for (const s of [-1, 1]) {
    const q = z.from(s * 13, 0, -3, (-s * Math.PI) / 2); [0xff8fdc, 0x7fe9ff, 0xff8fdc].forEach((c, i) => { q.put(neon(c), box(6 - i, 0.5, 1, 0, 0.25 + i * 0.5, -i)); q.plate(0, -i, 6 - i, 1, 0.5 * (i + 1)); for (let k = -1; k <= 1; k++) q.seat(k * 1.6, 0.5 * (i + 1) - 0.05, -i + 0.1); });
    const a = z.from(s * 9.5, 0, 8.5, -s * 0.7); a.put(0x241a3c, soft(1.1, 2.3, 0.9, 0, 1.15, 0), soft(1.1, 0.25, 0.6, 0, 1.05, 0.55)).put(neon(s > 0 ? 0x44e08a : 0xffc23f), box(0.8, 0.6, 0.04, 0, 1.65, 0.46), box(1.14, 0.2, 0.92, 0, 2.2, 0)).round(0, 0.1, 0.75); const [ux, uz] = a.to(0, 0.8); z.uses.push({ x: ux, z: uz, r: 1.3, label: 'Play four in a row', open: 'game' });
  }
  for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13) * T, x = Math.sin(a) * 26, q = Math.cos(a) * 26, h = 3 + (i % 3) * 1.3; z.put(neon([0xff5fb8, 0x9a5cff, 0x5fe3ff][i % 3]), cyl(0.09, 0.09, h, 10, x, h / 2, q), cyl(0.09, 0.09, h * 0.7, 10, x + 0.5, h * 0.35, q + 0.3)); z.circles.push({ x, z: q, r: 0.4 }); glow(z.group, x, h * 0.6, q, 3, [0xff5fb8, 0x9a5cff, 0x5fe3ff][i % 3], 0.35); }
  const looks = facades(); for (let i = 0; i < 40; i++) { const a = rnd() * T, r = 44 + rnd() * 34, h = 12 + rnd() * rnd() * 44; z.put(looks[i % 3], box(6 + rnd() * 5, h, 6 + rnd() * 5, Math.sin(a) * r, h / 2 - 0.5, Math.cos(a) * r, 0, rnd() * 3, 0)); }

  // gates to everywhere else, in a ring
  z.gate(0, R - 2.4, Math.PI, 'Lobby', 0xf4b634, 0x1c1430);
  to.forEach(([name, color], i) => { const a = Math.PI * 2 * ((i + 1) / (to.length + 1)); z.gate(Math.sin(a) * 27.4, Math.cos(a) * 27.4, a + Math.PI, name, color, 0x1c1430); });
  return z.done();
}

export function buildPlayground() {
  const R = 30, z = land({ radius: R, seed: 31, sky: [0xffc98a, 0x8fc4e8, 0x4a7fc8], light: [0xfff4e4, 0x7f9a60, 1.9], ground: [0x72b04e, 0x84bf58], fog: [0xcfd8c8, 70, 220], color: (x, q, y, C) => { if (Math.hypot(x, q - 12) < 7) C.set(0xf0cf95); } });
  const [red, yel, blu, grn, pur] = [0xf27257, 0xf4b634, 0x5fb0e8, 0x7fca62, 0xb18be8];
  // swings
  z.put(red, ...[-3.2, 0, 3.2].flatMap((x) => [-1, 1].map((s) => cyl(0.09, 0.09, 4.2, 10, -13 + x, 2, 9 + s * 0.75, -s * 0.36)))); z.put(red, cyl(0.1, 0.1, 6.8, 10, -13, 3.95, 9, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const x = -15.4 + i * 1.6, p = z.group3(x, 3.9, 9), s = { x, z: 9, r: 0, y: 0.5 }; z.seats.push(s); solid(p, [box(0.03, 3.2, 0.03, -0.32, -1.6, 0), box(0.03, 3.2, 0.03, 0.32, -1.6, 0)], paint(0x3a3540)); solid(p, [soft(0.8, 0.1, 0.42, 0, -3.25, 0)], paint(yel));
    z.tick.push(() => { const a = Math.sin(clock() * 1.75 + i * 1.3) * 0.75; p.rotation.x = -a; z.moveSeat(s, x, 3.9 - Math.cos(a) * 3.3, 9 + Math.sin(a) * 3.3, 0); });
  }
  // slide tower
  { const q = z.from(12, 0, 6, 0); q.put(blu, ...[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([a, b]) => cyl(0.13, 0.13, 5, 10, a, 2.5, b))).put(yel, soft(3.4, 0.24, 3.4, 0, 2.68, 0)).put(red, cone(2.7, 1.7, 4, 0, 5.7, 0, 0, Math.PI / 4, 0)).put(grn, box(3, 0.6, 0.1, 0, 3.2, 1.5)); q.plate(0, 0, 3.4, 3.4, 2.8);
    for (let i = 0; i < 9; i++) q.put(i % 2 ? red : yel, box(0.5, 0.31 * (i + 1), 1.8, 5.95 - i * 0.52, 0.155 * (i + 1), 0)); // steps from the right
    z.plates.push({ x: 12 + 3.85, z: 6, w: 1.8, d: 4.7, y0: 0, y1: 2.8, ry: -Math.PI / 2 });
    const len = Math.hypot(6, 2.6); q.put(yel, box(1.3, 0.12, len, 0, 1.45, -4.7, -Math.atan2(2.6, 6))).put(red, ...[-0.7, 0.7].map((s) => box(0.12, 0.5, len, s, 1.6, -4.7, -Math.atan2(2.6, 6)))); z.plates.push({ x: 12, z: 1.3, w: 1.3, d: 6, y0: 0.15, y1: 2.8 }); }
  // roundabout
  { const p = z.group3(0, 0, -4), seats = [0, 1, 2, 3].map((i) => { const s = { x: 0, z: -4, r: 0, y: 0.7 }; z.seats.push(s); return [s, (i / 4) * T]; }); solid(p, [cyl(2.6, 2.6, 0.2, 40, 0, 0.35, 0)], paint(blu)); solid(p, [0, 1, 2, 3].map((i) => at(new THREE.CylinderGeometry(2.62, 2.62, 0.21, 10, 1, false, (i * T) / 4, T / 8), 0, 0.36, 0)), paint(yel)); solid(p, [cyl(0.12, 0.12, 1.3, 12, 0, 1, 0), donut(0.6, 0.06, 0, 1.5, 0, Math.PI / 2), ...seats.map(([, a]) => soft(0.8, 0.35, 0.6, Math.sin(a) * 1.9, 0.6, Math.cos(a) * 1.9, 0, a, 0))], paint(red)); z.circles.push({ x: 0, z: -4, r: 1.2 }); z.plates.push({ x: 0, z: -4, r: 2.6, y: 0.45 });
    z.tick.push(() => { const a = clock() * 0.9; p.rotation.y = a; seats.forEach(([s, o]) => z.moveSeat(s, Math.sin(a + o) * 1.9, 0.72, -4 + Math.cos(a + o) * 1.9, a + o)); }); }
  // seesaw
  { const p = z.group3(-4.5, 0.85, 3.5, 0.4); solid(p, [soft(6, 0.16, 0.5, 0, 0, 0)], paint(grn)); solid(p, [cyl(0.04, 0.04, 0.5, 8, -2.1, 0.3, 0), cyl(0.04, 0.04, 0.5, 8, 2.1, 0.3, 0), cyl(0.04, 0.04, 0.5, 8, -2.1, 0.55, 0, Math.PI / 2), cyl(0.04, 0.04, 0.5, 8, 2.1, 0.55, 0, Math.PI / 2)], paint(0x3a3540)); z.put(red, cone(0.5, 0.9, 4, -4.5, 0.42, 3.5, 0, 0.4, 0)); z.circles.push({ x: -4.5, z: 3.5, r: 0.4 });
    const ends = [-1, 1].map((k) => { const s = { x: 0, z: 0, r: 0, y: 0 }; z.seats.push(s); return [s, k]; }); z.tick.push(() => { const a = Math.sin(clock() * 1.6) * 0.24; p.rotation.z = a; ends.forEach(([s, k]) => z.moveSeat(s, -4.5 + Math.cos(0.4) * k * 2.65, 0.88 + Math.sin(a) * k * 2.65, 3.5 - Math.sin(0.4) * k * 2.65, 0.4 - k * (Math.PI / 2))); }); }
  // trampolines
  [[5.5, -10, blu], [9, -7, pur], [9.5, -11.5, red]].forEach(([x, q, c], i) => { z.put(c, donut(1.45, 0.16, x, 0.45, q, Math.PI / 2)).put(0x1c1a28, cyl(1.4, 1.4, 0.05, 30, x, 0.45, q)).put(0x8a8a9a, ...[0, 1, 2, 3].map((k) => cyl(0.05, 0.05, 0.45, 6, x + Math.cos(k * 1.57 + 0.8) * 1.4, 0.22, q + Math.sin(k * 1.57 + 0.8) * 1.4))); z.plates.push({ x, z: q, r: 1.5, y: 0.47 }); z.bounce(x, q, 1.3, 10 + i * 1.5); });
  // big wheel
  { const W = { x: -12, y: 8.3, z: -12, r: 7 }, p = z.group3(W.x, W.y, W.z), spokes = []; for (let i = 0; i < 8; i++) spokes.push(cyl(0.06, 0.06, W.r * 2, 6, 0, 0, 0, 0, 0, (i * Math.PI) / 8)); solid(p, [...spokes, donut(W.r, 0.1, 0, 0, 0.6), donut(W.r, 0.1, 0, 0, -0.6)], paint(0xf3ead6)); const bulbs = []; for (let i = 0; i < 32; i++) bulbs.push(ball(0.12, Math.cos((i / 32) * T) * W.r, Math.sin((i / 32) * T) * W.r, 0.75)); solid(p, bulbs, neon(0xffe08a), false);
    z.put(pur, ...[-1, 1].flatMap((s) => [-1, 1].map((k) => cyl(0.2, 0.24, 9.4, 10, W.x + s * 2, W.y / 2, W.z + k * 1.35, 0, 0, s * 0.44)))); z.put(yel, cyl(0.5, 0.5, 3, 20, W.x, W.y, W.z, Math.PI / 2)); for (const s of [-1, 1]) for (const k of [-1, 1]) z.circles.push({ x: W.x + s * 3.8, z: W.z + k * 1.35, r: 0.35 }); z.block(blu, 3, 0.35, 3, W.x, 0, W.z + 0.9);
    const cabins = Array.from({ length: 8 }, (_, i) => { const c = z.group3(), s = { x: 0, z: 0, r: 0, y: 0 }; z.seats.push(s); solid(c, [soft(1.5, 0.45, 1, 0, 0, 0), soft(1.5, 0.7, 0.14, 0, 0.4, -0.45)], paint([red, yel, blu, grn][i % 4])); solid(c, [cyl(0.03, 0.03, 1.7, 6, -0.7, 0.9, 0), cyl(0.03, 0.03, 1.7, 6, 0.7, 0.9, 0), cone(1.05, 0.5, 10, 0, 1.95, 0)], paint(0xf3ead6)); return [c, s, (i / 8) * T]; });
    z.tick.push(() => { const a = clock() * 0.16; p.rotation.z = a; cabins.forEach(([c, s, o]) => { const x = W.x + Math.cos(a + o) * W.r, y = W.y + Math.sin(a + o) * W.r - 0.75; c.position.set(x, y, W.z); z.moveSeat(s, x, y + 0.18, W.z, 0); }); }); }
  // climbing blocks and sandpit
  [[14, -3, 0.5], [15.6, -3, 1], [17.2, -3.4, 1.5], [17.2, -5.2, 2], [15.6, -5.4, 2.5], [14, -5.2, 3]].forEach(([x, q, h], i) => z.block([red, yel, blu, grn, pur, red][i], 1.6, h, 1.6, x, 0, q));
  z.put(0xe8c078, cyl(0.7, 0.9, 0.8, 14, 2, 0.4, 13), cyl(0.35, 0.45, 0.7, 12, 2, 1.1, 13), ...[0, 1, 2, 3].map((i) => cyl(0.3, 0.36, 0.9, 10, 2 + Math.cos(i * 1.57) * 1.1, 0.45, 13 + Math.sin(i * 1.57) * 1.1)), cone(0.4, 0.5, 10, 2, 1.7, 13)); z.circles.push({ x: 2, z: 13, r: 1.4 }); z.put(red, cyl(0.25, 0.18, 0.4, 14, -2.6, 0.2, 12)); z.put(blu, cyl(0.03, 0.03, 0.8, 6, -2, 0.12, 13, 1.4, 0, 0.6));
  for (let i = 0; i < 26; i++) { const a = (i / 26) * T; z.put([red, yel, blu, grn][i % 4], soft(1.5, 0.35, 0.35, Math.cos(a) * 7.1, 0.12, 12 + Math.sin(a) * 7.1, 0, -a + Math.PI / 2, 0)); }
  bench(z, -7, 16, 2.6); bench(z, 8, 17, -2.6); bench(z, 4, -15, 0);
  z.scatter(60, R - 1, R + 32, 1, (x, q, i) => tree(z, x, q, 1 + z.rnd() * 0.8, i % 4 ? 0x4c8a41 : 0xe88fb0)); flowers(z, 90, [0xf27257, 0xf4b634, 0xffffff, 0xb18be8]);
  z.gate(0, R - 2.4, Math.PI, 'Neon plaza', 0xff5fd2);
  return z.done();
}

export function buildCastle() {
  const R = 34, sq = (x, q) => Math.max(Math.abs(x), Math.abs(q)), hills = (x, q) => { const s = sq(x, q), r = Math.hypot(x, q); return -1.8 * smooth(17.2, 18.4, s) * (1 - smooth(20.6, 22, s)) + smooth(R + 2, R + 40, r) * 9 * (0.6 + 0.4 * Math.sin(Math.atan2(q, x) * 5)); };
  const z = land({ radius: R, seed: 8, hills, sky: [0xffd29a, 0x9fb8e0, 0x4f73b8], light: [0xfff0e0, 0x77805c, 1.7], ground: [0x6da34a, 0x7db255], fog: [0xc9cfd0, 70, 210], color: (x, q, y, C) => { if (sq(x, q) < 15.5) C.set((Math.floor(x / 1.5) + Math.floor(q / 1.5)) % 2 ? 0xb5aca0 : 0xa89f94); else if (y < -0.3) C.set(0x5d6a50); }, keep: (x, q, pad) => sq(x, q) < 23 + pad });
  const stone = canvasTexture(256, 256, (c) => { const r = random(4); c.fillStyle = '#8d867e'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const v = 150 + r() * 34; c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }, true); stone.repeat.set(3, 1.4);
  const S = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.95 }), dark = 0x4a211a, WH = 3.6, H = 15;
  z.sea(-0.5, 0x3a8fb0, { size: 45, text: 'Splash! The moat is cold.' });
  const wall = (x, q, w, d) => { z.put(S, box(w, WH + 1.8, d, x, WH / 2 - 0.9, q)); z.plates.push({ x, z: q, w, d, y: WH }); };
  wall(0, -H, 28, 2.2); wall(-H, 0, 2.2, 28); wall(H, 0, 2.2, 28); wall(-8.1, H, 12, 2.2); wall(8.1, H, 12, 2.2);
  for (let i = -13; i <= 13; i += 1.7) for (const [x, q, ok] of [[i, -H - 0.9, 1], [-H - 0.9, i, 1], [H + 0.9, i, 1], [i, H + 0.9, Math.abs(i) > 2.3]]) if (ok) z.put(S, box(0.85, 0.8, 0.85, x, WH + 0.4, q));
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * H, q = b * H; z.put(S, cyl(2.7, 2.9, WH + 2.4, 28, x, (WH + 0.5) / 2 - 0.95, q)); z.plates.push({ x, z: q, r: 2.7, y: WH + 0.45 });
    z.put(dark, ...[0, 1, 2, 3].map((i) => cyl(0.13, 0.13, 2.4, 8, x + Math.cos(i * 1.57) * 2.2, WH + 1.65, q + Math.sin(i * 1.57) * 2.2))); z.put(0xb8402e, cone(3.3, 3.6, 28, x, WH + 4.6, q)); z.put(shiny(0xf4b634), cyl(0.04, 0.04, 1.6, 6, x, WH + 7, q), ball(0.1, x, WH + 7.8, q));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.7, 8, 1).translate(0.65, 0, 0), mat(a * b > 0 ? 0xf4b634 : 0x3f7fd0, { side: THREE.DoubleSide })); f.position.set(x, WH + 7.4, q); z.group.add(f); const p = f.geometry.attributes.position; z.tick.push((dt, t) => { for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4 - t * 6 + x) * 0.12 * p.getX(i)); p.needsUpdate = true; });
  }
  // gatehouse and bridge
  z.put(S, box(1.2, 6.4, 3, -2.7, 3.2, H), box(1.2, 6.4, 3, 2.7, 3.2, H), box(6.6, 1.8, 3, 0, 5.6, H), ...[-2.8, -1.4, 0, 1.4, 2.8].map((x) => box(0.8, 0.7, 0.8, x, 6.85, H + 1))); for (const s of [-1, 1]) z.boxes.push([s * 2.7, H, 1.2, 3]);
  z.put(0x2a2430, ...[-1.6, -0.8, 0, 0.8, 1.6].map((x) => box(0.12, 1.2, 0.12, x, 4.4, H)), box(4.2, 0.12, 0.12, 0, 4.2, H)); z.put(0x8a5a34, ...Array.from({ length: 14 }, (_, i) => box(4, 0.16, 0.5, 0, 0.04, 16.4 + i * 0.52))); z.plates.push({ x: 0, z: 19.8, w: 4, d: 7.4, y: 0.12 }); z.put(0x3a3540, ...[-1, 1].map((s) => box(0.08, 0.08, 7, s * 2, 2.5, 19.2, 0.62)));
  // stairs up to the wall, on both sides
  for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) z.put(S, box(2, WH * ((i + 1) / 10), 0.95, s * 12.9, (WH * ((i + 1) / 10)) / 2, 6.3 - i * 0.95)); z.plates.push({ x: s * 12.9, z: 2, w: 2, d: 9.5, y0: 0, y1: WH, ry: Math.PI }, { x: s * 12.9, z: -4, w: 2, d: 2.6, y: WH }); z.put(S, box(2, WH, 2.4, s * 12.9, WH / 2, -4)); }
  // throne hall
  const hall = (x, q, w, d) => { z.put(S, box(w, 4.8, d, x, 2.4, q)); z.plates.push({ x, z: q, w, d, y: 4.8 }); }; hall(0, -12.6, 15, 0.8); hall(-7.2, -8.2, 0.8, 8); hall(7.2, -8.2, 0.8, 8);
  z.put(0xa8323a, box(2.4, 0.04, 20, 0, 0.04, -1.2)); z.put(shiny(0xf4b634), box(0.1, 0.05, 20, -1.2, 0.045, -1.2), box(0.1, 0.05, 20, 1.2, 0.045, -1.2)); z.block(0xc9bfb0, 5, 0.4, 3, 0, 0, -10.6);
  { const q = z.from(0, 0.4, -11.2); q.put(shiny(0xf4b634), soft(1.5, 0.5, 1.1, 0, 0.25, 0), soft(1.5, 2.4, 0.25, 0, 1.2, -0.5), soft(0.22, 0.9, 1.1, -0.7, 0.5, 0), soft(0.22, 0.9, 1.1, 0.7, 0.5, 0), ball(0.16, -0.6, 2.5, -0.5), ball(0.16, 0.6, 2.5, -0.5), ball(0.22, 0, 2.6, -0.5)).put(0xa8323a, soft(1.1, 0.16, 0.9, 0, 0.55, 0.05), soft(1.05, 1.5, 0.1, 0, 1.4, -0.36)); q.seat(0, 0.55, 0.1); }
  for (const x of [-4.6, 4.6]) for (const q of [-5, -9]) { z.put(0xd8cfc0, cyl(0.42, 0.42, 4.6, 18, x, 2.3, q), box(1.2, 0.3, 1.2, x, 4.6, q), box(1.2, 0.3, 1.2, x, 0.15, q)); z.circles.push({ x, z: q, r: 0.55 }); }
  z.put(dark, box(15.4, 0.35, 0.5, 0, 4.95, -5), box(15.4, 0.35, 0.5, 0, 4.95, -9));
  [-5.4, -2.6, 2.6, 5.4].forEach((x, i) => { z.put(i % 2 ? 0x3f7fd0 : 0xa8323a, box(1.3, 2.6, 0.05, x, 3, -12.16)); z.put(shiny(0xf4b634), box(1.4, 0.1, 0.08, x, 4.3, -12.14), at(new THREE.CircleGeometry(0.36, 5), x, 3.1, -12.12)); });
  for (const [x, q] of [[-6.4, -4.4], [6.4, -4.4], [-3.6, 13.3], [3.6, 13.3], [-3, -11], [3, -11]]) torch(z, x, 0, q);
  // knights on guard
  const steel = mat(0xb8bfca, { metalness: 0.75, roughness: 0.3, emissive: 0x4a5060, emissiveIntensity: 0.5 });
  for (const [x, q, r] of [[-2.2, 10.6, 0], [2.2, 10.6, 0], [-3.8, -7, 0], [3.8, -7, 0]]) { const k = z.from(x, 0, q, r); k.put(steel, soft(0.75, 0.9, 0.5, 0, 1.15, 0), cyl(0.15, 0.17, 0.75, 10, -0.2, 0.38, 0), cyl(0.15, 0.17, 0.75, 10, 0.2, 0.38, 0), ball(0.3, 0, 1.85, 0), ball(0.2, -0.48, 1.45, 0), ball(0.2, 0.48, 1.45, 0), cyl(0.03, 0.03, 2.8, 8, 0.66, 1.4, 0.2), cone(0.12, 0.4, 4, 0.66, 2.95, 0.2)).put(0x1c1a20, box(0.36, 0.07, 0.1, 0, 1.88, 0.26)).put(0xd13a2f, cone(0.1, 0.5, 8, 0, 2.3, -0.06, -0.5)).put(0x3f7fd0, soft(0.7, 0.9, 0.1, -0.3, 1, 0.36)).round(0, 0, 0.5); }
  // courtyard
  z.put(S, at(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 24, 1, true), -6.5, 0.45, 4.5), donut(1.1, 0.14, -6.5, 0.9, 4.5, Math.PI / 2)); z.put(0x3a8fb0, cyl(1, 1, 0.05, 20, -6.5, 0.6, 4.5)); z.put(dark, cyl(0.07, 0.07, 2.4, 8, -7.5, 1.2, 4.5), cyl(0.07, 0.07, 2.4, 8, -5.5, 1.2, 4.5), cyl(0.06, 0.06, 2, 8, -6.5, 1.9, 4.5, 0, 0, 1.57)); z.put(0xb8402e, cone(1.7, 1, 4, -6.5, 2.9, 4.5, 0, 0.785, 0)); z.circles.push({ x: -6.5, z: 4.5, r: 1.2 });
  { const q = z.from(7, 0, 5, -0.6); q.put(0x8a5a34, soft(3.4, 0.9, 1, 0, 0.45, 0), ...[-1.6, 1.6].map((x) => cyl(0.06, 0.06, 2.6, 8, x, 1.3, 0.4)), ...[-1.6, 1.6].map((x) => cyl(0.06, 0.06, 2.6, 8, x, 1.3, -0.4))).plate(0, 0, 3.4, 1, 0.9); for (let i = 0; i < 6; i++) q.put(i % 2 ? 0xf3ead6 : 0xd13a2f, box(0.6, 0.08, 2, -1.5 + i * 0.6, 2.65, 0.1, 0.2)); for (let i = 0; i < 12; i++) q.put([0xd13a2f, 0xf4b634, 0x7fca62][i % 3], ball(0.13, -1.4 + (i % 6) * 0.55, 1, i < 6 ? -0.2 : 0.2)); }
  crate(z, 9.8, 0, 9.5); crate(z, 9.7, 0.9, 9.5, 0.8, 0.4); barrel(z, 8.6, 0, 10); barrel(z, -9.4, 0, 10); bench(z, -9.6, 0, Math.PI / 2); bench(z, 9.6, 0, -Math.PI / 2);
  z.scatter(70, 24, R + 34, 1, (x, q, i) => tree(z, x, q, 1.1 + z.rnd() * 0.9, i % 3 ? 0x4c8a41 : 0x6f9d3c)); flowers(z, 60, [0xf4b634, 0xffffff, 0xf28fb8], 23);
  z.gate(0, R - 2.4, Math.PI, 'Neon plaza', 0xff5fd2);
  return z.done();
}

// Animals that wander in circles, at the same spot for everyone
function animal(z, kind, x, q, r, speed, o = 0) {
  const g = z.group3(), legs = [], P = { cow: [0xf6f1e8, 0x2a2430, 0.95], pig: [0xf2a3b0, 0xe07f92, 0.62], sheep: [0xf7f2e6, 0x3a3338, 0.72], chicken: [0xfdf8ee, 0xf4b634, 0.34] }[kind], [a, b, h] = P, w = kind === 'cow' ? 1 : kind === 'chicken' ? 0.45 : 0.75;
  if (kind === 'sheep') solid(g, [ico(0.55, 0, h, 0), ico(0.45, 0, h + 0.1, 0.35), ico(0.45, 0, h + 0.05, -0.38)], flat(a)); else if (kind === 'chicken') solid(g, [ball(0.24, 0, h, 0), ball(0.14, 0, h + 0.26, 0.17), cone(0.13, 0.3, 6, 0, h + 0.16, -0.24, -0.7)], paint(a)); else solid(g, [soft(w * 0.8, w * 0.75, w * 1.5, 0, h, 0), soft(w * 0.5, w * 0.5, w * 0.5, 0, h + w * 0.28, w * 0.9)], paint(a));
  if (kind === 'cow') { solid(g, [ico(0.24, 0.36, h + 0.1, 0.2), ico(0.2, -0.38, h, -0.35), ico(0.2, 0.1, h + 0.35, -0.4), box(0.06, 0.2, 0.06, -0.2, h + 0.62, 0.85), box(0.06, 0.2, 0.06, 0.2, h + 0.62, 0.85)], flat(b)); solid(g, [soft(0.42, 0.22, 0.12, 0, h + 0.16, 1.16)], paint(0xf2a3b0)); }
  if (kind === 'pig') solid(g, [cyl(0.11, 0.11, 0.1, 14, 0, h + 0.18, 0.88, 1.57), cone(0.08, 0.16, 5, -0.14, h + 0.42, 0.62), cone(0.08, 0.16, 5, 0.14, h + 0.42, 0.62)], paint(b)); if (kind === 'sheep') solid(g, [ball(0.22, 0, h + 0.18, 0.74)], paint(b)); if (kind === 'chicken') solid(g, [cone(0.05, 0.13, 6, 0, h + 0.25, 0.34, 1.57)], paint(b)), solid(g, [ball(0.05, 0, h + 0.42, 0.15)], paint(0xd13a2f));
  const eye = kind === 'chicken' ? [0.07, h + 0.3, 0.28, 0.022] : kind === 'sheep' ? [0.1, h + 0.24, 0.93, 0.03] : [w * 0.17, h + w * 0.36, w * 1.15, 0.045]; solid(g, [-1, 1].map((s) => ball(eye[3], s * eye[0], eye[1], eye[2])), paint(kind === 'sheep' ? 0xffffff : 0x15141a));
  for (const s of [-1, 1]) for (const k of kind === 'chicken' ? [0] : [-1, 1]) { const l = new THREE.Group(); l.position.set(s * w * 0.27, h * 0.65, k * w * 0.5); g.add(l); solid(l, [cyl(0.03 + w * 0.05, 0.03 + w * 0.05, h * 0.65, 8, 0, -h * 0.32, 0)], paint(kind === 'cow' ? a : b)); legs.push([l, s * (k || 1)]); }
  z.tick.push(() => { const t = clock() * speed + o, go = Math.sin(t * 0.7) > -0.5, c = t + Math.sin(t * 0.7) * 0.8, X = x + Math.cos(c) * r, Z = q + Math.sin(c) * r * 0.8; g.position.set(X, z.hills(X, Z), Z); g.rotation.y = Math.atan2(-Math.sin(c), Math.cos(c) * 0.8); const sw = go ? Math.sin(clock() * 6 + o) * 0.4 : 0; legs.forEach(([l, s]) => (l.rotation.x = sw * s)); });
}
export function buildFarm() {
  const R = 36, pond = [20, 14, 5.5], hills = (x, q) => -1.3 * (1 - smooth(pond[2] - 2, pond[2], Math.hypot(x - pond[0], q - pond[1]))) + smooth(R + 2, R + 40, Math.hypot(x, q)) * 6;
  const z = land({ radius: R, seed: 19, hills, sky: [0xffd08a, 0xa8cce8, 0x5a8fd0], light: [0xfff2de, 0x8a9058, 1.85], ground: [0x7fb04a, 0x92bb54], fog: [0xe0d8b8, 70, 220], color: (x, q, y, C) => { if (x > 6 && x < 30 && q < -8 && q > -28) C.set(0xc9a052); else if (y < -0.2 && Math.hypot(x, q) < R) C.set(0x7a6a48); }, keep: (x, q, pad) => Math.hypot(x - pond[0], q - pond[1]) < pond[2] + pad });
  z.sea(-0.35, 0x4aa8c8, { x: pond[0], zz: pond[1], size: 11.4, wave: 0.02, deep: 0.5, text: 'Splash! That was the duck pond.' });
  z.ribbon(0xd9b98a, [[0, 34], [0.6, 18], [-0.6, 6], [0, -2], [-6, -8], [-12, -10]], 3, 0.04); z.ribbon(0xd9b98a, [[0, 0], [8, -3], [18, -4], [28, -2]], 2.2, 0.05);
  // barn you can walk into
  { const q = z.from(-14, 0, -14, 0.5), red = 0xb8402e, wh = 0xf7f0e2; for (const [x, k, w, d] of [[0, -5, 9, 0.3], [-4.5, 0, 0.3, 10], [4.5, 0, 0.3, 10], [-3.1, 5, 3, 0.3], [3.1, 5, 3, 0.3]]) { q.put(red, box(w, 3.6, d, x, 1.8, k)); q.plate(x, k, w, d + (d < 1 ? 0.15 : 0), 3.6); }
    const gable = () => new THREE.ExtrudeGeometry(new THREE.Shape([[-4.65, 0], [4.65, 0], [3.2, 2], [0, 3.2], [-3.2, 2]].map((p) => new THREE.Vector2(...p))), { depth: 0.3, bevelEnabled: false }); q.put(red, at(gable(), 0, 3.6, 4.85), at(gable(), 0, 3.6, -5.15));
    for (const s of [-1, 1]) q.put(0x4a3a40, box(2.6, 0.16, 11, s * 4.1, 4.5, 0, 0, 0, -s * 0.94), box(3.6, 0.16, 11, s * 1.65, 6.25, 0, 0, 0, -s * 0.36));
    q.put(wh, box(3.3, 0.18, 0.4, 0, 3.4, 5), box(0.18, 3.5, 0.4, -1.65, 1.75, 5), box(0.18, 3.5, 0.4, 1.65, 1.75, 5), box(1.5, 1.4, 0.1, 0, 4.9, 5.12), ...[-1, 1].flatMap((s) => [box(0.16, 3.4, 0.08, s * 3.1, 1.75, 5.2, 0, 0, 0.7), box(0.16, 3.4, 0.08, s * 3.1, 1.75, 5.2, 0, 0, -0.7)])); q.put(0x4a211a, box(1.2, 1.1, 0.12, 0, 4.9, 5.14)).put(0xd9b98a, box(8.6, 0.05, 9.6, 0, 0.03, 0));
    for (const [x, k, h] of [[-3, -3.6, 0], [-1.4, -3.6, 0], [-2.2, -3.6, 0.9]]) { const [X, Z] = q.to(x, k); z.block(0xe2bd5a, 1.5, 0.9, 1, X, h, Z, 0.5); } }
  // windmill
  { const x = 14, q = 4; z.put(0xf3ead6, cyl(1.4, 2.1, 6.5, 12, x, 3.25, q)); z.put(0xb8402e, cone(1.9, 1.7, 12, x, 7.3, q)); z.put(0x4a211a, box(1, 1.9, 0.2, x, 0.95, q + 2), box(0.6, 0.7, 0.2, x, 4.3, q + 1.62)); z.circles.push({ x, z: q, r: 2.1 }); const v = z.group3(x, 5.9, q + 1.9); solid(v, [cyl(0.2, 0.2, 0.7, 12, 0, 0, -0.2, 1.57), ...[0, 1, 2, 3].map((i) => box(0.12, 4.2, 0.08, 0, 2.1, 0).rotateZ(i * 1.571))], paint(0x4a211a)); solid(v, [0, 1, 2, 3].map((i) => box(0.9, 3.2, 0.04, 0.5, 2.5, 0).rotateZ(i * 1.571)), paint(0xf7f0e2)); z.tick.push((dt, t) => (v.rotation.z = t * 0.6)); }
  // wheat, pumpkins, sunflowers, scarecrow
  const n = 1500, straw = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 1, 4).translate(0, 0.5, 0), mat(0xe8bf4e), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(); for (let i = 0; i < n; i++) { const row = i % 12; straw.setMatrixAt(i, M.compose(V.set(7 + z.rnd() * 12, 0, -10 - row * 1.45 - z.rnd() * 0.5), Q.setFromEuler(E.set(z.rnd() * 0.3 - 0.15, 0, z.rnd() * 0.3 - 0.15)), W.set(1, 0.9 + z.rnd() * 0.5, 1))); } straw.castShadow = true; z.group.add(straw);
  for (let i = 0; i < 16; i++) { const x = 21.5 + (i % 4) * 2, q = -11 - ((i / 4) | 0) * 2.6, s = 0.35 + z.rnd() * 0.3; z.put(0xf08a2a, ...[0, 1, 2, 3, 4, 5].map((k) => new THREE.SphereGeometry(s * 0.62, 10, 8).scale(0.8, 1, 0.8).translate(Math.cos(k * 1.047) * s * 0.5 + x, s * 0.55, Math.sin(k * 1.047) * s * 0.5 + q))); z.put(0x3f7d3a, cyl(0.05, 0.07, 0.25, 6, x, s * 1.2, q)); z.circles.push({ x, z: q, r: s * 0.9, h: s * 1.1 }); }
  { const q = z.from(13, 0, -20, 0.2); q.put(0x8a5a34, cyl(0.07, 0.07, 2.4, 8, 0, 1.2, 0), cyl(0.06, 0.06, 1.8, 8, 0, 1.6, 0, 0, 0, 1.57)).put(0x3f7fa8, soft(0.7, 0.9, 0.35, 0, 1.4, 0), cyl(0.12, 0.14, 0.7, 10, -0.6, 1.6, 0, 0, 0, 1.57), cyl(0.12, 0.14, 0.7, 10, 0.6, 1.6, 0, 0, 0, 1.57)).put(0xe8c078, ball(0.26, 0, 2.15, 0)).put(0x7d3f26, cyl(0.5, 0.5, 0.05, 20, 0, 2.35, 0), cone(0.28, 0.5, 12, 0, 2.6, 0)).put(0x15141a, ball(0.04, -0.09, 2.2, 0.23), ball(0.04, 0.09, 2.2, 0.23)).round(0, 0, 0.3); }
  for (let i = 0; i < 14; i++) { const x = -8 + i * 0.95, q = -20 - (i % 2); if (Math.abs(x) > 40) continue; z.put(0x3f7d3a, cyl(0.05, 0.06, 2, 6, x, 1, q)); z.put(0xf4b634, cyl(0.42, 0.42, 0.05, 14, x, 2.05, q + 0.06, 1.35)); z.put(0x5a3a1c, cyl(0.2, 0.2, 0.07, 12, x, 2.05, q + 0.08, 1.35)); }
  // animals and fences
  for (const [x0, q0, x1, q1] of [[-28, 2, -10, 2], [-10, 2, -10, 7], [-10, 10, -10, 16], [-10, 16, -28, 16], [-28, 16, -28, 2]]) fence(z, x0, q0, x1, q1);
  animal(z, 'cow', -20, 8, 3.8, 0.16); animal(z, 'cow', -17, 11, 2.5, 0.19, 3); animal(z, 'sheep', -23, 11, 2.2, 0.22, 1); animal(z, 'sheep', -20, 6, 2, 0.25, 4); animal(z, 'sheep', -14, 7, 2, 0.2, 2); animal(z, 'pig', -15, 12.5, 1.8, 0.3, 5); animal(z, 'pig', -24, 6, 1.6, 0.3, 2); for (let i = 0; i < 6; i++) animal(z, 'chicken', -4 - (i % 3) * 2.5, -6 - i * 0.8, 1.4, 0.55, i * 1.7);
  { const ducks = [0, 1, 2].map((i) => { const d = z.group3(); solid(d, [new THREE.SphereGeometry(0.24, 12, 8).scale(1, 0.75, 1.5), ball(0.15, 0, 0.3, 0.26)], paint(i ? 0xf4d048 : 0xffffff)); solid(d, [cone(0.06, 0.16, 6, 0, 0.29, 0.45, 1.57)], paint(0xf08a2a)); return d; }); z.tick.push(() => ducks.forEach((d, i) => { const a = clock() * 0.3 - i * 0.35; d.position.set(pond[0] + Math.cos(a) * 2.4, -0.28 + Math.sin(clock() * 2 + i) * 0.02, pond[1] + Math.sin(a) * 2.4); d.rotation.y = -a; })); }
  // a tractor you can ride
  { const v = z.group3(), s = { x: 0, z: 0, r: 0, y: 0 }, wheels = []; z.seats.push(s); solid(v, [soft(1, 0.8, 1.7, 0, 1.05, 0.75), soft(1.3, 0.3, 1.3, 0, 0.8, -0.6), soft(0.25, 0.4, 1.2, -0.75, 1.15, -0.6), soft(0.25, 0.4, 1.2, 0.75, 1.15, -0.6)], paint(0x3f9a4a)); solid(v, [soft(0.8, 0.6, 0.12, 0, 1.4, -1), soft(0.8, 0.12, 0.6, 0, 1.08, -0.7), box(0.7, 0.4, 0.06, 0, 1.1, 1.6)], paint(0xf4b634)); solid(v, [cyl(0.06, 0.06, 0.9, 8, 0.3, 1.8, 1), donut(0.2, 0.03, 0, 1.55, 0, -0.9)], paint(0x2a2430)); for (const [x, y, k, r] of [[-0.85, 0.75, -0.6, 0.75], [0.85, 0.75, -0.6, 0.75], [-0.65, 0.42, 1.2, 0.42], [0.65, 0.42, 1.2, 0.42]]) { const w = new THREE.Group(); w.position.set(x, y, k); v.add(w); solid(w, [cyl(r, r, 0.34, 20, 0, 0, 0, 0, 0, 1.571)], paint(0x24222a)); solid(w, [cyl(r * 0.5, r * 0.5, 0.37, 6, 0, 0, 0, 0, 0, 1.571)], paint(0xf4b634)); wheels.push([w, r]); }
    z.tick.push(() => { const a = clock() * 0.2, x = Math.cos(a) * 8 + 20, q = Math.sin(a) * 3 - 3.5, r = Math.atan2(-Math.sin(a) * 8, Math.cos(a) * 3); v.position.set(x, 0, q); v.rotation.y = r; wheels.forEach(([w, k]) => (w.rotation.x = (clock() * 1.3) / k)); z.moveSeat(s, x - Math.sin(r) * 0.6, 1.12, q - Math.cos(r) * 0.6, r); }); }
  [[-3.5, 10, 0], [-5, 10.2, 0], [-4.2, 10.1, 0.9], [5, 18, 0], [4.4, 24, 0]].forEach(([x, q, h], i) => z.block(0xe2bd5a, 1.5, 0.9, 1, x, h, q, i * 0.12)); bench(z, 13.5, 14.5, Math.PI / 2);
  z.scatter(60, R - 3, R + 34, 1, (x, q, i) => tree(z, x, q, 1 + z.rnd() * 0.8, i % 3 ? 0x5a9a41 : 0xd9862f)); flowers(z, 90, [0xffffff, 0xf4b634, 0xf27257]);
  z.gate(0, R - 2.4, Math.PI, 'Neon plaza', 0xff5fd2);
  return z.done();
}
export { animal };
