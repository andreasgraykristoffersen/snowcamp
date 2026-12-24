import * as THREE from 'three';
import { buildWorld, groundY, slope, onIce, collide, blocked, roomAt, zoneAt, openZone, places } from './world.js';
import { Avatar, COLORS, HATS, PLAIN, STATE } from './avatar.js';
import { BUILT_IN, randomEmote, upgrade } from './pose.js';
import { setupMaker } from './maker.js';
import { FORMATS, ModelError, addModel, shareAgain } from './model.js';
import { colorWheel, setupMap, drawDots, setupPiano, playNote, Football } from './extras.js';
import { Voice, Sfx } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('lounge.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lounge.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const ICONS = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>',
  emote: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.500 4.500 0 0 0 8 0M9 9v.5M15 9v.5"/>',
  map: '<path d="M9 4 3 6.500v13L9 17l6 3 6-2.500v-13L15 7zM9 4v13M15 7v13"/>',
  star: '<path d="m12 3 2.800 5.900 6.200.800-4.500 4.400 1.100 6.400L12 17.400l-5.600 3.100 1.100-6.400L3 9.700l6.200-.8z"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
document.querySelectorAll('i[data-i]').forEach((i) => (i.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[i.dataset.i]}</svg>`));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200); }

// ---------- scene ----------
const view = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
let gfx = store.get('gfx', 'Auto');
const startRatio = () => (gfx === 'Low' ? 0.7 : Math.min(devicePixelRatio, gfx === 'High' ? 2.5 : 2));
let ratio = startRatio();
renderer.shadowMap.enabled = gfx !== 'Low';
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
const paper = el('canvas', { width: 1200, height: 720 });
await Promise.race([document.fonts.load('700 62px Gabarito'), new Promise((r) => setTimeout(r, 1500))]); // signs are drawn with it
const world = buildWorld(scene, paper);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- me and the others ----------
const look = { ...PLAIN, body: COLORS[Math.floor(Math.random() * COLORS.length)][1], ...store.get('look', {}) };
const SPAWN = { x: 1.5, z: 5.6 };
const me = { id: null, name: '', look, avatar: new Avatar({ ...look }), pos: new THREE.Vector3(SPAWN.x, groundY(SPAWN.x, SPAWN.z), SPAWN.z), vel: new THREE.Vector3(), rot: 0, state: STATE.idle, seat: null, grounded: true, cool: 0 };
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
  if (d.loop) p.avatar.play(d.loop);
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
    world.score(m.score); m.foot ? foot.set(m.foot.o, m.foot.v, m.foot.age) : foot.reset();
    m.people.forEach(addPerson);
    setGame(m.game); wipePaper(); m.strokes.forEach(stroke); world.board.changed();
    if (!inside) enterCamp(); else toast('You are connected again.');
    if (look.model) shareAgain(look.model.id).then((again) => again && send({ t: 'look', look })).catch(() => {});
    if (voice.on) { send({ t: 'mic', on: true }); others.forEach((_, id) => voice.callTo(id)); }
    lastSent = ''; showPeople();
  },
  full(m) { wanted = false; $('enter').disabled = false; $('gate-error').textContent = `This lobby is full (${m.max} people). Pick another name.`; },
  join({ who }) { addPerson(who); showPeople(); note(`${who.name} joined.`); voice.callTo(who.id); },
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
  foot(m) { const p = others.get(m.id); if (p) p.avatar.play({ moves: ['kick'], speed: 2.4 }); foot.set(m.o, m.v, m.age); },
  goal(m) { world.score(m.score); toast(`Goal! Blue ${m.score[0]}, coral ${m.score[1]}.`); setTimeout(() => foot.reset(), 1500); },
  finish(m) { const s = `${m.name} finished the ${m.course === 'maze' ? 'maze' : 'obstacle course'} in ${m.time.toFixed(1)} seconds!`; note(s); toast(s); },
  note(m) { const p = others.get(m.id); if (p && !voice.muted.has(m.id) && sfx.on) playNote(voice.ctx, m.n, Math.max(0, 1 - p.pos.distanceTo(me.pos) / 26)); },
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
$('room').value = params.get('room') || 'lobby';
const tabs = [['tab-join', 'pane-join'], ['tab-look', 'pane-look']];
function pickTab(i, focus) { tabs.forEach(([t, p], k) => { $(t).ariaSelected = String(i === k); $(t).tabIndex = i === k ? 0 : -1; $(p).hidden = i !== k; }); if (focus) $(tabs[i][0]).focus(); }
tabs.forEach(([t], i) => { $(t).onclick = () => pickTab(i); $(t).onkeydown = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') pickTab(1 - i, true); }; });

function modelShown() {
  const m = look.model;
  $('model-drop').hidden = $('model-edit').hidden = !m;
  if (m) { $('model-size').value = m.size; $('model-limbs').checked = m.limbs; }
}
const press = (box, i) => [...box.children].forEach((b, k) => (b.ariaPressed = String(k === i)));
let part = 'body';
const PARTS = [['body', 'Body'], ['hands', 'Hands'], ['shoes', 'Shoes'], ['hatc', 'Hat']];
const setWheel = colorWheel((hex, done) => { look[part] = hex; lookChanged(done); });
function lookChanged(save = true) {
  const now = look[part] || look.body;
  press($('colors'), COLORS.findIndex(([, c]) => c === now)); press($('hats'), look.hat); press($('parts'), PARTS.findIndex(([k]) => k === part));
  modelShown();
  me.avatar.setLook({ ...look }); if (save) store.set('look', look);
}
const pickColor = (hex) => { look[part] = hex; setWheel(look[part] || look.body); lookChanged(); };
PARTS.forEach(([k, name]) => $('parts').append(el('button', { type: 'button', textContent: name, onclick() { part = k; setWheel(look[k] || look.body); lookChanged(); } })));
COLORS.forEach(([name, c]) => { const b = el('button', { type: 'button', ariaLabel: name, title: name, onclick() { pickColor(c); } }); b.style.setProperty('--c', c); $('colors').append(b); });
$('parts').append(el('button', { type: 'button', id: 'reset', textContent: 'Reset', onclick() { pickColor(PLAIN[part]); } }));
HATS.forEach((name, i) => $('hats').append(el('button', { type: 'button', textContent: name, onclick() { look.hat = i; lookChanged(); } })));
setWheel(look.body); lookChanged();

// Your own 3D file
$('model-file').accept = FORMATS;
let opening = false;
async function useModel(files) {
  if (!files.length || opening) return;
  opening = true; $('model-pick').disabled = true; $('model-pick').textContent = 'Opening…'; $('gate-error').textContent = '';
  try { look.model = await addModel(files); lookChanged(); }
  catch (e) { if (!(e instanceof ModelError)) console.warn(e); $('gate-error').textContent = e instanceof ModelError ? e.message : 'That 3D file could not be opened. Try saving it as GLB.'; }
  opening = false; $('model-pick').disabled = false; $('model-pick').textContent = 'Use a 3D file';
}
$('model-pick').onclick = () => $('model-file').click();
$('model-file').onchange = (e) => { const files = [...e.target.files]; e.target.value = ''; useModel(files); };
$('model-drop').onclick = () => { look.model = null; lookChanged(); };
$('model-size').oninput = (e) => { look.model.size = +e.target.value; lookChanged(false); }; $('model-size').onchange = () => lookChanged();
$('model-turn').onclick = () => { look.model.turn = (look.model.turn + 1) % 4; lookChanged(); };
$('model-tip').onclick = () => { look.model.tip = (look.model.tip + 1) % 4; lookChanged(); };
$('model-limbs').onchange = (e) => { look.model.limbs = e.target.checked; lookChanged(); };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (!inside && e.dataTransfer.files.length) { pickTab(1); useModel([...e.dataTransfer.files]); } });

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

const favorites = () => store.get('favorites', []);
const enterRoom = (n) => { $('room').value = n; $('name').value.trim() ? $('gate').requestSubmit() : $('name').focus(); };
function showRooms() {
  const f = favorites(), rec = store.get('recent', []).filter((n) => !f.includes(n));
  const row = (key) => (n) => el('li', {}, el('button', { type: 'button', textContent: n, onclick() { enterRoom(n); } }),
    el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${n}`, onclick() { store.set(key, store.get(key, []).filter((x) => x !== n)); showRooms(); } }));
  $('favs').replaceChildren(...f.map(row('favorites'))); $('no-favs').hidden = f.length > 0;
  $('recent').hidden = !rec.length; $('recent').querySelector('ul').replaceChildren(...rec.map(row('recent')));
}
showRooms();
let installer = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; $('install').hidden = false; });
$('install').onclick = () => { installer?.prompt(); $('install').hidden = true; };
for (const id of ['name', 'room']) $(id).oninvalid = () => pickTab(0);
$('gate').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), room = $('room').value.trim();
  if (!name || !room) { pickTab(0); $('gate-error').textContent = name ? 'Type a lobby name.' : 'Type your name first.'; return; }
  me.name = name; campName = room; store.set('name', name);
  $('gate-error').textContent = ''; $('enter').disabled = true; $('enter').textContent = 'Opening…';
  voice.unlock(); wanted = true; retry = 0; connect();
};
function enterCamp() {
  inside = true;
  camera.clearViewOffset();
  document.body.classList.remove('outside');
  $('gate').hidden = true; $('hud').hidden = false;
  document.activeElement?.blur();
  history.replaceState(null, '', '?room=' + encodeURIComponent(campName));
  document.title = `${campName} · The Lounge`; $('camp-name').textContent = campName;
  showSaveState();
  store.set('recent', [campName, ...store.get('recent', []).filter((n) => n !== campName)].slice(0, 4));
  me.tag = makeTag(me.name);
  // spread people out a little so nobody lands inside somebody else
  goTo('Lobby');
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
    li.style.setProperty('--c', p.look.body);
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
const showSaveState = () => { const is = favorites().includes(campName); $('save').ariaPressed = String(is); $('save').ariaLabel = $('save').title = is ? 'Remove from favorites' : 'Add to favorites'; };
$('save').onclick = () => { const l = favorites(); store.set('favorites', l.includes(campName) ? l.filter((x) => x !== campName) : [...l, campName]); showSaveState(); };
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
  $('mic').ariaPressed = String(voice.on); $('mic').querySelector('span').textContent = voice.on ? 'Turn off mic' : 'Turn on mic';
  send({ t: 'mic', on: voice.on }); showPeople();
};
$('sound').onclick = () => { sfx.on = !sfx.on; voice.volume = sfx.on ? 1 : 0; $('sound').ariaPressed = String(!sfx.on); $('sound').querySelector('span').textContent = sfx.on ? 'Mute others' : 'Unmute others'; };
function setHelp(o) { $('help').hidden = !o; $('help-btn').ariaExpanded = String(o); }
$('help-btn').onclick = () => setHelp($('help').hidden);
$('full-btn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not available here.')));
document.onfullscreenchange = () => ($('full-btn').firstElementChild.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen');
const shiftLock = async () => { if (document.pointerLockElement) return document.exitPointerLock(); try { await view.requestPointerLock(); } catch { toast('Shift lock is not available here.'); } };
$('lock-btn').onclick = shiftLock;
const showGfx = () => ($('gfx-btn').textContent = `Graphics: ${gfx}`);
showGfx();
$('gfx-btn').onclick = () => {
  gfx = { Auto: 'High', High: 'Low', Low: 'Auto' }[gfx]; store.set('gfx', gfx); showGfx();
  ratio = startRatio(); resize(); renderer.shadowMap.enabled = gfx !== 'Low'; scene.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => (m.needsUpdate = true)); });
};
document.onpointerlockchange = () => { const l = document.pointerLockElement === view; $('lock-btn').ariaPressed = String(l); $('aim').hidden = !l; if (l) toast('Shift lock is on. Press Shift to turn it off.'); };
document.querySelectorAll('dialog').forEach((d) => { d.querySelector('.shut').onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }; });
function openDialog(id) { document.exitPointerLock?.(); keys.clear(); $(id).showModal(); }

