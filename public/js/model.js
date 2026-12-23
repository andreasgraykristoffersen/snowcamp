// Your own 3D file as a character: open it, shrink it to one small file, share it, and give it moving arms and legs.
import * as THREE from 'three';

export const FORMATS = '.glb,.gltf,.obj,.fbx,.stl,.ply,.mtl,.bin,.png,.jpg,.jpeg,.webp';
export const HEIGHT = 1.75;
const MAX_TRIS = 60000, MAX_PARTS = 24, MAX_BYTES = 4e6, MAGIC = 0x31474e4c; // "LNG1"
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==';
const MAIN = ['glb', 'gltf', 'obj', 'fbx', 'stl', 'ply'];
const ext = (f) => f.name.split('.').pop().toLowerCase();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6))); return t * t * (3 - 2 * t); };
export class ModelError extends Error {}

// ---------- opening a file ----------
async function open(files) {
  const main = MAIN.map((k) => files.find((f) => ext(f) === k)).find(Boolean);
  if (!main) throw new ModelError('Pick a .glb, .gltf, .obj, .fbx, .stl or .ply file.');
  if (main.size > 120e6) throw new ModelError('That file is over 120 MB. Try a smaller one.');
  const kind = ext(main), urls = new Map(files.map((f) => [f.name.toLowerCase(), URL.createObjectURL(f)])), missing = new Set();
  const manager = new THREE.LoadingManager(); let busy = false;
  manager.onStart = () => (busy = true); manager.onLoad = () => (busy = false);
  manager.setURLModifier((u) => { // only use the files you picked, never the internet
    if (/^(blob|data):/.test(u)) return u;
    const name = decodeURIComponent(u).split(/[\\/]/).pop().toLowerCase();
    if (!urls.has(name)) missing.add(name);
    return urls.get(name) ?? BLANK;
  });
  try {
    let object, tint = false;
    if (kind === 'glb' || kind === 'gltf') {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      try { object = (await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parseAsync(await main.arrayBuffer(), '')).scene; }
      catch (e) {
        if (/draco/i.test(e.message)) throw new ModelError('That file is squeezed with Draco, which does not work here. Export it without compression.');
        if (missing.size) throw new ModelError(`That file also needs ${[...missing].slice(0, 3).join(', ')}. Pick all the files together.`);
        throw e;
      }
    } else if (kind === 'obj') {
      const [{ OBJLoader }, { MTLLoader }] = await Promise.all([import('three/addons/loaders/OBJLoader.js'), import('three/addons/loaders/MTLLoader.js')]);
      const loader = new OBJLoader(manager), mtl = files.find((f) => ext(f) === 'mtl'), words = await main.text();
      if (mtl) { const m = new MTLLoader(manager).parse(await mtl.text(), ''); m.preload(); loader.setMaterials(m); }
      object = loader.parse(words); tint = !mtl;
      if (tint) object.traverse((m) => { if (m.geometry?.attributes.color) tint = false; });
    } else if (kind === 'fbx') object = new (await import('three/addons/loaders/FBXLoader.js')).FBXLoader(manager).parse(await main.arrayBuffer(), '');
    else {
      const { STLLoader } = kind === 'stl' ? await import('three/addons/loaders/STLLoader.js') : {}, { PLYLoader } = kind === 'ply' ? await import('three/addons/loaders/PLYLoader.js') : {};
      const g = new (STLLoader ?? PLYLoader)(manager).parse(await main.arrayBuffer());
      tint = !g.attributes.color;
      object = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: !tint }));
    }
    for (let i = 0; busy && i < 200; i++) await new Promise((r) => setTimeout(r, 50)); // pictures
    return await bake(object, tint);
  } finally { urls.forEach((u) => URL.revokeObjectURL(u)); }
}

