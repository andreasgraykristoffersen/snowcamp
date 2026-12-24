// The Lounge server: serves the page and passes messages between people in the same lobby.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const MAX_PEOPLE = 16;
const MAX_POINTS = 80000; // drawing board memory per camp
const EMPTY_ROOM_MS = 10 * 60 * 1000;

// ---------- files ----------
const MOUNTS = [
  ['/vendor/three/', path.join(ROOT, 'node_modules/three/build')],
  ['/vendor/addons/', path.join(ROOT, 'node_modules/three/examples/jsm')],
  ['/vendor/font/', path.join(ROOT, 'node_modules/@fontsource-variable/gabarito/files')],
  ['/', path.join(ROOT, 'public')],
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

// ---------- 3D characters ----------
// Kept in memory only. When there are too many, the oldest go first.
const models = new Map(), MODEL_MAX = 4.1e6, MODELS_MAX = 100e6;
let modelBytes = 0, modelTokens = 20;
setInterval(() => (modelTokens = Math.min(20, modelTokens + 1)), 3000).unref();
function takeModel(req, res) {
  const no = (code) => { res.writeHead(code, { 'Content-Type': 'text/plain', Connection: 'close' }); res.end('Not accepted'); req.destroySoon?.(); };
  const from = req.headers.origin;
  if (from && URL.canParse(from) && new URL(from).host !== req.headers.host) return no(403);
  if (Number(req.headers['content-length']) > MODEL_MAX) return no(413);
  if (modelTokens < 1) return no(429);
  modelTokens--;
  const parts = []; let size = 0;
  req.on('error', () => {});
  req.on('data', (d) => { size += d.length; if (size > MODEL_MAX) { parts.length = 0; req.destroy(); } else parts.push(d); });
  req.on('end', () => {
    const body = Buffer.concat(parts);
    if (body.length < 16 || body.toString('latin1', 0, 4) !== 'LNG1') return no(400);
    const id = createHash('sha256').update(body).digest('hex').slice(0, 32);
    if (models.has(id)) modelBytes -= models.get(id).length;
    models.delete(id); models.set(id, body); modelBytes += body.length;
    for (const [old, b] of models) { if (modelBytes <= MODELS_MAX) break; models.delete(old); modelBytes -= b.length; }
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ id }));
  });
}

const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/health') return res.end('ok');
    if (url === '/model' && req.method === 'POST') return takeModel(req, res);
    if (url.startsWith('/model/')) {
      const body = models.get(url.slice(7));
      if (!body) throw new Error('no such model');
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (url === '/') url = '/index.html';
    const [prefix, dir] = MOUNTS.find(([p]) => url.startsWith(p));
    const file = path.join(dir, url.slice(prefix.length));
    const type = TYPES[path.extname(file)];
    if (!file.startsWith(dir + path.sep) || !type) throw new Error('not served');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': prefix === '/' ? 'no-cache' : 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
});

// ---------- checking what clients send ----------
const HATS = 10, INKS = 9, NOTES = 25, FAR = 8000;
const HEX = /^#[0-9a-f]{6}$/;
const MOVES = new Set(['armsup', 'leftarm', 'rightarm', 'armsout', 'leanleft', 'leanright', 'jump', 'duck', 'spin', 'clap', 'bow', 'kick', 'wavea', 'waveb']);
const FACE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

const text = (v, max) => [...String(v ?? '').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').trim()].slice(0, max).join('');
const int = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
const nums = (a, len, lim) => Array.isArray(a) && a.length === len && a.every((n) => Number.isFinite(n) && Math.abs(n) <= lim);
const roomKey = (v) => text(v, 32).toLowerCase() || 'lobby';
const cleanModel = (m) => (/^[0-9a-f]{32}$/.test(m?.id) ? { id: m.id, size: Math.min(1.5, Math.max(0.4, Number(m.size) || 1)), turn: int(m.turn, 4), tip: int(m.tip, 4), limbs: !!m.limbs } : null);
const cleanLook = (l) => ({
  body: HEX.test(l?.body) ? l.body : '#5fb0e8',
  hands: HEX.test(l?.hands) ? l.hands : null,
  shoes: HEX.test(l?.shoes) ? l.shoes : '#1c1a20',
  hatc: HEX.test(l?.hatc) ? l.hatc : '#f27257',
  hat: int(l?.hat, HATS),
  face: typeof l?.face === 'string' && l.face.length < 40000 && FACE.test(l.face) ? l.face : null,
  model: cleanModel(l?.model),
});

// ---------- four in a row ----------
const newGame = () => ({ cells: Array(42).fill(0), turn: 1, players: [null, null], winner: 0, line: [] });

function findWin(cells, i) {
  const who = cells[i], c0 = i % 7, r0 = (i / 7) | 0;
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const line = [i];
    for (const s of [1, -1]) {
      for (let c = c0 + dc * s, r = r0 + dr * s; c >= 0 && c < 7 && r >= 0 && r < 6 && cells[r * 7 + c] === who; c += dc * s, r += dr * s) line.push(r * 7 + c);
    }
    if (line.length >= 4) return line;
  }
  return null;
}

