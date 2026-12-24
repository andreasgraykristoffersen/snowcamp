// Starts the server and lets fake people talk to it. Run: npm test
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const PORT = 3977, srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => srv.stdout.once('data', r));
const look = { body: '#ff0000', hands: null, shoes: '#00ff00', hatc: '#0000ff', hat: 1, face: null };
async function person(name, room = 'Test Room', l = look) {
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
  for (const p of ['/', '/js/main.js', '/js/world.js', '/js/avatar.js', '/js/extras.js', '/js/pose.js', '/js/model.js', '/vendor/addons/loaders/OBJLoader.js', '/vendor/addons/loaders/GLTFLoader.js', '/vendor/addons/loaders/FBXLoader.js', '/vendor/addons/libs/meshopt_decoder.module.js', '/js/maker.js', '/js/play.js', '/js/quiet.js', '/js/lobby.js', '/js/park.js', '/js/snow.js', '/js/kit.js', '/js/land.js', '/js/town.js', '/js/wild.js', '/js/dream.js', '/manifest.webmanifest', '/vendor/addons/geometries/RoundedBoxGeometry.js', '/js/voice.js', '/style.css', '/vendor/three/three.module.js', '/vendor/three/three.core.js', '/vendor/addons/utils/BufferGeometryUtils.js', '/vendor/font/gabarito-latin-wght-normal.woff2']) assert.equal(await get(p), 200, p);
  for (const p of ['/..%2fserver.js', '/%2e%2e%2fpackage.json', '/vendor/three/..%2f..%2f..%2fserver.js', '/server.js', '/vendor/']) assert.equal(await get(p), 404, p);

  const model = Buffer.concat([Buffer.from('LNG1'), Buffer.alloc(40, 7)]), post = (body, headers = {}) => fetch(`http://localhost:${PORT}/model`, { method: 'POST', body, headers });
  const { id: mid } = await (await post(model)).json(), back = await fetch(`http://localhost:${PORT}/model/${mid}`);
  assert.deepEqual(Buffer.from(await back.arrayBuffer()), model); assert.equal(back.headers.get('content-type'), 'application/octet-stream');
  assert.equal((await post('<script>alert(1)</script>')).status, 400); assert.equal((await post(model, { origin: 'https://elsewhere.example' })).status, 403); assert.equal(await get('/model/nope'), 404);
  assert.notEqual(await post(Buffer.alloc(5e6)).then((r) => r.status, () => 'cut off'), 200);

  const a = await person('Anna'), wa = await a.wait('welcome');
  const b = await person('Bo', 'test room', { body: 'red;}', hat: -1, face: 'javascript:alert(1)' }), wb = await b.wait('welcome');
  const far = await person('Far', 'elsewhere'); await far.wait('welcome');
  const j = await a.wait('join');
  assert.equal(wb.people[0].name, 'Anna'); assert.deepEqual(j.who.look, { body: '#5fb0e8', hands: null, shoes: '#1c1a20', hatc: '#f27257', hat: 0, face: null, model: null });

  a.send({ t: 'look', look: { ...look, model: { id: mid, size: 99, turn: 7, tip: 1, limbs: 1 } } }); assert.deepEqual((await b.wait('look')).look.model, { id: mid, size: 1.5, turn: 0, tip: 1, limbs: true });
  a.send({ t: 'look', look: { ...look, model: { id: '../x' } } }); assert.equal((await b.wait('look')).look.model, null);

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

  a.send({ t: 'foot', o: [400, 0.3, 0], v: [1, 2, 3] }); assert.deepEqual((await b.wait('foot')).v, [1, 2, 3]);
  a.send({ t: 'note', n: 99 }); a.send({ t: 'note', n: 7 }); assert.equal((await b.wait('note')).n, 7);
  a.send({ t: 'goal', side: 1 }); b.send({ t: 'goal', side: 1 }); assert.deepEqual((await b.wait('goal')).score, [0, 1]);
  await new Promise((r) => setTimeout(r, 100)); assert.ok(!b.got.some((m) => m.t === 'goal'), 'one goal counts once');

  const key = (at, v = 0) => [at, ...Array(19).fill(v)];
  for (const keys of [[], [key(0), [1, 2]], [key(0.5), key(0.2)], [key(0, 99)], [key(3)], Array(62).fill(key(0))]) a.send({ t: 'emote', length: 1, keys });
  a.send({ t: 'emote', emoji: '🐸', length: 1, loop: true, keys: [key(0), key(0.5, 0.3)] }); assert.equal((await b.wait('emote')).keys.length, 2);
  const plus = (at, n) => [...key(at), ...Array(n * 7).fill(0.5)], parts = [{ s: 7, to: 4, c: '#ff0000' }, { s: 99, to: -1, c: 'url(x)' }];
  a.send({ t: 'emote', length: 1, keys: [key(0)], parts }); // too few numbers for its parts, ignored
  a.send({ t: 'emote', length: 1, loop: true, keys: [plus(0, 2), plus(0.5, 2)], parts, paint: ['#00ff00', 'red', null] }); const dressed = await b.wait('emote');
  assert.equal(dressed.keys[0].length, 34); assert.deepEqual(dressed.parts[0], parts[0]); assert.equal(dressed.parts[1].c, null); assert.ok(dressed.parts[1].s >= 0 && dressed.parts[1].s < 10 && dressed.parts[1].to >= 0); assert.deepEqual(dressed.paint, ['#00ff00', null, null, null, null]);
  a.send({ t: 'move', p: [9000, 0, 0], r: 0, a: 0 }); a.send({ t: 'move', p: [6800, 0, 3], r: 0, a: 0 }); assert.deepEqual((await b.wait('move')).p, [6800, 0, 3], 'the farthest place is inside the limit');
  const late = await person('Late'); assert.equal((await late.wait('welcome')).people.find((p) => p.name === 'Anna').loop.keys.length, 2); late.ws.close(); await b.wait('leave'); await a.wait('leave');
  a.send({ t: 'finish', course: 'maze', time: 31.26 }); assert.equal((await b.wait('finish')).time, 31.3);

  a.send({ t: 'draw', pts: [0, 0, 10, 10], c: 1, w: 5 }); await b.wait('draw');
  const c = await person('Cy'); assert.equal((await c.wait('welcome')).strokes.length, 1);
  b.ws.close(); assert.equal((await a.wait('leave')).id, wb.id);
  assert.equal(far.got.length, 0, 'other lobbies hear nothing');
  console.log('All server checks passed.');
} catch (e) { console.error(e); process.exitCode = 1; } finally { srv.kill(); process.exit(); }
