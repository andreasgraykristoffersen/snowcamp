import * as THREE from 'three';
import { buildWorld, groundY, slope, onIce, collide, inCabin, SEATS, TABLE, BOARD } from './world.js';
import { Avatar, COLORS, HATS, MOVES, STATE } from './avatar.js';
import { Voice, Sfx } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const css = (hex) => '#' + hex.toString(16).padStart(6, '0');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('snowcamp.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('snowcamp.' + k, JSON.stringify(v)); } catch { /* private window */ } },
};
const ICONS = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>',
  emote: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.500 4.500 0 0 0 8 0M9 9v.5M15 9v.5"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
document.querySelectorAll('i[data-i]').forEach((i) => (i.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[i.dataset.i]}</svg>`));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200); }

// ---------- scene ----------
const view = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
const paper = el('canvas', { width: 1200, height: 720 });
const world = buildWorld(scene, paper);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- me and the others ----------
const look = { color: Math.floor(Math.random() * COLORS.length), hat: 1, face: null, ...store.get('look', {}) };
if (!COLORS[look.color]) look.color = 0;
const SPAWN = { x: 2.2, z: 8 };
const me = { id: null, name: '', look, avatar: new Avatar({ ...look }), pos: new THREE.Vector3(SPAWN.x, groundY(SPAWN.x, SPAWN.z), SPAWN.z), vel: new THREE.Vector3(), rot: 0.15, state: STATE.idle, seat: null, grounded: true, cool: 0 };
me.avatar.group.position.copy(me.pos); me.avatar.group.rotation.y = me.rot;
scene.add(me.avatar.group);
const others = new Map();
let inside = false;

function makeTag(name) {
  const tag = el('div', { className: 'tag' }, el('span', { textContent: name }));
  $('tags').append(tag);
  return tag;
}
function bubble(p, text, big) {
  if (!p.tag) return;
  p.bubble?.remove(); clearTimeout(p.bubbleTimer);
  p.bubble = el('p', { textContent: text, className: big ? 'big' : '' });
  p.tag.prepend(p.bubble);
  p.bubbleTimer = setTimeout(() => { p.bubble?.remove(); p.bubble = null; }, big ? 2600 : 4500 + text.length * 45);
}
function addPerson(d) {
  const p = { ...d, avatar: new Avatar(d.look), pos: new THREE.Vector3(...d.p), goal: new THREE.Vector3(...d.p), rot: d.r, state: d.a, speed: 0, tag: makeTag(d.name) };
  p.avatar.group.position.copy(p.pos); p.avatar.group.rotation.y = p.rot;
  scene.add(p.avatar.group);
  others.set(p.id, p);
}
function removePerson(id) {
  const p = others.get(id);
  if (!p) return;
  clearTimeout(p.bubbleTimer); p.avatar.dispose(); p.tag.remove(); others.delete(id); voice.forget(id);
}
const everyone = () => [me, ...others.values()];
const nameOf = (id) => (id === me.id ? 'You' : others.get(id)?.name);

// ---------- connection ----------
let ws = null, retry = 0, wanted = false, campName = '';
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const voice = new Voice(send), sfx = new Sfx(voice);

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const mine = ws;
  ws.onopen = () => send({ t: 'join', name: me.name, room: campName, look });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  ws.onclose = () => {
    if (mine !== ws || !wanted) return;
    if (inside) toast('Lost the connection. Trying again…');
    else $('gate-error').textContent = 'No answer yet. Still trying…';
    setTimeout(connect, Math.min(8000, 800 * 2 ** retry++));
  };
}
const on = {
  welcome(m) {
    retry = 0; me.id = m.id; campName = m.room;
    voice.forgetAll();
    [...others.keys()].forEach(removePerson);
    m.people.forEach(addPerson);
    setGame(m.game); wipePaper(); m.strokes.forEach(stroke); world.board.changed();
    if (!inside) enterCamp(); else toast('You are back in camp.');
    if (voice.on) { send({ t: 'mic', on: true }); others.forEach((_, id) => voice.callTo(id)); }
    lastSent = ''; showPeople();
  },
  full(m) { wanted = false; $('enter').disabled = false; $('gate-error').textContent = `This camp is full (${m.max} people). Pick another camp name.`; },
  join({ who }) { addPerson(who); showPeople(); note(`${who.name} came to camp.`); voice.callTo(who.id); },
  leave({ id }) { const n = nameOf(id); removePerson(id); showPeople(); if (n) note(`${n} left.`); },
  move(m) { const p = others.get(m.id); if (p) { p.goal.set(...m.p); p.goalRot = m.r; if (p.state !== m.a && m.a) p.avatar.stop(); p.state = m.a; } },
  look(m) { const p = others.get(m.id); if (p) { p.look = m.look; p.avatar.setLook(m.look); showPeople(); } },
  chat(m) {
    if (voice.muted.has(m.id)) return;
    const p = m.id === me.id ? me : others.get(m.id);
    if (p) bubble(p, m.text);
    addLine(el('div', {}, el('b', { textContent: m.name }), m.text), m.id !== me.id);
    if (m.id !== me.id) sfx.pop();
  },
  emote(m) { const p = others.get(m.id); if (p) { p.avatar.play(m); if (m.emoji) bubble(p, m.emoji, true); } },
  ball(m) { const p = others.get(m.id); if (p) { p.avatar.throwBall(); spawnBall(m.id, m.o, m.v); } },
  game(m) { setGame(m.game); },
  draw(m) { stroke(m); world.board.changed(); },
  clear(m) { wipePaper(); world.board.changed(); note(`${m.name} cleared the drawing board.`); },
  mic(m) { const p = others.get(m.id); if (p) { p.mic = m.on; if (!m.on) voice.drop(m.id); showPeople(); } },
  rtc(m) { voice.signal(m); },
};

// ---------- join panel ----------
const params = new URLSearchParams(location.search);
$('name').value = store.get('name', '');
$('room').value = params.get('camp') || 'camp';
const tabs = [['tab-join', 'pane-join'], ['tab-look', 'pane-look']];
function pickTab(i, focus) { tabs.forEach(([t, p], k) => { $(t).ariaSelected = String(i === k); $(t).tabIndex = i === k ? 0 : -1; $(p).hidden = i !== k; }); if (focus) $(tabs[i][0]).focus(); }
tabs.forEach(([t], i) => { $(t).onclick = () => pickTab(i); $(t).onkeydown = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') pickTab(1 - i, true); }; });

const press = (box, i) => [...box.children].forEach((b, k) => (b.ariaPressed = String(k === i)));
function lookChanged() {
  press($('colors'), look.color); press($('hats'), look.hat);
  me.avatar.setLook({ ...look }); store.set('look', look);
}
COLORS.forEach(([name, c], i) => { const b = el('button', { type: 'button', ariaLabel: name, title: name, onclick() { look.color = i; lookChanged(); } }); b.style.setProperty('--c', css(c)); $('colors').append(b); });
HATS.forEach((name, i) => $('hats').append(el('button', { type: 'button', textContent: name, onclick() { look.hat = i; lookChanged(); } })));
lookChanged();

// Face picture: pan and zoom, then shrink to a small square
const face = { img: null, x: 0, y: 0 };
function drawFace(save) {
  if (!face.img) return;
  const { width: w, height: h } = face.img, s = (160 / Math.min(w, h)) * $('face-zoom').value;
  const mx = Math.max(0, (w * s - 160) / 2), my = Math.max(0, (h * s - 160) / 2);
  face.x = Math.max(-mx, Math.min(mx, face.x)); face.y = Math.max(-my, Math.min(my, face.y));
  const x = $('face-canvas').getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 160, 160);
  x.drawImage(face.img, 80 - (w * s) / 2 + face.x, 80 - (h * s) / 2 + face.y, w * s, h * s);
  if (save) { look.face = $('face-canvas').toDataURL('image/jpeg', 0.8); lookChanged(); }
}
function faceShown(is) { $('face-drop').hidden = !is; $('face-edit').hidden = !face.img; }
faceShown(!!look.face);
$('face-pick').onclick = () => $('face-file').click();
$('face-file').onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try { face.img = await createImageBitmap(file); face.x = face.y = 0; $('face-zoom').value = 1; faceShown(true); drawFace(true); $('gate-error').textContent = ''; }
  catch { $('gate-error').textContent = 'That picture could not be opened. Try a JPG or PNG.'; }
};
$('face-drop').onclick = () => { face.img = null; look.face = null; faceShown(false); lookChanged(); };
$('face-zoom').oninput = () => drawFace(); $('face-zoom').onchange = () => drawFace(true);
$('face-canvas').onpointerdown = (e) => e.target.setPointerCapture(e.pointerId);
$('face-canvas').onpointermove = (e) => { if (e.buttons) { face.x += e.movementX * 1.5; face.y += e.movementY * 1.5; drawFace(); } };
$('face-canvas').onpointerup = () => drawFace(true);
$('face-canvas').onkeydown = (e) => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key]; if (d) { e.preventDefault(); face.x += d[0]; face.y += d[1]; drawFace(true); } };

function showSaved() {
  const list = store.get('camps', []);
  $('saved').hidden = !list.length;
  $('saved').querySelector('ul').replaceChildren(...list.map((n) => el('li', {},
    el('button', { type: 'button', textContent: n, onclick() { $('room').value = n; $('name').value.trim() ? $('gate').requestSubmit() : $('name').focus(); } }),
    el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${n}`, onclick() { store.set('camps', list.filter((x) => x !== n)); showSaved(); } }))));
}
showSaved();
for (const id of ['name', 'room']) $(id).oninvalid = () => pickTab(0);
$('gate').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), room = $('room').value.trim();
  if (!name || !room) { pickTab(0); $('gate-error').textContent = name ? 'Type a camp name.' : 'Type your name first.'; return; }
  me.name = name; campName = room; store.set('name', name);
  $('gate-error').textContent = ''; $('enter').disabled = true; $('enter').textContent = 'Walking there…';
  voice.unlock(); wanted = true; retry = 0; connect();
};
function enterCamp() {
  inside = true;
  document.body.classList.remove('outside');
  $('gate').hidden = true; $('hud').hidden = false;
  document.activeElement?.blur();
  history.replaceState(null, '', '?camp=' + encodeURIComponent(campName));
  document.title = `${campName} · Snowcamp`; $('camp-name').textContent = campName;
  showSaveState();
  me.tag = makeTag(me.name);
  // spread people out a little so nobody lands inside somebody else
  const a = Math.random() * 1.6 - 0.8;
  me.pos.set(Math.sin(a) * 8.6, 0, Math.cos(a) * 8.6); me.pos.y = groundY(me.pos.x, me.pos.z);
  me.rot = a + Math.PI; cam.yaw = a; cam.pitch = 0.2;
  setChat(innerWidth > 800);
  if (!store.get('seenHelp', false) && matchMedia('(pointer: fine)').matches) { setHelp(true); setTimeout(() => setHelp(false), 14000); store.set('seenHelp', true); }
}

