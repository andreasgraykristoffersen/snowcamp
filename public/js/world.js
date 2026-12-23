// The camp itself: ground, sky, fire, cabin, pond, trees and things you can use.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);

export const POND = { x: 13, z: -5, r: 6 };
export const HILL = { x: 1, z: -22 };
export const CABIN = { x: -14, z: -9, w: 7, d: 5.6, rot: 0.55 };
export const TABLE = { x: 8, z: 5.5 };
export const BOARD = { x: -6.2, z: -7.4, rot: 0.42 };
export const EDGE = 30;
const ICE_Y = -0.1;

// Snow height, before ice
function snowY(x, z) {
  const r = Math.hypot(x, z);
  const flat = smooth(6, 11, r) * smooth(6, 9, dist(x, z, POND)) * smooth(5, 8, dist(x, z, CABIN)) * smooth(2, 4, dist(x, z, TABLE)) * smooth(2, 4, dist(x, z, BOARD));
  let y = 0.32 * (Math.sin(x * 0.33 + 1) * Math.cos(z * 0.29) + 0.4 * Math.sin(x * 0.8 + z * 0.6)) * flat;
  const dh = dist(x, z, HILL);
  y += 5 * Math.exp(-(dh * dh) / 46);
  y -= 0.3 * (1 - smooth(5.3, 6.5, dist(x, z, POND)));
  y += 4.2 * smooth(EDGE - 1, EDGE + 26, r);
  return y;
}
export const onIce = (x, z) => dist(x, z, POND) < 5.9;
export const groundY = (x, z) => (onIce(x, z) ? Math.max(ICE_Y, snowY(x, z)) : snowY(x, z));
export function slope(x, z) {
  const e = 0.25;
  return [(groundY(x + e, z) - groundY(x - e, z)) / (2 * e), (groundY(x, z + e) - groundY(x, z - e)) / (2 * e)];
}

// Seats on the logs around the fire
export const SEATS = [];
const LOGS = [0.6, 1.75, 2.9, 4.1, 5.25].map((a) => ({ a, x: Math.sin(a) * 3.7, z: Math.cos(a) * 3.7 }));
for (const l of LOGS) for (const s of [-0.55, 0.55]) {
  SEATS.push({ x: l.x + Math.cos(l.a) * s, z: l.z - Math.sin(l.a) * s, r: l.a + Math.PI, y: 0.2 });
}

// Round things people bump into; the cabin is a turned box
const circles = [{ x: 0, z: 0, r: 1.15 }, { x: TABLE.x, z: TABLE.z, r: 1.15 }, { x: BOARD.x, z: BOARD.z, r: 1.0 }, { x: -9.8, z: 4.2, r: 0.75 }];
export function collide(p, radius) {
  for (const c of circles) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d < min && d > 0.0001) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  const { lx, lz } = toCabin(p.x, p.z);
  const hx = CABIN.w / 2 + radius, hz = CABIN.d / 2 + radius;
  if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
    const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
    const nx = px < pz ? Math.sign(lx) * hx : lx, nz = px < pz ? lz : Math.sign(lz) * hz;
    const c = Math.cos(CABIN.rot), s = Math.sin(CABIN.rot);
    p.x = CABIN.x + nx * c + nz * s; p.z = CABIN.z - nx * s + nz * c;
  }
  const r = Math.hypot(p.x, p.z);
  if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
}
function toCabin(x, z) {
  const c = Math.cos(CABIN.rot), s = Math.sin(CABIN.rot), dx = x - CABIN.x, dz = z - CABIN.z;
  return { lx: dx * c - dz * s, lz: dx * s + dz * c };
}
export function inCabin(x, y, z, pad = 0) {
  const { lx, lz } = toCabin(x, z);
  return y < 4.6 && Math.abs(lx) < CABIN.w / 2 + pad && Math.abs(lz) < CABIN.d / 2 + pad;
}

// ---------- building helpers ----------
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const box = (w, h, d, ...p) => at(new THREE.BoxGeometry(w, h, d), ...p);
const cyl = (a, b, h, n, ...p) => at(new THREE.CylinderGeometry(a, b, h, n), ...p);
function solid(parent, geos, material, shadows = true) {
  const m = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), material);
  m.castShadow = m.receiveShadow = shadows;
  parent.add(m);
  return m;
}

