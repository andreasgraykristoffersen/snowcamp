// The emote editor: drag the character, set keyframes on a timeline, play it back.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { EXTRA, MAX_PARTS, NEW_AT, PARTS, READY, SHAPES, SIZE, STICKS, applyPose, pose, randomEmote, samplePose, zero } from './pose.js';

const $ = (id) => document.getElementById(id);
const SLIDERS = ['m-bow', 'm-turn', 'm-lean', 'm-size'];
const VIEWS = { Front: [0, 0.12], Side: [Math.PI / 2, 0.12], Back: [Math.PI, 0.12], Top: [0, 1.45] };
const HEAD = PARTS.length; // the head bends the body, so it has no numbers of its own
const MORE = HEAD + 1; // from here on, parts the emote added itself
const offAt = (i) => (i >= MORE ? SIZE + (i - MORE) * EXTRA : PARTS[i]?.[1]), turnAt = (i) => (i >= MORE ? offAt(i) + 3 : 15); // where the numbers of a part start
const NEW_COLORS = ['#f4b634', '#f27257', '#5fb0e8', '#7fca62', '#b18be8', '#f28fb8'];
const MAX_KEYS = 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function setupMaker({ look, open, list, save, remove }) {
  const cv = $('m-view'), dlg = $('maker');
  let gl = null, scene, camera, av, e, index = -1, t = 0, part = 0, mode = 'Move', playing = false, last = 0, orbit = [0.35, 0.15, 4.6], clip = null, undo = [], drag = null, dot, arrows;
  const now = () => samplePose(e, t);
  const keyAt = () => e.keys.findIndex((k) => Math.abs(k[0] - t) < 0.02);

  function start() { // the 3D view is made the first time the editor opens
    if (gl) return;
    gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.toneMapping = THREE.ACESFilmicToneMapping;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c2a2a);
    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8f88, 2.2)); const l = new THREE.DirectionalLight(0xffe0b0, 1.8); l.position.set(2, 4, 4); scene.add(l);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f504d })); scene.add(floor);
    const front = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4b634 })); front.position.set(0, 0.03, 1.3); scene.add(front);
    arrows = new THREE.Group(); scene.add(arrows);
    [[0xf27257, 0, 0, -1], [0x7fca62, 0, 0, 0], [0x5fb0e8, 1, 0, 0]].forEach(([color, x, , z], i) => { // left-right, up-down, front-back
      const m = new THREE.MeshBasicMaterial({ color, depthTest: false }), a = new THREE.Group(); a.rotation.set(x * Math.PI / 2, 0, z * Math.PI / 2); a.userData.axis = i;
      for (const g of [new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8).translate(0, 0.34, 0), new THREE.ConeGeometry(0.05, 0.13, 14).translate(0, 0.54, 0)]) { const q = new THREE.Mesh(g, m); q.renderOrder = 10; a.add(q); }
      arrows.add(a);
    });
    dot = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); dot.renderOrder = 9; scene.add(dot);
    av = new Avatar({ ...look }); scene.add(av.group);
  }
  const dirV = new THREE.Vector3(), axisV = new THREE.Vector3();
  function resetRig() { // back to standing before a pose is put on
    av.arms.forEach((a, i) => { a.position.set(i ? -0.27 : 0.27, 1.13, 0); a.rotation.set(0, 0, 0); a.scale.setScalar(1); });
    av.root.position.set(0, 0, 0); av.root.rotation.set(0, 0, 0, 'YXZ'); av.root.scale.setScalar(1);
  }
  const partAt = (i, out = new THREE.Vector3()) => { // where a part is in the world
    if (i >= MORE) return av.bits[i - MORE] ? av.bits[i - MORE].getWorldPosition(out) : out.set(0, 0, 0);
    if (i === HEAD) return av.root.localToWorld(out.set(0, 1.45, 0));
    if (i === 4) return av.root.localToWorld(out.set(0, 0.8, 0));
    if (i < 2) return av.arms[i].localToWorld(out.set(0, -0.42, 0));
    return av.legs[i - 2].localToWorld(out.set(0, 0, 0.04));
  };
  function frame(ms) {
    if (!dlg.open) { playing = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms;
    if (playing) { t += dt; if (t >= e.length) { if (e.loop) t %= e.length; else { t = e.length; setPlaying(false); } } showTime(); }
    const r = cv.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return;
    if (cv.dataset.s !== `${w} ${h}`) { cv.dataset.s = `${w} ${h}`; gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    resetRig(); const shape = now(); applyPose(av, shape, 1); av.placeBits(shape); av.own?.aim(av.arms, av.legs); av.group.updateMatrixWorld(true);
    const [yaw, pitch, far] = orbit, d = far * Math.max(1, 0.95 / camera.aspect);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, 0.95 + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d); camera.lookAt(0, 0.95, 0);
    partAt(part, dot.position); dot.quaternion.copy(camera.quaternion); dot.scale.setScalar(part === 4 ? 1.6 : 1); dot.visible = !playing;
    arrows.visible = !playing && mode === 'Move' && part !== HEAD; arrows.position.copy(dot.position); arrows.quaternion.identity(); if (part !== 4) arrows.quaternion.copy(av.root.quaternion);
    camera.getWorldDirection(dirV); arrows.children.forEach((a, i) => (a.visible = Math.abs(axisV.set(0, 0, 0).setComponent(i, 1).applyQuaternion(arrows.quaternion).dot(dirV)) < 0.85)); // not the one pointing at you
    if (document.activeElement !== $('m-around')) $('m-around').value = Math.atan2(Math.sin(orbit[0]), Math.cos(orbit[0]));
    gl.render(scene, camera);
  }

  // ----- changing the emote -----
  const remember = () => { undo.push(JSON.stringify(e)); if (undo.length > 60) undo.shift(); $('m-undo').disabled = false; };
  function put(p) { // write a pose at the playhead, making a keyframe if there is none
    const i = keyAt(), k = [i < 0 ? +t.toFixed(3) : e.keys[i][0], ...p.map((v) => +v.toFixed(3))];
    if (i >= 0) e.keys[i] = k;
    else if (e.keys.length >= MAX_KEYS) return error(`An emote can have ${MAX_KEYS} keyframes.`);
    else { e.keys.push(k); e.keys.sort((a, b) => a[0] - b[0]); }
    draw();
  }
  const change = (fn) => { remember(); setPlaying(false); const p = now(); fn(p); put(p); };
  const error = (m) => { $('m-error').textContent = m; };
  function setPlaying(on) { playing = on; $('m-play').textContent = on ? 'Stop' : 'Play'; }

  // ----- showing it -----
  function showTime() {
    $('m-head').style.left = `${(t / e.length) * 100}%`; $('m-line').ariaValueNow = t.toFixed(2); $('m-line').ariaValueMax = e.length; $('m-line').ariaValueText = `${t.toFixed(2)} seconds`;
    $('m-time').textContent = `${t.toFixed(2)} / ${(+e.length).toFixed(2)} s`;
    const p = now(); SLIDERS.forEach((id, i) => { if (document.activeElement !== $(id) || playing) $(id).value = p[turnAt(part) + i]; });
    const i = keyAt(); [...$('m-keys').children].forEach((b, k) => b.classList.toggle('on', k === i));
    $('m-delkey').disabled = i < 0 || e.keys.length < 2; $('m-add').disabled = i >= 0;
  }
  function draw() {
    $('m-keys').replaceChildren(...e.keys.map((k) => {
      const b = document.createElement('button'); b.type = 'button'; b.ariaLabel = `Keyframe at ${k[0].toFixed(2)} seconds`; b.style.left = `${(k[0] / e.length) * 100}%`;
      b.onclick = () => { setPlaying(false); t = k[0]; showTime(); };
      b.onpointerdown = (ev) => { ev.stopPropagation(); setPlaying(false); t = k[0]; showTime(); b.setPointerCapture(ev.pointerId); b.dataset.x = ev.clientX; };
      b.onpointermove = (ev) => {
        if (!b.hasPointerCapture(ev.pointerId) || (!b.dataset.moved && Math.abs(ev.clientX - b.dataset.x) < 4)) return;
        if (!b.dataset.moved) { remember(); b.dataset.moved = 1; }
        const at = +timeAt(ev).toFixed(3); if (e.keys.some((q) => q !== k && Math.abs(q[0] - at) < 0.03)) return;
        k[0] = t = at; b.style.left = `${(at / e.length) * 100}%`; showTime();
      };
      b.onpointerup = () => { if (b.dataset.moved) { e.keys.sort((x, y) => x[0] - y[0]); draw(); } };
      return b;
    }));
    showTime();
  }
  function fill() { $('m-name').value = e.name; $('m-emoji').value = e.emoji; $('m-length').value = e.length; $('m-loop').checked = e.loop; dress(); chips(); draw(); }
  function dress() { av.worn = undefined; av.wear(e); } // the extra parts and colors changed
  function chips() { // one button for each part, the added ones last
    $('m-parts').replaceChildren(); const seen = {};
    [...PARTS.map((q) => q[0]), 'Head', ...(e.parts ?? []).map((q) => `${SHAPES[q.s]} ${(seen[q.s] = (seen[q.s] ?? 0) + 1)}`)].forEach((name, i) => button('m-parts', name, () => { if (i !== 4 && i < MORE) pickMode('Move'); pickPart(i); }));
    pickPart(Math.min(part, HEAD + (e.parts?.length ?? 0)));
  }
  const usual = (i) => (i < 2 ? look.hands || look.body : i < 4 ? look.shoes : look.body);
  function pickPart(i) {
    part = i; [...$('m-parts').children].forEach((b, k) => (b.ariaPressed = String(k === i)));
    const own = e.parts?.[i - MORE]; $('m-own').hidden = !own; $('m-paint').hidden = i === HEAD; if (own) $('m-stick').value = own.to;
    $('m-color').value = (own ? own.c : e.paint?.[i]) || (own?.s === 6 ? '#15141a' : own ? look.body : usual(i)); showTime();
  }
  function pickMode(m) { mode = m; [...$('m-modes').children].forEach((b) => (b.ariaPressed = String(b.textContent === m))); if (m !== 'Move' && part <= HEAD) pickPart(4); }
  $('m-around').oninput = (ev) => (orbit[0] = +ev.target.value);
  const timeAt = (ev) => { const r = $('m-line').getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width, 0, 1) * e.length; };

  function load(i, from) {
    index = i; e = structuredClone(from ?? list()[i] ?? { name: '', emoji: '', length: 1.5, loop: true, keys: [[0, ...zero()]] });
    t = 0; undo = []; $('m-undo').disabled = true; error('');
    $('maker-h').textContent = i < 0 ? 'Make an emote' : 'Change emote'; $('m-delete').hidden = i < 0;
    const all = list(); $('m-pick').replaceChildren(new Option('New emote', -1), ...all.map((q, k) => new Option(`${q.emoji || '✨'} ${q.name}`, k)).reverse()); $('m-pick').value = i;
    part = 0; fill(); setPlaying(false); pickMode('Move');
  }

  // ----- buttons and sliders -----
  const button = (box, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; $(box).append(b); };
  for (const v in VIEWS) button('m-views', v, () => { [orbit[0], orbit[1]] = VIEWS[v]; });
  for (const m of ['Move', 'Rotate', 'Scale']) button('m-modes', m, () => pickMode(m));
  $('m-new').append(...SHAPES.map((n, i) => new Option(n, i))); $('m-stick').append(...STICKS.map((n, i) => new Option(n, i)));
  $('m-new').onchange = (ev) => { // a new part is the same in every keyframe until you move it
    const s = ev.target.value; ev.target.value = ''; if (s === '') return;
    e.parts ??= []; if (e.parts.length >= MAX_PARTS) return error(`An emote can have ${MAX_PARTS} extra parts.`);
    remember(); setPlaying(false); const wing = SHAPES[s] === 'Wing', second = wing && e.parts.filter((q) => q.s === +s).length % 2, to = wing ? 4 : part < 4 ? part : part === HEAD ? 5 : 4; // wings go on the back, every second one the other way
    e.parts.push({ s: +s, to, c: +s === 6 ? null : NEW_COLORS[e.parts.length % NEW_COLORS.length] }); if (second) e.parts.at(-1).c = e.parts.findLast((q, i) => q.s === +s && i < e.parts.length - 1).c;
    e.keys.forEach((k) => k.push(...(wing ? [second ? -0.1 : 0.1, 0.2, -0.42] : NEW_AT[to]), 0, second ? 3.142 : 0, 0, wing ? 0.4 : 0));
    part = HEAD + e.parts.length; dress(); chips(); draw();
  };
  $('m-stick').onchange = (ev) => { const q = e.parts?.[part - MORE]; if (!q) return; remember(); const to = +ev.target.value, o = offAt(part) + 1; e.keys.forEach((k) => NEW_AT[to].forEach((v, i) => (k[o + i] = +(k[o + i] - NEW_AT[q.to][i] + v).toFixed(3)))); q.to = to; dress(); draw(); };
  $('m-gone').onclick = () => { const i = part - MORE; if (!e.parts?.[i]) return; remember(); setPlaying(false); e.keys.forEach((k) => k.splice(1 + SIZE + i * EXTRA, EXTRA)); e.parts.splice(i, 1); part = 4; dress(); chips(); draw(); };
  const color = (c) => { if (part >= MORE) e.parts[part - MORE].c = c; else { e.paint ??= [null, null, null, null, null]; e.paint[part] = c; if (!e.paint.some(Boolean)) delete e.paint; } dress(); };
  let picking = false; $('m-color').oninput = (ev) => { if (!picking) { remember(); picking = true; } color(ev.target.value); }; $('m-color').onchange = () => (picking = false);
  $('m-plain').onclick = () => { remember(); color(null); pickPart(part); };
  $('m-ready').append(...Object.keys(READY).map((n) => new Option(n, n)));
  $('m-ready').onchange = (ev) => { const n = ev.target.value; if (n) change((p) => pose(READY[n]).forEach((v, i) => (p[i] = v))); ev.target.value = ''; };
  $('m-stand').onclick = () => change((p) => p.fill(0, 0, SIZE)); // extra parts stay where they are
  $('m-part0').onclick = () => change((p) => (part === HEAD ? ((p[15] = 0), (p[17] = 0)) : part >= MORE ? [...NEW_AT[e.parts[part - MORE].to], 0, 0, 0, 0].forEach((v, i) => (p[offAt(part) + i] = v)) : p.fill(0, PARTS[part][1], part === 4 ? SIZE : PARTS[part][1] + 3)));
  for (const [n, id] of SLIDERS.entries()) { let held = false; $(id).oninput = (ev) => { const v = +ev.target.value; if (!held) { remember(); held = true; } setPlaying(false); const p = now(); p[turnAt(part) + n] = v; put(p); }; $(id).onchange = () => (held = false); }
  function stretch(len) { len = clamp(+len.toFixed(2), 0.3, 20); const f = len / e.length; e.keys.forEach((k) => (k[0] = +(k[0] * f).toFixed(3))); t *= f; e.length = len; $('m-length').value = len; draw(); }
  $('m-slow').onclick = () => { remember(); stretch(e.length * 1.25); }; $('m-fast').onclick = () => { remember(); stretch(e.length / 1.25); };
  $('m-length').onchange = (ev) => { remember(); const len = clamp(+ev.target.value || 1, 0.3, 20); e.keys = e.keys.filter((k, i) => !i || k[0] <= len); e.length = len; t = Math.min(t, len); ev.target.value = len; draw(); };
  $('m-loop').onchange = (ev) => { remember(); e.loop = ev.target.checked; };
  $('m-play').onclick = () => { if (!playing && t >= e.length - 0.01) t = 0; setPlaying(!playing); };
  $('m-add').onclick = () => { remember(); setPlaying(false); put(now()); };
  $('m-delkey').onclick = () => { const i = keyAt(); if (i >= 0 && e.keys.length > 1) { remember(); e.keys.splice(i, 1); draw(); } };
  $('m-copy').onclick = () => { clip = now(); $('m-paste').disabled = false; };
  $('m-paste').onclick = () => clip && change((p) => clip.forEach((v, i) => i < p.length && (p[i] = v)));
  $('m-undo').onclick = () => { const s = undo.pop(); if (!s) return; setPlaying(false); e = JSON.parse(s); t = Math.min(t, e.length); $('m-undo').disabled = !undo.length; fill(); };
  $('m-random').onclick = () => { remember(); const r = randomEmote(); if (e.id) r.id = e.id; e = r; t = 0; error(''); fill(); setPlaying(true); };
  $('m-pick').onchange = (ev) => load(+ev.target.value);
  $('m-name').oninput = (ev) => (e.name = ev.target.value); $('m-emoji').oninput = (ev) => (e.emoji = ev.target.value);
  $('m-cancel').onclick = () => dlg.close(); $('m-delete').onclick = () => { remove(index); dlg.close(); };
  $('maker-form').onsubmit = (ev) => {
    ev.preventDefault();
    if (!e.parts?.length && !e.paint && e.keys.every((k) => k.slice(1).every((v) => !v))) return error('Move something first, so the emote does something.');
    e.name = $('m-name').value.trim().slice(0, 20) || 'Emote'; e.emoji = [...$('m-emoji').value.trim()].slice(0, 4).join('');
    if (save(index, e)) dlg.close(); else error('There is no room left in this browser. Delete an emote first.');
  };

  // ----- timeline -----
  const line = $('m-line'), scrub = (ev) => { setPlaying(false); t = timeAt(ev); const k = e.keys.find((q) => Math.abs(q[0] - t) < e.length * 0.012); if (k) t = k[0]; showTime(); };
  line.onpointerdown = (ev) => { line.setPointerCapture(ev.pointerId); scrub(ev); };
  line.onpointermove = (ev) => line.hasPointerCapture(ev.pointerId) && scrub(ev);
  line.onkeydown = (ev) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -99, End: 99 }[ev.key]; if (d && ev.target === line) { ev.preventDefault(); setPlaying(false); t = clamp(t + d, 0, e.length); showTime(); } };

  // ----- dragging in the 3D view -----
  const ray = new THREE.Raycaster(), P = new THREE.Vector3(), plane = new THREE.Plane(), hit = new THREE.Vector3(), Q = new THREE.Quaternion(), pt = new THREE.Vector2();
  const aim = (ev) => { const r = cv.getBoundingClientRect(); ray.setFromCamera(pt.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera); return r; };
  cv.onpointerdown = (ev) => {
    cv.setPointerCapture(ev.pointerId); cv.focus();
    const r = aim(ev); let best = -1, near = 34;
    const arrow = arrows.visible && ray.intersectObjects(arrows.children.filter((a) => a.visible), true)[0];
    if (arrow) {
      setPlaying(false); const axis = new THREE.Vector3().setComponent(arrow.object.parent.userData.axis, 1).applyQuaternion(arrows.quaternion), to = camera.getWorldDirection(new THREE.Vector3());
      drag = { x: ev.clientX, y: ev.clientY, part, saved: false, axis, pose: now() };
      plane.setFromNormalAndCoplanarPoint(to.addScaledVector(axis, -to.dot(axis)).normalize(), arrows.position); drag.from = (ray.ray.intersectPlane(plane, hit) ?? arrow.point).clone(); return;
    }
    for (const i of [0, 1, 2, 3, HEAD, ...(e.parts ?? []).map((_, k) => MORE + k)]) { partAt(i, P).project(camera); const d = Math.hypot(((P.x + 1) / 2) * r.width - (ev.clientX - r.left), ((1 - P.y) / 2) * r.height - (ev.clientY - r.top)); if (d < near) { near = d; best = i; } }
    if (best < 0 && ray.intersectObject(av.root, true).length) best = 4;
    drag = { x: ev.clientX, y: ev.clientY, part: best, saved: false };
    if (best < 0) return;
    if (best === HEAD) { pickMode('Move'); pickPart(HEAD); setPlaying(false); drag.pose = now(); return; }
    if (mode !== 'Move') { drag.part = best >= MORE ? best : 4; pickPart(drag.part); return; }
    pickPart(best); setPlaying(false);
    partAt(best, P); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), P); ray.ray.intersectPlane(plane, hit); drag.from = hit.clone(); drag.pose = now();
  };
  cv.onpointermove = (ev) => {
    if (!drag || !cv.hasPointerCapture(ev.pointerId)) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (drag.part < 0) { orbit[0] -= dx * 0.01; orbit[1] = clamp(orbit[1] + dy * 0.008, -0.3, 1.5); drag.x = ev.clientX; drag.y = ev.clientY; return; }
    if (!drag.saved) { if (Math.hypot(dx, dy) < 3) return; remember(); drag.saved = true; }
    if (drag.part === HEAD) { // seen from the side it bends forward, seen from the front it leans
      const p = [...drag.pose], side = Math.sin(orbit[0]), face = Math.cos(orbit[0]);
      p[17] = clamp(p[17] - dx * 0.008 * face, -6.28, 6.28); p[15] = clamp(p[15] + dy * 0.008 * Math.abs(face) + dx * -0.008 * side, -6.28, 6.28); return put(p);
    }
    if (mode === 'Move') {
      aim(ev); if (!ray.ray.intersectPlane(plane, hit)) return;
      const p = [...drag.pose], o = offAt(drag.part), v = hit.sub(drag.from); if (drag.axis) v.copy(drag.axis).multiplyScalar(hit.dot(drag.axis));
      if (drag.part !== 4) v.applyQuaternion(Q.copy(av.root.quaternion).invert()).divideScalar(av.root.scale.x); // hands and feet move inside the body's own space
      v.toArray().forEach((n, i) => (p[o + i] = clamp(p[o + i] + n, -2.4, 2.4))); put(p);
    } else {
      const p = now(), o = turnAt(drag.part); if (mode === 'Rotate') { if (ev.shiftKey) p[o + 2] -= dx * 0.01; else { p[o + 1] += dx * 0.012; p[o] += dy * 0.012; } } else p[o + 3] = clamp(p[o + 3] - dy * 0.006, -0.7, 1.5);
      for (const i of [o, o + 1, o + 2]) p[i] = clamp(p[i], -12.6, 12.6);
      drag.x = ev.clientX; drag.y = ev.clientY; put(p);
    }
  };
  cv.onpointerup = cv.onpointercancel = () => (drag = null);
  cv.addEventListener('wheel', (ev) => { ev.preventDefault(); orbit[2] = clamp(orbit[2] * (1 + Math.sign(ev.deltaY) * 0.1), 2, 11); }, { passive: false });
  cv.onkeydown = (ev) => { const d = { ArrowLeft: [0, -0.05], ArrowRight: [0, 0.05], ArrowUp: [1, 0.05], ArrowDown: [1, -0.05], PageUp: [2, 0.05], PageDown: [2, -0.05] }[ev.key]; if (d) { ev.preventDefault(); change((p) => { if (part === HEAD) p[d[0] ? 15 : 17] -= d[1]; else p[offAt(part) + d[0]] += d[1]; }); } };
  dlg.addEventListener('keydown', (ev) => {
    if (ev.target.matches('input:not([type=range]):not([type=checkbox])')) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); $('m-undo').click(); }
    else if (!ev.ctrlKey && !ev.metaKey && '123'.includes(ev.key) && !ev.target.matches('select')) pickMode(['Move', 'Rotate', 'Scale'][ev.key - 1]);
  });

  return (i = -1, from) => { start(); av.setLook({ ...look }); load(i, from); if (!dlg.open) open(); last = performance.now(); requestAnimationFrame(frame); };
}