// ---------- chat ----------
let unread = 0;
function setChat(open) {
  $('chat').hidden = !open; $('chat-btn').ariaExpanded = String(open);
  if (open) { unread = 0; $('unread').hidden = true; $('log').scrollTop = 1e9; }
}
function addLine(node, counts) {
  const log = $('log'), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  log.append(node);
  while (log.children.length > 200) log.firstChild.remove();
  if (stick) log.scrollTop = 1e9;
  if (counts && $('chat').hidden) { $('unread').textContent = ++unread; $('unread').hidden = false; }
}
const note = (t) => addLine(el('div', { className: 'note', textContent: t }));
function showPeople() {
  $('people').replaceChildren(...everyone().map((p) => {
    const li = el('li', {}, el('span', { textContent: p.name }));
    li.style.setProperty('--c', css(COLORS[p.look.color][1]));
    if (p === me ? voice.on : p.mic) li.append(el('em', { textContent: 'Mic on' }));
    if (p === me) li.append(el('em', { textContent: 'You' }));
    else {
      const m = voice.muted.has(p.id);
      li.append(el('button', { textContent: m ? 'Unmute' : 'Mute', ariaLabel: `${m ? 'Unmute' : 'Mute'} ${p.name}`, onclick() { m ? voice.muted.delete(p.id) : voice.muted.add(p.id); showPeople(); } }));
    }
    return li;
  }));
}
$('chat-btn').onclick = () => setChat($('chat').hidden);
$('chat-close').onclick = () => { setChat(false); $('chat-btn').focus(); };
$('say').onsubmit = (e) => {
  e.preventDefault();
  const text = $('msg').value.trim();
  if (!text) return $('msg').blur();
  if (ws?.readyState !== 1) return toast('Not connected yet. Your message is still in the box.');
  send({ t: 'chat', text }); $('msg').value = ''; $('msg').blur(); // back to walking
};
$('msg').onkeydown = (e) => { if (e.key === 'Escape') $('msg').blur(); };
const showSaveState = () => { $('save').textContent = store.get('camps', []).includes(campName) ? 'Saved' : 'Save'; };
$('save').onclick = () => { const l = store.get('camps', []); store.set('camps', l.includes(campName) ? l.filter((x) => x !== campName) : [...l, campName]); showSaveState(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied. Send it to your friends.'); } catch { prompt('Copy this link:', location.href); } };

// ---------- buttons ----------
$('mic').onclick = async () => {
  if (voice.on) voice.stop();
  else {
    if (!navigator.mediaDevices) return toast('The mic needs a secure https link.');
    $('mic').disabled = true;
    try { await voice.start(() => [...others.keys()]); }
    catch (e) { toast(e.name === 'NotFoundError' ? 'No microphone found.' : 'The browser blocked the mic. Allow it in the address bar.'); }
    $('mic').disabled = false;
  }
  $('mic').ariaPressed = String(voice.on); $('mic').querySelector('span').textContent = voice.on ? 'Mic is on' : 'Mic is off';
  send({ t: 'mic', on: voice.on }); showPeople();
};
$('sound').onclick = () => { sfx.on = !sfx.on; voice.volume = sfx.on ? 1 : 0; $('sound').ariaPressed = String(sfx.on); $('sound').querySelector('span').textContent = sfx.on ? 'Sound is on' : 'Sound is off'; };
function setHelp(o) { $('help').hidden = !o; $('help-btn').ariaExpanded = String(o); }
$('help-btn').onclick = () => setHelp($('help').hidden);
$('full-btn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not available here.')));
document.onfullscreenchange = () => ($('full-btn').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen');
$('lock-btn').onclick = async () => { try { await view.requestPointerLock(); } catch { toast('Mouse look is not available here.'); } };
document.onpointerlockchange = () => { const l = document.pointerLockElement === view; $('lock-btn').ariaPressed = String(l); $('aim').hidden = !l; if (l) toast('Press Esc to get the mouse back.'); };
document.querySelectorAll('dialog').forEach((d) => { d.querySelector('.shut').onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }; });
function openDialog(id) { document.exitPointerLock?.(); keys.clear(); $(id).showModal(); }