// ---------- everything into a few simple meshes ----------
async function bake(object, tint) {
  object.updateMatrixWorld(true);
  const meshes = []; let n = 0;
  object.traverseVisible((m) => {
    if (!m.isMesh || !m.geometry?.attributes.position) return;
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    meshes.push(m); n += Math.floor((m.geometry.index ?? m.geometry.attributes.position).count / 3) * 3;
  });
  if (!n) throw new ModelError('No 3D shape found in that file.');
  if (n > 4.5e6) throw new ModelError('That model has over 1.5 million triangles. Try a simpler one.');
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), W = new Uint8Array(n);
  const parts = [], byTex = new Map(), v = new THREE.Vector3(), q = new THREE.Vector3(), uv = new THREE.Vector2(), c = new THREE.Color(), white = new THREE.Color(1, 1, 1), nm = new THREE.Matrix3();
  const partOf = (map) => {
    const id = map?.image ? map.source.uuid : '';
    if (!byTex.has(id)) { if (id && parts.length >= MAX_PARTS - 1) return partOf(null); byTex.set(id, parts.length); parts.push(id ? map : null); }
    return byTex.get(id);
  };
  let o = 0;
  for (const m of meshes) {
    const g = m.geometry, a = g.attributes, ix = g.index, total = Math.floor((ix ?? a.position).count / 3) * 3, list = Array.isArray(m.material);
    nm.getNormalMatrix(m.matrixWorld);
    for (const s of list && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
      const mt = list ? m.material[s.materialIndex] : m.material, map = mt?.map, w = partOf(map), tex = parts[w] ? map : null, uvs = tex && (a[tex.channel ? `uv${tex.channel}` : 'uv'] ?? a.uv), base = mt?.color ?? white, painted = mt?.vertexColors && a.color;
      tex?.updateMatrix();
      const end = Math.min(total, s.start + s.count);
      for (let k = s.start; k < end && o < n; k++, o++) {
        const i = ix ? ix.getX(k) : k;
        m.getVertexPosition(i, v); q.fromBufferAttribute(a.normal, i);
        if (m.isSkinnedMesh) { q.multiplyScalar(0.01).add(q.clone().fromBufferAttribute(a.position, i)); m.applyBoneTransform(i, q); q.applyMatrix4(m.matrixWorld); v.applyMatrix4(m.matrixWorld); q.sub(v); }
        else { v.applyMatrix4(m.matrixWorld); q.applyMatrix3(nm); }
        q.normalize(); P.set([v.x, v.y, v.z], o * 3); N.set([q.x || 0, q.y || 0, q.z || 0], o * 3);
        if (uvs) { uv.fromBufferAttribute(uvs, i).applyMatrix3(tex.matrix); U[o * 2] = uv.x; U[o * 2 + 1] = tex.flipY ? uv.y : 1 - uv.y; }
        c.copy(base); if (painted) { c.r *= a.color.getX(i); c.g *= a.color.getY(i); c.b *= a.color.getZ(i); }
        C.set([c.r, c.g, c.b], o * 3); W[o] = w;
      }
    }
  }
  n = o - (o % 3);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) { const x = P[i]; if (!Number.isFinite(x)) throw new ModelError('That model has broken points in it.'); if (x < lo[i % 3]) lo[i % 3] = x; if (x > hi[i % 3]) hi[i % 3] = x; }
  const long = Math.max(...hi.map((x, i) => x - lo[i]));
  if (!(long > 0)) throw new ModelError('That model is empty.');
  for (let i = 0; i < n * 3; i++) P[i] = (P[i] - lo[i % 3]) / long;

  let mesh = n / 3 <= MAX_TRIS * 1.5 ? weld(P, N, U, C, W, n, 4096, true) : null;
  for (let res = 260; !mesh || mesh.tris > MAX_TRIS; res = Math.floor(res * 0.8)) mesh = weld(P, N, U, C, W, n, res, false);
  const pictures = await Promise.all(parts.map((t) => (t ? picture(t, parts.length <= 3 ? 1024 : parts.length <= 8 ? 512 : 256) : null)));
  return pack(mesh, pictures, tint, hi.map((x, i) => (x - lo[i]) / long));
}

