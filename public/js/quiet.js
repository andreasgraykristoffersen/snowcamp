// Quiet rooms: three small rooms where only the people inside hear each other.
import * as THREE from 'three';
import { random, mat, box, soft, cyl, ball, solid, canvasTexture, glow, sign, bump, plant } from './kit.js';

const X = 12, Z0 = -8, Z1 = 7, WALL = 1.6, H = 3.9;
const ROOMS = [{ name: 'Coral room', x: -8, wall: 0xd9694c, sofa: 0xf4b634, rug: 0xf3ead6 }, { name: 'Blue room', x: 0, wall: 0x3f7fa8, sofa: 0xf27257, rug: 0xbfe0ef }, { name: 'Purple room', x: 8, wall: 0x7b62b8, sofa: 0x3dc0ad, rug: 0xf1c7da }];

export function buildQuiet() {
  const g = new THREE.Group(), boxes = [], circles = [], seats = [], rnd = random(9);
  g.add(new THREE.HemisphereLight(0xfff0e0, 0xa88a80, 2.1));
  const wood = canvasTexture(512, 512, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#b9814f', '#c08a57', '#b17a48'][i % 3]; c.fillRect(0, i * 64, 512, 64); c.fillStyle = '#7d5230'; c.fillRect(0, i * 64, 512, 2); c.fillRect((i * 173) % 512, i * 64, 2, 64); } for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(90,50,20,${rnd() * 0.12})`; c.fillRect(rnd() * 512, rnd() * 512, 60 + rnd() * 120, 1.5); } }, true);
  wood.repeat.set(7, 4.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z1 - Z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 })); floor.position.set(0, 0, (Z0 + Z1) / 2); g.add(floor);
  const wall = (color, w, d, x, z, y = H / 2, h = H) => { solid(g, [box(w, h, d, x, y, z)], mat(color), false); if (y < 2) boxes.push([x, z, w, d]); };
  const green = 0x1d8a6c;
  wall(green, X * 2, 0.2, 0, Z1 + 0.1); wall(green, 0.2, Z1 - WALL, -X - 0.1, (Z1 + WALL) / 2); wall(green, 0.2, Z1 - WALL, X + 0.1, (Z1 + WALL) / 2);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z1 - Z0).rotateX(Math.PI / 2), mat(0xcaa274, { emissive: 0x7a5228, emissiveIntensity: 0.4 })); top.position.set(0, H, (Z0 + Z1) / 2); g.add(top);
  for (const r of ROOMS) {
    wall(r.wall, 8, 0.2, r.x, Z0 - 0.1); wall(r.wall, 0.16, WALL - Z0, r.x - 3.92, (Z0 + WALL) / 2); wall(r.wall, 0.16, WALL - Z0, r.x + 3.92, (Z0 + WALL) / 2);
    for (const s of [-1, 1]) wall(r.wall, 3.1, 0.24, r.x + s * 2.45, WALL);
    wall(r.wall, 1.8, 0.24, r.x, WALL, 3.3, 1.2);
    solid(g, [box(0.12, 2.75, 0.4, r.x - 0.92, 1.37, WALL), box(0.12, 2.75, 0.4, r.x + 0.92, 1.37, WALL), box(1.96, 0.12, 0.4, r.x, 2.75, WALL)], mat(0x5a2c1c));
    sign(g, r.name, r.x, 3.2, WALL + 0.14, 0, 1.9);
    solid(g, [cyl(2.1, 2.1, 0.03, 48, r.x, 0.015, -3.6)], mat(r.rug, { roughness: 1 }), false);
    const cloth = mat(r.sofa, { roughness: 0.9 });
    solid(g, [soft(3.6, 0.45, 1.2, r.x, 0.32, -6.9), soft(3.6, 1.1, 0.4, r.x, 0.75, -7.45), soft(0.35, 0.75, 1.2, r.x - 1.7, 0.5, -6.9), soft(0.35, 0.75, 1.2, r.x + 1.7, 0.5, -6.9)], cloth); boxes.push([r.x, -7.1, 3.5, 0.9]);
    for (const o of [-1, 0, 1]) seats.push({ x: r.x + o, z: -6.75, r: 0, y: 0.45 });
    for (const s of [-1, 1]) { const x = r.x + s * 2.7; solid(g, [cyl(0.55, 0.6, 0.42, 26, x, 0.21, -3.4)], cloth); seats.push({ x, z: -3.4, r: (-s * Math.PI) / 2, y: 0.38 }); }
    solid(g, [cyl(0.75, 0.75, 0.07, 30, r.x, 0.5, -3.6), cyl(0.07, 0.3, 0.5, 18, r.x, 0.25, -3.6)], mat(0xe2a63a, { metalness: 0.7, roughness: 0.3 })); circles.push({ x: r.x, z: -3.6, r: 0.65 });
    solid(g, [cyl(0.03, 0.2, 1.7, 14, r.x + 3.2, 0.85, -7.2)], mat(0xe2a63a, { metalness: 0.7, roughness: 0.3 })); solid(g, [cyl(0.2, 0.38, 0.42, 22, r.x + 3.2, 1.8, -7.2)], new THREE.MeshBasicMaterial({ color: 0xffeec4, toneMapped: false }), false); glow(g, r.x + 3.2, 1.75, -7.1, 2);
    const art = canvasTexture(256, 160, (c) => { c.fillStyle = '#f7ecd2'; c.fillRect(0, 0, 256, 160); for (let i = 0; i < 7; i++) { c.fillStyle = ['#f27257', '#f4b634', '#3dc0ad', '#5fb0e8', '#b18be8'][(rnd() * 5) | 0]; c.beginPath(); c.arc(30 + rnd() * 196, 25 + rnd() * 110, 12 + rnd() * 34, 0, 7); c.fill(); } });
    solid(g, [box(2.1, 1.35, 0.06, r.x, 2.45, Z0 + 0.03)], mat(0x5a2c1c)); const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.18), new THREE.MeshStandardMaterial({ map: art })); pic.position.set(r.x, 2.45, Z0 + 0.07); g.add(pic);
    plant(g, r.x - 3.2, -7, 1); circles.push({ x: r.x - 3.2, z: -7, r: 0.4 });
  }
  for (const x of [-8, 0, 8]) { solid(g, [ball(0.24, x, 3.2, 4.4)], new THREE.MeshBasicMaterial({ color: 0xfff3d6, toneMapped: false }), false); solid(g, [cyl(0.012, 0.012, 0.5, 5, x, 3.65, 4.4)], mat(0x2a1512), false); glow(g, x, 3.2, 4.4, 1.8); }
  for (const x of [-11, 11]) { plant(g, x, 6, 1.3); circles.push({ x, z: 6, r: 0.5 }); }
  solid(g, [box(2.4, 2.8, 0.04, 0, 1.4, Z1 - 0.02)], new THREE.MeshBasicMaterial({ color: 0xf6b46a }), false); sign(g, 'Lobby', 0, 3.2, Z1 - 0.04, Math.PI, 2);
  const room = (x, z) => (z < WALL ? ROOMS.find((r) => Math.abs(x - r.x) < 4)?.name ?? '' : '');
  return {
    group: g, fog: null, groundY: () => 0, seats, uses: [], ice: () => false, room,
    collide(p, r) { bump(p, r, circles, boxes); p.x = Math.max(-X + r, Math.min(X - r, p.x)); p.z = Math.max(Z0 + r, Math.min(Z1 - r, p.z)); },
    blocked: (x, y, z, pad = 0) => y > H - 0.15 || Math.abs(x) > X - 0.2 || z < Z0 + 0.2 || z > Z1 - 0.2 || (z < WALL + 0.2 && ROOMS.some((r) => Math.abs(Math.abs(x - r.x) - 4) < 0.25)) || (Math.abs(z - WALL) < 0.25 && !(y < 2.7 && ROOMS.some((r) => Math.abs(x - r.x) < 0.8))),
    portals: [{ x: 0, z: 6.3, r: 0.9, to: 'Quiet door' }], places: [{ name: 'Quiet rooms', x: 0, z: 4, rot: Math.PI }], update() {},
  };
}
