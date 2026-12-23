// Play park: a hedge maze and an obstacle course over water.
import * as THREE from 'three';
import { random, mat, at, box, soft, cyl, ball, solid, canvasTexture, sign, bump, sunset, sun, arch } from './kit.js';

const clock = () => Date.now() / 1000;
const MZ = { x: -18, n: 9, s: 3 }, HALF = (MZ.n * MZ.s) / 2; // maze: 9 by 9 cells
const CX = 17, POOL = { x0: 4.5, x1: 29.5, z0: -18.5, z1: 18.5, y: -1.4 };

// [x, z, width, depth, height, checkpoint]
const BLOCKS = [
  [-8, 16.6, 2.6, 2.6, 0.15], [-8, 13, 2, 2, 0.35], [-8, 9.6, 2, 2, 0.55], [-8, 3.6, 0.75, 8, 0.55], [-8, -3, 3.2, 3.2, 0.55, 1], [-8, -7, 2.2, 2, 1.1], [-8, -10.3, 2.2, 2, 1.7], [-8, -13.6, 2.4, 2.4, 2.3],
  [-4.1, -13.8, 2, 2, 2.3], [0, -13.8, 3.6, 3.6, 2.3, 2], [0, -5, 5, 8, 2],
  [-1.6, 2.2, 1.8, 1.8, 2], [1.6, 5.2, 1.8, 1.8, 2.2], [-1.4, 8.3, 1.8, 1.8, 2.4], [0, 12.6, 3.6, 3.6, 2.4, 3], [4.2, 12.6, 5, 0.7, 2.4], [8, 12.6, 2.8, 2.8, 2.4],
  [8, 1.2, 2.2, 2.2, 2.8], [8, -2, 2.2, 2.2, 3.3], [8, -5.3, 2.4, 2.4, 3.8, 4],
].map(([x, z, w, d, y, check]) => ({ x: x + CX, z, w, d, y, check }));
const MOVERS = [{ z: 8.9, k: 1.1, o: 0 }, { z: 5, k: 1.1, o: 2.2 }].map((m) => ({ ...m, w: 2.4, d: 2.2, y: 2.3 }));
const moverX = (m, t) => CX + 8 + Math.sin(t * m.k + m.o) * 2;
const RAMP = { x: CX + 8, w: 3.2, z0: -7.6, z1: -18.7, y: 3.8 };
const SPIN = { x: CX, z: -5, r: 2.6, y: 2.35, speed: 1.5 };

function onMover(x, z) { const t = clock(); return MOVERS.find((m) => Math.abs(z - m.z) < m.d / 2 && Math.abs(x - moverX(m, t)) < m.w / 2); }
function groundY(x, z) {
  if (x < POOL.x0 || x > POOL.x1 || z < POOL.z0 || z > POOL.z1) return 0;
  if (Math.abs(x - RAMP.x) < RAMP.w / 2 && z < RAMP.z0 && z > RAMP.z1) return RAMP.y * (1 - (RAMP.z0 - z) / (RAMP.z0 - RAMP.z1));
  const b = BLOCKS.find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2);
  return b ? b.y : onMover(x, z)?.y ?? POOL.y;
}

function mazeWalls() { // carve a maze with exactly one way between any two cells
  const n = MZ.n, rnd = random(77), seen = new Set([0]), open = new Set(), stack = [[4, 4]], id = (c, r) => r * n + c;
  seen.clear(); seen.add(id(4, 4));
  while (stack.length) {
    const [c, r] = stack.at(-1), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c + a, r + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(id(a, b)));
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[(rnd() * next.length) | 0];
    seen.add(id(a, b)); open.add([id(c, r), id(a, b)].sort((x, y) => x - y).join()); stack.push([a, b]);
  }
  const walls = [], X = (c) => MZ.x - HALF + c * MZ.s, Z = (r) => -HALF + r * MZ.s, s = MZ.s;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (c < n - 1 && !open.has(`${id(c, r)},${id(c + 1, r)}`)) walls.push([X(c + 1), Z(r) + s / 2, 0.6, s + 0.6]);
    if (r < n - 1 && !open.has(`${id(c, r)},${id(c, r + 1)}`)) walls.push([X(c) + s / 2, Z(r + 1), s + 0.6, 0.6]);
  }
  for (let i = 0; i < n; i++) { walls.push([X(0), Z(i) + s / 2, 0.6, s + 0.6], [X(n), Z(i) + s / 2, 0.6, s + 0.6], [X(i) + s / 2, Z(0), s + 0.6, 0.6]); if (i !== 4) walls.push([X(i) + s / 2, Z(n), s + 0.6, 0.6]); }
  return walls;
}