// ---------- emotes ----------
const PER_PAGE = 8, newId = () => Math.random().toString(36).slice(2, 10);
let custom = store.get('emotes', []).map(upgrade), wheels = store.get('wheels', []), page = 0;
if (custom.some((e) => !e.id)) { custom.forEach((e) => (e.id ??= newId())); store.set('emotes', custom); } // own wheels remember emotes by id
const keyOf = (e) => (e.id ? 'c' + e.id : 'b' + e.name), everyEmote = () => [...BUILT_IN.slice(0, PER_PAGE), ...[...custom].reverse(), ...BUILT_IN.slice(PER_PAGE)]; // the first page stays the same, then your own with the newest first
const found = (box) => { const f = $(box)?.value.trim().toLowerCase(); return f ? everyEmote().filter((e) => e.name.toLowerCase().includes(f) || e.emoji.includes(f)) : everyEmote(); };
function pages() { // your own wheels, then all emotes, eight at a time
  const all = found('e-find'), finding = !!$('e-find')?.value.trim(), n = Math.max(1, Math.ceil(all.length / PER_PAGE)), by = new Map(everyEmote().map((e) => [keyOf(e), e]));
  const auto = Array.from({ length: n }, (_, i) => ({ name: `${finding ? 'Found' : 'All emotes'} ${i + 1} / ${n}`, items: all.slice(i * PER_PAGE, (i + 1) * PER_PAGE) }));
  return finding ? auto : [...wheels.map((w) => ({ name: w.name || 'My wheel', items: w.items.map((k) => by.get(k)).filter(Boolean) })), ...auto];
}
const pageOf = () => pages()[page]?.items ?? [];
function doEmote(e) {
  if (!e || !inside) return;
  me.avatar.play(e); bubble(me, e.emoji || '✨', true);
  send({ t: 'emote', emoji: e.emoji || '✨', length: e.length, loop: e.loop, keys: e.keys, parts: e.parts, paint: e.paint });
}
function setEmotes(o) { $('emotes').hidden = !o; $('emote-btn').ariaExpanded = String(o); if (o) showEmotes(); }
let lastRandom = null;
const openMaker = setupMaker({
  look, open: () => { setEmotes(false); openDialog('maker'); }, list: () => custom,
  save(i, e) { e.id ??= newId(); const next = [...custom]; if (i < 0) next.push(e); else next[i] = e; if (!store.set('emotes', next)) return false; custom = next; if (i < 0) page = wheels.length + 1; toast(`Saved ${e.name}. You have ${custom.length} of your own.`); doEmote(e); return true; },
  remove(i) { const k = keyOf(custom[i]); custom = custom.filter((_, q) => q !== i); store.set('emotes', custom); wheels.forEach((w) => (w.items = w.items.filter((q) => q !== k))); store.set('wheels', wheels); },
});
const wheel = el('div'), turnPage = (d) => { const n = pages().length; page = (page + d + n) % n; showEmotes(); };
$('emotes').append(el('div', { id: 'e-top' }, el('button', { textContent: '‹', ariaLabel: 'Previous wheel', onclick: () => turnPage(-1) }), el('output', { id: 'e-page' }), el('button', { textContent: '›', ariaLabel: 'Next wheel', onclick: () => turnPage(1) }), el('button', { textContent: 'My wheels', onclick() { openWheels(); } })), wheel,
  el('div', { id: 'e-foot' }, el('input', { id: 'e-find', placeholder: 'Find', ariaLabel: 'Find an emote', oninput() { page = 0; showEmotes(); } }),
    el('button', { textContent: 'Random', onclick() { lastRandom = randomEmote(); doEmote(lastRandom); $('e-keep').hidden = false; } }), el('button', { id: 'e-keep', textContent: 'Keep it', hidden: true, onclick() { openMaker(-1, lastRandom); } })));