// Join corners that are in the same spot. A coarse grid also removes small triangles.
function weld(P, N, U, C, W, n, res, fine) {
  const seen = new Map(), spot = new Map(), from = [], at = [], sum = [], tri = [], nq = fine ? 12 : 1, uq = fine ? 2048 : 24, R = res + 1;
  let tris = 0; const id = [0, 0, 0], cell = [0, 0, 0];
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) { const j = (i + k) * 3; cell[k] = Math.round(P[j] * res) + R * (Math.round(P[j + 1] * res) + R * Math.round(P[j + 2] * res)); }
    if (cell[0] === cell[1] || cell[1] === cell[2] || cell[0] === cell[2]) continue;
    for (let k = 0; k < 3; k++) {
      const a = i + k, j = a * 3;
      let h = W[a] + 1;
      for (const x of [Math.round(U[a * 2] * uq), Math.round(U[a * 2 + 1] * uq), Math.round(N[j] * nq), Math.round(N[j + 1] * nq), Math.round(N[j + 2] * nq), Math.round((C[j] * 4 + C[j + 1] * 64 + C[j + 2] * 1024) * 4)]) h = Math.imul(h ^ x, 0x01000193) + 0x9e37 | 0;
      const key = cell[k] * 65536 + ((h ^ (h >>> 16)) & 65535);
      let x = seen.get(key);
      if (x === undefined) { x = from.length; seen.set(key, x); from.push(a); sum.push(0, 0, 0); let s = spot.get(cell[k]); if (s === undefined) spot.set(cell[k], (s = a)); at.push(s); }
      sum[x * 3] += N[j]; sum[x * 3 + 1] += N[j + 1]; sum[x * 3 + 2] += N[j + 2]; id[k] = x;
    }
    (tri[W[i]] ??= []).push(id[0], id[1], id[2]); tris++;
  }
  return { P, U, C, from, at, sum, tri, tris };
}

async function picture(t, max) {
  const im = t.image, w = im.width, h = im.height, s = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas');
  if (!w || !h) return null;
  cv.width = Math.max(1, Math.round(w * s)); cv.height = Math.max(1, Math.round(h * s));
  const x = cv.getContext('2d');
  if (im.data) { // raw pixels
    if (im.data.length !== w * h * 4) return null;
    const raw = document.createElement('canvas'); raw.width = w; raw.height = h; raw.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.data), w, h), 0, 0); x.drawImage(raw, 0, 0, cv.width, cv.height);
  } else x.drawImage(im, 0, 0, cv.width, cv.height);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', 0.82));
  return blob && { type: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) };
}

function pack(m, pictures, tint, box) {
  const chunks = [], head = { tint, box, parts: [] };
  m.tri.forEach((tri, w) => {
    const local = new Map(), use = [], idx = new Uint32Array(tri.length);
    tri.forEach((x, i) => { let y = local.get(x); if (y === undefined) { local.set(x, (y = use.length)); use.push(x); } idx[i] = y; });
    const k = use.length, pos = new Uint16Array(k * 3), nor = new Int8Array(k * 3), uv = new Float32Array(k * 2), col = new Uint8Array(k * 3), c = new THREE.Color();
    use.forEach((x, i) => {
      const a = m.from[x], p = m.at[x], l = Math.hypot(m.sum[x * 3], m.sum[x * 3 + 1], m.sum[x * 3 + 2]) || 1;
      for (let j = 0; j < 3; j++) { pos[i * 3 + j] = Math.round(m.P[p * 3 + j] * 65535); nor[i * 3 + j] = Math.round((m.sum[x * 3 + j] / l) * 127); }
      uv[i * 2] = m.U[a * 2]; uv[i * 2 + 1] = m.U[a * 2 + 1];
      c.setRGB(m.C[a * 3], m.C[a * 3 + 1], m.C[a * 3 + 2]).convertLinearToSRGB(); [c.r, c.g, c.b].forEach((n, j) => (col[i * 3 + j] = Math.round(Math.min(1, Math.max(0, n)) * 255)));
    });
    const pic = pictures[w];
    head.parts.push({ v: k, i: idx.length, pic: pic?.bytes.length ?? 0, type: pic?.type });
    chunks.push(pos, nor, uv, col, idx, ...(pic ? [pic.bytes] : []));
  });
  const words = new TextEncoder().encode(JSON.stringify(head)), size = 8 + words.length + chunks.reduce((s, x) => s + x.byteLength, 0), out = new Uint8Array(size), dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true); dv.setUint32(4, words.length, true); out.set(words, 8);
  let o = 8 + words.length;
  for (const x of chunks) { out.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), o); o += x.byteLength; }
  if (size > MAX_BYTES) throw new ModelError('That model is still too big after shrinking. Try a simpler one.');
  return out.buffer;
}