// ---------- emotes ----------
const BASIC = [
  { name: 'Wave', emoji: '👋', moves: ['wavea', 'waveb', 'wavea', 'waveb', 'wavea'], speed: 1.8 },
  { name: 'Dance', emoji: '🕺', moves: ['leanleft', 'leanright', 'armsup', 'duck', 'leanleft', 'leanright', 'spin', 'jump'], speed: 1.3 },
  { name: 'Cheer', emoji: '🎉', moves: ['armsup', 'jump', 'jump', 'armsup'], speed: 1.2 },
  { name: 'Clap', emoji: '👏', moves: ['clap', 'clap', 'clap', 'clap'], speed: 1.2 },
  { name: 'Bow', emoji: '🙇', moves: ['bow', 'bow'], speed: 0.9 },
];
let custom = store.get('emotes', []), editing = -1, picked = [];
const allEmotes = () => [...BASIC, ...custom];
function doEmote(e) {
  if (!e) return;
  me.avatar.play(e); bubble(me, e.emoji || '✨', true);
  send({ t: 'emote', emoji: e.emoji || '✨', moves: e.moves, speed: e.speed });
}
function setEmotes(o) { $('emotes').hidden = !o; $('emote-btn').ariaExpanded = String(o); }
function showEmotes() {
  $('emotes').replaceChildren(...allEmotes().map((e, i) => el('button', { onclick() { doEmote(e); setEmotes(false); } }, `${e.emoji || '✨'} ${e.name}`, ...(i < 9 ? [el('small', { textContent: i + 1 })] : []))),
    ...custom.map((e, i) => el('button', { textContent: `Edit ${e.name}`, onclick() { openMaker(i); } })),
    el('button', { textContent: 'Make an emote', onclick() { openMaker(-1); } }));
}
showEmotes();
$('emote-btn').onclick = () => setEmotes($('emotes').hidden);
function showPicked() {
  $('m-list').replaceChildren(...picked.map((k, i) => el('li', {}, el('button', { type: 'button', textContent: MOVES[k][0], ariaLabel: `Remove ${MOVES[k][0]}`, onclick() { picked.splice(i, 1); showPicked(); } }))));
  for (const b of $('m-moves').children) b.disabled = picked.length >= 8;
}
Object.entries(MOVES).forEach(([k, [name]]) => $('m-moves').append(el('button', { type: 'button', textContent: name, onclick() { picked.push(k); $('m-error').textContent = ''; showPicked(); } })));
function openMaker(i) {
  const e = custom[i] || { name: '', emoji: '', moves: [], speed: 1 };
  editing = i; picked = [...e.moves]; $('m-name').value = e.name; $('m-emoji').value = e.emoji; $('m-speed').value = e.speed;
  $('m-delete').hidden = i < 0; $('maker-h').textContent = i < 0 ? 'Make an emote' : 'Change emote'; $('m-error').textContent = '';
  setEmotes(false); showPicked(); openDialog('maker');
}
const saveCustom = () => { store.set('emotes', custom); showEmotes(); $('maker').close(); };
$('m-try').onclick = () => (picked.length ? me.avatar.play({ moves: picked, speed: +$('m-speed').value }) : ($('m-error').textContent = 'Pick at least one move.'));
$('m-delete').onclick = () => { custom.splice(editing, 1); saveCustom(); };
$('maker-form').onsubmit = (ev) => {
  ev.preventDefault();
  if (!picked.length) return ($('m-error').textContent = 'Pick at least one move.');
  const e = { name: $('m-name').value.trim() || 'Emote', emoji: [...$('m-emoji').value.trim()].slice(0, 4).join(''), moves: [...picked], speed: +$('m-speed').value };
  editing < 0 ? custom.push(e) : (custom[editing] = e);
  saveCustom();
};