$('emotes').onwheel = (e) => turnPage(Math.sign(e.deltaY));
function showEmotes() {
  const all = pages(); page = Math.min(page, all.length - 1); const { name, items } = all[page];
  $('e-page').textContent = name;
  wheel.replaceChildren(...items.map((e, i) => {
    const a = (i / Math.max(4, items.length)) * Math.PI * 2, b = el('button', { onclick() { doEmote(e); setEmotes(false); } }, el('b', { textContent: e.emoji || '✨' }), e.name);
    b.style.translate = `${Math.sin(a) * 122}px ${-Math.cos(a) * 122}px`;
    return b;
  }), el('button', { className: 'mid', textContent: 'Make an emote', onclick() { openMaker(); } }));
}

// ---------- your own emote wheels ----------
let editing = 0;
function openWheels() { setEmotes(false); editing = Math.min(page, Math.max(0, wheels.length - 1)); $('w-find').value = ''; showWheels(); openDialog('wheels'); }
function showWheels() {
  const w = wheels[editing];
  $('w-list').replaceChildren(...wheels.map((q, i) => el('button', { textContent: q.name || 'My wheel', ariaPressed: String(i === editing), onclick() { editing = i; showWheels(); } })), el('button', { textContent: '+ New wheel', onclick() { wheels.push({ name: `Wheel ${wheels.length + 1}`, items: [] }); editing = wheels.length - 1; keepWheels(); showWheels(); $('w-name').select(); } }));
  $('w-edit').hidden = $('w-delete').hidden = !w; if (!w) return;
  $('w-name').value = w.name; showChoices();
}
function showChoices() {
  const w = wheels[editing], full = w.items.length >= PER_PAGE; $('w-count').textContent = `${w.items.length} of ${PER_PAGE} emotes. Press one to add it or take it off.`;
  $('w-all').replaceChildren(...found('w-find').map((e) => { const k = keyOf(e), on = w.items.includes(k); return el('button', { textContent: `${e.emoji || '✨'} ${e.name}`, ariaPressed: String(on), disabled: full && !on, onclick() { const at = $('w-all').scrollTop; w.items = on ? w.items.filter((q) => q !== k) : [...w.items, k]; keepWheels(); showChoices(); $('w-all').scrollTop = at; } }); }));
}
const keepWheels = () => { if (!store.set('wheels', wheels)) toast('There is no room left in this browser.'); };
$('w-name').oninput = (e) => { wheels[editing].name = e.target.value; keepWheels(); $('w-list').children[editing].textContent = e.target.value || 'My wheel'; };
$('w-find').oninput = showChoices;
$('w-done').onclick = () => { page = wheels.length ? editing : 0; $('e-find').value = ''; $('wheels').close(); setEmotes(true); };
$('w-delete').onclick = () => { wheels.splice(editing, 1); editing = Math.max(0, editing - 1); page = 0; keepWheels(); showWheels(); };
$('emote-btn').onclick = () => setEmotes($('emotes').hidden);

