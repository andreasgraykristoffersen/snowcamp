// Starts the server and lets fake campers talk to it. Run: npm test
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const PORT = 3977, srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => srv.stdout.once('data', r));
const look = { color: 2, hat: 1, face: null };
async function camper(name, room = 'Test Camp', l = look) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`), got = [];
  ws.on('message', (d) => got.push(JSON.parse(d)));
  await new Promise((r) => ws.once('open', r));
  const send = (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  const wait = async (t, ok = () => true) => {
    for (let i = 0; i < 100; i++) { const k = got.findIndex((m) => m.t === t && ok(m)); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); }
    throw new Error(`${name} never got "${t}"`);
  };
  send({ t: 'join', name, room, look: l });
  return { ws, got, send, wait };
}
try {
  const get = (p) => fetch(`http://localhost:${PORT}${p}`).then((r) => r.status);
  for (const p of ['/', '/js/main.js', '/js/world.js', '/js/avatar.js', '/js/voice.js', '/style.css', '/vendor/three/three.module.js', '/vendor/three/three.core.js', '/vendor/addons/utils/BufferGeometryUtils.js', '/vendor/font/national-park-latin-wght-normal.woff2']) assert.equal(await get(p), 200, p);
  for (const p of ['/..%2fserver.js', '/%2e%2e%2fpackage.json', '/vendor/three/..%2f..%2f..%2fserver.js', '/server.js', '/vendor/']) assert.equal(await get(p), 404, p);

  const a = await camper('Anna'), wa = await a.wait('welcome');
  const b = await camper('Bo', 'test camp', { color: 99, hat: -1, face: 'javascript:alert(1)' }), wb = await b.wait('welcome');
  const far = await camper('Far', 'elsewhere'); await far.wait('welcome');
  const j = await a.wait('join');
  assert.equal(wb.people[0].name, 'Anna'); assert.deepEqual(j.who.look, { color: 0, hat: 0, face: null });

  a.send({ t: 'chat', text: '  hi <b>there</b> ' }); assert.equal((await b.wait('chat')).text, 'hi <b>there</b>');
  for (const bad of ['nope', '[]', 'null', '{"t":"constructor"}', '{"t":"move","p":[1,2],"r":0}', '{"t":"move","p":[1e9,0,0],"r":0}', '{"t":"draw","pts":[1]}', '{"t":"emote","moves":["hack"]}', '{"t":"ball"}']) a.send(bad);
  a.send({ t: 'move', p: [1, 2, 3], r: 1, a: 1 }); assert.deepEqual((await b.wait('move')).p, [1, 2, 3]);
  a.send({ t: 'rtc', to: wb.id, side: 'talk', sdp: { x: 1 } }); assert.equal((await b.wait('rtc')).from, wa.id);

  // four in a row: Anna stacks column 0, Bo column 1
  for (let i = 0; i < 4; i++) {
    a.send({ t: 'game', act: 'drop', col: 0 }); await b.wait('game');
    if (i === 0) a.send({ t: 'game', act: 'drop', col: 3 }); // out of turn, ignored
    if (i < 3) { b.send({ t: 'game', act: 'drop', col: 1 }); await b.wait('game'); }
  }
  await a.wait('game', (m) => m.game.winner === 1 && m.game.line.length === 4 && !m.game.cells[3]);

  a.send({ t: 'draw', pts: [0, 0, 10, 10], c: 1, w: 5 }); await b.wait('draw');
  const c = await camper('Cy'); assert.equal((await c.wait('welcome')).strokes.length, 1);
  b.ws.close(); assert.equal((await a.wait('leave')).id, wb.id);
  assert.equal(far.got.length, 0, 'other camps hear nothing');
  console.log('All server checks passed.');
} catch (e) { console.error(e); process.exitCode = 1; } finally { srv.kill(); process.exit(); }