// ---------- four in a row ----------
const columns = Array.from({ length: 7 }, (_, c) => { const b = el('button', { ariaLabel: `Drop in column ${c + 1}`, onclick() { send({ t: 'game', act: 'drop', col: c }); } }, ...Array.from({ length: 6 }, () => el('i'))); $('grid').append(b); return b; });
$('game-new').onclick = () => send({ t: 'game', act: 'new' });
function setGame(g) {
  world.game.show(g.cells);
  const [a, b] = g.players, mine = g.players.indexOf(me.id) + 1, name = (s) => nameOf(g.players[s - 1]) ?? (s === 1 ? 'Red' : 'Yellow'), color = ['', 'red', 'yellow'][g.turn];
  const free = !g.players[g.turn - 1], canPlay = !g.winner && (mine === g.turn || (free && !mine));
  columns.forEach((btn, c) => {
    [...btn.children].forEach((i, r) => { const k = r * 7 + c, v = g.cells[k]; i.className = (v ? 'p' + v : '') + (g.line.includes(k) ? ' win' : ''); });
    btn.disabled = !canPlay || g.cells[35 + c] > 0;
  });
  $('game-status').textContent = g.winner === 3 ? 'The board is full. Nobody won.'
    : g.winner ? (g.winner === mine ? 'You won!' : `${name(g.winner)} won.`)
    : mine === g.turn ? `Your turn. You are ${color}.`
    : free ? (mine ? 'Waiting for someone else to play.' : `Drop a piece to play as ${color}.`)
    : `${name(g.turn)} is thinking.${a && b && !mine ? ' You are watching.' : ''}`;
}