const SKY = {
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform float t;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
    float ribbon(vec2 p, float k){
      float w = sin(p.x*1.3+t*.08*k)*.55 + sin(p.x*2.9-t*.05+k*2.)*.22 + sin(p.x*6.1+t*.11)*.06;
      float a = p.y - w;
      return exp(-a*a*9.) * (.55+.45*sin(p.x*15.+sin(p.x*4.+t*.2)*3.)) * step(0.,1.);
    }
    void main(){
      vec3 n = normalize(d); float y = max(n.y, 0.);
      vec3 c = mix(vec3(.105,.15,.33), vec3(.012,.02,.085), smoothstep(0.,.55,y));
      vec3 g = floor(n*110.); float s = h(g);
      float spot = 1.-smoothstep(.06,.3,length(fract(n*110.)-.5));
      float tw = .7+.3*sin(t*1.5+s*90.);
      c += vec3(.8,.88,1.) * smoothstep(.985,1.,s) * spot * 1.6 * tw * smoothstep(.04,.3,y);
      vec2 p = n.xz/(y+.35);
      float fade = smoothstep(.06,.24,y)*(1.-smoothstep(.55,.95,y));
      float a = ribbon(p+vec2(0.,.9),1.), b = ribbon(p.yx*vec2(1.,1.)+vec2(1.,-.8),1.7);
      c += fade*(a*mix(vec3(.05,.62,.36), vec3(.34,.16,.62), smoothstep(.2,.6,y)) + b*vec3(.05,.34,.42)*.8);
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
};

export function buildWorld(scene, boardCanvas) {
  const tick = [];
  scene.fog = new THREE.Fog(0x24315f, 30, 110);

  // sky
  const sky = new THREE.ShaderMaterial({ ...SKY, uniforms: { t: { value: 0 } }, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), sky);
  scene.add(dome);
  tick.push((dt, t, cam) => { sky.uniforms.t.value = t; dome.position.copy(cam.position); });

  // light
  scene.add(new THREE.HemisphereLight(0x7f97ea, 0x3a4688, 0.95));
  const moon = new THREE.DirectionalLight(0xb9ccff, 1.15);
  moon.position.set(22, 34, 18);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 5, far: 90 });
  moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04;
  scene.add(moon);

  // ground
  const g = new THREE.PlaneGeometry(200, 200, 230, 230).rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, snowY(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, mat(0xe8effc, { roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);

  // pond
  const ice = new THREE.Mesh(new THREE.CircleGeometry(6.25, 48).rotateX(-Math.PI / 2), mat(0x7fb4dc, { roughness: 0.16, metalness: 0.25 }));
  ice.position.set(POND.x, ICE_Y, POND.z);
  ice.receiveShadow = true;
  scene.add(ice);
  const scratches = [];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.3, r = rnd() * 4.6;
    scratches.push(at(new THREE.PlaneGeometry(0.03, 0.6 + rnd() * 1.6).rotateX(-Math.PI / 2), POND.x + Math.cos(a) * r, ICE_Y + 0.012, POND.z + Math.sin(a) * r, 0, rnd() * 3.1, 0));
  }
  solid(scene, scratches, mat(0xdff0ff), false);

  // mountains
  const peaks = [], caps = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd() * 0.2, r = 92 + rnd() * 26, h = 15 + rnd() * 19, w = 20 + rnd() * 15, ry = rnd() * 3;
    peaks.push(at(new THREE.ConeGeometry(w, h, 6), Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r, 0, ry, 0));
    caps.push(at(new THREE.ConeGeometry(w * 0.4, h * 0.4, 6), Math.cos(a) * r, h * 0.8 - 1.9, Math.sin(a) * r, 0, ry, 0));
  }
  const mountain = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 1, fog: false });
  solid(scene, peaks, mountain(0x3c4a78), false);
  solid(scene, caps, mountain(0xa9b6d8), false);

  // trees
  const spots = [];
  for (let i = 0; i < 1500 && spots.length < 190; i++) {
    const a = rnd() * Math.PI * 2, r = 18 + Math.pow(rnd(), 0.8) * 44, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r < EDGE + 1.5 && (rnd() < 0.72 || dist(x, z, POND) < 9 || dist(x, z, CABIN) < 8 || dist(x, z, HILL) < 10)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.3)) continue;
    const s = 0.8 + rnd() * 0.75;
    spots.push({ x, z, s });
    if (r < EDGE + 1) circles.push({ x, z, r: 0.4 * s });
  }
  const needles = [], snow = [];
  [[1.5, 1.9, 1.9], [1.15, 1.6, 3.0], [0.78, 1.4, 4.0]].forEach(([r, h, y]) => {
    needles.push(at(new THREE.ConeGeometry(r, h, 9), 0, y, 0));
    snow.push(at(new THREE.ConeGeometry(r * 0.62, h * 0.6, 9), 0, y + h * 0.235, 0));
  });
  const tree = [[mergeGeometries(needles), 0x1f4a48], [mergeGeometries(snow), 0xe6eefc], [cyl(0.17, 0.24, 1.2, 7, 0, 0.5, 0), 0x4a3227]];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  for (const [geo, color] of tree) {
    const inst = new THREE.InstancedMesh(geo, mat(color), spots.length);
    spots.forEach((s, i) => inst.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, snowY(s.x, s.z) - 0.1, s.z), Q.setFromAxisAngle(UP, s.x * 7), new THREE.Vector3(s.s, s.s, s.s))));
    inst.castShadow = inst.receiveShadow = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  }

  // log seats
  const wood = mat(0x6d4630), endWood = mat(0xd9ab74);
  const bark = [], ends = [];
  for (const l of LOGS) {
    bark.push(cyl(0.29, 0.29, 2.3, 12, l.x, 0.25, l.z, 0, l.a, Math.PI / 2));
    ends.push(cyl(0.23, 0.23, 2.33, 12, l.x, 0.25, l.z, 0, l.a, Math.PI / 2));
  }
  solid(scene, bark, wood); solid(scene, ends, endWood);

  buildFire(scene, tick);
  buildCabin(scene, tick);
  buildLights(scene, tick);
  buildSnowman(scene);
  const game = buildTable(scene);
  const board = buildBoard(scene, boardCanvas);

  // falling snow
  const N = 1300, flakes = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) flakes.set([(rnd() - 0.5) * 50, rnd() * 20, (rnd() - 0.5) * 50], i * 3);
  const fg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  const points = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.085, map: dot(), transparent: true, opacity: 0.85, depthWrite: false }));
  points.frustumCulled = false;
  scene.add(points);
  tick.push((dt, t, cam) => {
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      flakes[k] += Math.sin(t * 0.6 + i) * dt * 0.35;
      flakes[k + 1] -= dt * (0.75 + (i % 7) * 0.09);
      if (flakes[k + 1] < 0) flakes[k + 1] += 20;
      for (const [o, c] of [[0, cam.position.x], [2, cam.position.z]]) {
        if (flakes[k + o] - c > 25) flakes[k + o] -= 50; else if (flakes[k + o] - c < -25) flakes[k + o] += 50;
      }
    }
    fg.attributes.position.needsUpdate = true;
  });

  return { game, board, update: (dt, t, cam) => tick.forEach((f) => f(dt, t, cam)) };
}