function dropPiece(g, id, col) {
  if (g.winner || !Number.isInteger(col) || col < 0 || col > 6) return false;
  const seat = g.turn - 1;
  if (!g.players[seat] && g.players[1 - seat] !== id) g.players[seat] = id; // take the free seat
  if (g.players[seat] !== id) return false;
  for (let r = 0; r < 6; r++) {
    const i = r * 7 + col;
    if (g.cells[i]) continue;
    g.cells[i] = g.turn;
    const line = findWin(g.cells, i);
    if (line) { g.winner = g.turn; g.line = line; }
    else if (g.cells.every(Boolean)) g.winner = 3;
    else g.turn = 3 - g.turn;
    return true;
  }
  return false;
}

// ---------- lobbies ----------
const rooms = new Map();
function getRoom(key) {
  let room = rooms.get(key);
  if (!room) rooms.set(key, (room = { key, people: new Map(), game: newGame(), strokes: [], points: 0, foot: null, score: [0, 0], goalAt: 0, timer: null }));
  clearTimeout(room.timer);
  return room;
}
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
function tell(room, msg, except) {
  const raw = JSON.stringify(msg);
  for (const p of room.people.values()) if (p.id !== except && p.ws.readyState === 1) p.ws.send(raw);
}
const publicInfo = (p) => ({ id: p.id, name: p.name, look: p.look, p: p.p, r: p.r, a: p.a, mic: p.mic, loop: p.loop });

