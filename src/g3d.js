// Deichwache 3D: Deichlauf (Endless-Runner) und Hochwasser-Einsatz mit three.js
// Wird von index.html per import('./g3d.js') geladen. Nutzt die globalen Spiel-Funktionen
// (S, IT, sel, st, grade, save, shuf, esc, toast, hud, sheet, leaveGame, gameShell, dayNum, F).
import * as T from 'three';

const $ = id => document.getElementById(id);
const H = new Proxy({}, { get: (_, k) => window.HG[k] });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const fmt = (v, d = 2) => v.toLocaleString('de-AT', { minimumFractionDigits: d, maximumFractionDigits: d });

export function ok() {
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; }
}

// ---------------------------------------------------------------- Ton
const AU = { ctx: null, out: null, nb: null, amb: null };
const sndOn = () => !(window.HG && H.S.snd === false);
function ac() {
  if (AU.ctx) return AU.ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const c = new C(); AU.ctx = c;
  const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
  AU.out = c.createGain(); AU.out.gain.value = sndOn() ? 0.9 : 0; AU.out.connect(comp);
  const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  AU.nb = b; return c;
}
// iOS: Ton nur nach echtem Tippen (touchend/click), und Web Audio soll auch bei Lautlos-Schalter spielen
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
let silentEl = null;
export function unlock() {
  const c = ac(); if (!c) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
  try {
    if (!silentEl) { silentEl = document.createElement('audio'); silentEl.setAttribute('playsinline', ''); silentEl.loop = true; silentEl.volume = 0.01;
      const n = 4000, buf = new Uint8Array(44 + n), dv = new DataView(buf.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) buf[o + i] = t.charCodeAt(i); };
      w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true); buf.fill(128, 44);
      silentEl.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })); }
    if (silentEl.paused) silentEl.play().catch(() => {});
  } catch (e) {}
}
for (const ev of ['touchend', 'click', 'pointerup', 'keydown']) document.addEventListener(ev, unlock, { capture: true });
export function setSound(on) { if (AU.out) AU.out.gain.value = on ? 0.9 : 0; }
function env(g, t0, a, peak, dec) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); }
function tone(type, f0, f1, dur, vol, when = 0) {
  const c = AU.ctx; if (!c || !sndOn() || c.state !== 'running') return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, 0.008, vol, dur); o.connect(g); g.connect(AU.out); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, ft, f0, f1, q = 1, when = 0) {
  const c = AU.ctx; if (!c || !sndOn() || c.state !== 'running') return;
  const t = c.currentTime + when, s = c.createBufferSource(); s.buffer = AU.nb; s.loop = true;
  const f = c.createBiquadFilter(); f.type = ft; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q;
  const g = c.createGain(); env(g, t, 0.01, vol, dur); s.connect(f); f.connect(g); g.connect(AU.out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
export function sfx(k) {
  switch (k) {
    case 'coin': tone('sine', 1320 * rnd(.97, 1.03), 1980, .12, .1); tone('sine', 2640, 0, .06, .03, .03); break;
    case 'jump': noise(.22, .1, 'bandpass', 600, 2400, 2); tone('sine', 260, 420, .15, .05); break;
    case 'roll': noise(.35, .14, 'lowpass', 2200, 400, 1); break;
    case 'land': noise(.08, .1, 'lowpass', 900, 200, 1); break;
    case 'step': noise(.05, .03, 'bandpass', rnd(1500, 2600), 0, 1.5); break;
    case 'lane': noise(.12, .05, 'bandpass', 900, 2200, 1.5); break;
    case 'hit': tone('sine', 140, 45, .35, .5); noise(.3, .35, 'lowpass', 1800, 200, 1); break;
    case 'splash': noise(.5, .22, 'bandpass', 1400, 500, .8); break;
    case 'ok': tone('triangle', 659, 0, .18, .2); tone('triangle', 988, 0, .28, .2, .09); break;
    case 'bad': tone('sawtooth', 196, 110, .4, .1); break;
    case 'power': [523, 659, 784, 1047].forEach((f, i) => tone('square', f, 0, .09, .045, i * .06)); break;
    case 'thud': tone('sine', 95, 50, .18, .45); noise(.12, .2, 'lowpass', 500, 120, 1); break;
    case 'siren': for (let i = 0; i < 2; i++) { tone('triangle', 740, 0, .22, .07, i * .45); tone('triangle', 554, 0, .22, .07, i * .45 + .22); } break;
    case 'slow': tone('sine', 600, 150, .6, .08); break;
    case 'go': tone('sine', 200, 700, .35, .08); break;
    case 'shield': tone('sine', 300, 900, .25, .12); noise(.2, .1, 'highpass', 3000, 0, 1); break;
  }
}
function amb(rain, river, over = 0) {
  const c = AU.ctx; if (!c) return;
  if (!AU.amb) {
    const mk = (type, freq, q) => { const s = c.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.out); s.start(0, Math.random()); return { f, g }; };
    AU.amb = { rain: mk('highpass', 1300, .3), river: mk('lowpass', 320, .7), over: mk('bandpass', 850, .6), wind: mk('bandpass', 420, 3) };
  }
  const t = c.currentTime, a = AU.amb;
  a.rain.g.gain.setTargetAtTime(rain * .025, t, .3); a.river.g.gain.setTargetAtTime(river * .08, t, .3);
  a.over.g.gain.setTargetAtTime(over * .25, t, .15); a.wind.g.gain.setTargetAtTime(rain * .01, t, .5);
  a.wind.f.frequency.setTargetAtTime(320 + 180 * Math.sin(t * .3), t, 1);
}


// ---------------------------------------------------------------- Musik (im Gerät erzeugt)
const MU = { on: false, id: 0, step: 0, next: 0, bpm: 124, mode: 'run', g: null };
const musOn = () => !(window.HG && H.S.mus === false);
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// a-Moll: Am F C G | Am F G E
const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]];
function mnote(type, f, t, dur, vol, cut = 0) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
  let node = o; if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(Math.max(200, cut * .3), t + dur); o.connect(fl); node = fl; }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g); g.connect(MU.g); o.start(t); o.stop(t + dur + .03);
}
function mdrum(k, t, vol) {
  const c = AU.ctx;
  if (k === 'kick') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(g); g.connect(MU.g); o.start(t); o.stop(t + .3); return; }
  const s = c.createBufferSource(); s.buffer = AU.nb; const f = c.createBiquadFilter(), g = c.createGain();
  if (k === 'hat') { f.type = 'highpass'; f.frequency.value = 7000; } else { f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = .7; }
  const d = k === 'hat' ? .04 : .16; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f); f.connect(g); g.connect(MU.g); s.start(t, Math.random()); s.stop(t + d + .02);
}
function mstep(i, t) {
  const sp = 60 / MU.bpm / 4, bar = Math.floor(i / 16) % 8, st = i % 16, ch = PROG[bar], run = MU.mode === 'run';
  // Schlagzeug
  if (st % 4 === 0) mdrum('kick', t, run ? .55 : .4);
  if (run && (st === 4 || st === 12)) mdrum('snare', t, .22);
  if (!run && st === 8) mdrum('snare', t, .12);
  if (st % 2 === 1 || (run && st % 4 === 2)) mdrum('hat', t, st % 4 === 2 ? .05 : .03);
  // Bass in Achteln mit Oktavsprung
  if (st % 2 === 0) mnote('sawtooth', midi(ch[0] - 24 + (st % 8 === 6 ? 12 : 0)), t, sp * 1.8, .13, 900);
  // Arpeggio
  if (run || st % 2 === 0) { const seq = [0, 1, 2, 1, 2, 0, 1, 2], n = ch[seq[st % 8]] + 12 + (st >= 8 && bar % 2 ? 12 : 0); mnote('square', midi(n), t, sp * .9, run ? .035 : .025, 3200); }
  // Fläche am Taktanfang
  if (st === 0) for (const n of ch) mnote('triangle', midi(n), t, sp * 15, .045);
  // Melodie-Ruf alle zwei Takte
  if (run && bar % 2 === 1 && [0, 3, 6, 10].includes(st)) { const mel = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12][[0, 3, 6, 10].indexOf(st)]; mnote('triangle', midi(mel), t, sp * 2.5, .07); }
}
export function music(on, mode = 'run') {
  const c = AU.ctx; MU.mode = mode;
  if (!on) { MU.on = false; clearInterval(MU.id); MU.id = 0; if (MU.g && c) MU.g.gain.setTargetAtTime(0, c.currentTime, .1); return; }
  if (!c || !musOn()) return;
  if (!MU.g) { MU.g = c.createGain(); MU.g.connect(AU.out); }
  MU.g.gain.setTargetAtTime(mode === 'run' ? 1.0 : .7, c.currentTime, .2);
  if (MU.on) return; MU.on = true; MU.next = c.currentTime + .08;
  MU.id = setInterval(() => { if (c.state !== 'running') return; const sp = 60 / MU.bpm / 4; while (MU.next < c.currentTime + .15) { mstep(MU.step++, MU.next); MU.next += sp; } }, 30);
}
export function musicTempo(bpm) { MU.bpm = bpm; }
export function setMusic(on) { if (!on) music(false); }

// ---------------------------------------------------------------- Vibration
let hx = null;
export function buzz(ms = 30) {
  if (window.HG && H.S.hap === false) return;
  try {
    if (navigator.vibrate) { navigator.vibrate(ms); return; }
    // iOS (Safari 18+): ein Schalter-Checkbox-Klick löst ein kurzes Haptik-Feedback aus
    if (!hx) {
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.id = 'hx3';
      const l = document.createElement('label'); l.htmlFor = 'hx3';
      for (const e of [i, l]) e.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
      document.body.append(i, l); hx = l;
    }
    hx.click();
  } catch (e) {}
}