function dot() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#ffffffcc'); g.addColorStop(1, '#ffffff00');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function buildFire(scene, tick) {
  const stones = [], sticks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    stones.push(at(new THREE.IcosahedronGeometry(0.2 + rnd() * 0.07, 0), Math.cos(a) * 0.95, 0.1, Math.sin(a) * 0.95, rnd() * 3, rnd() * 3, 0));
  }
  for (let i = 0; i < 6; i++) sticks.push(at(cyl(0.075, 0.09, 1.15, 7, 0, 0.42, 0.3, -0.72), 0, 0, 0, 0, (i / 6) * Math.PI * 2, 0));
  solid(scene, stones, mat(0x71789a, { flatShading: true }));
  solid(scene, sticks, mat(0x4b2c1f));
  const flames = [[0.46, 1.35, 0xff5a1f], [0.32, 1.02, 0xff9b2e], [0.18, 0.66, 0xffe08a]].map(([r, h, c], k) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const v = i / 10; pts.push(new THREE.Vector2(r * Math.sin(Math.pow(v, 0.55) * Math.PI) + 0.001, v * h)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 9), new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false, transparent: true, opacity: [0.62, 0.8, 1][k], depthWrite: false }));
    m.renderOrder = k + 1;
    m.position.y = 0.14;
    scene.add(m);
    return m;
  });
  const light = new THREE.PointLight(0xffa35c, 70, 30, 1.6);
  light.position.y = 1.5;
  scene.add(light);

  const n = 34, p = new Float32Array(n * 3), life = Array.from({ length: n }, () => rnd());
  const eg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffa04a, size: 0.09, map: dot(), transparent: true, depthWrite: false, toneMapped: false }));
  embers.frustumCulled = false;
  scene.add(embers);
  tick.push((dt, t) => {
    flames.forEach((f, i) => {
      f.scale.set(1 + 0.1 * Math.sin(t * 9 + i * 2), 1 + 0.16 * Math.sin(t * 11 + i) + 0.08 * Math.sin(t * 23 + i * 3), 1 + 0.1 * Math.cos(t * 8 + i));
      f.rotation.set(0.06 * Math.sin(t * 5 + i), t * (1.2 + i * 0.4), 0.07 * Math.sin(t * 6.3 + i));
    });
    light.intensity = 68 + 9 * Math.sin(t * 9) + 6 * Math.sin(t * 17.3);
    for (let i = 0; i < n; i++) {
      life[i] = (life[i] + dt * (0.22 + (i % 5) * 0.04)) % 1;
      const l = life[i], a = i * 2.4 + l * 2;
      p.set([Math.cos(a) * (0.2 + l * 0.7), 0.7 + l * 4.2, Math.sin(a) * (0.2 + l * 0.7)], i * 3);
    }
    eg.attributes.position.needsUpdate = true;
  });
}

