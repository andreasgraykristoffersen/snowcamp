// Puts the places side by side, far apart, and only shows the one you are in.
import { buildLobby } from './lobby.js';
import { buildPark } from './park.js';
import { buildSnow } from './snow.js';
import { buildPlay } from './play.js';
import { buildQuiet } from './quiet.js';

export const GAP = 400;
export const zones = [];
export const zoneAt = (x) => zones[Math.max(0, Math.min(zones.length - 1, Math.round(x / GAP)))];
export const groundY = (x, z) => { const q = zoneAt(x); return q.groundY(x - q.x, z); };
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

export function buildWorld(scene, paper) {
  zones.push(buildLobby(paper), buildPark(), buildSnow(), buildPlay(), buildQuiet());
  zones.forEach((q, i) => {
    q.x = i * GAP; q.group.position.x = q.x; scene.add(q.group);
    for (const list of [q.seats, q.uses, q.portals, q.places]) for (const s of list) s.x += q.x;
    for (const s of q.places) places[s.name] = s;
  });
  places['Lobby door'] = { x: 0, z: 11.6, rot: Math.PI, hidden: true };
  // Same order as people meet them: rooms next to the lobby come first
  for (const [n, p] of Object.entries(places).filter(([n]) => !['Lobby', 'Stage', 'Quiet rooms'].includes(n))) { delete places[n]; places[n] = p; }
  places['Quiet door'] = { x: 12.8, z: 8, rot: -Math.PI / 2, hidden: true };
  let now = null;
  return {
    game: zones[0].game, board: zones[0].board, score: zones[1].score,
    update(dt, t, cam) {
      const q = zoneAt(cam.position.x);
      if (q !== now) { now = q; zones.forEach((o) => (o.group.visible = o === q)); scene.fog = q.fog; }
      q.update(dt, t, { position: cam.position.clone().setX(cam.position.x - q.x) });
    },
  };
}