// ---------- four in a row ----------
const columns = Array.from({ length: 7 }, (_, c) => { const b = el('button', { ariaLabel: `Drop in column ${c + 1}`, onclick() { send({ t: 'game', act: 'drop', col: c }); } }, ...Array.from({ length: 6 }, () => el('i'))); $('grid').append(b); return b; });
$('game-new').onclick = () => send({ t: 'game', act: 'new' });
function setGame(g) {
  world.game.show(g.cells);
  const [a, b] = g.players, mine = g.players.indexOf(me.id) + 1, name = (s) => nameOf(g.players[s - 1]) ?? (s === 1 ? 'Coral' : 'Yellow'), color = ['', 'coral', 'yellow'][g.turn];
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
  if (e.code === 'KeyK') act();
  if (e.code === 'KeyF') $('full-btn').click();
  if (e.key === 'Shift') shiftLock();
  if (e.code === 'KeyM') $('mic').click();
  if (e.code === 'KeyT') { openMap(); e.preventDefault(); }
  if (e.code === 'KeyQ') setEmotes($('emotes').hidden);
  if (/^Digit[1-8]$/.test(e.code)) doEmote(pageOf()[e.code.at(-1) - 1]);
});
addEventListener('keyup', (e) => keys.delete(e.code));
// After a mouse click on a button, Space should jump and not press the button again
let byMouse = false;
const letGo = () => { if (byMouse && inside && !document.querySelector('dialog[open]') && document.activeElement?.matches('button')) document.activeElement.blur(); };
addEventListener('pointerdown', () => (byMouse = true), true); addEventListener('keydown', () => (byMouse = false), true);
addEventListener('click', () => setTimeout(letGo)); document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => setTimeout(letGo)));
addEventListener('blur', () => keys.clear());
function turn(dx, dy) { cam.yaw -= dx * 0.0052; cam.pitch = Math.max(-0.35, Math.min(1.25, cam.pitch + dy * 0.004)); }
let drag = null;
view.onpointerdown = (e) => {
  if (!inside) return;
  document.activeElement?.blur(); setEmotes(false); voice.unlock();
  if (document.pointerLockElement === view) { if (!e.button) act(); return; }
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
  if (drag.moved <= 5 && performance.now() - drag.at < 350 && !drag.button && e.pointerType === 'mouse') act(e.clientX, e.clientY);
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
$('p-throw').onpointerdown = () => act();

// ---------- things to use ----------
let near = null;
const flat = (p) => Math.hypot(me.pos.x - p.x, me.pos.z - p.z);
function findNear() {
  if (me.seat) return { label: 'Stand up', act: standUp };
  const use = zoneAt(me.pos.x).uses.find((u) => flat(u) < u.r + 0.45);
  if (use) return { label: use.label, act: () => openDialog(use.open) };
  const taken = (s) => [...others.values()].some((o) => o.state === STATE.sit && Math.hypot(o.goal.x - s.x, o.goal.z - s.z) < 0.4);
  const seat = zoneAt(me.pos.x).seats.filter((s) => flat(s) < 1.25 && Math.abs(s.y - me.pos.y) < 1.1 && !taken(s)).sort((a, b) => flat(a) - flat(b))[0];
  return seat && { label: 'Sit down', act: () => { me.seat = seat; me.vel.set(0, 0, 0); } };
}
function standUp() {
  const s = me.seat; if (!s) return;
  me.seat = null; me.pos.set(s.x + Math.sin(s.r) * 0.85, 0, s.z + Math.cos(s.r) * 0.85); me.pos.y = groundY(me.pos.x, me.pos.z, s.y + 0.3);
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

// ---------- places ----------
let portalAt = 0;
function goTo(name) {
  const p = places[name], a = Math.random() * 6.28, d = others.size ? Math.random() * 1.1 : 0;
  openZone(p.x); me.seat = null; me.vel.set(0, 0, 0); me.pos.set(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d); collide(me.pos, 0.45);
  me.pos.y = groundY(me.pos.x, me.pos.z); me.grounded = true; me.rot = p.rot; cam.yaw = p.rot + Math.PI; cam.pitch = 0.2; cam.at.set(0, 0, 0);
  portalAt = performance.now() + 900;
  const snow = zoneAt(me.pos.x).snow; $('p-slide').hidden = !snow; $('p-throw').textContent = snow ? '❄️' : '⚽'; $('p-throw').ariaLabel = snow ? 'Throw' : 'Kick';
}
let roomNow = '';
function checkPlace(dt) {
  const q = zoneAt(me.pos.x), room = roomAt(me.pos);
  if (room !== roomNow) { roomNow = room; if (!room.endsWith(' ')) toast('Only people in this room can hear you.'); }
  if (!q.watch || me.seat) return;
  if (me.grounded && q.carry) me.pos.x += q.carry(me.pos.x - q.x, me.pos.z, dt);
  const w = q.watch({ x: me.pos.x - q.x, y: me.pos.y, z: me.pos.z }, me.grounded);
  if (!w) return;
  if (w.back) { me.pos.set(w.back[0] + q.x, 0, w.back[1]); me.pos.y = groundY(me.pos.x, me.pos.z); me.vel.set(0, 0, 0); me.grounded = true; sfx.splat(0); toast(w.text ?? 'Splash! Try again.'); }
  if (w.bounce) { me.vel.y = w.bounce; me.grounded = false; sfx.pop(); }
  if (w.note !== undefined) { if (sfx.on) playNote(voice.ctx, w.note, 1); send({ t: 'note', n: w.note }); }
  if (w.push) { me.vel.set(w.push[0], 3, w.push[1]); me.grounded = false; }
  if (w.say) toast(w.say);
  if (w.done) { const best = store.get('best-' + w.done, 1e9); if (w.time < best) store.set('best-' + w.done, w.time); send({ t: 'finish', course: w.done, time: w.time }); doEmote(BUILT_IN[2]); }
}
function checkPortals() {
  if (performance.now() < portalAt) return;
  const p = zoneAt(me.pos.x).portals.find((q) => flat(q) < q.r);
  if (p) goTo(p.to);
}
setupMap(goTo);
function openMap() { openDialog('map'); drawDots(everyone(), me); }
$('map-btn').onclick = openMap;
setInterval(() => $('map').open && drawDots(everyone(), me), 250);
setupPiano((n) => { voice.unlock(); if (sfx.on) playNote(voice.ctx, n, 1); send({ t: 'note', n }); });

// ---------- football ----------
const footTex = (() => { const c = el('canvas', { width: 256, height: 128 }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1c1a20'; for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { x.beginPath(); for (let k = 0; k < 5; k++) x.lineTo(21 + i * 42.7 + (r % 2) * 21 + Math.cos(k * 1.257) * 11, 18 + r * 31 + Math.sin(k * 1.257) * 9); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const footMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 26, 18), new THREE.MeshStandardMaterial({ map: footTex, roughness: 0.5 }));
footMesh.castShadow = true; scene.add(footMesh);
const foot = new Football(footMesh, (side) => send({ t: 'goal', side }));
function shoot(v) { const r2 = (a) => a.map((n) => +n.toFixed(2)); foot.set(r2(foot.p), r2(v)); send({ t: 'foot', o: foot.p, v: foot.v }); }
function kick() {
  if (me.cool > 0 || me.seat) return;
  me.cool = 0.4; me.avatar.play({ moves: ['kick'], speed: 2.4 });
  if (document.pointerLockElement) me.rot = cam.yaw + Math.PI;
  if (foot.near(me.pos, 1.7) && !foot.scored) { shoot([Math.sin(me.rot) * 14, 4.6, Math.cos(me.rot) * 14]); sfx.splat(1); foot.touchAt = performance.now() + 350; }
  else send({ t: 'emote', emoji: '', moves: ['kick'], speed: 2.4 });
}
function dribble() {
  const now = performance.now();
  if (now < foot.touchAt || foot.scored || !foot.near(me.pos, 0.82)) return;
  const q = Math.hypot(me.vel.x, me.vel.z); if (q < 1) return;
  foot.touchAt = now + 180;
  shoot([me.vel.x * 1.3 + (foot.p[0] - me.pos.x) * 1.5, 0.6, me.vel.z * 1.3 + (foot.p[2] - me.pos.z) * 1.5]);
}
const act = (x, y) => (zoneAt(me.pos.x).snow ? throwBall(x, y) : kick());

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
      if (hit || p.y < groundY(p.x, p.z) || blocked(p.x, p.y, p.z)) { splat(p, hit ? 18 : 11); done = true; }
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
  const p = me.pos, v = me.vel, ice = onIce(p.x, p.z), slide = has('KeyC') && zoneAt(p.x).snow;
  const top = 6.2;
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
  v.y -= 17 * (zoneAt(p.x).gravity ?? 1) * dt;
  const ox = p.x, oz = p.z, tall = (x, z) => groundY(x, z, Math.max(p.y, py)) - Math.max(p.y, py) > 0.6, py = p.y; // too high to step onto
  p.addScaledVector(v, dt);
  collide(p, 0.45);
  if (tall(p.x, p.z)) { if (!tall(ox, p.z)) { p.x = ox; v.x = 0; } else if (!tall(p.x, oz)) { p.z = oz; v.z = 0; } else { p.x = ox; p.z = oz; v.x = v.z = 0; } }
  const g = groundY(p.x, p.z, Math.max(p.y, py));
  if (p.y <= g || (me.grounded && p.y - g < 0.35)) { p.y = g; v.y = me.grounded ? Math.min(0, v.y) * 0 : 0; me.grounded = true; } else me.grounded = false;
  if (slide && q > 0.6) me.rot = turnTo(me.rot, Math.atan2(v.x, v.z), 1 - Math.exp(-9 * dt));
  else if (document.pointerLockElement) me.rot = cam.yaw + Math.PI; // shift lock: face where you look
  else if (going) me.rot = turnTo(me.rot, Math.atan2(wx, wz), 1 - Math.exp(-13 * dt));
  me.state = !me.grounded ? STATE.air : slide ? STATE.slide : going ? STATE.walk : STATE.idle;
  if (me.state !== STATE.idle) me.avatar.stop();
  me.speed = q;
  if (me.state === STATE.walk && (stepDist += q * dt) > 1.7) { stepDist = 0; sfx.step(ice); }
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
  if (!inside) { // the join screen shows your character beside the panel
    const wide = innerWidth > 640, p = me.pos;
    camera.position.set(p.x, p.y + 1.62, p.z + (wide ? 4.9 : 5.2));
    camera.lookAt(p.x, p.y + (wide ? 1.02 : -0.15), p.z);
    camera.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * 0.16 : 0, 0, innerWidth, innerHeight);
    return;
  }
  cam.at.lerp(tmp.set(me.pos.x, me.pos.y + (me.state === STATE.slide ? 1.05 : 1.45), me.pos.z), cam.at.lengthSq() ? 1 - Math.exp(-16 * dt) : 1);
  const cp = Math.cos(cam.pitch), dir = tmp.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  let d = 0.6;
  for (; d < cam.dist; d += 0.2) {
    const x = cam.at.x + dir.x * d, y = cam.at.y + dir.y * d, z = cam.at.z + dir.z * d;
    if (blocked(x, y, z, 0.35) || y < groundY(x, z, y) + 0.25) break;
  }
  camera.position.copy(cam.at).addScaledVector(dir, Math.min(d, cam.dist));
  camera.lookAt(cam.at);
  if (cam.shake > 0) { cam.shake -= dt; camera.position.x += (Math.random() - 0.5) * cam.shake * 0.4; camera.position.y += (Math.random() - 0.5) * cam.shake * 0.4; }
}
function placeTags() {
  camera.updateMatrixWorld();
  for (const p of everyone()) {
    if (!p.tag) continue;
    const g = p.avatar.group.position, hat = [1.95, 2, 2.2, 2.05, 2.1, 2.15, 2.2, 2.4, 2, 2.1][p.look.hat] + (p.avatar.lift || 0);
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
    voice.place(p.id, roomAt(p.goal) === roomAt(me.pos) ? d : 999, d < 0.5 ? 0 : (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / d);
    p.tag.classList.toggle('talking', !voice.muted.has(p.id) && voice.talking(p.id));
  }
  me.tag?.classList.toggle('talking', voice.meTalking);
}

// ---------- every frame ----------
let last = performance.now(), slow = 0, frames = 0;
renderer.setAnimationLoop((ms) => {
  const raw = Math.max(0, (ms - last) / 1000), dt = Math.min(0.05, raw), now = ms / 1000;
  last = ms;
  if (inside) { moveMe(dt); dribble(); checkPlace(dt); checkPortals(); report(now); showNear(); }
  foot.update(raw > 1 ? 1 : raw);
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
  if (inside) { placeVoices(now); if (zoneAt(me.pos.x).snow) sfx.fire(now, Math.hypot(me.pos.x - 800, me.pos.z)); }
  renderer.render(scene, camera);
  // Slow computer: draw fewer pixels
  frames++; if (raw > 0.03 && raw < 0.25) slow++; // longer gaps mean a hidden tab
  if (frames >= 90) { if (gfx === 'Auto' && slow > 55 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); resize(); } frames = slow = 0; }
});