function buildCabin(scene, tick) {
  const c = new THREE.Group(), { w, d } = CABIN;
  c.position.set(CABIN.x, 0, CABIN.z);
  c.rotation.y = CABIN.rot;
  scene.add(c);
  const logs = [], H = 2.7;
  for (let i = 0; i < 7; i++) {
    const y = 0.2 + i * 0.39;
    for (const s of [-1, 1]) {
      logs.push(cyl(0.21, 0.21, w + 0.5, 9, 0, y, s * (d / 2 - 0.2), 0, 0, Math.PI / 2));
      logs.push(cyl(0.21, 0.21, d + 0.5, 9, s * (w / 2 - 0.2), y + 0.17, 0, Math.PI / 2));
    }
  }
  solid(c, logs, mat(0x7d4e33));
  // gable ends
  const rise = 1.9, tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: d - 0.3, bevelEnabled: false }).translate(0, H + 0.15, -d / 2 + 0.15);
  solid(c, [gable], mat(0x694029));
  // roof and its snow
  const ang = Math.atan2(rise, w / 2), len = Math.hypot(rise, w / 2) + 0.75;
  const roof = [], snow = [];
  for (const s of [-1, 1]) {
    const off = len / 2 - 0.02, x = s * Math.cos(ang) * off, y = H + 0.22 + rise - Math.sin(ang) * off;
    roof.push(box(len, 0.16, d + 1.1, x, y, 0, 0, 0, -s * ang));
    snow.push(box(len * 0.97, 0.26, d + 1.0, x + s * 0.09, y + 0.2, 0, 0, 0, -s * ang));
  }
  solid(c, roof, mat(0x3e2a2a)); solid(c, snow, mat(0xeaf1fd));
  // chimney
  solid(c, [box(0.75, 1.9, 0.75, 1.9, H + 1.75, -0.9)], mat(0x7a7f9c));
  solid(c, [box(0.95, 0.2, 0.95, 1.9, H + 2.8, -0.9)], mat(0xeaf1fd));
  // door, windows
  const f = d / 2 + 0.03;
  solid(c, [box(1.25, 2.1, 0.14, 0, 1.05, f)], mat(0xc23a24));
  solid(c, [at(new THREE.SphereGeometry(0.07, 8, 8), 0.42, 1.05, f + 0.12)], mat(0xf0c25a, { metalness: 0.6, roughness: 0.3 }));
  const frame = [box(0.12, 2.25, 0.2, -0.7, 1.1, f), box(0.12, 2.25, 0.2, 0.7, 1.1, f), box(1.52, 0.12, 0.2, 0, 2.2, f)], glass = [];
  for (const x of [-2.15, 2.15]) {
    glass.push(box(1.15, 1, 0.1, x, 1.5, f));
    frame.push(box(1.35, 0.1, 0.2, x, 2.03, f), box(1.35, 0.1, 0.24, x, 0.97, f), box(0.1, 1.1, 0.2, x - 0.62, 1.5, f), box(0.1, 1.1, 0.2, x + 0.62, 1.5, f), box(0.06, 1, 0.16, x, 1.5, f), box(1.15, 0.06, 0.16, x, 1.5, f));
  }
  solid(c, glass, new THREE.MeshBasicMaterial({ color: 0xffc870, toneMapped: false }), false);
  solid(c, frame, mat(0xf3e3c8));
  // wreath
  const wreath = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; wreath.push(at(new THREE.IcosahedronGeometry(0.095, 0), Math.cos(a) * 0.26, 1.6 + Math.sin(a) * 0.26, f + 0.13)); }
  solid(c, wreath, mat(0x2d6b4c));
  const glow = new THREE.PointLight(0xffb864, 16, 9, 1.8);
  glow.position.set(0, 1.9, d / 2 + 1.6);
  c.add(glow);
  // smoke
  const puffs = Array.from({ length: 7 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshStandardMaterial({ color: 0xaab5dc, transparent: true, roughness: 1, depthWrite: false }));
    c.add(m);
    return [m, i / 7];
  });
  tick.push((dt, t) => puffs.forEach(([m, o]) => {
    const l = (t * 0.09 + o) % 1;
    m.position.set(1.9 + l * 1.6 + Math.sin(t * 0.7 + o * 9) * 0.15, H + 3 + l * 4.5, -0.9 + l * 0.8);
    m.scale.setScalar(0.5 + l * 2);
    m.material.opacity = 0.42 * (1 - l) * Math.min(1, l * 8);
  }));
}

