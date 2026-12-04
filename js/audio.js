// Synthesised sound: little effects and three music loops on a pentatonic scale, all made with Web Audio.
let ctx = null, master = null, sfxGain = null, musGain = null;
const prefs = { sound: true, music: true };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('wuxing-tamer:audio') || '{}')); } catch (e) { /* storage blocked */ }
export const audioPrefs = prefs;
function savePrefs() { try { localStorage.setItem('wuxing-tamer:audio', JSON.stringify(prefs)); } catch (e) { /* storage blocked */ } }

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = prefs.sound ? 0.6 : 0; sfxGain.connect(master);
  musGain = ctx.createGain(); musGain.gain.value = prefs.music ? 0.22 : 0; musGain.connect(master);
  if (wantTrack) playMusic(wantTrack, true);
}
export function setSound(on) { prefs.sound = on; savePrefs(); if (sfxGain) sfxGain.gain.value = on ? 0.6 : 0; }
export function setMusic(on) { prefs.music = on; savePrefs(); if (musGain) musGain.gain.value = on ? 0.22 : 0; }

function tone(freq, dur, { type = 'square', vol = 0.3, at = 0, slide = 0, attack = 0.005, dest = sfxGain } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.3, at = 0, freq = 1200, q = 1, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
}
const SFX = {
  click: () => tone(880, 0.05, { type: 'triangle', vol: 0.15 }),
  back: () => tone(520, 0.06, { type: 'triangle', vol: 0.12 }),
  step: () => noise(0.04, { vol: 0.05, freq: 500 }),
  encounter: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.09, { at: i * 0.05, vol: 0.18 })); noise(0.3, { vol: 0.12, freq: 3000, at: 0.2 }); },
  hit: () => { noise(0.12, { vol: 0.35, freq: 900 }); tone(180, 0.1, { type: 'sawtooth', vol: 0.15, slide: 0.5 }); },
  strong: () => { noise(0.2, { vol: 0.45, freq: 1400 }); tone(240, 0.18, { type: 'sawtooth', vol: 0.2, slide: 0.4 }); tone(120, 0.2, { type: 'square', vol: 0.15, at: 0.05, slide: 0.5 }); },
  weak: () => { noise(0.08, { vol: 0.18, freq: 500 }); },
  magic: () => { tone(660, 0.25, { type: 'sine', vol: 0.15, slide: 1.8 }); tone(990, 0.2, { type: 'triangle', vol: 0.08, at: 0.05, slide: 1.5 }); },
  heal: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: 'sine', vol: 0.12, at: i * 0.06 })); },
  buff: () => { tone(440, 0.15, { type: 'triangle', vol: 0.15, slide: 2 }); tone(660, 0.15, { type: 'triangle', vol: 0.1, at: 0.08, slide: 2 }); },
  debuff: () => { tone(500, 0.2, { type: 'triangle', vol: 0.15, slide: 0.4 }); },
  status: () => { tone(300, 0.08, { type: 'square', vol: 0.1 }); tone(250, 0.08, { type: 'square', vol: 0.1, at: 0.1 }); tone(200, 0.12, { type: 'square', vol: 0.1, at: 0.2 }); },
  faint: () => { tone(400, 0.5, { type: 'sawtooth', vol: 0.15, slide: 0.25 }); },
  throw: () => { noise(0.25, { vol: 0.15, freq: 2500, type: 'highpass' }); tone(700, 0.2, { type: 'sine', vol: 0.1, slide: 1.6 }); },
  shake: () => { tone(220, 0.07, { type: 'square', vol: 0.12 }); noise(0.06, { vol: 0.1, freq: 700 }); },
  caught: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.18, at: i * 0.07 })); },
  broke: () => { noise(0.2, { vol: 0.3, freq: 1800 }); tone(330, 0.2, { type: 'square', vol: 0.12, slide: 0.5 }); },
  levelup: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, { type: 'square', vol: 0.12, at: i * 0.09 })); tone(1568, 0.4, { type: 'triangle', vol: 0.12, at: 0.4 }); },
  win: () => { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'square', vol: 0.13, at: i * 0.11 })); },
  lose: () => { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.16, at: i * 0.22 })); },
  buy: () => { tone(1319, 0.08, { type: 'square', vol: 0.1 }); tone(1760, 0.15, { type: 'square', vol: 0.1, at: 0.07 }); },
  fusion: () => { for (let i = 0; i < 12; i++) tone(300 + i * 90, 0.2, { type: 'sine', vol: 0.08, at: i * 0.07 }); [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.12, at: 0.9 + i * 0.08 })); },
  shard: () => { [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.14, at: i * 0.09 })); },
  run: () => { [600, 500, 400].forEach((f, i) => tone(f, 0.07, { type: 'triangle', vol: 0.12, at: i * 0.05 })); },
  error: () => { tone(160, 0.15, { type: 'square', vol: 0.12 }); },
};
export function sfx(name) { if (ctx && prefs.sound && SFX[name]) try { SFX[name](); } catch (e) { /* ignore */ } }

