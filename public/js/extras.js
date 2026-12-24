// Color wheel, map, piano and football.
import { places, GAP, TRIPS, FIRST } from './world.js';
import { PITCH } from './park.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// ---------- color wheel ----------
function toRgb(h, s, v) { const f = (n) => { const k = (n + h * 6) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); }; return [f(5), f(3), f(1)]; }
const toHex = (h, s, v) => '#' + toRgb(h, s, v).map((n) => n.toString(16).padStart(2, '0')).join('');
function toHsv(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, v ? d / v : 0, v];
}
export function colorWheel(onPick) {
  const cv = $('wheel'), x = cv.getContext('2d'), R = 140, img = x.createImageData(280, 280);
  let [h, s, v] = [0, 0, 1];
  for (let py = 0; py < 280; py++) for (let px = 0; px < 280; px++) {
    const dx = px - R, dy = py - R, r = Math.hypot(dx, dy) / R;
    if (r <= 1) img.data.set([...toRgb((Math.atan2(dy, dx) / 6.28319 + 1) % 1, r, 1), 255], (py * 280 + px) * 4);
  }
  const paint = () => {
    x.putImageData(img, 0, 0);
    const a = h * 6.28319, px = R + Math.cos(a) * s * (R - 12), py = R + Math.sin(a) * s * (R - 12);
    for (const [w, c] of [[9, '#14211f'], [5, '#fff']]) { x.beginPath(); x.arc(px, py, 11, 0, 7); x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
    $('bright').value = v; if (document.activeElement !== $('hex')) $('hex').value = toHex(h, s, v);
  };
  const picked = (done) => { paint(); onPick(toHex(h, s, v), done); };
  const grab = (e) => { const r = cv.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5; h = (Math.atan2(dy, dx) / 6.28319 + 1) % 1; s = Math.min(1, Math.hypot(dx, dy) * 2.18); picked(false); };
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); grab(e); };
  cv.onpointermove = (e) => e.buttons && grab(e);
  cv.onpointerup = () => picked(true);
  cv.onkeydown = (e) => { const d = { ArrowLeft: [0.02, 0], ArrowRight: [-0.02, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (d) { e.preventDefault(); h = (h + d[0] + 1) % 1; s = Math.max(0, Math.min(1, s + d[1])); picked(true); } };
  $('bright').oninput = (e) => { v = +e.target.value; picked(false); }; $('bright').onchange = () => picked(true);
  $('hex').oninput = (e) => { const t = '#' + e.target.value.trim().replace(/^#/, '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(t)) { [h, s, v] = toHsv(t); picked(true); } };
  $('hex').onblur = paint;
  return (hex) => { [h, s, v] = toHsv(hex); paint(); };
}

// ---------- map ----------
const LOOKS = [{ cx: 95, cy: 78, k: 4, dz: 1 }, { cx: 385, cy: 150, k: 3.9, dz: 0 }, { cx: 95, cy: 222, k: 2.3, dz: 0 }, { cx: 385, cy: 350, k: 3.3, dz: 0 }, { cx: 95, cy: 358, k: 5, dz: -0.5 }];
TRIPS.forEach(([, , , R], i) => LOOKS.push({ cx: 709 + (i % 3) * 122, cy: 44 + ((i / 3) | 0) * 88, k: 38 / R, dz: 0 })); // the trips are small tiles beside the big map
const spot = (x, z) => { const i = Math.max(0, Math.min(LOOKS.length - 1, Math.round(x / GAP))), m = LOOKS[i]; return [m.cx + (x - i * GAP) * m.k, m.cy + (z - m.dz) * m.k]; };
export function setupMap(go) {
  $('map-svg').innerHTML = `<rect x="31" y="26" width="128" height="104" rx="6" fill="#d9bfa2"/><circle cx="101" cy="59.600" r="17.600" fill="#e8582c" stroke="#e2a63a" stroke-width="3"/><circle cx="101" cy="59.600" r="10" fill="#23786b"/><rect x="137" y="40" width="21" height="40" fill="#a5552d"/><rect x="56" y="38" width="21" height="6" fill="#7d3f26"/><rect x="31" y="32" width="4" height="28" fill="#4a211a"/>
    <rect x="229" y="48" width="300" height="204" rx="10" fill="#6da34a"/><path d="M451 48h68a10 10 0 0 1 10 10v184a10 10 0 0 1-10 10h-68z" fill="#f0cf95"/><path d="M500 48h110a10 10 0 0 1 10 10v184a10 10 0 0 1-10 10h-110z" fill="#3b9bab"/><rect x="258" y="101" width="59" height="98" fill="#4f9445" stroke="#fff"/><path d="M258 150h59" stroke="#fff"/><path d="M379 56h12v188h-12zM326 129h118v10H326z" fill="#e3cdb0"/><circle cx="385" cy="134" r="16" fill="#e3cdb0"/><circle cx="385" cy="134" r="8" fill="#57b6c9"/>
    <circle cx="95" cy="222" r="69" fill="#e4ecfa"/><circle cx="125" cy="210" r="14" fill="#7fb4dc"/><circle cx="95" cy="222" r="4" fill="#ff7a2f"/><rect x="55" y="195" width="16" height="12" fill="#7d4e33" transform="rotate(-31 63 201)"/><circle cx="97" cy="172" r="14" fill="#c9d6ee"/>
    <rect x="454" y="54" width="62" height="14" fill="#f27257"/><rect x="471" y="222" width="133" height="13" fill="#b07a4a"/>
    <rect x="273" y="274" width="224" height="152" rx="10" fill="#6da34a"/><rect x="281" y="305" width="89" height="89" fill="#2f6f3a"/><path d="M290 314h71v71h-71zM300 324h51v51h-51zM311 335h29v29h-29z" fill="none" stroke="#e0c79c" stroke-width="4" stroke-dasharray="26 7"/><rect x="400" y="289" width="82" height="122" fill="#35b0cf"/><path d="M415 408V305H441V391H468V292" fill="none" stroke="#f4b634" stroke-width="7" stroke-dasharray="10 5"/>
    <rect x="35" y="323" width="120" height="75" rx="5" fill="#c08a57"/><rect x="35" y="323" width="40" height="48" fill="#d9694c"/><rect x="75" y="323" width="40" height="48" fill="#3f7fa8"/><rect x="115" y="323" width="40" height="48" fill="#7b62b8"/>${TRIPS.map(([, , , , , [a, b]], i) => { const m = LOOKS[FIRST + i]; return `<rect x="${m.cx - 59}" y="${m.cy - 42}" width="118" height="84" rx="9" fill="${a}"/><circle cx="${m.cx}" cy="${m.cy}" r="38" fill="${b}" opacity=".45"/><circle cx="${m.cx}" cy="${m.cy}" r="17" fill="${b}"/>`; }).join('')}<g id="dots"></g>${Object.entries(places).filter(([, p]) => !p.hidden).map(([n, p]) => { const i = Math.round(p.x / GAP), [x, y] = i < FIRST ? spot(p.x, p.z) : [LOOKS[i].cx, LOOKS[i].cy + 32]; return `<g class="go" role="button" tabindex="0" aria-label="Go to ${n}" data-to="${n}">${i < FIRST ? `<rect x="${x - n.length * 3.6}" y="${y - 11}" width="${n.length * 7.2}" height="22" fill="transparent"/>` : `<rect x="${x - 59}" y="${y - 74}" width="118" height="84" rx="9" fill="transparent"/>`}<text x="${x}" y="${y + 4}">${n}</text></g>`; }).join('')}`;
  $('map-svg').onclick = (e) => { const n = e.target.closest('.go')?.dataset.to; if (n) { $('map').close(); go(n); } };
  $('map-svg').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('map-svg').onclick(e); } };
  $('map-places').replaceChildren(...Object.keys(places).filter((n) => !places[n].hidden).map((n) => make('button', { textContent: n, ariaLabel: `Go to ${n}`, onclick() { $('map').close(); go(n); } })));
}
export function drawDots(people, me) {
  $('dots').replaceChildren(...people.map((p) => {
    const [x, y] = spot(p.pos.x, p.pos.z), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    for (const [k, v] of Object.entries({ cx: x, cy: y, r: p === me ? 7 : 5.5, fill: p.look.body, stroke: p === me ? '#fff' : '#14211f', 'stroke-width': 2 })) c.setAttribute(k, v);
    t.textContent = p.name; c.append(t);
    return c;
  }));
}

// ---------- piano ----------
export function playNote(ctx, n, volume) {
  if (!ctx || volume < 0.01) return;
  const t = ctx.currentTime, f = 261.63 * 2 ** (n / 12), out = ctx.createGain();
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.22 * volume, t + 0.008); out.gain.exponentialRampToValueAtTime(0.0006, t + 1.7);
  out.connect(ctx.destination);
  for (const [m, g, type] of [[1, 1, 'triangle'], [2, 0.3, 'sine'], [3, 0.12, 'sine']]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = type; o.frequency.value = f * m; q.gain.value = g; o.connect(q).connect(out); o.start(t); o.stop(t + 1.75); }
}
export function setupPiano(play) {
  const letters = 'AWSEDFTGYHUJKOLP123456789', names = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'], keys = [];
  let white = 0;
  const hit = (i) => { play(i); keys[i].classList.add('down'); setTimeout(() => keys[i].classList.remove('down'), 170); };
  for (let i = 0; i < 25; i++) {
    const black = names[i % 12].includes(' '), b = make('button', { className: black ? 'k' : 'w', textContent: letters[i], ariaLabel: `${names[i % 12]}, key ${letters[i]}`, onpointerdown(e) { b.releasePointerCapture?.(e.pointerId); hit(i); }, onpointerenter(e) { if (e.buttons) hit(i); }, onclick(e) { if (!e.detail) hit(i); } });
    if (black) b.style.left = `${(white / 15) * 100}%`; else white++;
    keys.push(b); $('keys').append(b);
  }
  $('piano').onkeydown = (e) => { const i = letters.indexOf(e.key.toUpperCase()); if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); hit(i); } };
}

