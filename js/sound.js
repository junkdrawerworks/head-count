// All of it made on the spot: the sea, the engine (a B flat, as Leyla says), the horn, bells and a cat.
let ac = null, out = null, bed = null, on = true, playing = 0;
export const setSound = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .1); };
export const soundOn = () => on;
export function wakeSound() {                          // browsers only allow sound after a tap
  if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? .5 : 0; const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
  const n = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = n.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = b * .985 + (Math.random() * 2 - 1) * .12; d[i] = b; }
  for (let i = 0, m = 4000; i < m; i++) { const k = i / m; d[i] = d[i] * k + d[d.length - m + i] * (1 - k); }   // so the loop doesn't click
  const sea = ac.createBufferSource(); sea.buffer = n; sea.loop = true;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
  const sg = ac.createGain(); sg.gain.value = .1; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .11; lg.gain.value = .045; lfo.connect(lg); lg.connect(sg.gain); lfo.start();
  sea.connect(lp); lp.connect(sg); sg.connect(out); sea.start();
  const eg = ac.createGain(); eg.gain.value = 0; const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 190; ef.connect(eg); eg.connect(out);
  for (const [f, g] of [[58.27, .5], [58.6, .4], [116.5, .16]]) { const o = ac.createOscillator(), q = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; q.gain.value = g; o.connect(q); q.connect(ef); o.start(); }
  bed = { sg, eg, lp };
}
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
// How loud the sea and the engine are where you are: 0 to 1 each.
export function ambience(sea, engine) { if (!bed) return; const t = ac.currentTime; bed.sg.gain.setTargetAtTime(.035 + sea * .2, t, .8); bed.lp.frequency.setTargetAtTime(280 + sea * 900, t, .8); bed.eg.gain.setTargetAtTime(engine * .15, t, .8); }