// ---------- drawing board ----------
const INKS = [['Black', '#1d2338'], ['Red', '#e0402a'], ['Orange', '#f2922a'], ['Yellow', '#f8ce3c'], ['Green', '#2f9960'], ['Light blue', '#4fb0ea'], ['Blue', '#2c55cf'], ['Purple', '#8450cc'], ['White (rubber)', '#ffffff']];
const pen = paper.getContext('2d');
let ink = 0, line = null, sentAt = 0;
pen.lineCap = pen.lineJoin = 'round';
$('paper').append(paper);
function wipePaper() { pen.fillStyle = '#fff'; pen.fillRect(0, 0, 1200, 720); }
wipePaper();
function stroke({ pts, c, w }) {
  pen.strokeStyle = INKS[c][1]; pen.lineWidth = w; pen.beginPath(); pen.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) pen.lineTo(pts[i], pts[i + 1]);
  pen.stroke();
}
INKS.forEach(([name, c], i) => { const b = el('button', { type: 'button', ariaLabel: name, title: name, onclick() { ink = i; press($('inks'), i); } }); b.style.setProperty('--c', c); $('inks').append(b); });
press($('inks'), 0);
const paperAt = (e) => {
  const r = paper.getBoundingClientRect(), s = Math.min(r.width / 1200, r.height / 720); // object-fit: contain
  return [Math.round((e.clientX - r.left - (r.width - 1200 * s) / 2) / s), Math.round((e.clientY - r.top - (r.height - 720 * s) / 2) / s)].map((v) => Math.max(-100, Math.min(1300, v)));
};
function flushLine() {
  if (line?.length >= 4) { send({ t: 'draw', pts: line, c: ink, w: +$('ink-size').value }); line = line.slice(-2); sentAt = performance.now(); }
}
function extend(p) { stroke({ pts: [...line.slice(-2), ...p], c: ink, w: +$('ink-size').value }); line.push(...p); world.board.changed(); }
paper.onpointerdown = (e) => { if (e.button) return; paper.setPointerCapture(e.pointerId); const p = paperAt(e); line = [...p]; extend([p[0] + 1, p[1]]); };
paper.onpointermove = (e) => {
  if (!line) return;
  for (const c of e.getCoalescedEvents?.() ?? [e]) { const p = paperAt(c); if (Math.hypot(p[0] - line.at(-2), p[1] - line.at(-1)) > 2) extend(p); if (line.length >= 380) flushLine(); }
  if (performance.now() - sentAt > 60) flushLine();
};
paper.onpointerup = paper.onpointercancel = () => { flushLine(); line = null; };
$('wipe').onclick = () => send({ t: 'clear' });