// Models come from other people too, so every number is checked before use
async function unpack(buf) {
  const dv = new DataView(buf), bad = () => { throw new Error('bad model'); };
  if (buf.byteLength > MAX_BYTES + 1e5 || dv.getUint32(0, true) !== MAGIC) bad();
  let o = 8 + dv.getUint32(4, true);
  if (o > 20000) bad();
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8)));
  const take = (T, n) => { const b = n * T.BYTES_PER_ELEMENT; if (!Number.isInteger(n) || n < 0 || o + b > buf.byteLength) bad(); const s = new T(buf.slice(o, o + b)); o += b; return s; };
  if (!Array.isArray(head.parts) || !head.parts.length || head.parts.length > MAX_PARTS + 1) bad();
  const parts = []; let tris = 0;
  for (const p of head.parts) {
    const pos = Float32Array.from(take(Uint16Array, p.v * 3), (x) => x / 65535), nor = Float32Array.from(take(Int8Array, p.v * 3), (x) => x / 127), uv = take(Float32Array, p.v * 2), raw = take(Uint8Array, p.v * 3), idx = take(Uint32Array, p.i);
    if ((tris += p.i / 3) > MAX_TRIS + 1 || p.i % 3 || idx.some((x) => x >= p.v) || uv.some((x) => !Number.isFinite(x))) bad();
    const col = Float32Array.from(raw, (x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    let img = null, clear = false;
    if (p.pic) {
      const bm = await createImageBitmap(new Blob([take(Uint8Array, p.pic)], { type: /^image\/(webp|png|jpeg)$/.test(p.type) ? p.type : 'image/webp' }));
      if (bm.width > 2048 || bm.height > 2048) bad();
      img = document.createElement('canvas'); img.width = bm.width; img.height = bm.height; const x = img.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0);
      const d = x.getImageData(0, 0, img.width, img.height).data; let holes = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 100) holes++;
      clear = holes > d.length / 4 / 200;
    }
    parts.push({ pos, nor, uv, col, idx, img, clear });
  }
  return { tint: !!head.tint, parts };
}

// ---------- keeping and sharing ----------
const cache = new Map();
const shelf = () => caches.open('lounge-models'); // my own model, kept in this browser
export function getModel(id) {
  if (!cache.has(id)) {
    const job = (async () => {
      const mine = await shelf().then((s) => s.match(`/model/${id}`)).catch(() => null), r = mine ?? (await fetch(`/model/${id}`));
      if (!r.ok) throw new Error('model not here');
      return unpack(await r.arrayBuffer());
    })();
    cache.set(id, job); job.catch(() => cache.delete(id));
    if (cache.size > 24) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
async function post(buf) {
  const r = await fetch('/model', { method: 'POST', body: buf, headers: { 'Content-Type': 'application/octet-stream' } });
  if (!r.ok) throw new ModelError('The server did not take that model. Try again in a minute.');
  return (await r.json()).id;
}
export async function addModel(files) {
  const buf = await open([...files]), id = await post(buf);
  try { const s = await shelf(); for (const k of await s.keys()) await s.delete(k); await s.put(`/model/${id}`, new Response(buf)); } catch { /* private window */ }
  const data = await getModel(id), tip = [...files].some((f) => ext(f) === 'stl') ? 1 : 0, b = bounds(data, tip, 0), // print files lie on their back
    [w, h, d] = b.hi.map((x, i) => x - b.lo[i]);
  return { id, size: 1, turn: 0, tip, limbs: h >= w * 0.8 && h > d * 1.4 }; // looks like a person: move arms and legs
}
// The server forgets models when it restarts, so give it mine again
export async function shareAgain(id) {
  if ((await fetch(`/model/${id}`, { method: 'HEAD' })).ok) return false;
  const mine = await (await shelf()).match(`/model/${id}`);
  if (!mine) return false;
  await post(await mine.arrayBuffer());
  return true;
}

// ---------- the body ----------
// Quarter turns: tip stands a lying model up, turn makes it face forward
function rotate(x, y, z, tip, turn) {
  for (let i = 0; i < tip; i++) [y, z] = [z, -y];
  for (let i = 0; i < turn; i++) [x, z] = [z, -x];
  return [x, y, z];
}
function bounds(data, tip, turn) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { pos } of data.parts) for (let i = 0; i < pos.length; i += 3) rotate(pos[i], pos[i + 1], pos[i + 2], tip, turn).forEach((v, k) => { if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; });
  return { lo, hi };
}

