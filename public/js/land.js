// Toolkit for the round outdoor places: ground, things to stand on, water, gates, trees and rides.
import * as THREE from 'three';
import { random, smooth, mat, at, box, soft, cyl, ball, solid, canvasTexture, glow, sign, bump, sun } from './kit.js';

export const clock = () => (Date.now() / 1000) % 86400; // the same for everyone, so rides look the same
const cache = new Map();
const kept = (kind, c, make) => { const k = kind + c; if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };
export const paint = (c) => kept('p', c, () => mat(c));
export const flat = (c) => kept('f', c, () => mat(c, { flatShading: true, roughness: 0.9 }));
export const both = (c) => kept('b', c, () => mat(c, { side: THREE.DoubleSide, roughness: 0.95 }));
export const shiny = (c) => kept('s', c, () => mat(c, { metalness: 0.7, roughness: 0.28, emissive: c, emissiveIntensity: 0.25 }));
export const neon = (c) => kept('n', c, () => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
export const ico = (r, x, y, z, d = 1) => new THREE.IcosahedronGeometry(r, d).translate(x, y, z);
export const cone = (r, h, n, ...p) => at(new THREE.ConeGeometry(r, h, n), ...p);
export const donut = (r, t, ...p) => at(new THREE.TorusGeometry(r, t, 12, 40), ...p);
let dotMap;
const dots = () => (dotMap ??= canvasTexture(32, 32, (c) => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); }));