function buildLights(scene, tick) {
  const R = 7.6, n = 6, h = 3.5, posts = [], wires = [], colors = [0xff5b3a, 0xffc94d, 0x59d39a, 0x6db7ff];
  const spots = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.52; return new THREE.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R); });
  const bulbs = [];
  spots.forEach((a, i) => {
    a.y = snowY(a.x, a.z);
    posts.push(cyl(0.07, 0.1, h + 0.4, 8, a.x, a.y + h / 2, a.z));
    circles.push({ x: a.x, z: a.z, r: 0.12 });
    const b = spots[(i + 1) % n], A = a.clone().setY(a.y + h), B = b.clone().setY(snowY(b.x, b.z) + h), mid = A.clone().lerp(B, 0.5);
    mid.y -= 1.1;
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
    wires.push(new THREE.TubeGeometry(curve, 16, 0.014, 4));
    for (let k = 1; k < 10; k++) bulbs.push(curve.getPoint(k / 10));
  });
  solid(scene, posts, mat(0x5b3b2a)); solid(scene, wires, mat(0x1b2036), false);
  const groups = colors.map((c, k) => {
    const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    solid(scene, bulbs.filter((_, i) => i % 4 === k).map((p) => at(new THREE.SphereGeometry(0.085, 8, 6), p.x, p.y - 0.08, p.z)), m, false);
    return [m, new THREE.Color(c)];
  });
  tick.push((dt, t) => groups.forEach(([m, c], i) => m.color.copy(c).multiplyScalar(0.82 + 0.25 * Math.sin(t * 1.6 + i * 1.6))));
}

