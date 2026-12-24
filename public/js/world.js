// Puts the places side by side, far apart, and only shows the one you are in.
// The first five are built at once. The others are built the first time you go there.
import { buildLobby } from './lobby.js';
import { buildPark } from './park.js';
import { buildSnow } from './snow.js';
import { buildPlay } from './play.js';
import { buildQuiet } from './quiet.js';
import { buildNeon, buildPlayground, buildCastle, buildFarm } from './town.js';
import { buildDesert, buildPirate, buildJungle, buildVolcano } from './wild.js';
import { buildMoon, buildCandy, buildMushroom, buildCrystal, buildBlossom } from './dream.js';

export const GAP = 400;
// name, builder, where you arrive, how big it is, gate color, map colors
export const TRIPS = [
  ['Neon plaza', () => buildNeon(TRIPS.slice(1).map((t) => [t[0], t[4]])), 18, 30, 0xff5fd2, ['#452a70', '#ff5fd2']],
  ['Playground', buildPlayground, 20.5, 30, 0x5fb0e8, ['#72b04e', '#f27257']],
  ['Castle', buildCastle, 24.5, 34, 0xd13a2f, ['#6da34a', '#b5aca0']],
  ['Moon base', buildMoon, 26, 38, 0xcfd6ff, ['#8a899a', '#e8eaf2']],
  ['Candy land', buildCandy, 22.5, 34, 0xff9ac8, ['#ffc0dc', '#ff7fa8']],
  ['Farm', buildFarm, 24.5, 36, 0x7fca62, ['#7fb04a', '#b8402e']],
  ['Desert', buildDesert, 26.5, 38, 0xf4c060, ['#e9bd78', '#d6a45e']],
  ['Pirate cove', buildPirate, 22.5, 41, 0x4fb8d8, ['#1f93b0', '#f0cf95']],
  ['Jungle temple', buildJungle, 24.5, 36, 0x3f9a4a, ['#4a7f3a', '#9a9c88']],
  ['Volcano', buildVolcano, 26.5, 38, 0xff6a20, ['#4a3c42', '#ff7a1f']],
  ['Mushroom forest', buildMushroom, 22.5, 34, 0x3fd0c8, ['#2f6a58', '#e8483f']],
  ['Crystal fields', buildCrystal, 22.5, 34, 0xa88aff, ['#4a3f7a', '#5fe3ff']],
  ['Blossom garden', buildBlossom, 24.5, 34, 0xffa0c4, ['#86b85c', '#ffa0c4']],
];
export const zones = [], FIRST = 5;
const none = { groundY: () => 0, slope: () => [0, 0], ice: () => false, blocked: () => false, collide() {}, seats: [], uses: [], portals: [] };
const index = (x) => Math.max(0, Math.min(zones.length - 1, Math.round(x / GAP)));
export const zoneAt = (x) => zones[index(x)];
export const groundY = (x, z, y) => { const q = zoneAt(x); return q.groundY(x - q.x, z, y); };
export const onIce = (x, z) => { const q = zoneAt(x); return q.ice(x - q.x, z); };
export const blocked = (x, y, z, pad = 0) => { const q = zoneAt(x); return q.blocked(x - q.x, y, z, pad); };
export function slope(x, z) {
  const e = 0.25;
  return [(groundY(x + e, z) - groundY(x - e, z)) / (2 * e), (groundY(x, z + e) - groundY(x, z - e)) / (2 * e)];
}
export function collide(p, r) { const q = zoneAt(p.x); p.x -= q.x; q.collide(p, r); p.x += q.x; }
// People in different quiet rooms, or in different places, do not hear each other
export const roomAt = (p) => { const q = zoneAt(p.x); return `${q.x} ${q.room?.(p.x - q.x, p.z) ?? ''}`; };
export const places = {};
let stage;
function add(q, i) {
  q.x = i * GAP; q.group.position.x = q.x; q.group.visible = false; stage.add(q.group); zones[i] = q;
  for (const list of [q.seats, q.uses, q.portals]) for (const s of list) s.x += q.x;
}
export function openZone(x) { const i = index(x); if (zones[i].build) add(zones[i].build(), i); return zones[i]; }

export function buildWorld(scene, paper) {
  stage = scene;
  [buildLobby(paper), buildPark(), buildSnow(), buildPlay(), buildQuiet()].forEach((q, i) => { add(q, i); for (const s of q.places) { s.x += q.x; places[s.name] = s; } });
  places['Lobby door'] = { x: 0, z: 11.6, rot: Math.PI, hidden: true };
  // Same order as people meet them: rooms next to the lobby come first
  for (const [n, p] of Object.entries(places).filter(([n]) => !['Lobby', 'Stage', 'Quiet rooms'].includes(n))) { delete places[n]; places[n] = p; }
  TRIPS.forEach(([name, build, z], i) => { zones.push({ ...none, x: (FIRST + i) * GAP, build }); places[name] = { x: (FIRST + i) * GAP, z, rot: Math.PI }; });
  places['Quiet door'] = { x: 12.8, z: 8, rot: -Math.PI / 2, hidden: true };
  let now = null;
  return {
    game: zones[0].game, board: zones[0].board, score: zones[1].score,
    update(dt, t, cam) {
      const q = openZone(cam.position.x);
      if (q !== now) { if (now) now.group.visible = false; now = q; q.group.visible = true; scene.fog = q.fog; }
      q.update(dt, t, { position: cam.position.clone().setX(cam.position.x - q.x) });
    },
  };
}