function sky(parent, [low, mid, high], stars) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(low) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(high) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 a, b, c; varying vec3 d; void main(){ float y = normalize(d).y; vec3 q = mix(mix(a, b, smoothstep(-.02,.25,y)), c, smoothstep(.2,.85,y)); gl_FragColor = vec4(q,1.);
      #include <colorspace_fragment>
    }`,
  });
  parent.add(new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), m));
  if (!stars) return;
  const r = random(3), p = []; for (let i = 0; i < stars; i++) { const a = r() * 6.283, y = r() * 0.95 + 0.04, q = Math.sqrt(1 - y * y); p.push(Math.cos(a) * q * 240, y * 240, Math.sin(a) * q * 240); }
  parent.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, map: dots(), transparent: true, depthWrite: false, fog: false })));
}

// How high a thing you can stand on is at x, z. Boxes can be turned and can slope from y0 to y1; round ones can bulge.
function top(p, x, z) {
  const dx = x - p.x, dz = z - p.z;
  if (p.r) { const q = dx * dx + dz * dz; return q < p.r * p.r ? p.y + (p.bulge ? p.bulge * Math.sqrt(1 - q / (p.r * p.r)) : 0) : -1e9; }
  const c = Math.cos(p.ry || 0), s = Math.sin(p.ry || 0), lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lx) > p.w / 2 || Math.abs(lz) > p.d / 2) return -1e9;
  return p.y1 === undefined ? p.y : p.y0 + (p.y1 - p.y0) * (lz / p.d + 0.5);
}

export function land(o) {
  const g = new THREE.Group(), R = o.radius ?? 32, rnd = random(o.seed ?? 7), batch = new Map(), hills = o.hills ?? (() => 0);
  const circles = [], boxes = [], plates = [], seats = [], uses = [], portals = [], pads = [], bells = [], wets = [], tick = [];
  // Floating plates only count when you are already above them, so you can walk under and jump up through them
  const groundY = (x, z, from = 1e9) => { let y = hills(x, z); for (const p of plates) { const v = top(p, x, z); if (v > y && !(p.air && v > from + 0.6)) y = v; } return y; };
  sky(g, o.sky, o.stars);
  g.add(new THREE.HemisphereLight(...(o.light ?? [0xfff0e0, 0x7c7a60, 1.8])));
  const [sx, sy, sz, sp, sc] = o.sun ?? [20, 28, 14, 2.3, 0xffd6a0]; sun(g, sx, sy, sz, R + 4, sp, sc);

  // ground
  const S = R * 2 + (o.edge ?? 90), geo = new THREE.PlaneGeometry(S, S, 170, 170).rotateX(-Math.PI / 2), pos = geo.attributes.position, col = [], C = new THREE.Color(), c1 = new THREE.Color(o.ground[0]), c2 = new THREE.Color(o.ground[1] ?? o.ground[0]);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = hills(x, z); pos.setY(i, y);
    C.copy(c1).lerp(c2, 0.5 + 0.25 * (Math.sin(x * 0.31 + Math.sin(z * 0.2) * 2) + Math.sin(z * 0.37 + x * 0.11)));
    o.color?.(x, z, y, C); col.push(C.r, C.g, C.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true, roughness: 1 })); ground.receiveShadow = true; g.add(ground);

  const safe = [[0, 0], [0, 0]]; let safeAt = 0, rang = null;
  const z = {
    group: g, R, x: 0, rnd, hills, groundY, circles, boxes, plates, seats, uses, portals, pads, wets, tick, ice: () => false, gravity: o.gravity ?? 1, fog: o.fog ? new THREE.Fog(...o.fog) : null,
    blocked: o.blocked ?? (() => false),
    // Collect shapes by material, so a whole place is drawn in a few steps
    put(m, ...geos) { const k = typeof m === 'number' ? paint(m) : m; if (!batch.has(k)) batch.set(k, []); batch.get(k).push(...geos); return z; },
    // The same, but placed from a spot that is moved and turned
    from(x, y, zz, ry = 0) {
      const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, zz), c = Math.cos(ry), s = Math.sin(ry), to = (lx, lz) => [x + lx * c + lz * s, zz - lx * s + lz * c];
      const q = {
        to, put(m, ...geos) { z.put(m, ...geos.map((k) => k.applyMatrix4(M))); return q; },
        plate(lx, lz, w, d, h, h1) { const [X, Z] = to(lx, lz); plates.push(h1 === undefined ? { x: X, z: Z, w, d, y: y + h, ry } : { x: X, z: Z, w, d, y0: y + h, y1: y + h1, ry }); return q; },
        round(lx, lz, r, h) { const [X, Z] = to(lx, lz); circles.push({ x: X, z: Z, r, h: h === undefined ? undefined : y + h }); return q; },
        seat(lx, h, lz, r = 0) { const [X, Z] = to(lx, lz), v = { x: X, z: Z, r: ry + r, y: y + h }; seats.push(v); return v; },
      };
      return q;
    },
    // A solid block you can climb on
    block(m, w, h, d, x, y, zz, ry = 0) { z.put(m, soft(w, h, d, x, y + h / 2, zz, 0, ry, 0)); plates.push({ x, z: zz, w, d, y: y + h, ry }); return z; },
    moveSeat(s, x, y, zz, r) { s.x = z.x + x; s.y = y; s.z = zz; s.r = r; },
    group3(x = 0, y = 0, zz = 0, ry = 0) { const q = new THREE.Group(); q.position.set(x, y, zz); q.rotation.y = ry; g.add(q); return q; },
    light(x, y, zz, color, power, far = 16) { const l = new THREE.PointLight(color, power, far, 1.6); l.position.set(x, y, zz); g.add(l); return l; },
    free(x, zz, pad) {
      if (o.keep?.(x, zz, pad)) return false;
      if (Math.hypot(x, zz - (R - 7)) < 8 + pad || Math.abs(x) < 1.8 + pad && zz > 0) return false;
      for (const c of circles) if (Math.hypot(x - c.x, zz - c.z) < c.r + pad) return false;
      for (const [a, b] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (groundY(x + a, zz + b) - hills(x + a, zz + b) > 0.03) return false;
      return true;
    },
    scatter(n, r0, r1, pad, fn) { for (let i = 0, k = 0; i < n && k < n * 7; k++) { const a = rnd() * 6.283, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * r, zz = Math.sin(a) * r; if (r > R || z.free(x, zz, pad)) fn(x, zz, i++); } },
    // Water, chocolate or lava. Whoever sinks below it is put back on land.
    sea(y, color, { x = 0, zz = 0, size = S, opacity = 0.88, wave = 0.05, shine = 0.4, deep = 0.55, text = 'Splash! Back on land.', light = 0 } = {}) {
      const m = light ? new THREE.MeshBasicMaterial({ color, toneMapped: false }) : mat(color, { transparent: opacity < 1, opacity, roughness: 0.25, flatShading: true, emissive: color, emissiveIntensity: shine });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 60, 60).rotateX(-Math.PI / 2), m); w.position.set(x, y, zz); g.add(w);
      const wp = w.geometry.attributes.position; tick.push((dt, t) => { for (let i = 0; i < wp.count; i++) wp.setY(i, Math.sin(wp.getX(i) * 0.6 + t * 1.2) * wave + Math.cos(wp.getZ(i) * 0.5 + t) * wave); wp.needsUpdate = true; });
      wets.push({ x, z: zz, r: size, y: y - deep, text }); return w;
    },
    // A flat band that follows the ground: paths and lava streams
    ribbon(m, pts, width, lift = 0.05, wobble = 0) {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, zz]) => new THREE.Vector3(x, 0, zz))), n = Math.ceil(curve.getLength() / 0.6), P = [], I = [], U = [], q = new THREE.Vector3(), d = new THREE.Vector3(), A = 4;
      for (let i = 0; i <= n; i++) {
        curve.getPointAt(i / n, q); curve.getTangentAt(i / n, d); const w = width * (1 + Math.sin(i * 1.1) * wobble);
        for (let k = 0; k <= A; k++) { const f = (k / A - 0.5) * w, x = q.x + d.z * f, zz = q.z - d.x * f; P.push(x, hills(x, zz) + lift, zz); U.push(k / A, i / n); if (i < n && k < A) { const a = i * (A + 1) + k; I.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2); } }
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals();
      if (b.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; b.setIndex(I); b.computeVertexNormals(); }
      return z.put(m, b);
    },
    // Petals, embers, spores, stars: small dots that rise or fall
    drift({ n = 160, color = 0xffffff, size = 0.12, r = R, y0 = 0, y1 = 9, speed = -0.6, sway = 0.8, x = 0, zz = 0, add = false }) {
      const p = new Float32Array(n * 3), base = Array.from({ length: n }, () => [rnd() * 6.283, Math.sqrt(rnd()) * r, rnd(), rnd() * 6]), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const q = new THREE.Points(b, new THREE.PointsMaterial({ color, size, map: dots(), transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); q.frustumCulled = false; g.add(q);
      tick.push((dt, t) => { base.forEach(([a, d, f, o2], i) => { const k = (((f + (t * speed) / (y1 - y0)) % 1) + 1) % 1; p[i * 3] = x + Math.cos(a) * d + Math.sin(t * 0.7 + o2) * sway; p[i * 3 + 1] = y0 + k * (y1 - y0); p[i * 3 + 2] = zz + Math.sin(a) * d + Math.cos(t * 0.6 + o2) * sway; }); b.attributes.position.needsUpdate = true; });
    },
    gate(x, zz, ry, to, color = 0xf4b634, post = 0x4a211a) {
      const y = groundY(x, zz), q = z.from(x, y, zz, ry), s = z.group3(x, y, zz, ry), far = Math.hypot(x, zz);
      solid(s, [soft(0.36, 3.3, 0.5, -1.45, 1.65, 0), soft(0.36, 3.3, 0.5, 1.45, 1.65, 0), soft(3.5, 0.4, 0.6, 0, 3.3, 0)], paint(post)); solid(s, [box(0.07, 3, 0.07, -1.24, 1.55, 0.2), box(0.07, 3, 0.07, 1.24, 1.55, 0.2), box(2.5, 0.07, 0.07, 0, 3.06, 0.2)], neon(color), false);
      q.round(-1.45, 0, 0.25).round(1.45, 0, 0.25);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); veil.position.y = 1.5; s.add(veil);
      tick.push((dt, t, { position: c }) => { veil.material.opacity = 0.36 + Math.sin(t * 2 + x) * 0.12; s.visible = !(Math.hypot(c.x - x, c.z - zz) < 9 && (c.x * x + c.z * zz) / far > far - 0.4); }); // out of the way when the camera is behind it
      sign(s, to, 0, 3.85, 0.1, 0, 3.1); sign(s, to, 0, 3.85, -0.1, Math.PI, 3.1); portals.push({ x, z: zz, r: 0.95, to });
    },
    // Bouncy spots and spots that play a note
    bounce(x, zz, r, power, y) { pads.push({ x, z: zz, r, power, y }); },
    bell(x, zz, r, n, hit) { bells.push({ x, z: zz, r, n, hit }); },
    collide(p, r) {
      bump(p, r, circles.filter((c) => c.h === undefined || p.y < c.h - 0.35), boxes);
      const d = Math.hypot(p.x, p.z), m = R - r; if (d > m) { p.x *= m / d; p.z *= m / d; }
    },
    watch(p, grounded) {
      const now = performance.now(), wet = wets.find((w) => p.y < w.y && Math.hypot(p.x - w.x, p.z - w.z) < w.r);
      if (wet) return { back: safe[0], text: wet.text };
      if (grounded && now > safeAt) { safeAt = now + 450; if (!wets.some((w) => p.y < w.y + 0.45 && Math.hypot(p.x - w.x, p.z - w.z) < w.r)) { safe[0] = safe[1]; safe[1] = [p.x, p.z]; } }
      const pad = grounded && pads.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r && (q.y === undefined || p.y > q.y - 0.3)); if (pad) return { bounce: pad.power };
      const b = bells.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r); if (b !== rang) { rang = b; if (b) { b.hit?.(); return { note: b.n }; } }
      return null;
    },
    start(x, zz) { safe[0] = safe[1] = [x, zz]; },
    update: (dt, t, cam) => tick.forEach((f) => f(dt, t, cam)),
    done() { for (const [m, geos] of batch) solid(g, geos, m, !m.isMeshBasicMaterial); batch.clear(); z.start(0, R - 7); return z; },
  };
  return z;
}

// ---------- things to put in a place ----------
export function tree(z, x, zz, s, leaf = 0x4c8a41, bark = 0x6b412b) {
  const y = z.hills(x, zz); z.put(bark, cyl(0.16 * s, 0.26 * s, 2.3 * s, 7, x, y + 1.05 * s, zz)); z.put(flat(leaf), ico(1.45 * s, x, y + 3 * s, zz), ico(s, x + 0.75 * s, y + 3.7 * s, zz + 0.2), ico(0.9 * s, x - 0.6 * s, y + 3.8 * s, zz - 0.3)); z.circles.push({ x, z: zz, r: 0.28 * s });
}
export function pine(z, x, zz, s, leaf = 0x2f6f4a) { const y = z.hills(x, zz); z.put(0x6b412b, cyl(0.14 * s, 0.2 * s, 1.2 * s, 7, x, y + 0.6 * s, zz)); z.put(flat(leaf), cone(1.4 * s, 1.8 * s, 8, x, y + 1.9 * s, zz), cone(1.1 * s, 1.6 * s, 8, x, y + 2.9 * s, zz), cone(0.7 * s, 1.4 * s, 8, x, y + 3.9 * s, zz)); z.circles.push({ x, z: zz, r: 0.3 * s }); }
export function palm(z, x, zz, l = 0.4, s = 1) {
  const y = z.hills(x, zz) - 0.1;
  for (let i = 0; i < 7; i++) z.put(0x9a6b42, cyl(0.15 * s, 0.2 * s, 0.76 * s, 8, x + l * (i / 6) ** 2 * 1.6, y + (0.35 + i * 0.68) * s, zz, 0, 0, (-l * i) / 14));
  for (let i = 0; i < 9; i++) z.put(0x3f8a45, new THREE.SphereGeometry(1, 7, 6).scale(0.28, 0.05, 1.25).translate(0, 0, 1.15).rotateX(0.42).rotateY((i / 9) * 6.283).scale(s, s, s).translate(x + l * 1.6, y + 4.95 * s, zz));
  z.put(0x6b412b, ball(0.16 * s, x + l * 1.6 + 0.15, y + 4.7 * s, zz + 0.1), ball(0.16 * s, x + l * 1.6 - 0.15, y + 4.7 * s, zz)); z.circles.push({ x, z: zz, r: 0.26 * s });
}
export function rock(z, x, zz, s, color = 0x8f8a86) { z.put(flat(color), new THREE.IcosahedronGeometry(s, 0).scale(1.15, 0.75, 1).rotateY(x * 3 + zz).translate(x, z.hills(x, zz) + s * 0.3, zz)); if (s > 0.4) z.circles.push({ x, z: zz, r: s * 0.9, h: z.hills(x, zz) + s * 1.5 }); }
export function torch(z, x, y, zz, color = 0xffa040) {
  z.put(0x4a211a, cyl(0.06, 0.05, 1.5, 8, x, y + 0.75, zz)); z.put(0x2a2430, cyl(0.15, 0.08, 0.2, 10, x, y + 1.55, zz)); z.put(neon(color), cone(0.11, 0.36, 8, x, y + 1.8, zz));
  const s = glow(z.group, x, y + 1.8, zz, 1.9, color, 0.8); z.tick.push((dt, t) => s.scale.setScalar(1.8 + Math.sin(t * 9 + x * 5) * 0.16 + Math.sin(t * 23 + zz) * 0.1));
}
export function flowers(z, n, colors, r0 = 0, r1 = z.R + 6) { z.scatter(n, r0, r1, 0.2, (x, zz, i) => { const y = z.hills(x, zz), h = 0.22 + z.rnd() * 0.2; z.put(0x3f7d3a, cyl(0.015, 0.018, h, 4, x, y + h / 2, zz)); z.put(flat(colors[i % colors.length]), ico(0.09, x, y + h, zz, 0)); }); }
export function crate(z, x, y, zz, s = 0.9, ry = 0) { z.block(0xb07a4a, s, s, s, x, y, zz, ry); z.put(0x7d5230, ...[-1, 1].map((k) => box(s * 1.04, s * 0.12, s * 1.04, x, y + s / 2 + k * s * 0.42, zz, 0, ry, 0))); }
export function barrel(z, x, y, zz, color = 0x9a5630) { z.put(color, cyl(0.38, 0.38, 0.95, 16, x, y + 0.475, zz)); z.put(0x3a3540, cyl(0.4, 0.4, 0.08, 16, x, y + 0.22, zz), cyl(0.4, 0.4, 0.08, 16, x, y + 0.74, zz)); z.plates.push({ x, z: zz, r: 0.4, y: y + 0.95 }); }
export function bench(z, x, zz, ry, color = 0x9a5630) {
  const q = z.from(x, z.groundY(x, zz), zz, ry); q.put(color, soft(2, 0.12, 0.6, 0, 0.5, 0), soft(2, 0.5, 0.1, 0, 0.85, -0.28), box(0.1, 0.5, 0.5, -0.8, 0.25, 0), box(0.1, 0.5, 0.5, 0.8, 0.25, 0)); for (const o of [-0.5, 0.5]) q.seat(o, 0.42, 0);
}
export function fence(z, x0, z0, x1, z1, color = 0xf3ead6) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.8)), ry = Math.atan2(-(z1 - z0), x1 - x0), q = z.from((x0 + x1) / 2, 0, (z0 + z1) / 2, ry);
  for (let i = 0; i <= n; i++) q.put(color, box(0.14, 1.1, 0.14, -len / 2 + (i * len) / n, 0.55, 0)); q.put(color, box(len, 0.12, 0.07, 0, 0.45, 0), box(len, 0.12, 0.07, 0, 0.85, 0)); q.plate(0, 0, len, 0.2, 1.05);
}
export { random, smooth, mat, at, box, soft, cyl, ball, solid, canvasTexture, glow, sign };