// ---------- controls ----------
const keys = new Set(), stick = { x: 0, y: 0 }, cam = { yaw: 0, pitch: 0.2, dist: 6, at: new THREE.Vector3(), shake: 0 };
const typing = () => document.querySelector('dialog[open]') || document.activeElement?.matches('input');
addEventListener('keydown', (e) => {
  if (!inside || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = document.activeElement?.matches('button');
  if (e.code === 'Enter' && !onButton) { e.preventDefault(); document.exitPointerLock?.(); setChat(true); $('msg').focus(); return; }
  if (e.code === 'Space' && onButton) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.code === 'Escape') { setEmotes(false); setHelp(false); }
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyE') useNearest();
  if (e.code === 'KeyF') throwBall();
  if (/^Digit[1-9]$/.test(e.code)) doEmote(allEmotes()[e.code.at(-1) - 1]);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function turn(dx, dy) { cam.yaw -= dx * 0.0052; cam.pitch = Math.max(-0.35, Math.min(1.25, cam.pitch + dy * 0.004)); }
let drag = null;
view.onpointerdown = (e) => {
  if (!inside) return;
  document.activeElement?.blur(); setEmotes(false); voice.unlock();
  if (document.pointerLockElement === view) { if (!e.button) throwBall(); return; }
  if (drag) return;
  view.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now(), button: e.button };
};
view.onpointermove = (e) => {
  if (document.pointerLockElement === view) return turn(e.movementX * 0.55, e.movementY * 0.55);
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 5) turn(dx, dy);
};
view.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  if (drag.moved <= 5 && performance.now() - drag.at < 350 && !drag.button && e.pointerType === 'mouse') throwBall(e.clientX, e.clientY);
  drag = null;
};
view.onpointercancel = () => (drag = null);
view.oncontextmenu = (e) => e.preventDefault();
view.addEventListener('wheel', (e) => { cam.dist = Math.max(2.4, Math.min(13, cam.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: true });

const knob = $('stick').firstElementChild;
$('stick').onpointerdown = $('stick').onpointermove = (e) => {
  if (e.type === 'pointerdown') { $('stick').setPointerCapture(e.pointerId); voice.unlock(); } else if (!$('stick').hasPointerCapture(e.pointerId)) return;
  const r = $('stick').getBoundingClientRect(); let x = (e.clientX - r.left - 62) / 46, y = (e.clientY - r.top - 62) / 46; const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  stick.x = x; stick.y = y; knob.style.translate = `${x * 38}px ${y * 38}px`;
};
$('stick').onpointerup = $('stick').onpointercancel = () => { stick.x = stick.y = 0; knob.style.translate = ''; };
for (const [id, code] of [['p-jump', 'Space'], ['p-slide', 'KeyC']]) { $(id).onpointerdown = () => keys.add(code); $(id).onpointerup = $(id).onpointercancel = $(id).onpointerleave = () => keys.delete(code); }
$('p-throw').onpointerdown = () => throwBall();

// ---------- things to use ----------
let near = null;
const flat = (p) => Math.hypot(me.pos.x - p.x, me.pos.z - p.z);
function findNear() {
  if (me.seat) return { label: 'Stand up', act: standUp };
  if (flat(TABLE) < 2.9) return { label: 'Play four in a row', act: () => openDialog('game') };
  if (flat(BOARD) < 3.2) return { label: 'Draw on the board', act: () => openDialog('draw') };
  const taken = (s) => [...others.values()].some((o) => o.state === STATE.sit && Math.hypot(o.goal.x - s.x, o.goal.z - s.z) < 0.4);
  const seat = SEATS.filter((s) => flat(s) < 1.7 && !taken(s)).sort((a, b) => flat(a) - flat(b))[0];
  return seat && { label: 'Sit down', act: () => { me.seat = seat; me.vel.set(0, 0, 0); } };
}
function standUp() {
  const s = me.seat; if (!s) return;
  me.seat = null; me.pos.set(s.x + Math.sin(s.r) * 0.85, 0, s.z + Math.cos(s.r) * 0.85); me.pos.y = groundY(me.pos.x, me.pos.z);
}
const useNearest = () => near?.act();
$('use').onclick = () => { useNearest(); $('use').blur(); };
let useLabel = '';
function showNear() {
  near = inside ? findNear() : null;
  if ((near?.label ?? '') === useLabel) return;
  useLabel = near?.label ?? ''; $('use').hidden = !near;
  if (near) $('use').replaceChildren(el('kbd', { textContent: 'E' }), near.label);
}

// ---------- snowballs ----------
const balls = [], bits = [], ballGeo = new THREE.SphereGeometry(0.13, 10, 8), bitGeo = new THREE.IcosahedronGeometry(0.06, 0), snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
const ray = new THREE.Raycaster();
function throwBall(px, py) {
  if (!inside || me.cool > 0 || me.state === STATE.slide) return;
  me.cool = 0.38;
  // Aim at what is under the pointer, or the middle of the screen
  ray.setFromCamera(new THREE.Vector2(px === undefined ? 0 : (px / innerWidth) * 2 - 1, py === undefined ? 0 : 1 - (py / innerHeight) * 2), camera);
  const o = me.pos.clone(); o.y += 1.35;
  const d = ray.ray.direction, start = cam.dist + 0.5, goal = ray.ray.at(26, new THREE.Vector3());
  for (let t = start; t < 26; t += 0.25) {
    const p = ray.ray.at(t, new THREE.Vector3());
    if (p.y < groundY(p.x, p.z) || [...others.values()].some((q) => Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < 0.6 && p.y > q.pos.y && p.y < q.pos.y + 1.9)) { goal.copy(p); break; }
  }
  const to = goal.sub(o), far = Math.max(0.5, Math.hypot(to.x, to.z)), time = Math.min(1.5, far / 18);
  const v = new THREE.Vector3(to.x / time, to.y / time + 6 * time, to.z / time).clampLength(0, 30);
  if (!Number.isFinite(d.x)) return;
  if (!me.seat) me.rot = Math.atan2(v.x, v.z);
  o.x += Math.sin(me.rot) * 0.4; o.z += Math.cos(me.rot) * 0.4;
  const r2 = (a) => a.toArray().map((n) => +n.toFixed(2));
  me.avatar.stop(); me.avatar.throwBall(); sfx.throw();
  spawnBall(me.id, r2(o), r2(v)); send({ t: 'ball', o: r2(o), v: r2(v) });
}
function spawnBall(owner, o, v) {
  const m = new THREE.Mesh(ballGeo, snowMat); m.castShadow = true; m.position.set(...o); scene.add(m);
  balls.push({ m, v: new THREE.Vector3(...v), owner, age: 0 });
}
function splat(p, n = 11) {
  sfx.splat(p.distanceTo(me.pos));
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(bitGeo, snowMat); m.position.copy(p); scene.add(m);
    bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 4.5, Math.random() * 3.5, (Math.random() - 0.5) * 4.5), life: 0.7 });
  }
}
function stepBalls(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i], p = b.m.position; let done = (b.age += dt) > 5;
    for (let k = 0; k < n && !done; k++) {
      b.v.y -= 12 * h; p.addScaledVector(b.v, h);
      const hit = everyone().find((q) => q.id !== b.owner && Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < 0.58 && p.y > q.pos.y && p.y < q.pos.y + 1.95);
      if (hit === me) {
        if (!me.seat) { me.vel.x += b.v.x * 0.28; me.vel.z += b.v.z * 0.28; }
        cam.shake = calm.matches ? 0 : 0.28; toast(`${nameOf(b.owner) ?? 'Someone'} hit you with a snowball!`);
      } else if (hit && b.owner === me.id) toast(`You hit ${hit.name}!`);
      if (hit || p.y < groundY(p.x, p.z) || inCabin(p.x, p.y, p.z)) { splat(p, hit ? 18 : 11); done = true; }
    }
    if (done) { scene.remove(b.m); balls.splice(i, 1); }
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.life -= dt; b.v.y -= 11 * dt; b.m.position.addScaledVector(b.v, dt); b.m.scale.setScalar(Math.max(0.01, b.life / 0.7));
    if (b.life <= 0) { scene.remove(b.m); bits.splice(i, 1); }
  }
}

