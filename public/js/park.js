// Outside at sunset: garden, football pitch and beach.
import * as THREE from 'three';
import { random, smooth, mat, at, box, soft, cyl, ball, solid, canvasTexture, sign, bump, sunset, sun, plant } from './kit.js';

const rnd = random(23), W = 40, E = 37, D = 26, SEA = -0.55;
export const PITCH = { x: -25, z: 0, w: 15, l: 25, goal: 5, high: 2.3 };
const groundY = (x) => -Math.max(0, x - 17) * 0.055;

export function buildPark() {
  const g = new THREE.Group(), circles = [], boxes = [], seats = [], tick = [];
  sunset(g);
  g.add(new THREE.HemisphereLight(0xffd9c0, 0x6c7a50, 1.7));
  sun(g, 26, 26, -18, 46, 2.6);

  // ground: grass, then sand sloping into the sea
  const geo = new THREE.PlaneGeometry(190, 130, 190, 1).rotateX(-Math.PI / 2), pos = geo.attributes.position, colors = [], a = new THREE.Color(0x6da34a), b = new THREE.Color(0xf0cf95), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setY(i, groundY(x)); c.copy(a).lerp(b, smooth(14, 17, x)); colors.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true, roughness: 1 })); ground.receiveShadow = true; g.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(230, 330, 60, 60).rotateX(-Math.PI / 2), mat(0x1f93b0, { transparent: true, opacity: 0.9, roughness: 0.35, emissive: 0x0c5f7c, emissiveIntensity: 0.55, flatShading: true }));
  sea.position.set(142, SEA, 0); g.add(sea);
  const sp = sea.geometry.attributes.position;
  tick.push((dt, t) => { for (let i = 0; i < sp.count; i++) sp.setY(i, Math.sin(sp.getX(i) * 0.5 + t) * 0.06 + Math.cos(sp.getZ(i) * 0.4 + t * 0.8) * 0.06); sp.needsUpdate = true; });

  // paths and fountain
  const stone = mat(0xe3cdb0), F = { x: 0, z: -4 };
  solid(g, [box(3, 0.04, 44, 0, 0.02, -2), box(30, 0.04, 2.4, 0, 0.022, -4), at(new THREE.CylinderGeometry(5, 5, 0.05, 48), F.x, 0.02, F.z)], stone);
  solid(g, [at(new THREE.TorusGeometry(2.1, 0.24, 10, 44).rotateX(Math.PI / 2), F.x, 0.4, F.z), cyl(2.1, 2.1, 0.4, 44, F.x, 0.2, F.z), cyl(0.2, 0.35, 1.7, 16, F.x, 0.9, F.z), cyl(0.95, 0.3, 0.25, 26, F.x, 1.7, F.z)], mat(0xf0e4d2));
  solid(g, [at(new THREE.CircleGeometry(2, 40).rotateX(-Math.PI / 2), F.x, 0.46, F.z)], mat(0x57b6c9, { roughness: 0.15 }), false);
  circles.push({ ...F, r: 2.35 });
  const N = 70, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color: 0xd9f4ff }), N), M = new THREE.Matrix4();
  drops.frustumCulled = false; g.add(drops);
  tick.push((dt, t) => { for (let i = 0; i < N; i++) { const l = (t * 0.7 + i / N) % 1, an = i * 2.4; drops.setMatrixAt(i, M.makeTranslation(F.x + Math.cos(an) * l * 1.6, 1.85 + l * 2.4 - l * l * 3.7, F.z + Math.sin(an) * l * 1.6)); } drops.instanceMatrix.needsUpdate = true; });

  // benches, hedges, flowers
  for (const [x, z, r] of [[-4.2, -7.5, 0.9], [4.2, -7.5, -0.9], [-4.2, -0.5, 2.2], [4.2, -0.5, -2.2]]) {
    const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = r; g.add(q);
    solid(q, [soft(2, 0.12, 0.6, 0, 0.5, 0), soft(2, 0.5, 0.1, 0, 0.85, -0.28), box(0.1, 0.5, 0.5, -0.8, 0.25, 0), box(0.1, 0.5, 0.5, 0.8, 0.25, 0)], mat(0x9a5630));
    for (const o of [-0.5, 0.5]) seats.push({ x: x + Math.cos(r) * o, z: z - Math.sin(r) * o, r, y: 0.42 });
  }
  const hedge = [], stems = [], petals = [[], [], []];
  for (const [x, z, w, d] of [[-9, -12, 8, 1.2], [9, -12, 8, 1.2], [-9, 5, 8, 1.2], [9, 5, 8, 1.2]]) { hedge.push(soft(w, 1.1, d, x, 0.55, z)); boxes.push([x, z, w, d]);
    for (let i = 0; i < 34; i++) { const fx = x + (rnd() - 0.5) * w, fz = z + (z < -4 ? 1 : -1) * (1 + rnd() * 0.9), h = 0.25 + rnd() * 0.2; stems.push(cyl(0.015, 0.015, h, 4, fx, h / 2, fz)); petals[i % 3].push(at(new THREE.IcosahedronGeometry(0.09, 1), fx, h, fz)); } }
  solid(g, hedge, mat(0x2f6b3b)); solid(g, stems, mat(0x3f7d3a), false); petals.forEach((p, i) => solid(g, p, mat([0xef6a4a, 0xf4b634, 0xf28fb8][i])));

  // trees around the edge
  const trunks = [], crowns = [[], []];
  for (let i = 0; i < 74; i++) {
    const side = i % 3, x = side === 2 ? -W - 1 - rnd() * 12 : -W + rnd() * (W + 13), z = side === 2 ? (rnd() - 0.5) * 60 : (side ? 1 : -1) * (D + 1.5 + rnd() * 14), s = 1 + rnd() * 0.8;
    if (Math.abs(x) < 9 && z < 0 || Math.abs(x) < 4) continue;
    trunks.push(cyl(0.16 * s, 0.25 * s, 2.2 * s, 7, x, 1.1 * s, z)); crowns[i % 2].push(at(new THREE.IcosahedronGeometry(1.45 * s, 1), x, 3 * s, z), at(new THREE.IcosahedronGeometry(1 * s, 1), x + 0.7 * s, 3.8 * s, z + 0.3));
  }
  solid(g, trunks, mat(0x6b412b)); crowns.forEach((p, i) => solid(g, p, mat([0x4c8a41, 0xd9862f][i], { flatShading: true })));

  // football pitch
  const P = PITCH, lines = [], posts = [], nets = [];
  const stripes = canvasTexture(16, 512, (c2) => { for (let i = 0; i < 10; i++) { c2.fillStyle = i % 2 ? '#4f9445' : '#5da64f'; c2.fillRect(0, i * 51.2, 16, 52); } });
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(P.w + 2, P.l + 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stripes, roughness: 1 })); turf.position.set(P.x, 0.015, P.z); turf.receiveShadow = true; g.add(turf);
  const flat = (w, d, x, z) => lines.push(at(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), P.x + x, 0.03, P.z + z));
  flat(P.w, 0.12, 0, 0); for (const s of [-1, 1]) { flat(P.w, 0.12, 0, (s * P.l) / 2); flat(0.12, P.l, (s * P.w) / 2, 0); flat(8, 0.12, 0, s * (P.l / 2 - 3.5)); for (const k of [-4, 4]) flat(0.12, 3.5, k, s * (P.l / 2 - 1.75)); }
  lines.push(at(new THREE.RingGeometry(2.4, 2.52, 48).rotateX(-Math.PI / 2), P.x, 0.03, P.z));
  solid(g, lines, mat(0xffffff), false);
  for (const s of [-1, 1]) {
    const z = P.z + (s * P.l) / 2, h = P.high, w = P.goal / 2;
    posts.push(cyl(0.07, 0.07, h, 10, P.x - w, h / 2, z), cyl(0.07, 0.07, h, 10, P.x + w, h / 2, z), cyl(0.07, 0.07, P.goal + 0.14, 10, P.x, h, z, 0, 0, Math.PI / 2));
    for (let i = 0; i <= 12; i++) nets.push(box(0.018, h, 0.018, P.x - w + (i * P.goal) / 12, h / 2, z + s * 1.2)); for (let i = 0; i <= 6; i++) nets.push(box(P.goal, 0.018, 0.018, P.x, (i * h) / 6, z + s * 1.2), box(0.018, 0.018, 1.2, P.x - w, (i * h) / 6, z + s * 0.6), box(0.018, 0.018, 1.2, P.x + w, (i * h) / 6, z + s * 0.6));
    for (const k of [-w, w]) circles.push({ x: P.x + k, z, r: 0.1 });
  }
  solid(g, posts, mat(0xffffff)); solid(g, nets, mat(0xf4f4f4), false);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 160;
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: st, toneMapped: false, side: THREE.DoubleSide })); face.position.set(P.x - P.w / 2 - 2.4, 2.9, P.z); face.rotation.y = Math.PI / 2; g.add(face);
  solid(g, [box(0.15, 2.4, 0.15, P.x - P.w / 2 - 2.5, 1.2, P.z - 1.4), box(0.15, 2.4, 0.15, P.x - P.w / 2 - 2.5, 1.2, P.z + 1.4), box(0.1, 1.5, 4.3, P.x - P.w / 2 - 2.5, 2.9, P.z)], mat(0x4a211a));
  const score = ([n, s]) => { const q = sc.getContext('2d'); q.fillStyle = '#153b3a'; q.fillRect(0, 0, 512, 160); q.font = '800 96px Gabarito, sans-serif'; q.textAlign = 'center'; q.fillStyle = '#5fb0e8'; q.fillText(n, 140, 115); q.fillStyle = '#f7ecd2'; q.fillText('–', 256, 110); q.fillStyle = '#f27257'; q.fillText(s, 372, 115); st.needsUpdate = true; };
  score([0, 0]);

  // beach
  const trunksB = [], fronds = [];
  for (const [x, z, l] of [[19, -17, 0.5], [21, -9, -0.4], [20, 9, 0.4], [22, 18, -0.5], [18.5, 1.5, 0.3]]) {
    const y = groundY(x); for (let i = 0; i < 7; i++) trunksB.push(cyl(0.15, 0.2, 0.75, 8, x + l * (i / 6) ** 2 * 1.6, y + 0.35 + i * 0.68, z, 0, 0, (-l * i) / 14));
    for (let i = 0; i < 9; i++) fronds.push(new THREE.SphereGeometry(1, 7, 6).scale(0.28, 0.05, 1.25).translate(0, 0, 1.15).rotateX(0.42).rotateY((i / 9) * 6.283).translate(x + l * 1.6, y + 4.95, z));
    circles.push({ x, z, r: 0.25 });
  }
  solid(g, trunksB, mat(0x9a6b42)); solid(g, fronds, mat(0x3f8a45));
  for (const [x, z, col] of [[23.5, -13, 0xef6a4a], [24, -4, 0xf4b634], [23.5, 5, 0x3bb7a8], [24, 13.5, 0x7b6bd6]]) {
    const y = groundY(x);
    solid(g, [cyl(0.05, 0.05, 2.6, 8, x, y + 1.3, z)], mat(0xf6eee0)); solid(g, [at(new THREE.ConeGeometry(1.6, 0.6, 10), x, y + 2.6, z)], mat(col, { flatShading: true })); circles.push({ x, z, r: 0.12 });
    for (const s of [-1, 1]) { solid(g, [soft(1.9, 0.14, 0.75, x + 0.4, y + 0.32, z + s * 1.1), soft(0.75, 0.12, 0.75, x - 0.75, y + 0.55, z + s * 1.1, 0, 0, -0.75), box(1.6, 0.25, 0.6, x + 0.4, y + 0.13, z + s * 1.1)], mat(s > 0 ? col : 0xf6eee0)); seats.push({ x: x + 0.1, z: z + s * 1.1, r: Math.PI / 2, y: y + 0.32 }); }
  }

  // the building you came out of, and the way to the snow
  solid(g, [box(16, 6.4, 3, -9.5, 3.2, -D - 2), box(16, 6.4, 3, 9.5, 3.2, -D - 2), box(3, 3.4, 3, 0, 4.7, -D - 2)], mat(0x13614e)); solid(g, [box(36, 0.35, 4.2, 0, 6.5, -D - 2)], mat(0x4a211a));
  solid(g, [box(3, 3, 0.05, 0, 1.5, -D - 1.6), ...[-14, -9, -4.5, 4.5, 9, 14].map((x) => box(2.6, 2.2, 0.05, x, 3, -D - 0.48))], new THREE.MeshBasicMaterial({ color: 0xffd48a, toneMapped: false }), false);
  sign(g, 'Lobby', 0, 3.6, -D - 0.46, 0);
  solid(g, [cyl(0.18, 0.2, 3.3, 12, -1.7, 1.6, D - 2.4), cyl(0.18, 0.2, 3.3, 12, 1.7, 1.6, D - 2.4), box(4.2, 0.28, 0.45, 0, 3.3, D - 2.4)], mat(0x6d4630)); solid(g, [box(4.4, 0.18, 0.6, 0, 3.52, D - 2.4)], mat(0xf4f8ff));
  sign(g, 'Snow village', 0, 2.8, D - 2.6, Math.PI); for (const s of [-1.7, 1.7]) circles.push({ x: s, z: D - 2.4, r: 0.2 });
  for (const s of [-1, 1]) { plant(g, s * 2.4, -D - 0.1 + 0.4, 1.3); circles.push({ x: s * 2.4, z: -D + 0.3, r: 0.5 }); }

  return {
    group: g, fog: new THREE.Fog(0xe89a72, 70, 230), groundY, seats, score, ice: () => false, uses: [],
    collide(p, r) { bump(p, r, circles, boxes); p.x = Math.max(-W + r, Math.min(E - r, p.x)); p.z = Math.max(-D + r - 0.3, Math.min(D - r, p.z)); },
    blocked: (x, y, z) => z < -D + 0.1 && y < 6.6,
    portals: [{ x: 0, z: -D + 0.4, r: 1, to: 'Lobby door' }, { x: 0, z: D - 2.2, r: 1, to: 'Snow village' }],
    places: [{ name: 'Garden', x: 0, z: -19, rot: 0 }, { name: 'Football', x: PITCH.x, z: 7, rot: Math.PI }, { name: 'Beach', x: 17, z: -4.5, rot: Math.PI / 2 }],
    update: (dt, t, cam) => tick.forEach((f) => f(dt, t, cam)),
  };
}
