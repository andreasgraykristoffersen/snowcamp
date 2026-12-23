// Voice chat. Whoever turns the mic on opens one connection to each listener,
// so a connection only ever carries sound one way and never needs renegotiating.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };

export class Voice {
  constructor(send) {
    this.send = send;
    this.out = new Map(); // id -> connection I talk through
    this.in = new Map();  // id -> connection I hear
    this.stream = null;
    this.muted = new Set();
    this.volume = 1;
  }
  get on() { return !!this.stream; }
  unlock() { this.ctx ??= new AudioContext(); if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }

  async start(ids) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.stream = stream;
    this.meter = this.listen(stream);
    ids().forEach((id) => this.callTo(id));
  }
  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = this.meter = null;
    for (const c of this.out.values()) c.pc.close();
    this.out.clear();
  }
  link(map, id, side) {
    map.get(id)?.pc.close();
    const pc = new RTCPeerConnection(ICE), c = { pc, wait: [], ready: false };
    map.set(id, c);
    pc.onicecandidate = (e) => e.candidate && this.send({ t: 'rtc', to: id, side, ice: e.candidate });
    return c;
  }
  async callTo(id) {
    if (!this.stream) return;
    const { pc } = this.link(this.out, id, 'talk');
    for (const t of this.stream.getAudioTracks()) pc.addTrack(t, this.stream);
    try {
      await pc.setLocalDescription();
      this.send({ t: 'rtc', to: id, side: 'talk', sdp: pc.localDescription });
    } catch (e) { if (pc.signalingState !== 'closed') console.warn('Voice call failed', e); }
  }
  // 'talk' comes from the person speaking, 'hear' from the person listening
  async signal({ from, side, sdp, ice }) {
    let c = side === 'talk' ? this.in.get(from) : this.out.get(from);
    try {
      if (sdp) {
        if (side === 'talk') {
          this.drop(from);
          c = this.link(this.in, from, 'hear');
          c.pc.ontrack = (e) => this.hear(c, e.streams[0]);
        }
        if (!c) return;
        await c.pc.setRemoteDescription(sdp);
        c.ready = true;
        if (side === 'talk') {
          await c.pc.setLocalDescription();
          this.send({ t: 'rtc', to: from, side: 'hear', sdp: c.pc.localDescription });
        }
        for (const i of c.wait.splice(0)) await c.pc.addIceCandidate(i);
      } else if (ice && c) {
        if (c.ready) await c.pc.addIceCandidate(ice); else c.wait.push(ice);
      }
    } catch (e) { if (c?.pc.signalingState !== 'closed') console.warn('Voice setup failed', e); }
  }
  listen(stream) {
    const ctx = this.unlock(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    return { src, an, data: new Uint8Array(an.fftSize) };
  }
  hear(c, stream) {
    // Chrome only feeds remote sound into WebAudio while an audio element holds it
    c.tag = new Audio(); c.tag.muted = true; c.tag.srcObject = stream; c.tag.play().catch(() => {});
    Object.assign(c, this.listen(stream));
    c.gain = this.ctx.createGain(); c.pan = this.ctx.createStereoPanner(); c.gain.gain.value = 0;
    c.src.connect(c.gain).connect(c.pan).connect(this.ctx.destination);
  }
  place(id, distance, side) { // louder up close, and from the right direction
    const c = this.in.get(id);
    if (!c?.gain) return;
    const near = distance > 90 ? 0 : Math.max(0.06, Math.min(1, 1 - (distance - 4) / 24));
    c.gain.gain.setTargetAtTime(this.muted.has(id) ? 0 : near * near * this.volume, this.ctx.currentTime, 0.08);
    c.pan.pan.setTargetAtTime(side * 0.6, this.ctx.currentTime, 0.08);
  }
  loud(m) {
    if (!m?.an) return false;
    m.an.getByteTimeDomainData(m.data);
    let sum = 0;
    for (const v of m.data) sum += (v - 128) ** 2;
    return Math.sqrt(sum / m.data.length) > 3;
  }
  talking(id) { return this.loud(this.in.get(id)); }
  get meTalking() { return this.loud(this.meter); }
  drop(id) { const c = this.in.get(id); if (c) { c.pc.close(); c.gain?.disconnect(); if (c.tag) c.tag.srcObject = null; this.in.delete(id); } }
  forget(id) { this.drop(id); this.out.get(id)?.pc.close(); this.out.delete(id); }
  forgetAll() { for (const id of new Set([...this.in.keys(), ...this.out.keys()])) this.forget(id); }
}

// Small sounds made on the spot, so there are no audio files to load
export class Sfx {
  constructor(voice) { this.voice = voice; this.on = true; this.next = 0; }
  noise(len, freq, vol, type = 'lowpass') {
    const ctx = this.voice.ctx;
    if (!ctx || !this.on || vol < 0.004) return;
    const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination); s.start();
  }
  throw() { this.noise(0.2, 1500, 0.12, 'bandpass'); }
  splat(d) { this.noise(0.24, 900, 0.5 / (1 + d * 0.25)); }
  step(ice) { this.noise(ice ? 0.05 : 0.1, ice ? 3500 : 2100, 0.05, 'bandpass'); }
  pop() {
    const ctx = this.voice.ctx;
    if (!ctx || !this.on) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(780, t + 0.07);
    g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(t + 0.15);
  }
  fire(t, d) { if (t > this.next && d < 13) { this.next = t + 0.05 + Math.random() * 0.35; this.noise(0.035, 1800 + Math.random() * 2500, 0.12 * (1 - d / 13) * Math.random(), 'bandpass'); } }
}