// ---- music: a simple scheduler over a pentatonic scale ----
const PENTA = [0, 2, 4, 7, 9];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TRACKS = {
  // calm wandering tune: gong-like bass and a flute-ish lead
  field: { bpm: 92, root: 62, lead: [0, 2, 4, 3, -1, 4, 2, 1, 0, -1, 2, 3, 4, -1, 3, 2, 1, 2, 0, -1, -1, 1, 0, -1, 0, 2, 4, 5, 4, 3, 2, -1], bass: [0, -1, -1, -1, 3, -1, -1, -1, 4, -1, -1, -1, 3, -1, 1, -1], leadType: 'triangle', bassType: 'sine' },
  village: { bpm: 80, root: 67, lead: [4, -1, 3, 2, 3, -1, 1, -1, 2, -1, 1, 0, 1, -1, -1, -1, 0, 1, 2, -1, 4, -1, 3, -1, 2, 1, 0, -1, 0, -1, -1, -1], bass: [0, -1, 4, -1, 3, -1, 4, -1, 0, -1, 4, -1, 1, -1, 3, -1], leadType: 'sine', bassType: 'triangle' },
  battle: { bpm: 150, root: 57, lead: [0, 0, 2, 0, 3, 2, 4, 3, 5, 4, 3, 2, 3, -1, 2, -1, 0, 0, 2, 0, 3, 2, 4, 6, 7, 6, 5, 4, 5, -1, 4, -1], bass: [0, 0, 0, 0, 3, 3, 3, 3, 1, 1, 1, 1, 4, 4, 2, 2], leadType: 'square', bassType: 'sawtooth', drums: true },
  boss: { bpm: 162, root: 52, lead: [0, 1, 0, -1, 3, 2, 1, 0, 5, 4, 3, 4, 2, -1, 1, -1, 0, 1, 0, -1, 3, 4, 5, 7, 6, 5, 4, 3, 4, 3, 2, 1], bass: [0, 0, 0, 0, 0, 0, 1, 1, 3, 3, 3, 3, 2, 2, 4, 4], leadType: 'sawtooth', bassType: 'square', drums: true },
  victory: null,
};
const note = (root, deg) => root + Math.floor(deg / 5) * 12 + PENTA[((deg % 5) + 5) % 5];
let wantTrack = null, curTrack = null, timer = null, step = 0, nextT = 0;
export function playMusic(name, force = false) {
  wantTrack = name;
  if (!ctx || (!force && curTrack === name)) return;
  curTrack = name;
  clearInterval(timer); timer = null;
  const tr = TRACKS[name];
  if (!tr) return;
  step = 0; nextT = ctx.currentTime + 0.1;
  const dt = 60 / tr.bpm / 2;   // eighth notes
  timer = setInterval(() => {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 0.25) {
      const at = nextT - ctx.currentTime;
      const l = tr.lead[step % tr.lead.length];
      if (l >= 0) tone(midi(note(tr.root + 12, l)), dt * 1.6, { type: tr.leadType, vol: tr.leadType === 'square' || tr.leadType === 'sawtooth' ? 0.06 : 0.12, at, attack: 0.02, dest: musGain });
      if (step % 2 === 0) {
        const b = tr.bass[(step / 2) % tr.bass.length];
        if (b >= 0) tone(midi(note(tr.root - 12, b)), dt * 1.9, { type: tr.bassType, vol: tr.bassType === 'sine' ? 0.2 : 0.07, at, attack: 0.01, dest: musGain });
      }
      if (tr.drums) {
        if (step % 4 === 0) drum(at, 'kick'); else if (step % 4 === 2) drum(at, 'snare'); else drum(at, 'hat');
      }
      step++; nextT += dt;
    }
  }, 60);
}
function drum(at, kind) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  if (kind === 'kick') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g); g.connect(musGain); o.start(t); o.stop(t + 0.16);
  } else {
    const n = Math.floor(ctx.sampleRate * (kind === 'snare' ? 0.12 : 0.03));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'snare' ? 1500 : 6000;
    const g = ctx.createGain(); g.gain.value = kind === 'snare' ? 0.18 : 0.06;
    s.connect(f); f.connect(g); g.connect(musGain); s.start(t);
  }
}
export function stopMusic() { clearInterval(timer); timer = null; curTrack = null; wantTrack = null; }