function buildSnowman(scene) {
  const g = new THREE.Group();
  g.position.set(-9.8, snowY(-9.8, 4.2), 4.2);
  g.rotation.y = 1.5;
  scene.add(g);
  const ball = (r, y) => at(new THREE.SphereGeometry(r, 20, 14), 0, y, 0);
  solid(g, [ball(0.78, 0.6), ball(0.55, 1.55), ball(0.4, 2.25)], mat(0xf3f7ff));
  solid(g, [[-0.14, 2.35, 0.35], [0.14, 2.35, 0.35], [0, 1.8, 0.49], [0, 1.55, 0.55], [0, 1.3, 0.5]].map((p) => at(new THREE.SphereGeometry(0.05, 8, 6), ...p)), mat(0x1c2136));
  solid(g, [at(new THREE.ConeGeometry(0.075, 0.45, 8), 0, 2.24, 0.58, Math.PI / 2)], mat(0xf47b2a));
  solid(g, [cyl(0.42, 0.42, 0.05, 16, 0, 2.55, 0), cyl(0.27, 0.27, 0.42, 16, 0, 2.77, 0)], mat(0x262c48));
  solid(g, [cyl(0.025, 0.035, 0.95, 5, 0.85, 1.75, 0, 0, 0, -1.05), cyl(0.025, 0.035, 0.95, 5, -0.85, 1.75, 0, 0, 0, 1.05)], mat(0x4a3227));
}

function buildTable(scene) {
  const g = new THREE.Group();
  g.position.set(TABLE.x, groundY(TABLE.x, TABLE.z), TABLE.z);
  g.rotation.y = Math.atan2(-TABLE.x, -TABLE.z);
  scene.add(g);
  solid(g, [cyl(0.95, 0.88, 0.75, 18, 0, 0.37, 0)], mat(0x6d4630));
  solid(g, [cyl(0.88, 0.88, 0.05, 18, 0, 0.76, 0)], mat(0xd9ab74));
  // the frame has real holes
  const s = 0.2, shape = new THREE.Shape([[-0.78, 0], [0.78, 0], [0.78, 1.32], [-0.78, 1.32]].map((p) => new THREE.Vector2(...p)));
  const spot = (i) => [(i % 7 - 3) * (s + 0.015), 0.13 + ((i / 7) | 0) * (s + 0.01)];
  for (let i = 0; i < 42; i++) { const [x, y] = spot(i), hole = new THREE.Path(); hole.absarc(x, y, 0.08, 0, Math.PI * 2, true); shape.holes.push(hole); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false, curveSegments: 10 }).translate(0, 0.79, -0.065);
  solid(g, [geo], mat(0x2f62c9, { roughness: 0.45 }));
  const discs = [], mats = [null, mat(0xe5482d, { roughness: 0.4 }), mat(0xffc63f, { roughness: 0.4 })];
  const dg = new THREE.CylinderGeometry(0.093, 0.093, 0.07, 18).rotateX(Math.PI / 2);
  for (let i = 0; i < 42; i++) {
    const [x, y] = spot(i), m = new THREE.Mesh(dg, mats[1]);
    m.position.set(x, y + 0.79, 0); m.visible = false;
    g.add(m); discs.push(m);
  }
  return { show(cells) { cells.forEach((v, i) => { discs[i].visible = v > 0; if (v) discs[i].material = mats[v]; }); } };
}

function buildBoard(scene, canvas) {
  const g = new THREE.Group();
  g.position.set(BOARD.x, groundY(BOARD.x, BOARD.z), BOARD.z);
  g.rotation.y = BOARD.rot;
  scene.add(g);
  solid(g, [box(0.13, 2.9, 0.13, -1.62, 1.4, 0), box(0.13, 2.9, 0.13, 1.62, 1.4, 0), box(3.5, 0.13, 0.2, 0, 2.7, 0), box(3.5, 0.13, 0.26, 0, 0.72, 0.04)], mat(0x6d4630));
  solid(g, [box(3.7, 0.14, 0.34, 0, 2.83, 0)], mat(0xeaf1fd));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.86, 0.06), [0, 0, 0, 0, 1, 0].map((f) => (f ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 }) : mat(0xd9ab74))));
  m.position.y = 1.71;
  m.castShadow = true;
  g.add(m);
  return { changed() { tex.needsUpdate = true; } };
}