const handlers = {
  move(me, room, m) {
    if (!nums(m.p, 3, FAR) || !Number.isFinite(m.r)) return;
    me.p = m.p; me.r = m.r; me.a = int(m.a, 5);
    if (me.a && me.a !== 2) me.loop = null; // walking ends a repeating emote
    tell(room, { t: 'move', id: me.id, p: me.p, r: me.r, a: me.a }, me.id);
  },
  chat(me, room, m) {
    const line = text(m.text, 300);
    if (line) tell(room, { t: 'chat', id: me.id, name: me.name, text: line });
  },
  look(me, room, m) {
    me.look = cleanLook(m.look);
    tell(room, { t: 'look', id: me.id, look: me.look }, me.id);
  },
  emote(me, room, m) {
    if (Array.isArray(m.keys)) { // made in the emote editor: each keyframe is a time, 19 numbers and 7 more for each extra part
      const parts = Array.isArray(m.parts) ? m.parts.slice(0, 20).map((p) => ({ s: int(p?.s, 10), to: int(p?.to, 6), c: HEX.test(p?.c) ? p.c : null })) : [], paint = Array.isArray(m.paint) ? [0, 1, 2, 3, 4].map((i) => (HEX.test(m.paint[i]) ? m.paint[i] : null)) : null;
      if (!(m.length >= 0.2 && m.length <= 20) || !m.keys.length || m.keys.length > 61 || !m.keys.every((k, i) => nums(k, 20 + parts.length * 7, 40) && k[0] >= (i ? m.keys[i - 1][0] : 0) && k[0] <= m.length)) return;
      const out = { t: 'emote', id: me.id, emoji: text(m.emoji, 4), length: m.length, loop: !!m.loop, keys: m.keys, parts, paint };
      me.loop = out.loop ? out : null;
      return tell(room, out, me.id);
    }
    const moves = Array.isArray(m.moves) ? m.moves.slice(0, 8).filter((x) => MOVES.has(x)) : [];
    if (!moves.length) return;
    const speed = Math.min(3, Math.max(0.5, Number(m.speed) || 1));
    tell(room, { t: 'emote', id: me.id, emoji: text(m.emoji, 4), moves, speed }, me.id);
  },
  ball(me, room, m) {
    if (nums(m.o, 3, FAR) && nums(m.v, 3, 40)) tell(room, { t: 'ball', id: me.id, o: m.o, v: m.v }, me.id);
  },
  foot(me, room, m) { // the football: everyone works out the same path from the last kick
    if (!nums(m.o, 3, FAR) || !nums(m.v, 3, 30)) return;
    room.foot = { o: m.o, v: m.v, at: Date.now() };
    tell(room, { t: 'foot', id: me.id, o: m.o, v: m.v, age: 0 }, me.id);
  },
  goal(me, room, m) {
    if (Date.now() - room.goalAt < 3000 || !room.foot) return;
    room.goalAt = Date.now(); room.foot = null;
    room.score[m.side ? 1 : 0]++;
    tell(room, { t: 'goal', name: me.name, side: m.side ? 1 : 0, score: room.score });
  },
  finish(me, room, m) {
    if ((m.course === 'maze' || m.course === 'course') && m.time > 1 && m.time < 7200) tell(room, { t: 'finish', name: me.name, course: m.course, time: Math.round(m.time * 10) / 10 });
  },
  note(me, room, m) {
    if (Number.isInteger(m.n) && m.n >= 0 && m.n < NOTES) tell(room, { t: 'note', id: me.id, n: m.n }, me.id);
  },
  game(me, room, m) {
    if (m.act === 'new') room.game = newGame();
    else if (!dropPiece(room.game, me.id, m.col)) return;
    tell(room, { t: 'game', game: room.game });
  },
  draw(me, room, m) {
    const pts = m.pts;
    if (!Array.isArray(pts) || pts.length < 4 || pts.length > 400 || pts.length % 2 || !nums(pts, pts.length, 2000)) return;
    const s = { pts, c: int(m.c, INKS), w: Math.min(60, Math.max(1, Number(m.w) || 4)) };
    room.strokes.push(s);
    room.points += pts.length;
    while (room.points > MAX_POINTS) room.points -= room.strokes.shift().pts.length;
    tell(room, { t: 'draw', ...s }, me.id);
  },
  clear(me, room) {
    room.strokes = []; room.points = 0;
    tell(room, { t: 'clear', name: me.name });
  },
  mic(me, room, m) {
    me.mic = !!m.on;
    tell(room, { t: 'mic', id: me.id, on: me.mic }, me.id);
  },
  rtc(me, room, m) { // voice setup: passed straight to one person
    const to = room.people.get(m.to);
    if (to && (m.side === 'talk' || m.side === 'hear')) send(to.ws, { t: 'rtc', from: me.id, side: m.side, sdp: m.sdp, ice: m.ice });
  },
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 160 * 1024 });
wss.on('connection', (ws) => {
  let me = null, room = null, budget = 120, last = Date.now();
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    const now = Date.now();
    budget = Math.min(120, budget + (now - last) * 0.06); // about 60 messages a second
    last = now;
    if (budget < 1) return;
    budget--;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (!me) {
      if (m.t !== 'join') return;
      const key = roomKey(m.room);
      if ((rooms.get(key)?.people.size ?? 0) >= MAX_PEOPLE) { send(ws, { t: 'full', max: MAX_PEOPLE }); return ws.close(); }
      room = getRoom(key);
      me = { ws, id: randomBytes(5).toString('hex'), name: text(m.name, 20) || 'Guest', look: cleanLook(m.look), p: [1.5, 0, 5.6], r: Math.PI, a: 0, mic: false, loop: null };
      send(ws, { t: 'welcome', id: me.id, room: key, people: [...room.people.values()].map(publicInfo), game: room.game, strokes: room.strokes, score: room.score, foot: room.foot && { o: room.foot.o, v: room.foot.v, age: (Date.now() - room.foot.at) / 1000 } });
      room.people.set(me.id, me);
      tell(room, { t: 'join', who: publicInfo(me) }, me.id);
      return;
    }
    if (Object.hasOwn(handlers, m.t)) handlers[m.t](me, room, m);
  });
  ws.on('close', () => {
    if (!me) return;
    room.people.delete(me.id);
    tell(room, { t: 'leave', id: me.id });
    const seat = room.game.players.indexOf(me.id);
    if (seat >= 0) { room.game.players[seat] = null; tell(room, { t: 'game', game: room.game }); }
    if (!room.people.size) room.timer = setTimeout(() => rooms.delete(room.key), EMPTY_ROOM_MS).unref();
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 25000).unref();

server.listen(PORT, () => console.log(`The Lounge is open: http://localhost:${PORT}`));
