// Shared building blocks for all places.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
export const box = (w, h, d, ...p) => at(new THREE.BoxGeometry(w, h, d), ...p);
export const soft = (w, h, d, ...p) => at(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.28), ...p);
export const cyl = (a, b, h, n, ...p) => at(new THREE.CylinderGeometry(a, b, h, n), ...p);
export const ball = (r, x, y, z) => new THREE.SphereGeometry(r, 20, 14).translate(x, y, z);
export function solid(parent, geos, material, shadows = true) {
  const m = new THREE.Mesh(mergeGeometries(geos.map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; })), material);
  m.castShadow = m.receiveShadow = shadows;
  parent.add(m);
  return m;
}
export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let glowMap;
export function glow(parent, x, y, z, size, color = 0xffd890, opacity = 0.55) {
  glowMap ??= canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffffff77'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.position.set(x, y, z); s.scale.setScalar(size); parent.add(s);
  return s;
}
export function sign(parent, text, x, y, z, ry, w = 2.6) {
  const tex = canvasTexture(512, 112, (c) => { c.fillStyle = '#153b3a'; c.fillRect(0, 0, 512, 112); c.fillStyle = '#f7ecd2'; c.font = '700 62px Gabarito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 60); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.22), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
}
// Push p out of round and square obstacles
export function bump(p, radius, circles, boxes = []) {
  for (const c of circles) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d < min && d > 0.0001) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  for (const [x, z, w, d] of boxes) {
    const lx = p.x - x, lz = p.z - z, hx = w / 2 + radius, hz = d / 2 + radius;
    if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue;
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) p.x = x + Math.sign(lx || 1) * hx; else p.z = z + Math.sign(lz || 1) * hz;
  }
}
export function sunset(parent) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y;
      vec3 c = mix(vec3(.98,.66,.30), vec3(.90,.42,.40), smoothstep(-.02,.2,y)); c = mix(c, vec3(.62,.30,.48), smoothstep(.16,.5,y)); c = mix(c, vec3(.25,.18,.42), smoothstep(.45,1.,y));
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), m);
  parent.add(dome);
  return dome;
}
export function sun(parent, x, y, z, size, power, color = 0xffd6a0) {
  const l = new THREE.DirectionalLight(color, power);
  l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 130 });
  l.shadow.bias = -0.0005; l.shadow.normalBias = 0.04;
  parent.add(l, l.target);
  return l;
}
export function plant(parent, x, z, s, y = 0) {
  const leaves = [], n = 17;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, tilt = 0.12 + (i / n) * 0.85, h = 1.05 - (i / n) * 0.25;
    leaves.push(new THREE.SphereGeometry(0.5, 8, 8).scale(0.27, h, 0.07).translate(0, h * 0.48, 0).rotateX(tilt).rotateY(a).scale(s, s, s).translate(x, y + 0.72 * s, z));
  }
  solid(parent, leaves, mat(0x24693a, { roughness: 0.55 }));
  solid(parent, [cyl(0.36 * s, 0.26 * s, 0.75 * s, 20, x, y + 0.375 * s, z)], mat(0xeaded0));
}
export function seatCushion(r, x, z, y) { return { x, z, r, y }; }

export function buildTable(parent, x, y, z, ry) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  solid(g, [cyl(0.12, 0.3, 0.7, 18, 0, 0.35, 0)], mat(0xd9a441, { metalness: 0.6, roughness: 0.35 }));
  solid(g, [cyl(0.92, 0.88, 0.09, 30, 0, 0.74, 0)], mat(0x7a3f24, { roughness: 0.5 }));
  const s = 0.17, shape = new THREE.Shape([[-0.66, 0], [0.66, 0], [0.66, 1.12], [-0.66, 1.12]].map((p) => new THREE.Vector2(...p)));
  const spot = (i) => [(i % 7 - 3) * (s + 0.012), 0.11 + ((i / 7) | 0) * (s + 0.01)];
  for (let i = 0; i < 42; i++) { const [px, py] = spot(i), hole = new THREE.Path(); hole.absarc(px, py, 0.068, 0, Math.PI * 2, true); shape.holes.push(hole); }
  solid(g, [new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: false, curveSegments: 10 }).translate(0, 0.78, -0.055)], mat(0x2f62c9, { roughness: 0.45 }));
  const discs = [], mats = [null, mat(0xef6a4a, { roughness: 0.4 }), mat(0xf4b634, { roughness: 0.4 })], dg = new THREE.CylinderGeometry(0.079, 0.079, 0.06, 18).rotateX(Math.PI / 2);
  for (let i = 0; i < 42; i++) { const [px, py] = spot(i), m = new THREE.Mesh(dg, mats[1]); m.position.set(px, py + 0.78, 0); m.visible = false; g.add(m); discs.push(m); }
  return { show(cells) { cells.forEach((v, i) => { discs[i].visible = v > 0; if (v) discs[i].material = mats[v]; }); } };
}
export function buildBoard(parent, canvas, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  solid(g, [box(0.13, 3, 0.13, -1.85, 1.5, 0), box(0.13, 3, 0.13, 1.85, 1.5, 0), box(3.9, 0.13, 0.2, 0, 2.95, 0), box(3.9, 0.13, 0.3, 0, 0.75, 0.05)], mat(0x5a2c1c));
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }), side = mat(0xd9ab74);
  const m = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.13, 0.06), [side, side, side, side, face, side]);
  m.position.y = 1.85; g.add(m);
  return { changed() { tex.needsUpdate = true; } };
}
export function arch(parent, x, z, text, ry, circles) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  solid(g, [cyl(0.16, 0.19, 3.2, 12, -1.6, 1.6, 0), cyl(0.16, 0.19, 3.2, 12, 1.6, 1.6, 0), box(4, 0.8, 0.22, 0, 3.05, 0)], mat(0x5a2c1c));
  sign(g, text, 0, 3.05, 0.13, 0, 2.9); sign(g, text, 0, 3.05, -0.13, Math.PI, 2.9);
  for (const s of [-1.6, 1.6]) circles?.push({ x: x + s * Math.cos(ry), z: z - s * Math.sin(ry), r: 0.2 });
}