// ---------------------------------------------------------------- Texturen
function ctex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
function speck(x, w, h, base, cols, n, s0, s1) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { x.globalAlpha = rnd(.25, .85); x.fillStyle = cols[i % cols.length]; const s = rnd(s0, s1); x.fillRect(Math.random() * w, Math.random() * h, s, s * rnd(.6, 1.4)); }
  x.globalAlpha = 1;
}
let TX = null;
function textures() {
  if (TX) return TX;
  TX = {};
  TX.gravel = ctex(256, 512, (x, w, h) => {
    speck(x, w, h, '#857a69', ['#6b6152', '#a39783', '#5a5144', '#b8ac97', '#7d7363'], 14000, 1, 3.2);
    for (const u of [.25, .5, .75]) { const g = x.createLinearGradient(u * w - 26, 0, u * w + 26, 0); g.addColorStop(0, 'rgba(40,34,26,0)'); g.addColorStop(.5, 'rgba(40,34,26,.33)'); g.addColorStop(1, 'rgba(40,34,26,0)'); x.fillStyle = g; x.fillRect(u * w - 26, 0, 52, h); }
    for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(60,70,80,.28)'; x.beginPath(); x.ellipse(rnd(20, w - 20), rnd(0, h), rnd(10, 30), rnd(18, 50), 0, 0, 7); x.fill(); }
  }, 1, 1);
  TX.grass = ctex(256, 256, (x, w, h) => {
    x.fillStyle = '#4a6a2c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.strokeStyle = pick(['#3d5a24', '#5a7d34', '#6d8f3e', '#344d1e', '#7a9a48']); x.globalAlpha = rnd(.3, .8); x.lineWidth = rnd(.6, 1.6); const px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-2, 2), py - rnd(2, 6)); x.stroke(); }
    x.globalAlpha = 1;
  }, 1, 1);
  TX.field = ctex(512, 512, (x, w, h) => {
    const cols = ['#5c6e33', '#6f7b3b', '#7d6a43', '#4f6530', '#8a7a4c', '#66773a'];
    for (let i = 0; i < 8; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * h / 8, w, h / 8); for (let j = 0; j < 40; j++) { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, i * h / 8 + j * 1.6, w, .6); } }
    speck(x, w, h, 'rgba(0,0,0,0)', ['rgba(30,30,20,.2)', 'rgba(255,255,220,.08)'], 6000, 1, 3);
  }, 1, 1);
  TX.burlap = ctex(128, 128, (x, w, h) => {
    x.fillStyle = '#b09563'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 3) { x.fillStyle = `rgba(70,50,20,${rnd(.12, .3)})`; x.fillRect(i, 0, 1, h); x.fillStyle = `rgba(255,240,200,${rnd(.05, .15)})`; x.fillRect(0, i, w, 1); }
    speck(x, w, h, 'rgba(0,0,0,0)', ['rgba(60,40,20,.25)', 'rgba(230,210,160,.2)'], 900, 1, 2);
  }, 2, 1);
  TX.bark = ctex(128, 256, (x, w, h) => {
    x.fillStyle = '#5b3b22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { x.strokeStyle = pick(['#3e2615', '#6e4a2c', '#2e1c10', '#7b5634']); x.lineWidth = rnd(1, 3); const px = rnd(0, w); x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + rnd(-6, 6), h * .3, px + rnd(-6, 6), h * .7, px + rnd(-4, 4), h); x.stroke(); }
  }, 2, 1);
  TX.ring = ctex(128, 128, (x, w, h) => {
    x.fillStyle = '#c9a272'; x.fillRect(0, 0, w, h);
    for (let r = 4; r < 64; r += rnd(3, 6)) { x.strokeStyle = 'rgba(110,70,35,.5)'; x.lineWidth = 1.2; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); }
    x.strokeStyle = '#5b3b22'; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.stroke();
  });
  TX.stripe = ctex(256, 64, (x, w, h) => {
    x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8261b';
    for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, h); x.lineTo(i * 32 + 16, h); x.lineTo(i * 32 + 16 + h, 0); x.lineTo(i * 32 + h, 0); x.fill(); }
  });
  TX.asphalt = ctex(256, 256, (x, w, h) => { speck(x, w, h, '#3a3d3f', ['#2c2e30', '#4a4d4f', '#555'], 9000, 1, 2); x.fillStyle = '#d8d8c8'; for (let i = 0; i < 4; i++) x.fillRect(i * 64 + 8, h / 2 - 3, 36, 6); });
  TX.house = ['#efe7da', '#e6d3b3', '#d9e1e4', '#f1dcc8', '#e9e4c9'].map(c => ctex(256, 256, (x, w, h) => {
    x.fillStyle = c; x.fillRect(0, 0, w, h); speck(x, w, h, 'rgba(0,0,0,0)', ['rgba(0,0,0,.05)'], 800, 1, 3);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const wx = 30 + k * 78, wy = 50 + r * 100; x.fillStyle = '#3b3530'; x.fillRect(wx - 3, wy - 3, 46, 56); x.fillStyle = Math.random() < .55 ? '#ffcf7a' : '#2b3540'; x.fillRect(wx, wy, 40, 50); x.fillStyle = '#3b3530'; x.fillRect(wx + 19, wy, 2, 50); x.fillRect(wx, wy + 24, 40, 2); }
  }));
  TX.houseE = TX.house.map(t => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.drawImage(t.image, 0, 0); const d = x.getImageData(0, 0, 256, 256); for (let i = 0; i < d.data.length; i += 4) { const warm = d.data[i] > 240 && d.data[i + 1] > 190 && d.data[i + 1] < 220 && d.data[i + 2] < 140; if (!warm) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; } } x.putImageData(d, 0, 0); const tt = new T.CanvasTexture(c); tt.colorSpace = T.SRGBColorSpace; return tt; });
  TX.roof = ctex(128, 128, (x, w, h) => { x.fillStyle = '#8a3a26'; x.fillRect(0, 0, w, h); for (let r = 0; r < h; r += 8) { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, r, w, 2); for (let k = (r / 8) % 2 * 8; k < w; k += 16) { x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(k, r, 1, 8); } } }, 3, 2);
  return TX;
}
function labelTex(text, bg, fg = '#fff', w = 256, h = 96, font = 800) {
  return ctex(w, h, (x) => {
    x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 18); x.fill();
    x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke();
    x.fillStyle = fg; x.font = `${font} ${h * .5}px Archivo, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
  });
}
function iconTex(kind) {
  return ctex(128, 128, (x) => {
    const C = { vest: '#ff8a1f', mag: '#d7263d', boot: '#2f9e5b', x2: '#7b5cff' }[kind];
    const g = x.createRadialGradient(64, 64, 10, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.55, C); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.strokeStyle = '#1a1a1a'; x.lineWidth = 5; x.lineJoin = 'round';
    x.beginPath();
    if (kind === 'vest') { x.moveTo(40, 34); x.lineTo(54, 30); x.lineTo(64, 44); x.lineTo(74, 30); x.lineTo(88, 34); x.lineTo(92, 96); x.lineTo(36, 96); x.closePath(); x.fillStyle = '#ff8a1f'; x.fill(); x.stroke(); x.fillStyle = '#e6eef2'; x.fillRect(38, 70, 52, 8); }
    else if (kind === 'mag') { x.lineWidth = 16; x.strokeStyle = '#d7263d'; x.arc(64, 58, 22, Math.PI, 0, false); x.moveTo(42, 58); x.lineTo(42, 92); x.moveTo(86, 58); x.lineTo(86, 92); x.stroke(); x.fillStyle = '#eee'; x.fillRect(34, 84, 16, 12); x.fillRect(78, 84, 16, 12); }
    else if (kind === 'boot') { x.moveTo(46, 26); x.lineTo(72, 26); x.lineTo(72, 74); x.lineTo(98, 82); x.lineTo(98, 100); x.lineTo(42, 100); x.closePath(); x.fillStyle = '#2f9e5b'; x.fill(); x.stroke(); x.fillStyle = '#ffd36b'; x.fillRect(44, 40, 30, 6); }
    else { x.font = '900 60px Archivo, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeText('×2', 64, 68); x.fillText('×2', 64, 68); }
  });
}

// ---------------------------------------------------------------- Shader
const NOISE = `float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
function makeSky(top, hor, sunDir, R) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: top }, hor: { value: hor }, sunc: { value: new T.Color('#ffcf94') }, sunDir: { value: sunDir }, t: { value: 0 } },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 top,hor,sunc,sunDir;uniform float t;varying vec3 vD;${NOISE}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p);p*=2.03;a*=.5;}return v;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(d,sunDir),0.);
c+=sunc*(pow(s,6.)*.35+pow(s,400.)*1.5);
vec2 uv=d.xz/(d.y+.12)*1.1+vec2(t*.015,t*.008);float n=fbm(uv);float cl=smoothstep(.38,.8,n);
vec3 cc=mix(vec3(.16,.19,.22),vec3(.52,.55,.58),fbm(uv*1.9+4.))+sunc*pow(s,5.)*.5;
c=mix(c,cc,cl*smoothstep(-.02,.2,d.y)*.92);if(d.y<0.)c=hor*.9;
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  });
  const mesh = new T.Mesh(new T.SphereGeometry(R, 32, 16), m); mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, m };
}
const WV = `uniform float t,amp,lx0,ldx;uniform int useLv;uniform float lv[5];uniform vec4 W[4];
varying vec3 vP;varying vec3 vN;varying float vH;
#include <fog_pars_vertex>
void main(){vec4 wp=modelMatrix*vec4(position,1.);vec3 p=wp.xyz;vec3 g=vec3(p.x,0.,p.z);
vec3 tg=vec3(1.,0.,0.),bn=vec3(0.,0.,1.);float hs=0.;
for(int i=0;i<4;i++){vec4 w=W[i];float k=6.2831853/w.w;float c=sqrt(9.81/k);vec2 d=normalize(w.xy);float f=k*(dot(d,p.xz)-c*t);float s=w.z*amp;float a=s/k;
g.x+=d.x*a*cos(f);g.y+=a*sin(f);g.z+=d.y*a*cos(f);hs+=sin(f)*s;
tg+=vec3(-d.x*d.x*s*sin(f),d.x*s*cos(f),-d.x*d.y*s*sin(f));bn+=vec3(-d.x*d.y*s*sin(f),d.y*s*cos(f),-d.y*d.y*s*sin(f));}
float base=p.y;
if(useLv==1){float u=clamp((p.x-lx0)/ldx,0.,4.);int i0=int(floor(u));int i1=min(i0+1,4);i0=min(i0,4);float fu=smoothstep(.25,.75,fract(u));base+=mix(lv[i0],lv[i1],fu);}
g.y+=base;vN=normalize(cross(bn,tg));vP=g;vH=hs;
vec4 mvPosition=viewMatrix*vec4(g,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const WF = `uniform float t,flow;uniform vec3 deep,shallow,skyT,skyH,sunDir,sunC;uniform vec2 fdir;
varying vec3 vP;varying vec3 vN;varying float vH;
#include <fog_pars_fragment>
${NOISE}
float rip(vec2 p){return vn(p)*.6+vn(p*2.7+7.)*.3+vn(p*6.3)*.1;}
void main(){vec2 q=vP.xz*1.3-fdir*t*flow;float e=.07,r0=rip(q),rx=rip(q+vec2(e,0.)),rz=rip(q+vec2(0.,e));
vec3 N=normalize(vN+vec3(r0-rx,0.,r0-rz)*2.);vec3 V=normalize(cameraPosition-vP);float nv=max(dot(N,V),0.);
float fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
vec3 sky=mix(skyH,skyT,pow(clamp(R.y,0.,1.),.5));float sd=max(dot(R,sunDir),0.);
float sp=pow(sd,240.)*3.5+pow(sd,16.)*.1;
vec3 body=mix(deep,shallow,clamp(.45+vH*1.1,0.,1.));
vec3 col=mix(body,sky,fr*.85)+sunC*sp;
float foam=smoothstep(.5,.95,vH*1.2+r0*.5);col=mix(col,vec3(.74,.71,.64),foam*.5);
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
function makeWater(o) {
  const u = T.UniformsUtils.merge([T.UniformsLib.fog, {
    t: { value: 0 }, amp: { value: 1 }, flow: { value: 1 }, fdir: { value: new T.Vector2(0, -1) },
    deep: { value: new T.Color() }, shallow: { value: new T.Color() }, skyT: { value: new T.Color() }, skyH: { value: new T.Color() },
    sunDir: { value: new T.Vector3() }, sunC: { value: new T.Color('#ffd2a0') },
    lv: { value: [0, 0, 0, 0, 0] }, lx0: { value: 0 }, ldx: { value: 1 }, useLv: { value: 0 },
    W: { value: [new T.Vector4(.3, 1, .16, 9.5), new T.Vector4(.8, .6, .13, 5.1), new T.Vector4(-.4, 1, .12, 3.2), new T.Vector4(1, -.3, .09, 1.9)] }
  }]);
  const m = new T.ShaderMaterial({ uniforms: u, fog: true, vertexShader: WV, fragmentShader: WF });
  u.deep.value.set(o.deep); u.shallow.value.set(o.shallow); u.amp.value = o.amp ?? 1; u.flow.value = o.flow ?? 1;
  u.skyT.value.copy(o.env.top); u.skyH.value.copy(o.env.hor); u.sunDir.value.copy(o.env.sunDir);
  if (o.fdir) u.fdir.value.set(...o.fdir);
  if (o.levels) { u.useLv.value = 1; u.lx0.value = o.levels[0]; u.ldx.value = o.levels[1]; }
  return m;
}
function makeRain(n = 1500) {
  const g = new T.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = rnd(-25, 25), y = rnd(0, 22), z = rnd(-25, 25); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Vector3() } },
    vertexShader: `attribute float e;uniform float t;uniform vec3 c;varying float a;void main(){vec3 p=position;
p.y=mod(p.y-t*13.,22.)-5.+c.y;p.x=c.x+mod(p.x-c.x+25.,50.)-25.;p.z=c.z+mod(p.z-c.z+25.,50.)-25.;
p+=vec3(.12,1.,.05)*e*.5;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;a=.32*(1.-e*.7)*smoothstep(45.,3.,-mv.z);}`,
    fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.78,.82,.86,a);}`
  });
  const mesh = new T.LineSegments(g, m); mesh.frustumCulled = false; return { mesh, m };
}
// Partikel (Spritzer, Staub, Konfetti)
function makeParticles(N = 500) {
  const g = new T.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('size', new T.BufferAttribute(size, 1));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { pr: { value: 1 } },
    vertexShader: `attribute float size;attribute vec3 color;varying vec3 vc;uniform float pr;void main(){vc=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*pr*260./max(.5,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vc;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;gl_FragColor=vec4(vc,smoothstep(.5,.15,r)*.9);}`
  });
  const pts = new T.Points(g, m); pts.frustumCulled = false;
  const P = { pts, m, N, vel: new Float32Array(N * 3), life: new Float32Array(N), grav: new Float32Array(N), s0: new Float32Array(N), next: 0, floor: new Float32Array(N) };
  P.emit = (x, y, z, vx, vy, vz, life, s, c, gr = 9.8, floor = -99) => {
    const i = P.next; P.next = (P.next + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; P.vel[i * 3] = vx; P.vel[i * 3 + 1] = vy; P.vel[i * 3 + 2] = vz;
    P.life[i] = life; P.s0[i] = s; size[i] = s; P.grav[i] = gr; P.floor[i] = floor; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  };
  P.burst = (x, y, z, n, c, sp = 3, up = 3, life = .7, s = .08, gr = 9.8) => {
    for (let k = 0; k < n; k++) P.emit(x, y, z, rnd(-sp, sp), rnd(up * .4, up), rnd(-sp, sp), life * rnd(.6, 1.2), s * rnd(.6, 1.3), c, gr);
  };
  P.update = dt => {
    for (let i = 0; i < N; i++) {
      if (P.life[i] <= 0) { size[i] = 0; continue; }
      P.life[i] -= dt; P.vel[i * 3 + 1] -= P.grav[i] * dt;
      pos[i * 3] += P.vel[i * 3] * dt; pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < P.floor[i]) P.life[i] = 0;
      size[i] = P.s0[i] * Math.min(1, P.life[i] * 4);
    }
    g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
  return P;
}

// ---------------------------------------------------------------- Grundszene
function baseScene(box, o) {
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  let pr = Math.min(2, devicePixelRatio || 1); r.setPixelRatio(pr);
  r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  box.appendChild(r.domElement);
  const scene = new T.Scene();
  const top = new T.Color('#2d3a47'), hor = new T.Color('#9aa5ab'), sunDir = new T.Vector3(...(o.sun || [-.35, .15, -1])).normalize();
  scene.background = hor.clone(); scene.fog = new T.Fog(hor.clone(), o.fogNear, o.fogFar);
  const sky = makeSky(top, hor, sunDir, 330); scene.add(sky.mesh);
  // Umgebungslicht aus dem Himmel (Spiegelungen auf Wasser, Tropfen, Fahrzeug)
  const pm = new T.PMREMGenerator(r), es = new T.Scene(), sk2 = makeSky(top, hor, sunDir, 40); es.add(sk2.mesh);
  scene.environment = pm.fromScene(es, .04).texture; pm.dispose(); sk2.mesh.geometry.dispose(); sk2.m.dispose();
  scene.environmentIntensity = .55;
  const hemi = new T.HemisphereLight('#b9c6cf', '#4b4636', 1.05); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffe0b5', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera, ss = o.shadow || 14; sc.left = -ss; sc.right = ss; sc.top = ss; sc.bottom = -ss; sc.near = 1; sc.far = 80;
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  const cam = new T.PerspectiveCamera(60, 1, .1, 420);
  const rain = makeRain(o.rain || 1500); scene.add(rain.mesh);
  const P = makeParticles(o.particles || 500); scene.add(P.pts);
  const E = { r, scene, cam, sky, sun, hemi, rain, P, top, hor, sunDir, w: 1, h: 1, slow: 0, fast: 0 };
  E.resize = () => {
    const w = box.clientWidth || 1, h = box.clientHeight || 1; E.w = w; E.h = h;
    r.setSize(w, h, false); cam.aspect = w / h; if (o.onResize) o.onResize(w, h, cam); cam.updateProjectionMatrix();
  };
  E.ro = new ResizeObserver(E.resize); E.ro.observe(box); E.resize();
  // Auflösung an die Leistung anpassen, damit es am iPhone flüssig bleibt
  E.quality = dt => {
    if (dt > 1 / 42) { E.slow += dt; E.fast = 0; } else { E.fast += dt; E.slow = Math.max(0, E.slow - dt * .5); }
    if (E.slow > 1.5 && pr > 1) { pr = Math.max(1, pr - .25); r.setPixelRatio(pr); E.resize(); E.slow = 0; }
    else if (E.slow > 1.5 && r.shadowMap.enabled) { r.shadowMap.enabled = false; scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); E.slow = 0; }
    if (E.fast > 8 && pr < Math.min(2, devicePixelRatio || 1)) { pr = Math.min(2, pr + .25); r.setPixelRatio(pr); E.resize(); E.fast = 0; }
    P.m.uniforms.pr.value = pr;
  };
  E.dispose = () => {
    E.ro.disconnect();
    scene.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { for (const mm of [].concat(m.material)) { for (const k in mm) { const v = mm[k]; if (v && v.isTexture && !Object.values(TX || {}).flat().includes(v)) v.dispose(); } mm.dispose(); } } });
    if (scene.environment) scene.environment.dispose();
    r.dispose(); r.forceContextLoss && r.forceContextLoss(); r.domElement.remove();
  };
  return E;
}
// Viereck-Streifen entlang z (x/y-Profil) oder entlang x (z/y-Profil)
function stripZ(x0, y0, x1, y1, len, ur, vr) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([x0, y0, len / 2, x1, y1, len / 2, x0, y0, -len / 2, x1, y1, -len / 2]), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, ur, 0, 0, vr, ur, vr]), 2));
  g.setIndex(x1 > x0 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1]); g.computeVertexNormals(); return g;
}
function stripX(z0, y0, z1, y1, len, ur, vr) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-len / 2, y0, z0, len / 2, y0, z0, -len / 2, y1, z1, len / 2, y1, z1]), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, ur, 0, 0, vr, ur, vr]), 2));
  g.setIndex(z1 > z0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); return g;
}
function bagGeo(L, H, D) {
  const g = new T.SphereGeometry(1, 22, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const sx = Math.sign(x) * Math.pow(Math.abs(x), .45), sz = Math.sign(z) * Math.pow(Math.abs(z), .6);
    let sy = Math.sign(y) * Math.pow(Math.abs(y), .7); sy = clamp(sy, -.8, .8) / .8;
    const pinch = 1 - .3 * Math.pow(Math.abs(sx), 8);
    p.setXYZ(i, sx * L / 2, sy * H / 2 * pinch, sz * D / 2 * pinch);
  }
  g.computeVertexNormals(); return g;
}
function bagMat() { const t = textures(); return new T.MeshStandardMaterial({ map: t.burlap, bumpMap: t.burlap, bumpScale: 1.5, roughness: .95, color: '#d8c39a' }); }

// ---------------------------------------------------------------- Figur
function makePlayer() {
  const M = (c, r = .6, m = 0, ex = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...ex });
  const coat = M('#f0b20a', .38), refl = M('#dfe6ea', .25, .5, { emissive: '#9aa0a4', emissiveIntensity: .35 }), pants = M('#1d3240', .85), boot = M('#1e2b1d', .45), skin = M('#d9a882', .7), helm = M('#f4f4ee', .25);
  const g = new T.Group(), roll = new T.Group(); roll.position.y = .55; g.add(roll);
  const body = new T.Group(); body.position.y = -.55; roll.add(body);
  const add = (geo, mat, x, y, z, par = body) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
  const torso = add(new T.CapsuleGeometry(.24, .4, 6, 14), coat, 0, 1.16, 0); torso.scale.set(1, 1, .82);
  add(new T.CylinderGeometry(.247, .247, .05, 18, 1, true), refl, 0, 1.04, 0).scale.set(1, 1, .82);
  add(new T.CylinderGeometry(.247, .247, .05, 18, 1, true), refl, 0, 1.2, 0).scale.set(1, 1, .82);
  add(new T.BoxGeometry(.3, .32, .12), M('#c99410', .6), 0, 1.2, .2); // Rucksack
  add(new T.SphereGeometry(.15, 18, 12), skin, 0, 1.63, 0);
  add(new T.SphereGeometry(.172, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), helm, 0, 1.66, 0);
  add(new T.CylinderGeometry(.2, .2, .025, 20), helm, 0, 1.66, -.02);
  const limb = (x, y, len, r, mat, footMat) => {
    const p = new T.Group(); p.position.set(x, y, 0); body.add(p);
    const m = new T.Mesh(new T.CapsuleGeometry(r, len, 4, 10), mat); m.position.y = -len / 2 - r * .5; m.castShadow = true; p.add(m);
    if (footMat) { const f = new T.Mesh(new T.BoxGeometry(.14, .13, .27), footMat); f.position.set(0, -len - r - .03, -.04); f.castShadow = true; p.add(f); }
    else { const h = new T.Mesh(new T.SphereGeometry(.07, 10, 8), skin); h.position.y = -len - r; p.add(h); }
    return p;
  };
  const legL = limb(-.11, .83, .5, .09, pants, boot), legR = limb(.11, .83, .5, .09, pants, boot);
  const armL = limb(-.32, 1.38, .4, .075, coat), armR = limb(.32, 1.38, .4, .075, coat);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, roll, body, legL, legR, armL, armR };
}

// ---------------------------------------------------------------- DEICHLAUF
const LW = 1.75, LCOL = ['#2f8fd0', '#e08a1e', '#1b9a5b'], LNAME = ['Links', 'Mitte', 'Rechts'];
const POW = { vest: ['Rettungsweste', 'schützt vor einem Treffer'], mag: ['Magnet', 'zieht Tropfen an'], boot: ['Gummistiefel', 'Supersprung über Wände'], x2: ['Doppelt', 'Punkte ×2'] };
const OB = { log: { len: .7, msg: 'Treibholz! Wisch hoch zum Springen' }, rlog: { len: .7, msg: 'Treibholz! Wisch hoch zum Springen' }, bar: { len: .3, msg: 'Absperrung! Wisch runter zum Rutschen' }, wall: { len: 1, msg: 'Sandsackwand! Spur wechseln' }, cart: { len: 3.2, msg: 'Pumpenwagen! Spur wechseln' }, surge: { len: 1.4, msg: 'Welle! Spring drüber' }, tank: { len: 1.0, msg: 'Container! Früh springen' }, boat: { len: 1.4, msg: 'Schlauchboot! Springen oder ausweichen' }, hole: { len: 2.4, msg: 'Deichbruch! Drüberspringen' } };

export function runner(v0, pool) {
  const app = $('app');
  H.gameShell('Deichlauf'); document.body.classList.add('runner');
  app.innerHTML = `<div class="rwrap r3" id="r3w"><div id="r3c"></div>
  <div class="r3hud"><div class="r3l" id="r3L"></div><div class="r3r"><b id="r3S">0</b><span id="r3D"></span></div></div>
  <div class="r3pw" id="r3P"></div><button class="chip rpause" id="rP" aria-label="Pause">II</button>
  <div class="r3fx" id="r3F"></div><div class="r3q hidden" id="r3Q"></div><div class="ov hidden" id="rOv"></div></div>`;
  const w = $('r3w'), box = $('r3c');
  const tx = textures();
  const E = baseScene(box, { fogNear: 16, fogFar: 150, shadow: 13, onResize: (W, H, c) => { c.fov = W / H < .75 ? 68 : 58; } });
  const { scene, cam, P } = E;
  const R = {
    q: pool, qi: 0, v0, v: v0 * .75, vt: v0, dist: 0, lane: 1, px: 1, y: 0, vy: 0, roll: 0, rollQ: 0,
    lives: 3, shield: 0, mag: 0, boot: 0, x2: 0, score: 0, drops: 0, streak: 0, ok: 0, n: 0, xp: 0,
    paused: false, over: false, ended: false, ents: [], nz: 26, gz: 95, gateEvery: Math.max(200, v0 * 20), ask: null, askShown: 0,
    ts: 1, tsT: 1, inv: 0, shake: 0, raf: 0, ro: null, wrongs: [], ph: 0, lastPow: 60, t: 0, last: performance.now(), busy: [0, 0, 0], flash: 0, hudS: ''
  };
  R.ro = E.ro;
  H.setRN(R);

  // --- Landschaft
  const gravel = new T.MeshStandardMaterial({ map: tx.gravel, roughness: .95, color: '#d8d0c4' });
  const grass = new T.MeshStandardMaterial({ map: tx.grass, roughness: 1 }), fieldM = new T.MeshStandardMaterial({ map: tx.field, roughness: 1 });
  const crown = new T.Mesh(stripZ(-3.4, 0, 3.4, 0, 320, 1, 40), gravel); crown.receiveShadow = true;
  const g1 = tx.grass.clone(); g1.repeat.set(1, 1); g1.needsUpdate = true;
  const slopeL = new T.Mesh(stripZ(-8.5, -2.6, -3.4, 0, 320, 2, 80), grass); slopeL.receiveShadow = true;
  const slopeR = new T.Mesh(stripZ(3.4, 0, 11, -3.6, 320, 2, 80), grass); slopeR.receiveShadow = true;
  const land = new T.Mesh(stripZ(11, -3.6, 170, -3.6, 320, 3, 6), fieldM); land.receiveShadow = true;
  const world = new T.Group(); world.add(crown, slopeL, slopeR, land); scene.add(world);
  const water = new T.Mesh(new T.PlaneGeometry(240, 260, 110, 120).rotateX(-Math.PI / 2), makeWater({ env: E, deep: '#2f2c1f', shallow: '#6e6141', amp: 1.15, flow: 1.4, fdir: [0, -1] }));
  water.frustumCulled = false; scene.add(water);
  // Sandsack-Erhöhung am flussseitigen Rand
  const BG = bagGeo(.74, .25, .46), BM = bagMat();
  const NK = 260, kerb = new T.InstancedMesh(BG, BM, NK); kerb.castShadow = kerb.receiveShadow = true; kerb.frustumCulled = false; scene.add(kerb);
  let kerbBase = null; const dm = new T.Object3D();
  const placeKerb = base => {
    for (let i = 0; i < NK; i++) { const row = i % 2, k = Math.floor(i / 2); dm.position.set(-3.05 + (row ? .02 : 0), .12 + row * .23, base - k * .76 - (row ? .38 : 0) + 6); dm.rotation.set(0, Math.PI / 2 + Math.sin(i * 12.9) * .05, Math.sin(i * 3.7) * .03); dm.scale.setScalar(1 + Math.sin(i * 7.3) * .04); dm.updateMatrix(); kerb.setMatrixAt(i, dm.matrix); }
    kerb.instanceMatrix.needsUpdate = true;
  };
  // Bäume, Häuser, Leitpfosten, ferne Uferbäume, Treibgut
  const trunkM = new T.MeshStandardMaterial({ color: '#4a3524', roughness: .9 }), leafM = new T.MeshStandardMaterial({ color: '#33502a', roughness: .9, flatShading: true });
  const NT = 46, trunks = new T.InstancedMesh(new T.CylinderGeometry(.18, .28, 3, 7), trunkM, NT), crowns = new T.InstancedMesh(new T.IcosahedronGeometry(1.9, 1), leafM, NT);
  trunks.castShadow = crowns.castShadow = true; trunks.frustumCulled = crowns.frustumCulled = false; scene.add(trunks, crowns);
  const trees = []; for (let i = 0; i < NT; i++) { const far = i >= 30; trees.push({ z: 20 - (far ? (i - 30) * 16 : i * 8.5), far, x: 0, s: 1 }); }
  const placeTree = (i, tr) => { tr.x = tr.far ? rnd(-130, -95) : rnd(13, 70); tr.s = tr.far ? rnd(1.6, 2.6) : rnd(.8, 1.4); const y = tr.far ? -1 : -3.6; dm.rotation.set(0, rnd(0, 6), 0); dm.scale.set(tr.s, tr.s, tr.s); dm.position.set(tr.x, y + 1.5 * tr.s, tr.z); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix); dm.scale.set(tr.s, tr.s * rnd(1, 1.35), tr.s); dm.position.set(tr.x, y + 3.8 * tr.s, tr.z); dm.updateMatrix(); crowns.setMatrixAt(i, dm.matrix); trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true; };
  trees.forEach((t, i) => placeTree(i, t));
  const houses = [], roofG = new T.CylinderGeometry(3.7, 3.7, 7.4, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 6 * 0), roofM = new T.MeshStandardMaterial({ map: tx.roof, roughness: .8 });
  for (let i = 0; i < 8; i++) {
    const k = i % tx.house.length, hg = new T.Group();
    const wall = new T.Mesh(new T.BoxGeometry(7, 4.2, 6), new T.MeshStandardMaterial({ map: tx.house[k], emissiveMap: tx.houseE[k], emissive: '#ffb860', emissiveIntensity: 1.4, roughness: .9 }));
    wall.position.y = 2.1; wall.castShadow = true; hg.add(wall);
    const roof = new T.Mesh(roofG, roofM); roof.scale.set(1, .62, .9); roof.position.y = 4.2 + 1.15; roof.rotation.y = Math.PI / 2; roof.castShadow = true; hg.add(roof);
    hg.userData.z = -i * 42 - rnd(10, 30); houses.push(hg); scene.add(hg);
    hg.position.set(rnd(18, 60), -3.6, hg.userData.z); hg.rotation.y = rnd(-.4, .4);
  }
  const postM = new T.MeshStandardMaterial({ color: '#f2f2f2', roughness: .5 }), refM = new T.MeshStandardMaterial({ color: '#e0301e', emissive: '#e0301e', emissiveIntensity: .6 });
  const NP = 16, posts = new T.InstancedMesh(new T.BoxGeometry(.12, 1, .12), postM, NP), refl = new T.InstancedMesh(new T.BoxGeometry(.13, .14, .13), refM, NP);
  posts.frustumCulled = refl.frustumCulled = false; scene.add(posts, refl);
  const postZ = Array.from({ length: NP }, (_, i) => 10 - i * 20);
  const placePost = i => { dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.position.set(3.55, .5, postZ[i]); dm.updateMatrix(); posts.setMatrixAt(i, dm.matrix); dm.position.set(3.55, .85, postZ[i]); dm.updateMatrix(); refl.setMatrixAt(i, dm.matrix); posts.instanceMatrix.needsUpdate = refl.instanceMatrix.needsUpdate = true; };
  for (let i = 0; i < NP; i++) placePost(i);
  const logG = new T.CylinderGeometry(.32, .3, 1.45, 14, 1), barkM = new T.MeshStandardMaterial({ map: tx.bark, roughness: .9 }), endM = new T.MeshStandardMaterial({ map: tx.ring, roughness: .8 });
  const logMats = [barkM, endM, endM];
  const drift = []; for (let i = 0; i < 7; i++) { const m = new T.Mesh(logG, logMats); m.scale.set(1, rnd(1.2, 2.4), 1); m.rotation.set(Math.PI / 2, 0, rnd(0, 3)); drift.push({ m, x: rnd(-40, -10), z: -rnd(10, 160) }); scene.add(m); }

  // --- Figur
  const PL = makePlayer(); scene.add(PL.g);
  const shieldM = new T.Mesh(new T.SphereGeometry(1.05, 24, 16), new T.MeshStandardMaterial({ color: '#ffb347', transparent: true, opacity: .18, emissive: '#ff8a1f', emissiveIntensity: .6, depthWrite: false }));
  shieldM.position.y = .95; PL.g.add(shieldM); shieldM.visible = false;

  // --- Hindernis-Bausteine
  const metalM = new T.MeshStandardMaterial({ color: '#a7adb1', roughness: .4, metalness: .8 });
  const stripeM = new T.MeshStandardMaterial({ map: tx.stripe, roughness: .5 });
  const lampM = () => new T.MeshStandardMaterial({ color: '#ffb300', emissive: '#ffb300', emissiveIntensity: 2 });
  const orange = new T.MeshStandardMaterial({ color: '#e0611a', roughness: .45, metalness: .3 }), dark = new T.MeshStandardMaterial({ color: '#16191b', roughness: .6 }), glass = new T.MeshStandardMaterial({ color: '#1d2a33', roughness: .05, metalness: .9 });
  const tire = new T.CylinderGeometry(.38, .38, .3, 16).rotateZ(Math.PI / 2);
  const surgeM = new T.MeshStandardMaterial({ color: '#7d7158', roughness: .12, metalness: .1, transparent: true, opacity: .88 });
  const build = {
    log: () => { const g = new T.Group(); const m = new T.Mesh(logG, logMats); m.rotation.z = Math.PI / 2; m.position.y = .32; m.castShadow = true; g.add(m); const b = new T.Mesh(new T.CylinderGeometry(.06, .08, .5, 6), barkM); b.position.set(.25, .55, 0); b.rotation.z = -.8; g.add(b); return g; },
    bar: () => {
      const g = new T.Group();
      for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.1, 2.5, .1), metalM); p.position.set(s * .78, 1.25, 0); p.castShadow = true; g.add(p); const f = new T.Mesh(new T.BoxGeometry(.5, .06, .5), dark); f.position.set(s * .78, .03, 0); g.add(f); }
      const b = new T.Mesh(new T.BoxGeometry(1.6, .42, .06), stripeM); b.position.y = 1.26; b.castShadow = true; g.add(b);
      const b2 = new T.Mesh(new T.BoxGeometry(1.6, .42, .06), stripeM); b2.position.y = 2.05; g.add(b2);
      const l = new T.Mesh(new T.SphereGeometry(.09, 10, 8), lampM()); l.position.set(-.78, 2.58, 0); g.add(l); g.userData.lamp = l; return g;
    },
    wall: () => {
      const g = new T.Group(), n = 14, im = new T.InstancedMesh(BG, BM, n); im.castShadow = true; let k = 0;
      for (let r = 0; r < 7; r++) for (let j = 0; j < 2; j++) { dm.position.set((j - .5) * .76 + (r % 2 ? .19 : 0) * (j ? -1 : 1), .13 + r * .25, 0); dm.rotation.set(0, Math.sin(k * 5.1) * .08, Math.sin(k * 2.3) * .03); dm.scale.set(1, 1, 1.15); dm.updateMatrix(); im.setMatrixAt(k++, dm.matrix); }
      g.add(im); const tarp = new T.Mesh(new T.PlaneGeometry(1.6, 1.2), new T.MeshStandardMaterial({ color: '#2a4b6e', roughness: .4, side: T.DoubleSide })); tarp.position.set(0, .7, .3); tarp.rotation.x = -.12; g.add(tarp); return g;
    },
    cart: () => {
      const g = new T.Group(), a = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
      a(new T.BoxGeometry(1.5, 1.1, 2.1), orange, 0, 1.05, -.5); a(new T.BoxGeometry(1.46, 1.05, 1.1), orange, 0, 1.25, 1.05);
      a(new T.BoxGeometry(1.3, .5, .05), glass, 0, 1.5, 1.61); a(new T.CylinderGeometry(.42, .42, 1.3, 16).rotateZ(Math.PI / 2), dark, 0, 1.85, -.7);
      for (const [x, z] of [[-.7, -1], [.7, -1], [-.7, 1.05], [.7, 1.05]]) a(tire, dark, x, .38, z);
      const hl = new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff8e0', emissiveIntensity: 3 }); for (const x of [-.5, .5]) a(new T.BoxGeometry(.25, .14, .04), hl, x, .9, 1.6);
      const bl = new T.MeshStandardMaterial({ color: '#2b6cff', emissive: '#2b6cff', emissiveIntensity: 3 }); const lb = a(new T.BoxGeometry(1, .12, .22), bl, 0, 1.84, 1.05); g.userData.lamp = lb;
      return g;
    },
    surge: () => { const g = new T.Group(), m = new T.Mesh(new T.CapsuleGeometry(.36, 6.4, 6, 18).rotateZ(Math.PI / 2), surgeM); m.scale.set(1, .85, 1.5); m.position.y = .2; m.castShadow = true; g.add(m); return g; },
    tank: () => {
      const g = new T.Group(), inner = new T.Mesh(new T.BoxGeometry(1.15, 1.05, 1), new T.MeshStandardMaterial({ color: '#e9ecef', roughness: .35, transparent: true, opacity: .92 })); inner.position.y = .62; inner.castShadow = true; g.add(inner);
      const wat = new T.Mesh(new T.BoxGeometry(1.1, .6, .95), new T.MeshStandardMaterial({ color: '#7d7158', roughness: .2 })); wat.position.y = .4; g.add(wat);
      for (const x of [-.6, .6]) for (const z of [-.52, .52]) { const p = new T.Mesh(new T.BoxGeometry(.05, 1.2, .05), metalM); p.position.set(x, .6, z); g.add(p); }
      for (const y of [.15, .65, 1.15]) for (const z of [-.52, .52]) { const b = new T.Mesh(new T.BoxGeometry(1.25, .04, .04), metalM); b.position.set(0, y, z); g.add(b); }
      const pal = new T.Mesh(new T.BoxGeometry(1.25, .12, 1.1), new T.MeshStandardMaterial({ color: '#7a5a3a', roughness: .9 })); pal.position.y = .06; g.add(pal); return g;
    },
    boat: () => {
      const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#ff6a1a', roughness: .5 });
      const t1 = new T.Mesh(new T.CapsuleGeometry(.22, 1.3, 6, 12).rotateX(Math.PI / 2), m); t1.position.set(-.45, .3, 0); t1.castShadow = true; g.add(t1);
      const t2 = t1.clone(); t2.position.x = .45; g.add(t2);
      const fl = new T.Mesh(new T.BoxGeometry(.75, .08, 1.5), dark); fl.position.y = .15; g.add(fl);
      const ro = new T.Mesh(new T.TorusGeometry(.42, .04, 6, 24, Math.PI).rotateY(Math.PI / 2), m); ro.position.set(0, .3, .82); ro.rotation.x = Math.PI / 2; g.add(ro); return g;
    },
    hole: () => {
      const g = new T.Group(), w = new T.Mesh(new T.PlaneGeometry(1.7, 2.4, 8, 8).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3b3424', roughness: .05, metalness: .2 })); w.position.set(0, .015, -1.2); g.add(w);
      const rimM = new T.MeshStandardMaterial({ color: '#5a4a35', roughness: 1 });
      for (const z of [0, -2.4]) { const r = new T.Mesh(new T.BoxGeometry(1.75, .12, .25), rimM); r.position.set(0, .04, z); r.rotation.z = rnd(-.05, .05); g.add(r); }
      g.userData.w = w; return g;
    },
    pow: () => { const g = new T.Group(); const d = new T.Mesh(new T.PlaneGeometry(.85, .85), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); d.position.y = 1; g.add(d); const r = new T.Mesh(new T.TorusGeometry(.52, .04, 8, 36), new T.MeshBasicMaterial({ color: '#fff' })); r.position.y = 1; g.add(r); g.userData.d = d; g.userData.r = r; return g; },
    gate: () => {
      const g = new T.Group(), wood = new T.MeshStandardMaterial({ color: '#5a4632', roughness: .85 });
      for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.25, 3.6, .25), wood); p.position.set(s * 2.75, 1.8, 0); p.castShadow = true; g.add(p); }
      const beam = new T.Mesh(new T.BoxGeometry(5.8, .3, .3), wood); beam.position.y = 3.5; g.add(beam);
      const panels = [], labs = [];
      for (let i = 0; i < 3; i++) {
        const pm = new T.MeshStandardMaterial({ color: LCOL[i], transparent: true, opacity: .28, emissive: LCOL[i], emissiveIntensity: .35, side: T.DoubleSide, depthWrite: false });
        const p = new T.Mesh(new T.PlaneGeometry(LW - .08, 3.2), pm); p.position.set((i - 1) * LW, 1.75, 0); g.add(p); panels.push(p);
        const lm = new T.Mesh(new T.PlaneGeometry(1.5, .56), new T.MeshBasicMaterial({ map: labelTex(LNAME[i], LCOL[i]), transparent: true })); lm.position.set((i - 1) * LW, 3.95, .05); g.add(lm); labs.push(lm);
      }
      const q = new T.Mesh(new T.PlaneGeometry(.9, .9), new T.MeshBasicMaterial({ map: labelTex('?', '#0d1b26', '#fff', 128, 128, 900), transparent: true })); q.position.set(0, 4.6, .05); g.add(q);
      g.userData = { panels, q }; return g;
    }
  };
  const pools = {}, getM = k => { const p = pools[k] || (pools[k] = []); const m = p.pop() || build[k](); m.visible = true; scene.add(m); return m; }, relM = (k, m) => { scene.remove(m); (pools[k] = pools[k] || []).push(m); };
  const iconT = {}; for (const k in POW) iconT[k] = iconTex(k);
  // Tropfen (instanziert)
  const dropG = new T.LatheGeometry([[0, -.17], [.09, -.15], [.13, -.07], [.125, .02], [.085, .1], [.035, .18], [0, .25]].map(([a, b]) => new T.Vector2(a * 1.25, b * 1.25)), 16);
  const ND = 180, drops = new T.InstancedMesh(dropG, new T.MeshPhysicalMaterial({ color: '#58b4ff', roughness: .06, metalness: .05, clearcoat: 1, clearcoatRoughness: .05, emissive: '#1a6fc0', emissiveIntensity: .7 }), ND);
  drops.frustumCulled = false; drops.castShadow = true; scene.add(drops);

  // --- Strecke erzeugen
  const add = (k, z, l, ex = {}) => { const e = { k, z, l, x: l, ...ex }; if (k !== 'drop') e.m = getM(k === 'rlog' ? 'log' : k); R.ents.push(e); return e; };
  const coins = (z, l, n = 6, arc = 0) => { for (let j = 0; j < n; j++) { const y = arc ? .6 + Math.max(0, 1.5 * (1 - Math.pow((j - (n - 1) / 2) / ((n - 1) / 2), 2))) : .6; add('drop', z + j * 1.1 - (arc ? (n - 1) * .55 : 0), l, { y }); } };
  const gateAt = z => {
    const it = R.q[R.qi % R.q.length]; R.qi++;
    const opts = H.shuf([it.r, ...H.shuf(it.w).slice(0, 2)]);
    const e = add('gate', z, 1, { it, opts, right: opts.indexOf(it.r) });
    e.m.userData.panels.forEach((p, i) => { p.material.color.set(LCOL[i]); p.material.emissive.set(LCOL[i]); p.material.opacity = .28; }); e.m.userData.q.visible = true;
  };
  const shuf3 = a => a.slice().sort(() => Math.random() - .5);
  const pattern = z => {
    const L = clamp(.15 + R.dist / 900, 0, 1), av = [0, 1, 2].filter(l => !(R.busy[l] > z - 4));
    const free3 = av.length === 3;
    const W = [['single', 2.6 - 1.4 * L], ['double', 1.6], ['lowAll', .7 + L], ['barAll', .7 + L]];
    if (L > .1) W.push(['cart', .8 + L]); W.push(['rlog', .7], ['tank', .9], ['boat', .5 + L], ['hole', .6 + L]); if (L > .2) W.push(['wallLow', .5 + 1.4 * L]); if (L > .3) W.push(['combo', 1.5 * L], ['zigzag', 1.2 * L], ['cart2', L]);
    let s = W.reduce((a, b) => a + b[1], 0) * Math.random(), type = 'single'; for (const [k, wt] of W) { s -= wt; if (s <= 0) { type = k; break; } }
    if (!free3 && !['single', 'lowAll', 'barAll', 'tank', 'hole'].includes(type)) type = 'single';
    let extra = 0;
    const otherFree = blocked => av.filter(l => !blocked.includes(l));
    if (type === 'single') { const l = pick(av), k = pick(['log', 'log', 'bar', 'wall', 'wall']); add(k, z, l); const fl = otherFree([l]); if (k === 'log' && Math.random() < .5) coins(z, l, 6, 1); else if (fl.length) coins(z - 3, pick(fl), 6); }
    else if (type === 'double') { const fr = pick(av), bl = av.filter(l => l !== fr); for (const l of bl) add(Math.random() < .35 ? 'cart' : 'wall', z, l); if (L > .45 && Math.random() < .5) add(pick(['log', 'bar']), z + 1, fr); else coins(z - 3, fr, 6); }
    else if (type === 'lowAll') { if (free3 && Math.random() < .4) add('surge', z, 1, { all: 1 }); else for (const l of av) add('log', z, l); coins(z, pick(av), 6, 1); }
    else if (type === 'barAll') { for (const l of av) add('bar', z, l); coins(z - 2, pick(av), 5); }
    else if (type === 'cart') { const l = pick(av), zz = z + 30; add('cart', zz, l, { mv: 1 }); R.busy[l] = zz + 4; const fl = otherFree([l]); coins(z, pick(fl), 8); if (L > .35) add(pick(['log', 'bar']), z + 8, pick(fl)); }
    else if (type === 'rlog') { add('rlog', z, 1, { ph: rnd(0, 6) }); coins(z, pick(av), 6, 1); }
    else if (type === 'wallLow') { const fr = pick(av); for (const l of av) add(l === fr ? pick(['log', 'bar']) : 'wall', z, l); }
    else if (type === 'tank') { const l = pick(av); add('tank', z, l); const o = otherFree([l]); if (o.length && L > .4) add(pick(['wall', 'bar', 'tank']), z, pick(o)); coins(z, l, 7, 1); }
    else if (type === 'boat') { add('boat', z, 1, { ph: rnd(0, 6) }); coins(z + 4, pick(av), 5); }
    else if (type === 'hole') { if (free3 && Math.random() < .5) { for (const l of av) add('hole', z, l); coins(z, 1, 7, 1); } else { const l = pick(av); add('hole', z, l); const o = otherFree([l]); if (o.length) add(pick(['log', 'bar', 'wall']), z, pick(o)); coins(z, l, 7, 1); } }
    else if (type === 'zigzag') { let l = pick([0, 2]); const n = 3 + Math.round(L * 2), dz = Math.max(5, R.vt * .55); for (let k = 0; k < n; k++) { for (const x of [0, 1, 2]) if (x !== l) add(x === 1 || Math.random() < .5 ? 'wall' : 'tank', z + k * dz, x); coins(z + k * dz - 2, l, 3); l = l === 1 ? pick([0, 2]) : 1; } extra = (n - 1) * dz; }
    else if (type === 'cart2') { const ls = shuf3(av).slice(0, 2); for (const l of ls) { add('cart', z + 30 + rnd(0, 8), l, { mv: 1 }); R.busy[l] = z + 40; } const fr = av.find(l => !ls.includes(l)); coins(z, fr, 8); }
    else if (type === 'combo') { for (const l of av) add('log', z, l); const z2 = z + Math.max(6, R.vt * .62); for (const l of av) add('bar', z2, l); coins(z, 1, 6, 1); extra = z2 - z; }
    if (R.dist + 40 > R.lastPow + 230 && Math.random() < .45) { R.lastPow = R.dist + 40; add('pow', z - 5, pick(av), { p: pick(Object.keys(POW)) }); }
    return extra;
  };
  const gen = () => {
    while (R.nz < R.dist + 150) {
      if (R.nz >= R.gz - 26) { gateAt(R.gz); R.nz = R.gz + 16; R.gz += R.gateEvery; continue; }
      const extra = pattern(R.nz);
      R.nz += extra + Math.max(R.vt * .82, R.vt * rnd(1.0, 1.5) * (1 - .3 * clamp(R.dist / 900, 0, 1)));
    }
  };

  // --- HUD
  const flash = (c, a = .45) => { const f = $('r3F'); if (!f) return; f.style.background = `radial-gradient(ellipse at center, transparent 35%, ${c})`; f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); };
  const mult = () => (R.streak >= 6 ? 3 : R.streak >= 3 ? 2 : 1) * (R.x2 > 0 ? 2 : 1);
  const hudUpd = () => {
    const s = `${R.lives}|${Math.round(R.score)}|${R.drops}|${R.shield}|${Math.ceil(R.mag)}|${Math.ceil(R.boot)}|${Math.ceil(R.x2)}|${mult()}|${R.xp}|${R.streak}`;
    if (s === R.hudS) return; R.hudS = s;
    $('r3L').innerHTML = [0, 1, 2].map(i => `<i class="ring${i < R.lives ? '' : ' off'}"></i>`).join('');
    $('r3S').textContent = Math.round(R.score).toLocaleString('de-AT'); $('r3D').innerHTML = `<i class="dropi"></i>${R.drops}${mult() > 1 ? ` <em>×${mult()}</em>` : ''}`;
    $('r3P').innerHTML = (R.shield ? `<span style="--c:#ff8a1f">Weste</span>` : '') + (R.mag > 0 ? `<span style="--c:#d7263d">Magnet ${Math.ceil(R.mag)} s</span>` : '') + (R.boot > 0 ? `<span style="--c:#2f9e5b">Stiefel ${Math.ceil(R.boot)} s</span>` : '') + (R.x2 > 0 ? `<span style="--c:#7b5cff">×2 ${Math.ceil(R.x2)} s</span>` : '');
    H.hud(`<span class="pill">${R.xp} XP</span>${R.streak >= 2 ? `<span class="pill hot">Serie ${R.streak}</span>` : ''}<button class="pill" style="border:0;color:#fff;font:inherit;font-weight:700;cursor:pointer" id="quit">Beenden</button>`); $('quit').onclick = () => end(true);
  };

  // --- Steuerung
  const move = d => { if (R.paused || R.over) return; const nl = clamp(R.lane + d, 0, 2); if (nl !== R.lane) { R.lane = nl; sfx('lane'); } if (R.askShown) askUI(); };
  const jump = () => { if (R.paused || R.over || R.ask) return; if (R.y <= .001) { R.vy = R.boot > 0 ? 12.2 : 8.4; R.roll = 0; sfx('jump'); buzz(10); } };
  const roll = () => { if (R.paused || R.over || R.ask) return; if (R.y > .05) { R.vy = -17; R.rollQ = 1; } else { R.roll = .72; sfx('roll'); buzz(10); } };
  let sx = 0, sy = 0, done = true, pid = null;
  const onDown = e => { if (e.target.closest('button,.ov,.r3q')) return; sx = e.clientX; sy = e.clientY; done = false; pid = e.pointerId; };
  const onMove = e => { if (done || e.pointerId !== pid) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > 22) { done = true; if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else roll(); } };
  const onUp = e => { if (e.pointerId !== pid) return; pid = null; if (done) return; done = true; const r = w.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width; if (fx < .3) move(-1); else if (fx > .7) move(1); else jump(); };
  w.addEventListener('pointerdown', onDown); w.addEventListener('pointermove', onMove); w.addEventListener('pointerup', onUp); w.addEventListener('pointercancel', () => { pid = null; done = true; });
  document.onkeydown = e => { const k = e.key; if (k === 'ArrowLeft' || k === 'a') move(-1); else if (k === 'ArrowRight' || k === 'd') move(1); else if (k === 'ArrowUp' || k === 'w') jump(); else if (k === 'ArrowDown' || k === 's') roll(); else if ((k === ' ' || k === 'p') && !R.askShown) pause(!R.paused); else if (k === 'Enter' && R.askShown) go(); else if (R.askShown && '123'.includes(k)) { R.lane = +k - 1; go(); } else return; e.preventDefault(); };
  document.onvisibilitychange = () => { if (document.hidden && !R.over && !R.askShown) pause(true); };
  const pause = p => {
    if (R.over) return; R.paused = p; $('rP').textContent = p ? '▶' : 'II'; const ov = $('rOv');
    music(!p, 'run');
    if (p) { ov.classList.remove('hidden'); ov.innerHTML = `<div><h3>Pause</h3><p>${Math.round(R.dist)} m gelaufen · ${R.ok} von ${R.n} richtig</p><div class="acts"><button class="btn sand" id="rRes">Weiter</button><button class="btn" id="rEnd">Beenden</button></div></div>`; $('rRes').onclick = () => pause(false); $('rEnd').onclick = () => end(true); }
    else { ov.classList.add('hidden'); R.last = performance.now(); }
  };
  $('rP').onclick = () => { if (!R.askShown) pause(!R.paused); };

  // --- Fragen-Tor mit Zeitstopp
  const askUI = () => {
    const e = R.ask, el = $('r3Q'); if (!e) return;
    el.innerHTML = `<div class="qq"><small>Zeit steht still · Frage ${H.esc(String(e.it.src ? e.it.src + ' ' + e.it.n : e.it.n))}</small>${H.esc(e.it.q)}</div>
    <div class="r3o">${e.opts.map((o, i) => `<button data-i="${i}" class="${R.lane === i ? 'on' : ''}" style="--c:${LCOL[i]}"><b>${LNAME[i]}</b><span>${H.esc(o)}</span></button>`).join('')}
    <button class="btn sand r3go" id="r3Go">Durchlaufen: ${LNAME[R.lane]} ▶</button></div>`;
    for (const b of el.querySelectorAll('[data-i]')) b.onclick = () => { R.lane = +b.dataset.i; go(); };
    $('r3Go').onclick = go;
  };
  const showAsk = () => { R.askShown = 1; $('r3Q').classList.remove('hidden'); askUI(); };
  const go = () => { if (!R.askShown) return; R.askShown = 0; R.ask = null; R.tsT = 1; $('r3Q').classList.add('hidden'); sfx('go'); buzz(15); };
  const gatePass = e => {
    const ok = R.lane === e.right; H.grade(e.it, ok); R.n++;
    const pn = e.m.userData.panels; pn.forEach((p, i) => { const c = i === e.right ? '#3ddc84' : '#555'; p.material.color.set(c); p.material.emissive.set(c); p.material.opacity = i === e.right ? .55 : .15; }); e.m.userData.q.visible = false;
    if (ok) {
      R.ok++; R.streak++; const m = mult(); R.score += 50 * m; R.xp += 10; H.S.xp += 10; if (R.streak > H.S.best) H.S.best = R.streak;
      if (R.streak % 5 === 0 && R.lives < 3) { R.lives++; H.toast('Rettungsring zurück!'); } else H.toast(m > 1 ? `Richtig! ×${m}` : 'Richtig!');
      sfx('ok'); buzz(25); flash('rgba(61,220,132,.55)', .5); const px = (R.lane - 1) * LW;
      for (let k = 0; k < 40; k++) P.emit(px + rnd(-.8, .8), rnd(.5, 3), -R.dist - 1, rnd(-2, 2), rnd(1, 4), rnd(-1, 1), rnd(.6, 1.2), rnd(.06, .12), new T.Color(pick(['#3ddc84', '#ffffff', '#ffd36b'])), 5);
      H.save();
    } else {
      R.streak = 0; R.lives--; R.wrongs.push(e.it); sfx('bad'); buzz(150); flash('rgba(255,70,50,.6)', .6); H.save();
      R.paused = true; const it = e.it, ov = $('rOv'); ov.classList.remove('hidden');
      ov.innerHTML = `<div class="rexp"><h3>${R.lives > 0 ? 'Falsche Spur' : 'Letzter Rettungsring weg'}</h3><p class="rqq">${H.esc(it.q)}</p><p><b>Richtig:</b> ${H.esc(it.r)}</p>${it.e ? `<p class="rese">${H.esc(it.e)}</p>` : it.x ? `<p class="rese">${H.esc(it.x)}</p>` : ''}<div class="acts"><button class="btn sand" id="rGo">${R.lives > 0 ? 'Weiterlaufen' : 'Auswertung'}</button><button class="btn" id="rSol">Lösung ansehen</button></div></div>`;
      $('rSol').onclick = () => H.solFor(it);
      $('rGo').onclick = () => { ov.classList.add('hidden'); if (R.lives <= 0) return end(false); R.inv = 1; R.paused = false; R.last = performance.now(); };
    }
  };
  const hit = e => {
    if (R.inv > 0) return;
    if (R.shield) { R.shield = 0; R.inv = 1; sfx('shield'); H.toast('Die Weste hat dich geschützt'); return; }
    R.lives--; R.streak = 0; R.inv = 1.6; R.v *= .45; R.shake = .5; flash('rgba(255,70,50,.6)', .55); sfx('hit'); buzz(120); H.toast(OB[e.k].msg);
    P.burst((R.px - 1) * LW, 1, -R.dist - .5, 24, new T.Color(e.k === 'surge' ? '#c9c0a8' : '#8a6a44'), 2.5, 4, .7, .1);
    if (R.lives <= 0) { R.over = true; setTimeout(() => end(false), 800); }
  };
  const collect = e => {
    if (e.k === 'drop') { R.drops++; R.score += 5 * mult(); sfx('coin'); const x = (e.x - 1) * LW; P.burst(x, e.y, -e.z, 6, new T.Color('#8fd3ff'), 1.2, 1.5, .35, .07, 3); }
    else { const k = e.p; if (k === 'vest') R.shield = 1; else R[k] = k === 'x2' ? 15 : 12; sfx('power'); buzz(30); H.toast(POW[k][0] + ': ' + POW[k][1]); }
  };

  // --- Haupt-Schleife
  const step = dt => {
    R.vt = R.v0 * (1 + Math.min(1.25, R.dist / 1100)); musicTempo(124 + (R.v / R.v0 - 1) * 36); R.v += (R.vt - R.v) * Math.min(1, dt * 1.2);
    R.dist += R.v * dt; R.score += R.v * dt * .5 * (R.x2 > 0 ? 2 : 1);
    if (R.y > 0 || R.vy > 0) { R.vy -= 26 * dt; R.y += R.vy * dt; if (R.y <= 0) { R.y = 0; R.vy = 0; sfx('land'); if (R.rollQ) { R.rollQ = 0; R.roll = .72; sfx('roll'); } } }
    for (const k of ['roll', 'inv', 'shake', 'mag', 'boot', 'x2']) if (R[k] > 0) R[k] = Math.max(0, R[k] - dt);
    gen();
    const rolling = R.roll > 0 && R.y < .3;
    for (const e of R.ents) {
      if (e.k === 'cart' && e.mv) { if (!e.go && e.z - R.dist < 70 && !R.ents.some(g => g.k === 'gate' && !g.done && g.z < e.z && g.z > R.dist)) e.go = 1; if (e.go) e.z -= 7.5 * dt; }
      if (e.k === 'rlog') e.x = 1 + Math.sin(e.ph + R.t * 1.6); if (e.k === 'boat') e.x = 1 + Math.sin(e.ph + R.t * 2.3) * 1.05;
      if (e.k === 'drop' && R.mag > 0 && !e.hit && e.z - R.dist < 14 && e.z - R.dist > -1) { const k = Math.min(1, dt * 7); e.x += (R.px - e.x) * k; e.y += (R.y + .9 - e.y) * k; e.z += (R.dist + .2 - e.z) * k * .6; }
      if (e.hit) continue;
      const zr = e.z - R.dist;
      if (e.k === 'gate') { if (!e.asked && zr <= 16) { e.asked = 1; R.ask = e; R.tsT = 0; sfx('slow'); } if (zr <= .2) { e.hit = 1; gatePass(e); if (R.paused) break; } continue; }
      if (e.k === 'drop' || e.k === 'pow') { if (Math.abs(zr) < .75 && Math.abs(R.px - e.x) < .55 && (e.k === 'pow' || Math.abs(R.y + .9 - e.y) < 1.15)) { e.hit = 1; collect(e); } continue; }
      const L = OB[e.k].len;
      if (zr < .3 && zr > -(L + .3) && (e.all || Math.abs(R.px - e.x) < .62)) {
        let h = false;
        if (e.k === 'log' || e.k === 'rlog') h = R.y < .62; else if (e.k === 'surge') h = R.y < .5; else if (e.k === 'bar') h = !rolling; else if (e.k === 'tank') h = R.y < 1.02; else if (e.k === 'boat') h = R.y < .6; else if (e.k === 'hole') h = R.y < .05 && zr < -.3 && zr > -(L - .3);
        else h = R.y < (e.k === 'wall' ? 2.05 : 2.0);
        if (h) { e.hit = 1; hit(e); }
      }
    }
    for (let i = R.ents.length - 1; i >= 0; i--) { const e = R.ents[i]; if (e.z - R.dist < -9 || (e.hit && (e.k === 'drop' || e.k === 'pow'))) { if (e.m) relM(e.k === 'rlog' ? 'log' : e.k, e.m); R.ents.splice(i, 1); } }
  };
  const tmpV = new T.Vector3(), tmpL = new T.Vector3();
  const draw = (dt, rdt) => {
    const px = (R.px - 1) * LW, pz = -R.dist;
    // Figur
    R.ph += dt * R.v * 1.15; const run = R.y <= 0 && !(R.roll > 0), air = R.y > 0;
    const s = Math.sin(R.ph);
    PL.legL.rotation.x = run ? s * .95 : air ? .9 : .2; PL.legR.rotation.x = run ? -s * .95 : air ? -.3 : .2;
    PL.armL.rotation.x = run ? -s * .8 : air ? -2.6 : -.4; PL.armR.rotation.x = run ? s * .8 : air ? -2.4 : -.4;
    PL.body.position.y = -.55 + (run ? Math.abs(Math.cos(R.ph)) * .07 : 0); PL.body.rotation.x = run ? -.14 : 0;
    const rp = R.roll > 0 ? 1 - R.roll / .72 : 0; PL.roll.rotation.x = R.roll > 0 && R.y < .3 ? -rp * Math.PI * 2 : 0; PL.roll.scale.set(1, R.roll > 0 ? .62 : 1, 1); PL.roll.position.y = R.roll > 0 ? .4 : .55;
    PL.g.position.set(px, R.y, pz); PL.g.rotation.set(0, Math.PI + (R.lane - R.px) * .35, (R.lane - R.px) * .2);
    PL.g.visible = !(R.inv > 0 && Math.floor(R.inv * 12) % 2 && !R.paused); shieldM.visible = !!R.shield; shieldM.rotation.y += rdt;
    if (run && Math.floor(R.ph / Math.PI) !== R.lastStep) { R.lastStep = Math.floor(R.ph / Math.PI); sfx('step'); if (Math.random() < .5) P.emit(px + rnd(-.15, .15), .05, pz + .1, rnd(-.6, .6), rnd(.8, 1.6), rnd(.5, 1.5), .4, .05, new T.Color('#9fb3c0'), 9, 0); }
    // Kamera
    const sh = R.shake > 0 ? R.shake * .5 : 0;
    tmpV.set(px * .55 + rnd(-sh, sh), 3.05 + R.y * .4 + rnd(-sh, sh) * .5, pz + 6.2);
    cam.position.lerp(tmpV, 1 - Math.exp(-rdt * 9)); tmpL.set(px * .75, 1 + R.y * .3, pz - 8); cam.lookAt(tmpL);
    const fov = (E.w / E.h < .75 ? 68 : 58) + clamp((R.v - R.v0) / R.v0, 0, 1) * 9; if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, rdt * 3); cam.updateProjectionMatrix(); }
    // Welt mitführen
    E.sky.mesh.position.copy(cam.position); E.sky.m.uniforms.t.value = R.t;
    E.rain.m.uniforms.t.value = R.t; E.rain.m.uniforms.c.value.copy(cam.position);
    world.position.z = Math.round((pz - 140) / 8) * 8; water.position.set(-125, -1.05, Math.round((pz - 100) / (260 / 120)) * (260 / 120)); water.material.uniforms.t.value = R.t;
    const kb = Math.floor(pz / 1.52) * 1.52; if (kb !== kerbBase) { kerbBase = kb; placeKerb(kb); }
    trees.forEach((tr, i) => { if (tr.z > pz + 25) { tr.z -= tr.far ? 15 * 16 : 30 * 8.5; placeTree(i, tr); } });
    houses.forEach(h => { if (h.position.z > pz + 30) { h.position.z -= 8 * 42; h.position.x = rnd(18, 60); h.rotation.y = rnd(-.4, .4); } });
    for (let i = 0; i < NP; i++) if (postZ[i] > pz + 12) { postZ[i] -= NP * 20; placePost(i); }
    drift.forEach(d => { d.z += 2.6 * dt; if (d.z > pz + 20) { d.z = pz - rnd(80, 170); d.x = rnd(-40, -10); } d.m.position.set(d.x, -1.05 + Math.sin(R.t * 1.3 + d.x) * .12, d.z); d.m.rotation.y = Math.sin(R.t * .4 + d.x) * .3; });
    E.sun.position.set(px - 7, 14, pz - 12); E.sun.target.position.set(px, 0, pz - 5);
    // Objekte
    let nd = 0;
    for (const e of R.ents) {
      const x = (e.x - 1) * LW;
      if (e.k === 'drop') { if (e.hit || nd >= ND) continue; dm.position.set(x, e.y + Math.sin(R.t * 4 + e.z) * .06, -e.z); dm.rotation.set(0, R.t * 3 + e.z, 0); dm.scale.setScalar(1); dm.updateMatrix(); drops.setMatrixAt(nd++, dm.matrix); continue; }
      const m = e.m; if (!m) continue;
      m.position.set(e.all || e.k === 'gate' ? 0 : x, 0, -e.z);
      if (e.k === 'rlog') { m.rotation.set(0, 0, 0); m.children[0].rotation.x = -R.t * 4; m.children[0].rotation.z = Math.PI / 2; }
      if (e.k === 'cart') { m.rotation.y = 0; if (m.userData.lamp) m.userData.lamp.material.emissiveIntensity = Math.sin(R.t * 14) > 0 ? 4 : .2; }
      if (e.k === 'boat') { m.rotation.set(Math.sin(R.t * 6 + e.z) * .08, Math.cos(e.ph + R.t * 2.3) * .5, Math.sin(R.t * 5) * .06); }
      if (e.k === 'bar') m.userData.lamp.material.emissiveIntensity = Math.sin(R.t * 8) > 0 ? 3 : .1;
      if (e.k === 'surge') { m.children[0].scale.set(1, .85 + Math.sin(R.t * 5) * .08, 1.5); if (Math.random() < .5) P.emit(rnd(-3, 3), .55, -e.z + rnd(-.4, .4), rnd(-.4, .4), rnd(.5, 2), rnd(-.4, .4), .5, .07, new T.Color('#d9d3c3'), 6); }
      if (e.k === 'pow') { m.userData.d.material.map = iconT[e.p]; m.userData.d.material.needsUpdate = m.userData.d.material.map !== m.userData.lastMap; m.userData.lastMap = iconT[e.p]; m.userData.d.quaternion.copy(cam.quaternion); m.userData.r.quaternion.copy(cam.quaternion); m.position.y = Math.sin(R.t * 3) * .12; m.userData.r.scale.setScalar(1 + Math.sin(R.t * 5) * .08); }
    }
    drops.count = nd; drops.instanceMatrix.needsUpdate = true;
    P.update(dt);
    amb(1, .7);
    E.r.render(scene, cam);
    hudUpd();
  };
  const frame = now => {
    if (R.dead) return;
    const rdt = Math.min(.05, (now - R.last) / 1000); R.last = now; E.quality(rdt);
    let dt = 0;
    if (!R.paused && !R.ended) {
      R.ts += (R.tsT - R.ts) * Math.min(1, rdt * (R.tsT < R.ts ? 4.5 : 3)); if (R.tsT === 0 && R.ts < .04) { R.ts = 0; if (R.ask && !R.askShown) showAsk(); }
      if (R.tsT === 1 && R.ts > .97) R.ts = 1;
      dt = rdt * R.ts; R.t += dt;
      if (!R.over) step(dt); else { R.v *= .9; }
      R.px += (R.lane - R.px) * Math.min(1, rdt * 13);
    }
    draw(dt, rdt);
    R.raf = requestAnimationFrame(frame);
  };
  const end = quit => {
    if (R.ended) return; R.ended = true; R.over = true;
    const d = H.dayNum(); if (R.n) { if (H.S.day === d - 1) H.S.streakDays = (H.S.streakDays || 0) + 1; else if (H.S.day !== d) H.S.streakDays = 1; H.S.day = d; }
    R.score = Math.round(R.score); const rec = R.score > (H.S.runBest || 0); H.S.runBest = Math.max(H.S.runBest || 0, R.score); H.S.dropsAll = (H.S.dropsAll || 0) + R.drops; H.save();
    const bad = [...new Set(R.wrongs)], ov = $('rOv'); ov.classList.remove('hidden'); $('r3Q').classList.add('hidden');
    ov.innerHTML = `<div class="rexp"><h3>${rec && R.score ? 'Neuer Rekord!' : quit ? 'Lauf beendet' : 'Ausgelaufen'}</h3><p><b style="font-size:30px">${R.score.toLocaleString('de-AT')}</b> Punkte · ${Math.round(R.dist)} m · ${R.drops} Tropfen<br>${R.ok} von ${R.n} richtig · +${R.xp} XP</p>${bad.length ? `<p style="font-size:14px">${bad.length} Frage${bad.length > 1 ? 'n' : ''} im Fehlerstapel.</p>` : ''}<div class="acts"><button class="btn sand" id="rAg">Nochmal</button><button class="btn" id="rHm">Start</button></div></div>`;
    amb(0, 0); music(false);
    $('rAg').onclick = () => { R.dispose(); H.setRN(null); runner(R.v0, H.runPool()); };
    $('rHm').onclick = () => { H.leaveGame(); };
  };
  R.dispose = () => { if (R.dead) return; R.dead = 1; music(false); cancelAnimationFrame(R.raf); document.onkeydown = null; document.onvisibilitychange = null; amb(0, 0); E.dispose(); };
  // Start
  placeKerb(0); gen();
  R.paused = true; const ov = $('rOv'); ov.classList.remove('hidden');
  ov.innerHTML = `<div><h3>Bereit?</h3><p>Wischen: links/rechts = Spur, hoch = Springen, runter = Rutschen. Das Tempo steigt. Vor jedem Tor bleibt die Zeit stehen, dann wählst du die Antwort.</p><button class="btn sand" id="rGo">Loslaufen</button></div>`;
  $('rGo').onclick = () => { unlock(); ov.classList.add('hidden'); R.paused = false; R.last = performance.now(); sfx('go'); music(true, 'run'); };
  R.raf = requestAnimationFrame(frame); scrollTo(0, 0); hudUpd();
  return R;
}

// ---------------------------------------------------------------- HOCHWASSER-EINSATZ
const SECW = 4.2, ROWH = .24, secX = i => (i - 2) * SECW;
export const flood = {
  attach() {
    const old = $('fld'); const box = document.createElement('div'); box.id = 'fld'; box.className = 'f3'; old.replaceWith(box);
    box.innerHTML = `<div class="f3hy" id="f3hy"></div><div class="f3q" id="f3q"></div><div id="f3lab"></div>`;
    const tx = textures();
    const E = baseScene(box, {
      fogNear: 35, fogFar: 170, shadow: 22, sun: [-.5, .22, -1], rain: 1300, particles: 900,
      onResize: (W, H, c) => { const a = W / H, hf = 2 * Math.atan(11.6 / 19.5); c.fov = clamp(2 * Math.atan(Math.tan(hf / 2) / a) * 180 / Math.PI, 38, 80); }
    });
    const { scene, cam, P } = E; E.resize();
    cam.position.set(0, 7.2, 17.5); cam.lookAt(0, -.4, -1.5);
    E.sun.position.set(-12, 16, -18); E.sun.target.position.set(0, 0, 3);
    const grass = new T.MeshStandardMaterial({ map: tx.grass, roughness: 1 }), gravel = new T.MeshStandardMaterial({ map: tx.gravel, roughness: .95, color: '#d8d0c4' });
    const crestT = tx.gravel.clone(); crestT.repeat.set(1, 1); crestT.needsUpdate = true; const crestM = new T.MeshStandardMaterial({ map: crestT, roughness: .95, color: '#cfc6b8' });
    const g2 = tx.grass.clone(); g2.repeat.set(1, 1); g2.needsUpdate = true; const grassL = new T.MeshStandardMaterial({ map: g2, roughness: 1 });
    const add = (geo, m, sh = true) => { const o = new T.Mesh(geo, m); o.receiveShadow = sh; scene.add(o); return o; };
    add(stripX(-1.5, 0, 1.5, 0, 140, 30, 1), crestM);
    add(stripX(1.5, 0, 7.5, -3, 140, 40, 3), grassL); add(stripX(-8, -3.2, -1.5, 0, 140, 40, 3), grassL);
    const g3 = tx.grass.clone(); g3.repeat.set(30, 25); g3.needsUpdate = true;
    add(new T.PlaneGeometry(160, 120).rotateX(-Math.PI / 2).translate(0, -3, 67.5), new T.MeshStandardMaterial({ map: g3, roughness: 1 }));
    const at = tx.asphalt.clone(); at.repeat.set(40, 1); at.needsUpdate = true; add(new T.PlaneGeometry(160, 4).rotateX(-Math.PI / 2).translate(0, -2.98, 11), new T.MeshStandardMaterial({ map: at, roughness: .55 }));
    // Mobile Hochwasserwand an den Seiten
    const wallM = new T.MeshStandardMaterial({ color: '#9aa3a8', roughness: .35, metalness: .7 });
    for (const s of [-1, 1]) { const m = add(new T.BoxGeometry(50, 2.8, .14), wallM); m.position.set(s * (10.6 + 25), 1.4, 0); m.castShadow = true; for (let k = 0; k < 13; k++) { const p = add(new T.BoxGeometry(.16, 3, .3), wallM); p.position.set(s * (10.6 + k * 4), 1.5, .1); } }
    // Dorf
    const roofG = new T.CylinderGeometry(3.7, 3.7, 7.4, 3, 1).rotateZ(Math.PI / 2), roofM = new T.MeshStandardMaterial({ map: tx.roof, roughness: .8 });
    [[-17, 12.5], [17.5, 13], [-26, 15], [27, 16], [-9, 26], [9, 27], [-30, 30], [31, 29]].forEach(([x, z], i) => {
      const hg = new T.Group(), k = i % tx.house.length;
      const wl = new T.Mesh(new T.BoxGeometry(7, 4.2, 6), new T.MeshStandardMaterial({ map: tx.house[k], emissiveMap: tx.houseE[k], emissive: '#ffb860', emissiveIntensity: 1.3, roughness: .9 })); wl.position.y = 2.1; wl.castShadow = wl.receiveShadow = true; hg.add(wl);
      const rf = new T.Mesh(roofG, roofM); rf.scale.set(1, .62, .9); rf.position.y = 5.35; rf.rotation.y = Math.PI / 2; rf.castShadow = true; hg.add(rf);
      hg.position.set(x, -3, z); hg.rotation.y = rnd(-.25, .25); scene.add(hg);
    });
    const trunkM = new T.MeshStandardMaterial({ color: '#4a3524', roughness: .9 }), leafM = new T.MeshStandardMaterial({ color: '#33502a', roughness: .9, flatShading: true });
    const dm = new T.Object3D(), NT = 26, trunks = new T.InstancedMesh(new T.CylinderGeometry(.18, .28, 3, 7), trunkM, NT), crowns = new T.InstancedMesh(new T.IcosahedronGeometry(1.9, 1), leafM, NT);
    trunks.castShadow = crowns.castShadow = true; scene.add(trunks, crowns);
    for (let i = 0; i < NT; i++) { const far = i >= 14, x = far ? rnd(-70, 70) : (Math.random() < .5 ? -1 : 1) * rnd(6, 34), z = far ? -rnd(70, 110) : rnd(13, 38), y = far ? -.5 : -3, s = rnd(.8, 1.4) * (far ? 1.8 : 1); dm.position.set(x, y + 1.5 * s, z); dm.scale.setScalar(s); dm.rotation.set(0, rnd(0, 6), 0); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix); dm.position.y = y + 3.8 * s; dm.scale.set(s, s * rnd(1, 1.3), s); dm.updateMatrix(); crowns.setMatrixAt(i, dm.matrix); }
    // Fluss mit Wasserständen je Abschnitt
    const river = new T.Mesh(new T.PlaneGeometry(170, 120, 150, 90).rotateX(-Math.PI / 2).translate(0, 0, -60.35), makeWater({ env: E, deep: '#2f2c1f', shallow: '#706243', amp: .55, flow: 1.6, fdir: [1, 0], levels: [secX(0), SECW] }));
    river.frustumCulled = false; scene.add(river);
    // Dorf-Überflutung
    const vill = new T.Mesh(new T.PlaneGeometry(170, 116, 60, 40).rotateX(-Math.PI / 2).translate(0, 0, 66), makeWater({ env: E, deep: '#3a3322', shallow: '#7a6a48', amp: .12, flow: .4, fdir: [0, 1] }));
    vill.frustumCulled = false; scene.add(vill);
    // Sandsäcke
    const BG = bagGeo(1.32, .27, .56), NB = 5 * 16 * 3, bags = new T.InstancedMesh(BG, bagMat(), NB);
    bags.castShadow = bags.receiveShadow = true; bags.frustumCulled = false; scene.add(bags);
    const hitB = []; for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.BoxGeometry(SECW - .05, 7, 4), new T.MeshBasicMaterial({ visible: false })); m.position.set(secX(i), 1.5, 0); m.userData.i = i; scene.add(m); hitB.push(m); }
    // Überfallstrahl je Abschnitt
    const NS = 26, sheetMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: `attribute float a;varying vec2 vu;varying float va;void main(){vu=uv;va=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float t;varying vec2 vu;varying float va;${NOISE}void main(){float n=vn(vec2(vu.x*14.,vu.y*9.-t*6.))*.6+vn(vec2(vu.x*40.,vu.y*25.-t*9.))*.4;
vec3 c=mix(vec3(.36,.32,.23),vec3(.86,.84,.78),smoothstep(.55,.95,n+vu.y*.2));float e=smoothstep(0.,.06,vu.x)*smoothstep(1.,.94,vu.x);
gl_FragColor=vec4(c,va*e*(.55+.45*n));
#include <colorspace_fragment>
}`
    });
    const sheets = [];
    for (let i = 0; i < 5; i++) {
      const g = new T.BufferGeometry(), pos = new Float32Array(NS * 2 * 3), uv = new Float32Array(NS * 2 * 2), a = new Float32Array(NS * 2), idx = [];
      for (let s = 0; s < NS; s++) { uv.set([0, s / (NS - 1), 1, s / (NS - 1)], s * 4); if (s < NS - 1) { const b = s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('a', new T.BufferAttribute(a, 1)); g.setIndex(idx);
      const m = new T.Mesh(g, sheetMat); m.frustumCulled = false; scene.add(m); sheets.push(m);
    }
    const ground = z => z < 1.5 ? 0 : z < 7.5 ? -(z - 1.5) * .5 : -3;
    // Pumpen
    const pumpM = new T.MeshStandardMaterial({ color: '#c8261b', roughness: .4, metalness: .4 }), hoseM = new T.MeshStandardMaterial({ color: '#1e4fa0', roughness: .6 });
    const pumps = [0, 1, 2, 3, 4].map(i => { const g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(1.2, .9, .9), pumpM); b.position.y = .45; b.castShadow = true; g.add(b); g.position.set(secX(i) + 1, -3, 9.5); g.visible = false; scene.add(g); return { g, hose: null, hh: -1 }; });
    const setHose = (i, top) => {
      const p = pumps[i]; if (p.hh === top && p.hose) return; p.hh = top; if (p.hose) { scene.remove(p.hose); p.hose.geometry.dispose(); }
      const x = secX(i) + 1, c = new T.CatmullRomCurve3([new T.Vector3(x, -2.4, 9.5), new T.Vector3(x, -2.6, 7.5), new T.Vector3(x - .2, -.3, 2.2), new T.Vector3(x - .3, top + .3, .45), new T.Vector3(x - .3, top + .35, -.6), new T.Vector3(x - .3, top - .1, -1.2)]);
      p.hose = new T.Mesh(new T.TubeGeometry(c, 40, .09, 8), hoseM); p.hose.castShadow = true; scene.add(p.hose);
    };
    // Zustand
    const st3 = { shown: [0, 0, 0, 0, 0], anim: [], last: performance.now(), t: 0, warnPrev: [0, 0, 0, 0, 0], labS: [], hyS: '' };
    const layout = () => {
      let k = 0; const now = performance.now();
      for (let i = 0; i < 5; i++) for (let r = 0; r < st3.shown[i]; r++) {
        const offs = r % 2 ? [-.69, .69] : [-1.38, 0, 1.38];
        const an = st3.anim.find(a => a.i === i && a.r === r); let dy = 0, sq = 1;
        if (an) { const t = (now - an.t0) / 1000, fall = 1.8 - .5 * 9.81 * t * t; if (fall > 0) dy = fall; else { const u = t - Math.sqrt(1.8 * 2 / 9.81); sq = 1 - .18 * Math.exp(-u * 18) * Math.cos(u * 30); if (!an.landed) { an.landed = 1; sfx('thud'); for (let q = 0; q < 14; q++) P.emit(secX(i) + rnd(-1.8, 1.8), r * ROWH + .1, rnd(-.3, .4), rnd(-1, 1), rnd(.3, 1.2), rnd(-.4, .8), .6, .09, new T.Color('#b9a77f'), 4); } if (u > .5) an.done = 1; } }
        for (let j = 0; j < offs.length; j++) {
          const sd = i * 97 + r * 13 + j * 7;
          dm.position.set(secX(i) + offs[j] + Math.sin(sd) * .04, .14 + r * ROWH + dy, Math.sin(sd * 1.7) * .05);
          dm.rotation.set(Math.sin(sd * 2.1) * .03, Math.sin(sd * 3.3) * .06, Math.sin(sd * 1.1) * .03); dm.scale.set(1 + Math.sin(sd) * .03, sq, 1 / Math.max(.85, sq)); dm.updateMatrix(); bags.setMatrixAt(k++, dm.matrix);
        }
      }
      bags.count = k; bags.instanceMatrix.needsUpdate = true; st3.anim = st3.anim.filter(a => !a.done);
    };
    const hydro = () => {
      const pts = []; const t0 = H.F.t; for (let k = 0; k <= 40; k++) { H.F.t = k / 40 * H.F.T; pts.push(`${(k * 2.6).toFixed(1)},${(40 - H.Wt() * 3.4).toFixed(1)}`); } H.F.t = t0;
      $('f3hy').innerHTML = `<span>Ganglinie Welle ${H.F.wave}</span><svg viewBox="0 0 104 42"><polyline points="${pts.join(' ')}" fill="none" stroke="#9fd6f5" stroke-width="1.6"/><circle id="f3cur" r="3" fill="#ffd36b"/></svg>`;
    };
    const ctrl = {
      reset() { for (let i = 0; i < 5; i++) st3.shown[i] = H.F.h[i]; st3.anim = []; layout(); hydro(); ctrl.frame(); },
      bags() { const now = performance.now(); for (let i = 0; i < 5; i++) { while (st3.shown[i] < H.F.h[i]) { st3.anim.push({ i, r: st3.shown[i], t0: now }); st3.shown[i]++; } if (st3.shown[i] > H.F.h[i]) st3.shown[i] = H.F.h[i]; } layout(); if (H.F.paused) ctrl.frame(); },
      colAt(cx, cy) { const r = E.r.domElement.getBoundingClientRect(); const v = new T.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); const rc = new T.Raycaster(); rc.setFromCamera(v, cam); const h = rc.intersectObjects(hitB)[0]; if (h) return h.object.userData.i; if (v.y < .6 && v.y > -.9) { const x = (cx - r.left) / r.width; return clamp(Math.floor(x * 5), 0, 4); } return -1; },
      frame() {
        const now = performance.now(), dt = Math.min(.05, (now - st3.last) / 1000); st3.last = now; st3.t += H.F.paused ? 0 : dt; E.quality(dt);
        const t = st3.t, wl = H.F.wl || [0, 0, 0, 0, 0];
        const u = river.material.uniforms; for (let i = 0; i < 5; i++) u.lv.value[i] = (wl[i] ?? H.Wt()) * ROWH;
        u.t.value = t; u.amp.value = .45 + H.F.wave * .12 + Math.max(...H.F.sg) * .25;
        E.sky.mesh.position.copy(cam.position); E.sky.m.uniforms.t.value = t; E.rain.m.uniforms.t.value = t; E.rain.m.uniforms.c.value.copy(cam.position);
        if (st3.anim.length) layout();
        let Qs = 0;
        for (let i = 0; i < 5; i++) {
          const top = H.F.h[i] * ROWH + .02, w = (wl[i] ?? 0) * ROWH, ho = w - top, sh = sheets[i], pa = sh.geometry.attributes.position.array, aa = sh.geometry.attributes.a.array;
          const hu = Math.max(0, ho), q = .4 * Math.sqrt(2 * 9.81) * SECW * Math.pow(hu, 1.5); Qs += q;
          const alpha = clamp(hu * 4, 0, .72), hc = hu * 2 / 3, vc = Math.sqrt(9.81 * Math.max(hc, .001));
          const prof = []; prof.push([-1.1, w], [-.6, w - hu * .15], [-.28, top + hc]);
          let tt = 0, zImp = 1.5, yImp = 0; for (let s = 0; s < 12; s++) { tt += .04; const z = .3 + vc * tt, y = top + hc * .6 - .5 * 9.81 * tt * tt; if (y <= ground(z) + .03) { zImp = z; yImp = ground(z); prof.push([z, yImp + .03]); break; } prof.push([z, y]); }
          while (prof.length < NS) { const k = prof.length - NS + 1, last = prof[prof.length - 1], z = Math.min(9, last[0] + (9 - zImp) / Math.max(1, NS - prof.length)); prof.push([z, Math.max(ground(z), -3 + H.F.dmg / 100 * 1.6) + .04]); }
          for (let s = 0; s < NS; s++) { const [z, y] = prof[s]; pa.set([secX(i) - SECW / 2 + .06, y, z, secX(i) + SECW / 2 - .06, y, z], s * 6); aa[s * 2] = aa[s * 2 + 1] = alpha * (s > NS - 6 ? (NS - s) / 6 : 1); }
          sh.geometry.attributes.position.needsUpdate = true; sh.geometry.attributes.a.needsUpdate = true; sh.visible = hu > .004;
          if (hu > .004 && !H.F.paused) { const n = Math.min(6, q * dt * 40 + (Math.random() < q * dt * 40 % 1 ? 1 : 0)); for (let k = 0; k < n; k++) P.emit(secX(i) + rnd(-1.9, 1.9), yImp + .1, zImp, rnd(-.6, .6), rnd(1, 3) * Math.min(1.5, q), rnd(.2, 1.8), .7, rnd(.08, .16), new T.Color(pick(['#e6e1d6', '#c9bfa8', '#ffffff'])), 9.8, yImp - .2); }
          // Warnung + Sirene
          if (H.F.warn[i] > 0 && !st3.warnPrev[i]) sfx('siren'); st3.warnPrev[i] = H.F.warn[i] > 0 ? 1 : 0;
          // Pumpe
          const pp = pumps[i]; pp.g.visible = H.F.pump[i] > 0; if (H.F.pump[i] > 0) { setHose(i, top); if (!H.F.paused) for (let k = 0; k < 3; k++) P.emit(secX(i) + .7, top + .2, -1.25, rnd(-.2, .2), rnd(.5, 1.5), rnd(-3.5, -2.5), .7, .09, new T.Color('#cfe3ee'), 9.8); } else if (pp.hose) { scene.remove(pp.hose); pp.hose.geometry.dispose(); pp.hose = null; pp.hh = -1; }
        }
        sheetMat.uniforms.t.value = t;
        const depth = H.F.dmg / 100 * 1.6; vill.visible = depth > .01; vill.position.y = -3 + depth; vill.material.uniforms.t.value = t;
        P.update(H.F.paused ? 0 : dt);
        // Beschriftungen
        const r = E.r.domElement.getBoundingClientRect(), labs = [];
        for (let i = 0; i < 5; i++) {
          const v = new T.Vector3(secX(i), Math.max(H.F.h[i] * ROWH, (wl[i] || 0) * ROWH) + .55, .3).project(cam);
          const x = (v.x + 1) / 2 * r.width, y = (1 - v.y) / 2 * r.height;
          const s = `<b>${H.F.h[i]}</b>${H.F.warn[i] ? `<span class="x">! ${Math.ceil(H.F.warn[i])} s</span>` : ''}${H.F.pump[i] ? `<span class="w">Pumpe ${Math.ceil(H.F.pump[i])} s</span>` : ''}`;
          labs.push(`<div class="f3lab" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px">${s}</div>`);
        }
        const ls = labs.join(''); if (ls !== st3.labS) { st3.labS = ls; $('f3lab').innerHTML = ls; }
        H.F.Q = Qs; const qs = `<b>Überfall ${fmt(Qs)} m³/s</b><br><small>Poleni: Q = ⅔·μ·b·√(2g)·h³ᐟ²</small>`; const qe = $('f3q'); if (qe && qe.dataset.s !== qs) { qe.dataset.s = qs; qe.innerHTML = qs; qe.classList.toggle('on', Qs > 0.001); }
        const cur = $('f3cur'); if (cur) { cur.setAttribute('cx', (H.F.t / H.F.T * 104).toFixed(1)); cur.setAttribute('cy', (40 - H.Wt() * 3.4).toFixed(1)); }
        amb(1, .5 + Math.min(.5, Math.max(...wl) / 12), Math.min(1, Qs / 3));
        if (H.F.paused || H.F.over) music(false); else { musicTempo(100 + H.F.wave * 4); music(true, 'flood'); }
        cam.position.x = Math.sin(t * .15) * .35; cam.lookAt(0, -.4, -1.5);
        E.r.render(scene, cam);
      },
      dispose() { amb(0, 0, 0); music(false); E.dispose(); }
    };
    H.F.g3 = ctrl;
    return ctrl;
  }
};