// ---------- moving ----------
let stepDist = 0;
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function moveMe(dt) {
  me.cool -= dt;
  const has = (...c) => c.some((k) => keys.has(k));
  let f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') - stick.y, s = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + stick.x;
  const len = Math.hypot(f, s), going = len > 0.12, jump = has('Space');
  if (len > 1) { f /= len; s /= len; }
  if (me.seat) {
    if (going || jump) standUp();
    else { me.pos.set(me.seat.x, me.seat.y, me.seat.z); me.rot = me.seat.r; me.state = STATE.sit; return; }
  }
  const p = me.pos, v = me.vel, ice = onIce(p.x, p.z), slide = has('KeyC');
  const top = has('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.95 ? 7.6 : 4.6;
  const sin = Math.sin(cam.yaw), cos = Math.cos(cam.yaw), wx = -sin * f + cos * s, wz = -cos * f - sin * s;
  if (slide && me.grounded) {
    if (me.state !== STATE.slide) { // a little push at the start
      const q = Math.hypot(v.x, v.z), push = Math.max(q, 3) + 3;
      v.x = Math.sin(me.rot) * push; v.z = Math.cos(me.rot) * push;
    }
    const [gx, gz] = slope(p.x, p.z), drag = Math.exp(-(ice ? 0.12 : 0.55) * dt);
    v.x = (v.x - gx * 15 * dt + wx * 3 * dt) * drag; v.z = (v.z - gz * 15 * dt + wz * 3 * dt) * drag;
  } else {
    const grip = !me.grounded ? 2 : ice ? 1.3 : going ? 11 : 13, k = 1 - Math.exp(-grip * dt);
    v.x += (wx * top - v.x) * k; v.z += (wz * top - v.z) * k;
  }
  const q = Math.hypot(v.x, v.z);
  if (q > 15) { v.x *= 15 / q; v.z *= 15 / q; }
  if (jump && me.grounded) { v.y = 6.4; me.grounded = false; }
  v.y -= 17 * dt;
  const before = p.y;
  p.addScaledVector(v, dt);
  collide(p, 0.45);
  const g = groundY(p.x, p.z);
  if (p.y <= g || (me.grounded && p.y - g < 0.35)) { p.y = g; v.y = me.grounded ? Math.min(0, v.y) * 0 : 0; me.grounded = true; } else me.grounded = false;
  if (slide && q > 0.6) me.rot = turnTo(me.rot, Math.atan2(v.x, v.z), 1 - Math.exp(-9 * dt));
  else if (going) me.rot = turnTo(me.rot, Math.atan2(wx, wz), 1 - Math.exp(-13 * dt));
  me.state = !me.grounded ? STATE.air : slide ? STATE.slide : going ? STATE.walk : STATE.idle;
  if (me.state !== STATE.idle) me.avatar.stop();
  me.speed = q;
  if (me.state === STATE.walk && (stepDist += q * dt) > 1.7) { stepDist = 0; sfx.step(ice); }
  return before;
}
let lastSent = '', sendAt = 0;
function report(now) {
  if (now < sendAt) return;
  sendAt = now + 0.066;
  const m = { t: 'move', p: me.pos.toArray().map((n) => +n.toFixed(2)), r: +me.rot.toFixed(2), a: me.state }, raw = JSON.stringify(m);
  if (raw !== lastSent && ws?.readyState === 1) { send(m); lastSent = raw; }
}

// ---------- camera and labels ----------
const tmp = new THREE.Vector3();
function moveCamera(dt) {
  if (!inside) { // the join screen shows your camper beside the panel
    const wide = innerWidth > 640, p = me.pos;
    camera.position.set(p.x + (wide ? -0.5 : 0), p.y + 1.55, p.z + (wide ? 5.4 : 6.4));
    camera.lookAt(p.x + (wide ? -Math.min(1.7, camera.aspect * 0.95) : 0), p.y + (wide ? 1.15 : -0.75), p.z);
    return;
  }
  cam.at.lerp(tmp.set(me.pos.x, me.pos.y + (me.state === STATE.slide ? 1.05 : 1.65), me.pos.z), cam.at.lengthSq() ? 1 - Math.exp(-16 * dt) : 1);
  const cp = Math.cos(cam.pitch), dir = tmp.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  let d = 0.6;
  for (; d < cam.dist; d += 0.2) {
    const x = cam.at.x + dir.x * d, y = cam.at.y + dir.y * d, z = cam.at.z + dir.z * d;
    if (inCabin(x, y, z, 0.35) || y < groundY(x, z) + 0.25) break;
  }
  camera.position.copy(cam.at).addScaledVector(dir, Math.min(d, cam.dist));
  camera.lookAt(cam.at);
  if (cam.shake > 0) { cam.shake -= dt; camera.position.x += (Math.random() - 0.5) * cam.shake * 0.4; camera.position.y += (Math.random() - 0.5) * cam.shake * 0.4; }
}
function placeTags() {
  camera.updateMatrixWorld();
  for (const p of everyone()) {
    if (!p.tag) continue;
    const g = p.avatar.group.position, hat = p.look.hat === 3 ? 2.6 : 2.3;
    tmp.set(g.x, g.y + (p.state === STATE.slide ? 1.1 : hat), g.z);
    const d = tmp.distanceTo(camera.position); tmp.project(camera);
    const show = tmp.z < 1 && d < 45;
    p.tag.style.visibility = show ? 'visible' : 'hidden';
    if (show) { p.tag.style.transform = `translate(${((tmp.x + 1) / 2) * innerWidth}px,${((1 - tmp.y) / 2) * innerHeight}px) translate(-50%,-100%) scale(${Math.max(0.65, Math.min(1, 11 / d)).toFixed(2)})`; p.tag.style.zIndex = Math.round(1000 - d * 10); }
  }
}
let voiceAt = 0;
function placeVoices(now) {
  if (now < voiceAt) return;
  voiceAt = now + 0.1;
  for (const p of others.values()) {
    const dx = p.pos.x - me.pos.x, dz = p.pos.z - me.pos.z, d = Math.hypot(dx, dz);
    voice.place(p.id, d, d < 0.5 ? 0 : (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / d);
    p.tag.classList.toggle('talking', !voice.muted.has(p.id) && voice.talking(p.id));
  }
  me.tag?.classList.toggle('talking', voice.meTalking);
}

// ---------- every frame ----------
let last = performance.now(), slow = 0, frames = 0;
renderer.setAnimationLoop((ms) => {
  const raw = Math.max(0, (ms - last) / 1000), dt = Math.min(0.05, raw), now = ms / 1000;
  last = ms;
  if (inside) { moveMe(dt); report(now); showNear(); }
  me.avatar.group.position.copy(me.pos); me.avatar.group.rotation.y = me.rot;
  me.avatar.update(dt, me.state, me.speed);
  for (const p of others.values()) {
    const k = 1 - Math.exp(-13 * dt), x = p.pos.x, z = p.pos.z;
    if (p.pos.distanceTo(p.goal) > 6) p.pos.copy(p.goal); else p.pos.lerp(p.goal, k);
    if (p.goalRot !== undefined) p.rot = turnTo(p.rot, p.goalRot, k);
    if (dt) p.speed += (Math.min(9, Math.hypot(p.pos.x - x, p.pos.z - z) / dt) - p.speed) * 0.2;
    p.avatar.group.position.copy(p.pos); p.avatar.group.rotation.y = p.rot;
    p.avatar.update(dt, p.state, p.speed);
  }
  stepBalls(dt);
  moveCamera(dt);
  world.update(dt, now, camera);
  placeTags();
  if (inside) { placeVoices(now); sfx.fire(now, Math.hypot(me.pos.x, me.pos.z)); }
  renderer.render(scene, camera);
  // Slow computer: draw fewer pixels
  frames++; if (raw > 0.03) slow++;
  if (frames >= 90) { if (slow > 55 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); resize(); } frames = slow = 0; }
});
