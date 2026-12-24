// The lobby: terrazzo floor, sunken sofa pit, big windows, desk, books and a stage.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { plazaView } from './town.js';
import { random, mat, at, box, soft, cyl, ball, solid, canvasTexture, glow, sign, bump, sunset, sun, plant, buildTable, buildBoard } from './kit.js';

const X = 16, Z0 = -12, Z1 = 14, H = 6.4;
const PIT = { x: 1.5, z: -2, r: 4.4 };
const STAGE = { x: 13.3, z: -3.5, w: 5.4, d: 10, h: 0.35 };
const rnd = random(11);
const BRASS = { metalness: 0.75, roughness: 0.28 };

export function groundY(x, z) {
  const r = Math.hypot(x - PIT.x, z - PIT.z);
  if (r < PIT.r) return r > 4 ? -0.15 : r > 3 ? -0.45 : -1;
  if (Math.abs(x - STAGE.x) < STAGE.w / 2 && Math.abs(z - STAGE.z) < STAGE.d / 2) return STAGE.h;
  return 0;
}

export function buildLobby(paper) {
  const g = new THREE.Group(), circles = [{ x: PIT.x, z: PIT.z, r: 0.75 }], boxes = [], seats = [], tick = [];
  const dome = sunset(g);
  g.add(new THREE.HemisphereLight(0xfff0e2, 0xa88a80, 1.6));
  sun(g, -13, 22, -26, 24, 2.5);
  for (const [x, z] of [[-6, 3], [6, 3]]) { const l = new THREE.PointLight(0xffc27a, 26, 22, 1.5); l.position.set(x, 4.6, z); g.add(l); }

  // floor with a hole for the pit
  const chips = canvasTexture(1024, 1024, (c, w) => {
    c.fillStyle = '#ecd9c3'; c.fillRect(0, 0, w, w);
    const colors = ['#d9623c', '#e79a35', '#2c6b62', '#5c5873', '#a98468', '#f8ecda', '#c9b39b'];
    for (let i = 0; i < 1000; i++) {
      const x = rnd() * w, y = rnd() * w, r = 2.5 + rnd() * rnd() * 11, a0 = rnd() * 6;
      c.fillStyle = colors[(rnd() * colors.length) | 0];
      for (const ox of [0, -w, w]) for (const oy of [0, -w, w]) {
        if (Math.abs(x + ox - w / 2) > w / 2 + 16 || Math.abs(y + oy - w / 2) > w / 2 + 16) continue;
        c.beginPath(); for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257, q = r * (0.65 + ((i * 7 + k * 13) % 10) / 22); c.lineTo(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q * 0.75); } c.fill();
      }
    }
  }, true);
  chips.repeat.set(0.16, 0.16);
  const fs = new THREE.Shape([[-X, -Z1], [X, -Z1], [X, -Z0], [-X, -Z0]].map((p) => new THREE.Vector2(...p)));
  const hole = new THREE.Path(); hole.absarc(PIT.x, -PIT.z, PIT.r, 0, Math.PI * 2, true); fs.holes.push(hole);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(fs, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chips, roughness: 0.38 }));
  floor.receiveShadow = true; g.add(floor);

  // walls and ceiling
  const green = mat(0x1d8a6c, { emissive: 0x0b4a3c, emissiveIntensity: 0.35 }), teal = mat(0x128079, { emissive: 0x0a5450, emissiveIntensity: 0.5 });
  const wall = (m, ...b) => { const w = solid(g, b, m); w.castShadow = false; };
  wall(green, box(0.3, H, Z1 - Z0, -X - 0.15, H / 2, 1), box(0.3, H, Z1 - Z0, X + 0.15, H / 2, 1));
  wall(green, box(X - 1.5, H, 0.3, -(X + 1.5) / 2, H / 2, Z1 + 0.15), box(X - 1.5, H, 0.3, (X + 1.5) / 2, H / 2, Z1 + 0.15), box(3, H - 3, 0.3, 0, H / 2 + 1.5, Z1 + 0.15));
  wall(teal, box(X * 2, 0.85, 0.3, 0, 0.42, Z0 - 0.15), box(X * 2, H - 5.4, 0.3, 0, (H + 5.4) / 2, Z0 - 0.15));
  const grain = canvasTexture(512, 512, (c) => { c.fillStyle = '#b07a40'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '60,30,12' : '196,134,72'},${0.05 + rnd() * 0.12})`; c.fillRect(rnd() * 512 - 90, rnd() * 512, 160 + rnd() * 300, 1 + rnd() * 5); } }, true);
  grain.repeat.set(3, 3);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z1 - Z0).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: grain, roughness: 0.6, emissive: 0xa8702c, emissiveIntensity: 0.32 }));
  top.position.set(0, H, 1); g.add(top);

  // window frames and the city behind
  const bars = [];
  for (let i = 0; i <= 7; i++) bars.push(box(0.22, 4.6, 0.26, -X + (i * X * 2) / 7, 3.13, Z0));
  for (const y of [0.9, 4.15, 5.4]) bars.push(box(X * 2, y === 4.15 ? 0.09 : 0.17, 0.24, 0, y, Z0));
  solid(g, bars, mat(0x4a211a, { roughness: 0.55 }));
  const facade = (body, seedless) => canvasTexture(256, 512, (c) => {
    c.fillStyle = body; c.fillRect(0, 0, 256, 512);
    for (let y = 8; y < 504; y += 20) for (let x = 7; x < 250; x += 18) { const v = rnd(); c.fillStyle = v < 0.34 ? '#ffdf9a' : v < 0.4 ? '#a9bfe8' : v < 0.7 ? seedless : body; c.fillRect(x, y, 10, 12); }
  });
  const looks = [facade('#3c2f63', '#574a86'), facade('#74405f', '#90587a'), facade('#332a58', '#4c4179')].map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }));
  for (let i = 0; i < 17; i++) {
    const w = 5 + rnd() * 4.5, h = 11 + rnd() * rnd() * 30, far = i % 2, x = -66 + i * 8 + rnd() * 4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), looks[far ? 1 : (i % 4 ? 0 : 2)]);
    b.position.set(x, h / 2 - 9, far ? -72 : -52 - rnd() * 8); g.add(b);
  }

  plazaView(g, Z0);

  // the pit
  const arc = (r0, r1, a0, a1, h, y) => {
    const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
    return at(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2), PIT.x, y, PIT.z);
  };
  const cloth = [0xe8582c, 0xf0a02a, 0xcf3b24].map((c) => mat(c, { roughness: 0.9 })), n = 12;
  cloth.forEach((m, k) => {
    const parts = [];
    for (let i = k; i < n; i += 3) { const a = (i / n) * Math.PI * 2, b = a + (Math.PI * 2) / n - 0.012; parts.push(arc(3.06, 3.98, a, b, 0.3, -0.78), arc(4.04, 4.36, a, b, 0.6, -0.78)); }
    solid(g, parts, m);
  });
  solid(g, [at(new THREE.CylinderGeometry(4.42, 4.42, 1.1, 72, 1, true), PIT.x, -0.54, PIT.z)], mat(0x5a2418, { side: THREE.DoubleSide }));
  solid(g, [at(new THREE.CylinderGeometry(3.05, 3.05, 0.4, 56, 1, true), PIT.x, -0.85, PIT.z)], mat(0x4a211a, { side: THREE.DoubleSide }));
  [[3.05, 0xc63c26], [2.55, 0xf0a02a], [2.15, 0xf4e6cc], [1.8, 0x23786b], [1.3, 0xf4e6cc], [1.0, 0xe8582c]].forEach(([r, c], i) => solid(g, [at(new THREE.CircleGeometry(r, 56).rotateX(-Math.PI / 2), PIT.x, -1 + i * 0.006, PIT.z)], mat(c, { roughness: 1 })));
  solid(g, [at(new THREE.TorusGeometry(PIT.r + 0.03, 0.1, 12, 90).rotateX(Math.PI / 2), PIT.x, 0.03, PIT.z)], mat(0xe2a63a, { ...BRASS, emissive: 0x9a5c10, emissiveIntensity: 0.4 }));
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; seats.push({ x: PIT.x + Math.sin(a) * 3.4, z: PIT.z + Math.cos(a) * 3.4, r: a + Math.PI, y: -0.5 }); }
  const game = buildTable(g, PIT.x, -0.97, PIT.z, 0);

  // reception desk
  const D = { x: -7.2, z: -8.8 }, slats = [];
  for (let i = 0; i < 21; i++) slats.push(box(0.13, 0.95, 0.09, D.x - 2.4 + i * 0.24, 0.5, D.z + 0.52));
  solid(g, slats, mat(0x7d3f26)); solid(g, [box(5, 0.98, 0.95, D.x, 0.5, D.z)], mat(0x4a211a));
  solid(g, [soft(5.3, 0.12, 1.25, D.x, 1.06, D.z)], mat(0xf3eadf, { roughness: 0.3 }));
  solid(g, [cyl(0.05, 0.14, 0.35, 14, D.x - 1.9, 1.3, D.z), at(new THREE.SphereGeometry(0.1, 14, 8, 0, 6.3, 0, 1.57), D.x + 0.6, 1.12, D.z + 0.2)], mat(0xe2a63a, BRASS));
  solid(g, [cyl(0.16, 0.32, 0.28, 20, D.x - 1.9, 1.56, D.z)], new THREE.MeshBasicMaterial({ color: 0xffeec4, toneMapped: false }), false);
  glow(g, D.x - 1.9, 1.5, D.z, 1.8); boxes.push([D.x, D.z, 5.3, 1.25]);

  // bookshelf
  const S = { x: -15.65, z: -4.2, w: 7, h: 4 }, shelf = [box(0.1, S.h, S.w, S.x - 0.25, S.h / 2, S.z)];
  for (let i = 0; i <= 4; i++) shelf.push(box(0.6, 0.1, S.w, S.x, 0.05 + i * 0.97, S.z));
  for (const k of [-1, 0, 1]) shelf.push(box(0.6, S.h, 0.1, S.x, S.h / 2, S.z + (k * S.w) / 2));
  solid(g, shelf, mat(0x4a211a));
  const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), 230), M = new THREE.Matrix4(), col = new THREE.Color();
  let b = 0;
  for (let i = 0; i < 4; i++) for (let z = S.z - S.w / 2 + 0.15; z < S.z + S.w / 2 - 0.15 && b < 230;) {
    const t = 0.08 + rnd() * 0.09, h = 0.5 + rnd() * 0.3;
    if (Math.abs(z + t / 2 - S.z) > 0.13 && rnd() > 0.06) { books.setMatrixAt(b, M.makeScale(0.4, h, t * 0.92).setPosition(S.x + 0.04, 0.1 + i * 0.97 + h / 2, z + t / 2)); books.setColorAt(b++, col.setHex([0xd6452c, 0xf0a02a, 0x2f6fae, 0xf1e4cc, 0x7a3fa0, 0x238073, 0x8c2b22][(rnd() * 7) | 0])); }
    z += t;
  }
  books.count = b; books.castShadow = true; g.add(books); boxes.push([S.x, S.z, 0.7, S.w]);

  // armchairs, table, benches, plants
  const chair = (x, z, ry, c) => {
    const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = ry; g.add(q);
    solid(q, [soft(1.7, 0.42, 1.35, 0, 0.34, 0), soft(1.05, 0.22, 1.1, 0, 0.6, 0.12), soft(1.7, 1.15, 0.42, 0, 0.72, -0.55), soft(0.36, 0.75, 1.35, -0.72, 0.52, 0), soft(0.36, 0.75, 1.35, 0.72, 0.52, 0)], mat(c, { roughness: 0.9 }));
    circles.push({ x: x - Math.sin(ry) * 0.25, z: z - Math.cos(ry) * 0.25, r: 0.75 }); seats.push({ x: x + Math.sin(ry) * 0.12, z: z + Math.cos(ry) * 0.12, r: ry, y: 0.55 });
  };
  chair(-12.4, -3.4, 1.2, 0xeba21f); chair(-11, -7, 0.55, 0xd13a2f); chair(-12.6, 1.2, 1.9, 0x2b8a80);
  solid(g, [cyl(0.55, 0.55, 0.07, 26, -10.4, 0.62, -4.6), cyl(0.05, 0.3, 0.6, 18, -10.4, 0.3, -4.6)], mat(0xe2a63a, BRASS)); circles.push({ x: -10.4, z: -4.6, r: 0.5 });
  for (const [x, c] of [[1.5, 0xf0a02a], [8.6, 0xd13a2f]]) {
    solid(g, [soft(3, 0.24, 0.8, x, 0.55, -11.1)], mat(c)); solid(g, [box(2.9, 0.42, 0.7, x, 0.22, -11.1)], mat(0x5a2c1c)); boxes.push([x, -11.1, 3, 0.7]);
    for (const o of [-0.7, 0.7]) seats.push({ x: x + o, z: -11.05, r: 0, y: 0.5 });
  }
  for (const [x, z, s] of [[-10.7, -11, 1.35], [-3, -11, 1.2], [11.3, -11, 1.15], [14.8, -10.7, 1.6], [-14.9, -10.6, 1.5], [-14.8, 12.6, 1.5], [4, 13, 1.2], [14.8, 12.6, 1.6]]) { plant(g, x, z, s); circles.push({ x, z, r: 0.38 * s }); }

  // hanging lamps
  const bulbs = [], caps = [], cords = [];
  for (const [x, z, y] of [[-9, -6, 4.5], [-2.2, -1.2, 4.75], [2.2, -5.4, 4.6], [5, -0.6, 4.75], [-6.5, 5.5, 4.6], [6.5, 7, 4.6], [0, 9.5, 4.7]]) {
    bulbs.push(ball(0.36, x, y, z)); caps.push(cyl(0.13, 0.16, 0.16, 16, x, y + 0.38, z)); cords.push(cyl(0.014, 0.014, H - y, 5, x, (H + y) / 2, z)); glow(g, x, y, z, 2.3, 0xffd070, 0.85);
  }
  solid(g, bulbs, new THREE.MeshBasicMaterial({ color: 0xfff3d6, toneMapped: false }), false); solid(g, caps, mat(0xe2a63a, BRASS), false); solid(g, cords, mat(0x2a1512), false);

  // stage with piano, speakers and a mirror ball
  solid(g, [box(STAGE.w, STAGE.h, STAGE.d, STAGE.x, STAGE.h / 2, STAGE.z)], mat(0xa5552d, { roughness: 0.45 }));
  solid(g, [box(0.05, 0.07, STAGE.d, STAGE.x - STAGE.w / 2 - 0.02, 0.09, STAGE.z)], new THREE.MeshBasicMaterial({ color: 0xffdf9a, toneMapped: false }), false);
  solid(g, [cyl(0.2, 0.24, 0.3, 20, 11.2, STAGE.h + 0.15, 0.9)], mat(0x26242e)); const siren = solid(g, [at(new THREE.SphereGeometry(0.17, 18, 10, 0, 6.3, 0, 1.57), 11.2, STAGE.h + 0.3, 0.9)], new THREE.MeshBasicMaterial({ color: 0xff5a3c, toneMapped: false }), false); const halo = glow(g, 11.2, STAGE.h + 0.42, 0.9, 1.5, 0xff5a3c);
  tick.push((dt, t) => { const v = 0.55 + 0.45 * Math.sin(t * 3); siren.material.color.setRGB(1, 0.2 + v * 0.3, 0.12); halo.material.opacity = v * 0.8; });
  const dark = mat(0x1b1a22, { roughness: 0.6 });
  for (const z of [-7.6, 0.7]) {
    solid(g, [soft(0.9, 1.7, 0.9, 15.3, STAGE.h + 0.85, z)], dark);
    solid(g, [cyl(0.3, 0.3, 0.05, 24, 14.84, STAGE.h + 0.55, z, 0, 0, Math.PI / 2), cyl(0.17, 0.17, 0.05, 20, 14.84, STAGE.h + 1.25, z, 0, 0, Math.PI / 2)], mat(0x4c4a5c)); boxes.push([15.3, z, 0.9, 0.9]);
  }
  const P = { x: 15.1, z: -3.6 }, keys = [], blacks = [];
  solid(g, [soft(0.65, 1.35, 1.9, P.x + 0.2, STAGE.h + 0.68, P.z), soft(0.5, 0.12, 1.9, P.x - 0.3, STAGE.h + 0.72, P.z), box(0.08, 0.7, 0.08, P.x - 0.48, STAGE.h + 0.35, P.z - 0.85), box(0.08, 0.7, 0.08, P.x - 0.48, STAGE.h + 0.35, P.z + 0.85)], mat(0x5a1f1a, { roughness: 0.3 }));
  for (let i = 0; i < 22; i++) { keys.push(box(0.3, 0.03, 0.074, P.x - 0.34, STAGE.h + 0.8, P.z - 0.84 + i * 0.08)); if (![2, 6].includes(i % 7)) blacks.push(box(0.18, 0.05, 0.04, P.x - 0.28, STAGE.h + 0.82, P.z - 0.8 + i * 0.08)); }
  solid(g, keys, mat(0xfff8ea)); solid(g, blacks, dark); boxes.push([P.x, P.z, 1.05, 1.9]);
  solid(g, [soft(0.45, 0.14, 1, P.x - 1.15, STAGE.h + 0.5, P.z), box(0.35, 0.45, 0.85, P.x - 1.15, STAGE.h + 0.22, P.z)], mat(0xd13a2f)); seats.push({ x: P.x - 1.15, z: P.z, r: Math.PI / 2, y: STAGE.h + 0.45 });
  solid(g, [cyl(0.025, 0.025, 1.3, 8, 12, STAGE.h + 0.65, -3.4), cyl(0.22, 0.24, 0.04, 18, 12, STAGE.h + 0.02, -3.4), ball(0.075, 12, STAGE.h + 1.35, -3.4)], dark);
  const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 4), new THREE.MeshStandardMaterial({ color: 0xcfd6ea, flatShading: true, metalness: 0.45, roughness: 0.18, emissive: 0x55506a, emissiveIntensity: 0.5 }));
  mirror.position.set(10.6, 4.7, -3.5); g.add(mirror); solid(g, [cyl(0.014, 0.014, 1.4, 5, 10.6, 5.7, -3.5)], dark, false);
  const beams = [0xff4f6d, 0x4fd6ff, 0xffd24f].map((c, i) => { const l = new THREE.SpotLight(c, 60, 14, 0.38, 0.6, 1.4); l.position.set(11 + i * 1.7, 6.2, -6 + i * 2.8); l.target.position.set(13, 0, -3.5); g.add(l, l.target); return l; });
  tick.push((dt, t) => { mirror.rotation.y = t * 0.5; beams.forEach((l, i) => l.target.position.set(13 + Math.sin(t * 0.7 + i * 2) * 1.8, 0, -3.5 + Math.cos(t * 0.5 + i * 2.1) * 3.6)); });

  // doors and drawing board
  const board = buildBoard(g, paper, -8, 13.5, Math.PI); boxes.push([-8, 13.6, 3.9, 0.4]);
  solid(g, [box(0.2, 3.1, 0.5, -1.55, 1.55, Z1), box(0.2, 3.1, 0.5, 1.55, 1.55, Z1), box(3.3, 0.2, 0.5, 0, 3.08, Z1), box(0.5, 3.1, 0.2, -X, 1.55, 6.5), box(0.5, 3.1, 0.2, -X, 1.55, 9.5), box(0.5, 0.2, 3.2, -X, 3.08, 8)], mat(0xe2a63a, BRASS));
  solid(g, [box(3, 3, 0.02, 0, 1.5, Z1 + 0.28)], new THREE.MeshBasicMaterial({ color: 0xf6b46a }), false);
  solid(g, [box(0.02, 3, 2.9, -X + 0.01, 1.5, 8)], new THREE.MeshBasicMaterial({ color: 0x9fc4f0 }), false);
  solid(g, [box(0.5, 3.1, 0.2, X, 1.55, 6.5), box(0.5, 3.1, 0.2, X, 1.55, 9.5), box(0.5, 0.2, 3.2, X, 3.08, 8)], mat(0xe2a63a, BRASS)); solid(g, [box(0.02, 3, 2.9, X - 0.01, 1.5, 8)], new THREE.MeshBasicMaterial({ color: 0xb18be8 }), false); sign(g, 'Quiet rooms', X - 0.03, 3.6, 8, -Math.PI / 2);
  solid(g, [box(0.2, 3.1, 0.5, 3.1, 1.55, Z0 + 0.1), box(0.2, 3.1, 0.5, 6.04, 1.55, Z0 + 0.1), box(3.14, 0.2, 0.5, 4.57, 3.08, Z0 + 0.1)], mat(0xe2a63a, BRASS)); solid(g, [box(2.8, 3, 0.02, 4.57, 1.5, Z0 + 0.2)], new THREE.MeshBasicMaterial({ color: 0xc04fe0 }), false); sign(g, 'Neon plaza', 4.57, 3.6, Z0 + 0.3, 0);
  sign(g, 'Garden', 0, 3.6, Z1 - 0.03, Math.PI); sign(g, 'Snow village', -X + 0.03, 3.6, 8, Math.PI / 2);

  return {
    group: g, fog: null, groundY, seats, game, board, ice: () => false,
    collide(p, r) {
      bump(p, r, circles, boxes);
      p.x = Math.max(-X + r, Math.min(X - r, p.x)); p.z = Math.max(Z0 + r, Math.min(Z1 - r, p.z));
    },
    blocked: (x, y, z) => Math.abs(x) > X - 0.2 || z < Z0 + 0.25 || z > Z1 - 0.2 || y > H - 0.15,
    uses: [{ x: PIT.x, z: PIT.z, r: 2.3, label: 'Play four in a row', open: 'game' }, { x: -8, z: 13.4, r: 3, label: 'Draw on the board', open: 'draw' }, { x: P.x - 0.6, z: P.z, r: 1.7, label: 'Play the piano', open: 'piano' }],
    portals: [{ x: 4.57, z: -11.6, r: 0.9, to: 'Neon plaza' }, { x: 0, z: 13.6, r: 1, to: 'Garden' }, { x: -15.6, z: 8, r: 1, to: 'Snow village' }, { x: 15.6, z: 8, r: 1, to: 'Quiet rooms' }],
    places: [{ name: 'Lobby', x: 1.5, z: 5.6, rot: Math.PI }, { name: 'Stage', x: 9.4, z: -3.5, rot: Math.PI / 2 }],
    update: (dt, t, cam) => { dome.position.set(0, 0, 0); tick.forEach((f) => f(dt, t, cam)); },
  };
}