export class ModelBody {
  constructor(data, { tip, turn, limbs }) {
    this.group = new THREE.Group(); this.tinted = []; this.junk = [];
    const { lo, hi } = bounds(data, tip, turn), [w, h, d] = hi.map((x, i) => x - lo[i]), s = Math.min(HEIGHT / (h || 1), 2.6 / Math.max(w, d));
    this.tall = h * s;
    const parts = data.parts.map((p) => {
      const pos = new Float32Array(p.pos.length), nor = new Float32Array(p.pos.length);
      for (let i = 0; i < pos.length; i += 3) {
        const [x, y, z] = rotate(p.pos[i], p.pos[i + 1], p.pos[i + 2], tip, turn);
        pos[i] = (x - (lo[0] + hi[0]) / 2) * s; pos[i + 1] = (y - lo[1]) * s; pos[i + 2] = (z - (lo[2] + hi[2]) / 2) * s;
        nor.set(rotate(p.nor[i], p.nor[i + 1], p.nor[i + 2], tip, turn), i);
      }
      return { ...p, pos, nor };
    });
    const rig = limbs ? this.findLimbs(parts) : null;
    for (const [pi, p] of parts.entries()) {
      const g = new THREE.BufferGeometry();
      for (const [k, a, n] of [['position', p.pos, 3], ['normal', p.nor, 3], ['uv', p.uv, 2], ['color', p.col, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, n));
      g.setIndex(new THREE.BufferAttribute(p.idx, 1));
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
      if (p.img) { const t = new THREE.CanvasTexture(p.img); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; m.map = m.emissiveMap = t; m.emissive.setScalar(0.22); if (p.clear) m.alphaTest = 0.5; this.junk.push(t); }
      if (data.tint) this.tinted.push(m); else if (!p.img) m.color.setScalar(1.25); // a little brighter, like the normal characters
      let mesh;
      if (rig) {
        const n = p.pos.length / 3, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { const [arm, leg, side] = rig.weigh(pi, i); si[i * 4 + 1] = 1 + side; si[i * 4 + 2] = 3 + side; sw[i * 4] = 1 - arm - leg; sw[i * 4 + 1] = arm; sw[i * 4 + 2] = leg; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        mesh = new THREE.SkinnedMesh(g, m);
      } else mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true; mesh.frustumCulled = false; this.group.add(mesh); this.junk.push(g, m);
    }
    if (rig) {
      this.bones = [0, 1, 2, 3, 4].map((i) => { const b = new THREE.Bone(); if (i) b.position.copy(rig.pivots[i - 1]); this.group.add(b); return b; });
      this.rest = rig.rest; this.group.updateMatrixWorld(true);
      const sk = new THREE.Skeleton(this.bones); this.junk.push(sk);
      this.group.children.forEach((m) => m.isSkinnedMesh && m.bind(sk, m.matrixWorld));
    }
  }

  // Guess where arms and legs are from the shape alone
  findLimbs(parts) {
    const H = this.tall, each = (f) => parts.forEach(({ pos }, pi) => { for (let i = 0; i < pos.length; i += 3) f(pos[i], pos[i + 1], pos[i + 2], pi, i / 3); });
    let wide = 0, chest = 0;
    each((x) => { wide = Math.max(wide, Math.abs(x)); });
    for (const { pos, idx } of parts) for (let i = 0; i < idx.length; i++) { // chest width, measured where edges cross chest height
      const a = idx[i] * 3, b = idx[i % 3 === 2 ? i - 2 : i + 1] * 3, ya = pos[a + 1], yb = pos[b + 1];
      for (const y of [0.53 * H, 0.56 * H, 0.59 * H]) if ((ya - y) * (yb - y) <= 0 && ya !== yb) chest = Math.max(chest, Math.abs(pos[a] + ((pos[b] - pos[a]) * (y - ya)) / (yb - ya)));
    }
    chest ||= wide / 2;
    const spread = wide > chest * 1.6; // arms out to the sides
    let handY = 0, n = 0; each((x, y) => { if (Math.abs(x) > wide * 0.85) { handY += y; n++; } });
    const armX = spread ? chest * 0.95 : chest * 0.62, armY = spread ? Math.min(0.82 * H, Math.max(0.68 * H, handY / (n || 1))) : 0.77 * H;
    let footX = 0, fn = 0; each((x, y) => { if (y < 0.08 * H) { footX += Math.abs(x); fn++; } });
    footX = footX / (fn || 1); const hip = 0.47 * H;
    const [from, to] = spread ? [chest * 1.02, chest * 1.3] : [armX * 0.92, armX * 1.25];
    const whole = this.findPieces(parts), weigh = (pi, i) => {
      let x = parts[pi].pos[i * 3], y = parts[pi].pos[i * 3 + 1];
      const side = x >= 0 ? 0 : 1, b = whole(pi, i); x = Math.abs(x);
      if ((b.x1 < 0.02 * H || b.x0 > -0.02 * H) && b.y1 - b.y0 < 0.65 * H) { // a loose block, like on a blocky character, moves as one piece
        const cx = Math.abs(b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, sd = b.x0 + b.x1 >= 0 ? 0 : 1;
        if (cx > (spread ? chest * 0.9 : armX * 1.05) && cy > 0.3 * H && cy < armY + 0.1 * H) return [1, 0, sd];
        return [0, cy < hip && b.y1 < 0.6 * H ? 1 : 0, sd];
      }
      const arm = smooth(from, to, x) * smooth(0.28 * H, 0.35 * H, y) * (1 - smooth(armY + 0.06 * H, armY + 0.13 * H, y));
      return [arm, (1 - arm) * (1 - smooth(hip - 0.09 * H, hip + 0.02 * H, y)) * smooth(0, 0.03 * H, x), side];
    };
    const sum = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
    each((x, y, z, pi, i) => { const [a, l, s] = weigh(pi, i); for (const [k, w] of [[s, a], [2 + s, l]]) { const q = sum[k]; q[0] += x * w; q[1] += y * w; q[2] += z * w; q[3] += w; } });
    const pivots = [[armX, armY], [-armX, armY], [footX, hip], [-footX, hip]].map(([x, y], i) => new THREE.Vector3(x, y, i < 2 && sum[i][3] ? sum[i][2] / sum[i][3] : 0));
    const rest = pivots.map((p, i) => { const q = sum[i], v = new THREE.Vector3(0, -1, 0); if (q[3] && i < 2) { v.set(q[0] / q[3], q[1] / q[3], q[2] / q[3]).sub(p); if (v.lengthSq() < 1e-6) v.set(0, -1, 0); } return v.normalize(); });
    return { weigh, pivots, rest };
  }

  // Which loose piece each point belongs to, and how big that piece is
  findPieces(parts) {
    const start = []; let n = 0; for (const p of parts) { start.push(n); n += p.pos.length / 3; }
    const up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, spot = new Map(), box = new Map();
    parts.forEach(({ pos, idx }, pi) => {
      for (let i = 0; i < pos.length; i += 3) { const k = `${Math.round(pos[i] * 2000)},${Math.round(pos[i + 1] * 2000)},${Math.round(pos[i + 2] * 2000)}`, me = start[pi] + i / 3; if (spot.has(k)) up[top(me)] = top(spot.get(k)); else spot.set(k, me); }
      for (let i = 0; i < idx.length; i += 3) for (const j of [1, 2]) up[top(start[pi] + idx[i + j])] = top(start[pi] + idx[i]);
    });
    parts.forEach(({ pos }, pi) => { for (let i = 0; i < pos.length; i += 3) { const k = top(start[pi] + i / 3), x = pos[i], y = pos[i + 1]; let b = box.get(k); if (!b) box.set(k, (b = { x0: x, x1: x, y0: y, y1: y })); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } });
    return (pi, i) => box.get(top(start[pi] + i));
  }

  // Point each arm and leg the way the normal character's hands and shoes go
  aim(arms, legs) {
    if (!this.bones) return;
    arms.forEach((a, i) => {
      const s = i ? -1 : 1;
      V.set(0, -0.42 * a.scale.y, 0).applyEuler(a.rotation).add(a.position); V.x -= s * 0.27; V.y -= 1.13;
      V.x -= s * 0.17 * Math.min(1, Math.max(0, -V.y / 0.33)); // hang closer to the body
      if (V.lengthSq() < 1e-4) V.set(0, -1, 0);
      this.bones[1 + i].quaternion.setFromUnitVectors(this.rest[i], V.normalize());
    });
    legs.forEach((l, i) => { V.set(l.position.x - (i ? -0.18 : 0.18), l.position.y - 0.8, l.position.z * 1.4); if (V.lengthSq() < 1e-4) V.set(0, -1, 0); this.bones[3 + i].quaternion.setFromUnitVectors(this.rest[2 + i], V.normalize()); });
  }
  paint(color) { for (const m of this.tinted) { m.color.set(color); m.emissive.set(color).multiplyScalar(0.22); } }
  dispose() { this.group.removeFromParent(); for (const x of this.junk) x.dispose(); }
}
const V = new THREE.Vector3();