// ---------- football ----------
// Everyone runs the same steps from the last kick, so the ball needs no steady stream of messages
const STEP = 1 / 120, BALL = 0.32, home = [GAP + PITCH.x, BALL, PITCH.z];
export class Football {
  constructor(mesh, onGoal) { this.mesh = mesh; this.onGoal = onGoal; this.touchAt = 0; this.reset(); }
  reset() { this.set([...home], [0, 0, 0]); }
  set(o, v, age = 0) { this.p = [...o]; this.v = [...v]; this.left = 0; this.scored = false; for (let i = 0, n = Math.min(20, age) / STEP; i < n; i++) this.step(); this.mesh.position.set(...this.p); }
  step() {
    const { p, v } = this;
    v[1] -= 12 * STEP;
    const low = p[1] <= BALL + 0.01, drag = Math.exp(-(low ? 0.75 : 0.1) * STEP);
    v[0] *= drag; v[2] *= drag;
    for (let i = 0; i < 3; i++) p[i] += v[i] * STEP;
    if (p[1] < BALL) { p[1] = BALL; v[1] = v[1] < -1 ? -v[1] * 0.58 : 0; }
    const x = p[0] - home[0], z = p[2] - home[2], hw = PITCH.w / 2 + 0.7, hl = PITCH.l / 2, open = Math.abs(x) < PITCH.goal / 2 - 0.1 && p[1] < PITCH.high - 0.1, end = open || Math.abs(z) > hl + 0.75 ? hl + 1 : hl + 0.7;
    if (Math.abs(x) > hw) { p[0] = home[0] + Math.sign(x) * hw; v[0] *= -0.6; }
    if (Math.abs(z) > end) { p[2] = home[2] + Math.sign(z) * end; v[2] *= -0.4; }
    if (!this.scored && open && Math.abs(z) > hl + BALL) { this.scored = true; this.side = z > 0 ? 1 : 0; }
  }
  update(dt) {
    const was = this.scored;
    this.left += dt;
    while (this.left > STEP) { this.step(); this.left -= STEP; }
    this.mesh.position.set(...this.p);
    this.mesh.rotation.x += (this.v[2] * dt) / BALL; this.mesh.rotation.z -= (this.v[0] * dt) / BALL;
    if (this.scored && !was) this.onGoal(this.side);
  }
  near(pos, r) { return Math.hypot(pos.x - this.p[0], pos.z - this.p[2]) < r && Math.abs(pos.y - this.p[1]) < 1.6; }
}