export function buildPlay() {
  const g = new THREE.Group(), circles = [], boxes = mazeWalls(), tick = [], hedges = boxes.length;
  sunset(g);
  g.add(new THREE.HemisphereLight(0xffe0cc, 0x6c7a50, 1.75));
  sun(g, 22, 30, 14, 42, 2.4);

  const s = new THREE.Shape([[-110, -90], [110, -90], [110, 90], [-110, 90]].map((p) => new THREE.Vector2(...p)));
  s.holes.push(new THREE.Path([[POOL.x0, -POOL.z1], [POOL.x0, -POOL.z0], [POOL.x1, -POOL.z0], [POOL.x1, -POOL.z1]].map((p) => new THREE.Vector2(...p))));
  const grass = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), mat(0x6da34a, { roughness: 1 })); grass.receiveShadow = true; g.add(grass);

  // maze
  const leaf = canvasTexture(128, 128, (c) => { const r = random(5); c.fillStyle = '#2f6f3a'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 500; i++) { c.fillStyle = ['#3b8446', '#255c30', '#4a9551'][(r() * 3) | 0]; c.beginPath(); c.ellipse(r() * 128, r() * 128, 4, 2.4, r() * 3, 0, 7); c.fill(); } }, true);
  solid(g, boxes.map(([x, z, w, d]) => box(w, 2.5, d, x, 1.25, z)), new THREE.MeshStandardMaterial({ map: leaf, roughness: 1 }));
  solid(g, [box(MZ.n * MZ.s, 0.03, MZ.n * MZ.s, MZ.x, 0.015, 0)], mat(0xe0c79c, { roughness: 1 }));
  const gold = mat(0xf4b634, { metalness: 0.7, roughness: 0.25, emissive: 0x8a5a08, emissiveIntensity: 0.5 }), star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.24 : 0.55; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const prize = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.16, bevelSize: 0.04, bevelThickness: 0.04 }).translate(0, 0, -0.08), gold); prize.position.set(MZ.x, 1.9, 0); prize.castShadow = true; g.add(prize);
  solid(g, [cyl(0.5, 0.62, 0.8, 24, MZ.x, 0.4, 0)], mat(0xf0e4d2)); circles.push({ x: MZ.x, z: 0, r: 0.62 });
  tick.push((dt, t) => { prize.rotation.y = t; prize.position.y = 1.75 + Math.sin(t * 2) * 0.12; });
  arch(g, MZ.x, HALF + 0.6, 'Maze', 0, circles);

  // obstacle course
  const w = POOL.x1 - POOL.x0, d = POOL.z1 - POOL.z0, mx = (POOL.x0 + POOL.x1) / 2;
  solid(g, [box(w, 0.1, d, mx, POOL.y - 0.05, 0), box(0.1, 1.5, d, POOL.x0, -0.72, 0), box(0.1, 1.5, d, POOL.x1, -0.72, 0), box(w, 1.5, 0.1, mx, -0.72, POOL.z0), box(w, 1.5, 0.1, mx, -0.72, POOL.z1)], mat(0x2f7fa3));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 24, 36).rotateX(-Math.PI / 2), mat(0x35b0cf, { transparent: true, opacity: 0.8, roughness: 0.2, flatShading: true, emissive: 0x0c6f8c, emissiveIntensity: 0.4 })); water.position.set(mx, -0.75, 0); g.add(water);
  const wp = water.geometry.attributes.position; tick.push((dt, t) => { for (let i = 0; i < wp.count; i++) wp.setY(i, Math.sin(wp.getX(i) * 0.9 + t * 1.4) * 0.05 + Math.cos(wp.getZ(i) + t) * 0.05); wp.needsUpdate = true; });
  solid(g, [box(w + 1, 0.12, 0.5, mx, 0.03, POOL.z0 - 0.25), box(w + 1, 0.12, 0.5, mx, 0.03, POOL.z1 + 0.25), box(0.5, 0.12, d, POOL.x0 - 0.25, 0.03, 0), box(0.5, 0.12, d, POOL.x1 + 0.25, 0.03, 0)], mat(0xf0e4d2));
  const paints = [0xf27257, 0xf4b634, 0x3dc0ad, 0xb18be8].map((c) => mat(c, { roughness: 0.6 })), groups = paints.map(() => []), pads = [];
  BLOCKS.forEach((b, i) => { const h = b.y - POOL.y; groups[i % 4].push(soft(b.w, 0.34, b.d, b.x, b.y - 0.17, b.z)); pads.push(box(Math.min(b.w * 0.5, 1.1), h - 0.3, Math.min(b.d * 0.5, 1.1), b.x, POOL.y + (h - 0.3) / 2, b.z)); });
  groups.forEach((q, i) => q.length && solid(g, q, paints[i])); solid(g, pads, mat(0xf3ead6));
  for (const b of BLOCKS.filter((q) => q.check)) { solid(g, [cyl(0.03, 0.03, 1.7, 8, b.x + b.w / 2 - 0.25, b.y + 0.85, b.z - b.d / 2 + 0.25)], mat(0xffffff)); solid(g, [box(0.6, 0.36, 0.03, b.x + b.w / 2 - 0.56, b.y + 1.5, b.z - b.d / 2 + 0.25)], paints[2]); }
  const movers = MOVERS.map((m, i) => { const q = new THREE.Group(); q.position.set(0, m.y, m.z); solid(q, [soft(m.w, 0.34, m.d, 0, -0.17, 0)], paints[i ? 3 : 0]); g.add(q); return q; });
  const len = Math.hypot(RAMP.y, RAMP.z0 - RAMP.z1), ramp = solid(g, [box(RAMP.w, 0.2, len, 0, -0.1, 0)], paints[1]);
  ramp.position.set(RAMP.x, RAMP.y / 2, (RAMP.z0 + RAMP.z1) / 2); ramp.rotation.x = -Math.atan2(RAMP.y, RAMP.z0 - RAMP.z1);
  const bar = new THREE.Group(); bar.position.set(SPIN.x, SPIN.y, SPIN.z); g.add(bar);
  solid(bar, [soft(SPIN.r * 2, 0.24, 0.24, 0, 0, 0)], mat(0xd13a2f)); solid(g, [cyl(0.22, 0.28, 0.6, 18, SPIN.x, 2.3, SPIN.z)], mat(0xf3ead6)); circles.push({ x: SPIN.x, z: SPIN.z, r: 0.28, low: 1.5 });
  tick.push(() => { const t = clock(); movers.forEach((q, i) => (q.position.x = moverX(MOVERS[i], t))); bar.rotation.y = -t * SPIN.speed; });
  arch(g, CX - 8, POOL.z1 + 1.2, 'Start', 0, circles); arch(g, RAMP.x, POOL.z0 - 1.2, 'Finish', Math.PI, circles);
  arch(g, -1.2, 21.5, 'Garden', Math.PI, circles);

  // trees around
  const rnd = random(41), trunks = [], tops = [[], []];
  for (let i = 0; i < 80; i++) { const a = rnd() * 6.283, x = Math.cos(a) * (40 + rnd() * 20), z = Math.sin(a) * (29 + rnd() * 18), q = 1 + rnd() * 0.8; trunks.push(cyl(0.16 * q, 0.25 * q, 2.2 * q, 7, x, 1.1 * q, z)); tops[i % 2].push(at(new THREE.IcosahedronGeometry(1.5 * q, 1), x, 3 * q, z), at(new THREE.IcosahedronGeometry(q, 1), x + 0.7 * q, 3.8 * q, z)); }
  solid(g, trunks, mat(0x6b412b)); tops.forEach((p, i) => solid(g, p, mat([0x4c8a41, 0xd9862f][i], { flatShading: true })));

  const run = { course: null, t0: 0, back: null, level: 0, last: 0 };
  return {
    group: g, fog: new THREE.Fog(0xe89a72, 60, 200), groundY, seats: [], uses: [], ice: () => false,
    collide(p, r) {
      bump(p, r, p.y > 1.2 ? circles.filter((c) => c.low) : circles, p.x < 0 ? boxes : []);
      p.x = Math.max(-34, Math.min(33, p.x)); p.z = Math.max(-23, Math.min(23, p.z));
    },
    blocked: (x, y, z) => { if (y > 2.5 || x > -3) return false; for (let i = 0; i < hedges; i++) { const b = boxes[i]; if (Math.abs(x - b[0]) < b[2] / 2 + 0.1 && Math.abs(z - b[1]) < b[3] / 2 + 0.1) return true; } return false; },
    carry: (x, z, dt) => { const m = onMover(x, z); return m ? Math.cos(clock() * m.k + m.o) * 2 * m.k * dt : 0; },
    // Called every frame with my place in this park; says when to restart, get pushed or cheer
    watch(p, grounded) {
      const now = performance.now(), gap = now - run.last; run.last = now;
      if (gap > 1500) run.course = null; // left the park or paused
      const inPool = p.x > POOL.x0 && p.x < POOL.x1 && p.z > POOL.z0 && p.z < POOL.z1;
      if (inPool) {
        const b = grounded && BLOCKS.findIndex((q) => Math.abs(p.x - q.x) < q.w / 2 && Math.abs(p.z - q.z) < q.d / 2 && Math.abs(p.y - q.y) < 0.1);
        if (b === 0 && run.course !== 'course') Object.assign(run, { course: 'course', t0: now, level: 0, back: null });
        if (b > 0 && BLOCKS[b].check === run.level + 1 && run.course === 'course') { run.level++; run.back = BLOCKS[b]; return { say: `Checkpoint ${run.level} of 4` }; }
        if (p.y < -0.7) return { back: run.back && run.course === 'course' ? [run.back.x, run.back.z] : [CX - 8, POOL.z1 + 2.4] };
        const dx = p.x - SPIN.x, dz = p.z - SPIN.z, r = Math.hypot(dx, dz);
        if (r < SPIN.r + 0.3 && r > 0.3 && Math.abs(p.y - 2) < 0.42) {
          const a = Math.atan2(dz, dx) - clock() * SPIN.speed, off = Math.sin(a) * r;
          if (Math.abs(off) < 0.5) return { push: [(-dz / r) * 9 + (dx / r) * 3, (dx / r) * 9 + (dz / r) * 3] };
        }
      } else if (run.course === 'course') {
        if (run.level === 4 && p.z < POOL.z0 && Math.abs(p.x - RAMP.x) < 3) { run.course = null; return { done: 'course', time: (now - run.t0) / 1000 }; }
        if (p.z > POOL.z1 + 0.6 && grounded) run.course = null;
      }
      if (p.x < 0) {
        const inside = Math.abs(p.x - MZ.x) < HALF && Math.abs(p.z) < HALF;
        if (inside && run.course !== 'maze' && p.z > HALF - 2.5) Object.assign(run, { course: 'maze', t0: now });
        else if (!inside && run.course === 'maze') run.course = null;
        else if (run.course === 'maze' && Math.hypot(p.x - MZ.x, p.z) < 1.5) { run.course = 'won'; return { done: 'maze', time: (now - run.t0) / 1000 }; }
      }
      return null;
    },
    portals: [{ x: -1.2, z: 21.5, r: 1.1, to: 'Garden' }],
    places: [{ name: 'Maze', x: MZ.x, z: HALF + 3.4, rot: Math.PI }, { name: 'Obstacle course', x: CX - 8, z: POOL.z1 + 3, rot: Math.PI }],
    update: (dt, t, cam) => tick.forEach((f) => f(dt, t, cam)),
  };
}