function tone(f, { t = 0, d = .2, g = .2, type = 'sine', to = 0, a = .005 } = {}) {
  const s = ac.currentTime + t, o = ac.createOscillator(), q = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  q.gain.setValueAtTime(0, s); q.gain.linearRampToValueAtTime(g, s + a); q.gain.exponentialRampToValueAtTime(.0008, s + d);
  o.connect(q); q.connect(out); o.start(s); o.stop(s + d + .05);
}
function hiss(d, g, f, t = 0, q = 1) {
  const s = ac.currentTime + t, n = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), b = n.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 2;
  const o = ac.createBufferSource(), bp = ac.createBiquadFilter(), v = ac.createGain(); o.buffer = n; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; v.gain.value = g; o.connect(bp); bp.connect(v); v.connect(out); o.start(s);
}
const S = {
  tap: () => tone(620, { d: .05, g: .05, type: 'triangle' }),
  click: () => { hiss(.03, .5, 2600, 0, 2); tone(190, { d: .06, g: .16, type: 'square' }); hiss(.03, .35, 1700, .07, 2); },
  pencil: () => { hiss(.09, .07, 4300, 0, 1.4); hiss(.06, .05, 3500, .08, 1.4); },
  good: () => { tone(523, { d: .16, g: .1, type: 'triangle' }); tone(784, { t: .09, d: .28, g: .1, type: 'triangle' }); },
  warn: () => { tone(392, { d: .13, g: .11, type: 'triangle' }); tone(370, { t: .12, d: .22, g: .11, type: 'triangle' }); },
  bad: () => { tone(233, { d: .2, g: .14, type: 'sawtooth' }); tone(196, { t: .16, d: .42, g: .14, type: 'sawtooth' }); },
  goal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { t: i * .11, d: .6, g: .1, type: 'triangle' })),
  horn: () => { for (const [f, g] of [[116.5, .16], [146.8, .12], [58.3, .16]]) { const s = ac.currentTime, o = ac.createOscillator(), q = ac.createGain(), l = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 620; q.gain.setValueAtTime(0, s); q.gain.linearRampToValueAtTime(g, s + .16); q.gain.setValueAtTime(g, s + 1.7); q.gain.linearRampToValueAtTime(0, s + 2.5); o.connect(l); l.connect(q); q.connect(out); o.start(s); o.stop(s + 2.6); } },
  bells: () => { for (let i = 0; i < 4; i++) for (const [m, g] of [[1, .13], [2.4, .06], [4.1, .03]]) tone(880 * m, { t: i * .42, d: 1.1, g }); },
  dark: () => tone(116, { d: 1.7, g: .2, type: 'sawtooth', to: 24 }),
  water: () => { for (let i = 0; i < 9; i++) hiss(.16, .16, 1500 + Math.random() * 2600, i * .07, .8); },
  eat: () => { for (let i = 0; i < 3; i++) hiss(.06, .3, 900 + i * 160, i * .15, 1.6); },
  cloth: () => { hiss(.18, .3, 2300, 0, .6); hiss(.2, .24, 1500, .16, .6); },
  hide: () => { hiss(.24, .22, 700, 0, .7); tone(150, { d: .1, g: .1, t: .1 }); },
  bag: () => { hiss(.09, .2, 1900, 0, .7); hiss(.13, .17, 1200, .08, .7); tone(330, { t: .19, d: .05, g: .05, type: 'triangle' }); },
  sleep: () => { tone(330, { d: .55, g: .07, a: .05 }); tone(247, { t: .32, d: 1, g: .07, a: .08 }); },
  wake: () => { tone(294, { d: .3, g: .06, a: .03 }); tone(392, { t: .17, d: .45, g: .06, a: .03 }); },
  iron: () => { hiss(.7, .2, 5200, 0, .5); hiss(.5, .14, 3800, .34, .5); },
  lock: () => { for (let i = 0; i < 4; i++) { hiss(.03, .4, 1500 + i % 2 * 900, i * .075, 3); tone(150, { t: i * .075, d: .04, g: .07, type: 'square' }); } },
  seen: () => { tone(587, { d: .22, g: .05, a: .02 }); tone(494, { t: .15, d: .4, g: .05, a: .02 }); },
  heart: () => { tone(62, { d: .16, g: .3, to: 44 }); tone(56, { t: .17, d: .2, g: .22, to: 40 }); },
  purr: () => { const s = ac.currentTime, o = ac.createOscillator(), a = ac.createOscillator(), m = ac.createGain(), q = ac.createGain(), l = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; l.type = 'lowpass'; l.frequency.value = 340; a.type = 'square'; a.frequency.value = 24; m.gain.value = .1; q.gain.setValueAtTime(0, s); q.gain.linearRampToValueAtTime(.13, s + .3); q.gain.linearRampToValueAtTime(.05, s + 1.1); q.gain.linearRampToValueAtTime(.13, s + 1.4); q.gain.linearRampToValueAtTime(0, s + 2.5); a.connect(m); m.connect(q.gain); o.connect(l); l.connect(q); q.connect(out); for (const x of [o, a]) { x.start(s); x.stop(s + 2.6); } },
};
// What each thing that happens in the game sounds like. Lines and the purser's counter have their own.
export const HEAR = { hid: 'hide', unhid: 'cloth', ate: 'eat', washed: 'water', changed: 'cloth', pressed: 'iron', bag: 'bag', sleep: 'sleep', wake: 'wake', horn: 'horn', bells: 'bells', dark: 'dark', purr: 'purr', goal: 'goal', ally: 'good', id: 'good', liked: 'good' };
export const heard = [];                               // the last few asked for, for the tests
export function play(id) { heard.push(id); if (heard.length > 60) heard.shift(); if (!ac || !on || ac.state !== 'running') return; try { S[id]?.(); } catch { /* a sound isn't worth stopping for */ } }

// Coral at the piano, late, when you're in the lounge to hear her.
const CHORDS = [[233.1, 277.2, 349.2, 415.3], [207.7, 261.6, 311.1, 392], [185, 233.1, 277.2, 349.2], [174.6, 220, 261.6, 311.1]];
export function piano(dt, near) {
  if (!ac || !on || !near) { playing = 0; return; }
  const was = Math.floor(playing / .36); playing += dt; const now = Math.floor(playing / .36);
  if (was === now && playing > dt) return;
  const ch = CHORDS[Math.floor(now / 8) % 4], k = now % 8;
  if (k === 0) tone(ch[0] / 2, { d: 2.2, g: .1, type: 'triangle' });
  if (k === 2 || k === 5) for (const f of ch.slice(1)) tone(f, { d: 1.1, g: .032, type: 'triangle' });
  if (Math.random() < .5) tone(ch[Math.floor(Math.random() * 4)] * 2, { d: .9, g: .06, type: 'triangle' });
}
