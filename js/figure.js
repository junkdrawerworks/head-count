// People. Everyone is drawn from a small description (cast.js: look), at about 34 pixels tall, or as a portrait.
export const SKIN = ['#f7dac8', '#f1c9ab', '#e2ae88', '#c88d64', '#a0683f', '#6d442e'];
export const INK = '#2b1b33';
// Who you can be. The same person whatever they're wearing.
export const YOU = [
  { n: 'Short brown hair', s: 1, h: 'short', hc: '#6b3f2a' }, { n: 'Dark curls', s: 4, h: 'curly', hc: '#241a20' }, { n: 'Long dark hair', s: 2, h: 'long', hc: '#2c2030' },
  { n: 'Hair in a bun', s: 5, h: 'bun', hc: '#241a20' }, { n: 'Red bob', s: 1, h: 'bob', hc: '#c4562f' }, { n: 'Cropped hair and a beard', s: 3, h: 'buzz', hc: '#33262a', be: 1 },
];
const WEAR = {
  casual: { top: '#2b858a', bot: '#54476a' }, swim: { top: '#f7f4fa', bot: '#f7f4fa', robe: 1 }, formal: { top: '#2a2338', bot: '#2a2338', tie: 1 },
  steward: { top: '#d8553c', bot: '#2b2c3a', btn: 1 }, cook: { top: '#f7f5f9', bot: '#4d4b5a', hat: 'toque' }, boiler: { top: '#3d6d8c', bot: '#3d6d8c' },
  officer: { top: '#f6f4f8', bot: '#f6f4f8', hat: 'officer', btn: 1 },
};
export const myLook = me => ({ ...YOU[me.face ?? 0], ...WEAR[me.out], ...(me.hat && !WEAR[me.out].hat ? { hat: 'sun', gl: 2 } : {}) });
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

function head(c, x, y, r, L, f, back) {
  const skin = SKIN[L.s], hc = L.hc;
  c.fillStyle = hc;
  if (L.h === 'long') { c.beginPath(); c.roundRect(x - r * 1.12, y - r * .7, r * 2.24, r * 2.7, r * .8); c.fill(); }
  if (L.h === 'veil') { c.beginPath(); c.moveTo(x - r * 1.25, y + r * 2.1); c.quadraticCurveTo(x - r * 1.4, y - r * 1.4, x, y - r * 1.35); c.quadraticCurveTo(x + r * 1.4, y - r * 1.4, x + r * 1.25, y + r * 2.1); c.fill(); }
  if (L.h === 'pony') { c.beginPath(); c.ellipse(x - f * r * 1.25, y + r * .35, r * .5, r * 1.15, f * .25, 0, 7); c.fill(); }
  if (L.h === 'bun') { c.beginPath(); c.arc(x - f * r * .3, y - r * 1.2, r * .55, 0, 7); c.fill(); }
  if (L.h === 'curly') { c.beginPath(); for (const [a, b, q] of [[-.8, -.5, .62], [0, -.95, .68], [.8, -.5, .62], [-1, .1, .5], [1, .1, .5]]) { c.moveTo(x + a * r + q * r, y + b * r); c.arc(x + a * r, y + b * r, q * r, 0, 7); } c.fill(); }
  if (L.h === 'bob') { c.beginPath(); c.roundRect(x - r * 1.14, y - r * 1.05, r * 2.28, r * 1.95, r * .85); c.fill(); }
  c.fillStyle = skin; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = hc;
  if (['short', 'pony', 'bun', 'long', 'bob', 'curly'].includes(L.h)) { c.beginPath(); c.arc(x, y, r * 1.04, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(x + f * r * .3, y - r * .75, x - f * r * .2, y - r * .42); c.quadraticCurveTo(x - f * r * .7, y - r * .2, x - f * r * 1.02, y + r * .2); c.fill(); }
  if (L.h === 'buzz') { c.beginPath(); c.arc(x, y, r * 1.02, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill(); }
  if (L.h === 'bald') { c.beginPath(); c.arc(x - f * r * .72, y + r * .12, r * .38, 0, 7); c.fill(); }
  if (L.h === 'veil') { c.fillStyle = '#fbf9fd'; c.beginPath(); c.arc(x, y, r * 1.05, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(x, y - r * .5, x - r * 1.04, y - r * .15); c.fill(); }
  if (L.be === 2) { c.fillStyle = L.h === 'bald' ? hc : hc; c.beginPath(); c.arc(x + f * r * .08, y + r * .3, r * .82, .05, Math.PI - .05); c.fill(); }
  if (L.be === 1) { c.globalAlpha *= .55; c.beginPath(); c.arc(x + f * r * .1, y + r * .3, r * .7, .15, Math.PI - .15); c.fill(); c.globalAlpha /= .55; }
  const hat = L.hat;
  if (hat === 'cap') { c.fillStyle = '#6a2f45'; c.beginPath(); c.arc(x, y - r * .25, r * 1.08, Math.PI, 0); c.fill(); c.fillRect(x + (f > 0 ? 0 : -r * 1.9), y - r * .42, r * 1.9, r * .3); }
  if (hat === 'cowboy') { c.fillStyle = '#8b5a34'; c.beginPath(); c.ellipse(x, y - r * .5, r * 1.95, r * .34, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - r * .85, y - r * 1.65, r * 1.7, r * 1.2, r * .5); c.fill(); }
  if (hat === 'trilby') { c.fillStyle = '#4a4058'; c.beginPath(); c.ellipse(x, y - r * .55, r * 1.45, r * .28, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - r * .85, y - r * 1.55, r * 1.7, r * 1.05, r * .4); c.fill(); c.fillStyle = '#c98a2c'; c.fillRect(x - r * .85, y - r * .85, r * 1.7, r * .22); }
  if (hat === 'sun') { c.fillStyle = '#efd9a0'; c.beginPath(); c.ellipse(x, y - r * .42, r * 2.05, r * .42, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x, y - r * .5, r * 1.02, Math.PI, 0); c.fill(); c.fillStyle = '#d8432b'; c.fillRect(x - r * 1.02, y - r * .72, r * 2.04, r * .24); }
  if (hat === 'toque') { c.fillStyle = '#fbf9fd'; c.beginPath(); c.roundRect(x - r * .92, y - r * 1.5, r * 1.84, r * .95, r * .1); c.fill(); c.beginPath(); c.ellipse(x, y - r * 1.75, r * 1.25, r * .7, 0, 0, 7); c.fill(); }
  if (hat === 'officer') { c.fillStyle = '#fbf9fd'; c.beginPath(); c.ellipse(x, y - r * .95, r * 1.3, r * .5, 0, 0, 7); c.fill(); c.fillStyle = INK; c.fillRect(x - r * .98, y - r * .85, r * 1.96, r * .38); c.fillStyle = '#e8b02c'; c.fillRect(x + f * r * .2 - r * .15, y - r * .9, r * .36, r * .36); }
}

// pose: stand, walk, sit, lie, sleep, swim, work, sing, piano, ride, run, hide. ph is the walk, in strides. feet at (x, y).
export function figure(c, x, y, L, { pose = 'stand', f = 1, ph = 0, t = 0, seat = 9 } = {}) {
  const k = L.sm ? .7 : 1, w = (L.wide ? 5.7 : 4.7), skin = SKIN[L.s];
  c.save(); c.translate(x, y); c.scale(k, k); c.lineCap = 'round'; c.lineJoin = 'round';
  if (pose === 'lie' || pose === 'sleep') {
    c.translate(0, -5); c.fillStyle = L.top; c.beginPath(); c.roundRect(-9, -4.2, 14, 7, 3); c.fill();
    c.fillStyle = L.bot; c.beginPath(); c.roundRect(3, -3.2, 13, 5.6, 2.6); c.fill();
    c.fillStyle = shade(L.bot, .75); c.fillRect(15, -3.4, 2.4, 5.6);
    c.save(); c.translate(-13, -1.2); c.rotate(-1.3 * 1); head(c, 0, 0, 4.1, { ...L, hat: null }, 1); c.restore(); c.restore(); return;
  }
  if (pose === 'swim') {
    const b = Math.sin(t * 2 + x) * .8; c.translate(0, -3 + b); c.fillStyle = skin; c.beginPath(); c.roundRect(-5, -4, 10, 6, 3); c.fill(); head(c, 0, -8, 4.2, L, f); c.restore(); return;
  }
  let hip = -12.5, bob = 0;
  const walk = pose === 'walk' || pose === 'run', sw = walk ? Math.sin(ph) : 0;
  if (walk) bob = -Math.abs(Math.cos(ph)) * 1.1;
  const sit = ['sit', 'piano', 'ride'].includes(pose);
  if (sit) hip = -seat;
  c.translate(0, bob);
  // legs
  const legCol = L.sk ? skin : L.bot;
  c.strokeStyle = legCol; c.lineWidth = L.sk ? 2.4 : 3.6;
  const foot = (fx, fy) => { c.fillStyle = INK; c.beginPath(); c.ellipse(fx + f * 1.1, fy - .7 - (sit ? 0 : bob), 2.7, 1.3, 0, 0, 7); c.fill(); };
  if (sit) {
    const kx = f * 7.5; c.beginPath(); c.moveTo(0, hip); c.lineTo(kx, hip + .4); c.lineTo(kx + f * .4, -1.5); c.stroke(); foot(kx + f * .4, 0);
    c.strokeStyle = L.sk ? skin : shade(L.bot, .8); c.beginPath(); c.moveTo(-f, hip); c.lineTo(kx - f * 2.4, hip + .7); c.lineTo(kx - f * 2.6, -1.3); c.stroke(); foot(kx - f * 2.6, 0);
  } else {
    const a = sw * 4.6; c.strokeStyle = L.sk ? skin : shade(L.bot, .82); c.beginPath(); c.moveTo(-1.6, hip); c.lineTo(-1.6 - a * .7, hip / 2); c.lineTo(-1.6 - a, -1.4 - Math.max(0, -sw) * 1.4 * (walk ? 1 : 0)); c.stroke(); foot(-1.6 - a, -Math.max(0, -sw) * 1.4);
    c.strokeStyle = legCol; c.beginPath(); c.moveTo(1.6, hip); c.lineTo(1.6 + a * .7, hip / 2); c.lineTo(1.6 + a, -1.4 - Math.max(0, sw) * 1.4 * (walk ? 1 : 0)); c.stroke(); foot(1.6 + a, -Math.max(0, sw) * 1.4);
  }
  if (L.cane) { c.strokeStyle = '#6b4a35'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(f * 8, -bob); c.lineTo(f * 7, -13); c.lineTo(f * 5, -13.6); c.stroke(); }
  // back arm
  const arms = pose === 'work' ? [Math.sin(t * 7) * 1.6, 1] : pose === 'sing' ? [Math.sin(t * 2) * 3 - 5, 2] : pose === 'piano' ? [Math.sin(t * 9) * 1.2, 1] : pose === 'run' ? [sw * 3, 1] : [sw * 4.2, 0];
  const sh = hip - 11.2;
  c.lineWidth = 2.9; c.strokeStyle = shade(L.top, .78);
  const arm = (side, d) => { const hx = arms[1] ? side + f * (arms[1] === 2 ? 5 : 7.4) : side - d, hy = arms[1] === 2 ? sh - 1 + d * .4 : arms[1] ? sh + 6 + d : hip + 1.4; c.beginPath(); c.moveTo(side, sh + 1.6); c.lineTo((side + hx) / 2 + (arms[1] ? 0 : side > 0 ? .8 : -.8), (sh + hy) / 2 + 1); c.lineTo(hx, hy); c.stroke(); c.fillStyle = skin; c.beginPath(); c.arc(hx, hy + .5, 1.5, 0, 7); c.fill(); };
  arm(-f * (w - .4), -arms[0]);
  // body
  c.fillStyle = L.top; c.beginPath(); c.moveTo(-w + .8, sh); c.quadraticCurveTo(0, sh - 1.8, w - .8, sh); c.lineTo(w - .1, hip + .8); c.lineTo(-w + .1, hip + .8); c.closePath(); c.fill();
  c.fillStyle = shade(L.top, .87); c.beginPath(); c.moveTo(-f * (w - .8), sh); c.lineTo(-f * (w - 2.8), sh - .6); c.lineTo(-f * (w - 2.4), hip + .8); c.lineTo(-f * (w - .1), hip + .8); c.fill();
  if (L.robe) { c.strokeStyle = '#cfc4da'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2, sh); c.lineTo(1, hip); c.stroke(); c.fillStyle = L.top; c.fillRect(-w, hip - .5, w * 2, 8); c.fillStyle = '#cfc4da'; c.fillRect(-w, hip - 3, w * 2, 1.6); }
  if (L.tie) { c.fillStyle = '#fbf9fd'; c.beginPath(); c.moveTo(-2, sh - .6); c.lineTo(2.2, sh - .6); c.lineTo(.2, hip - 3); c.fill(); c.fillStyle = '#d8432b'; c.beginPath(); c.moveTo(-2.4, sh - .3); c.lineTo(2.4, sh + 1.9); c.lineTo(2.4, sh - .3); c.lineTo(-2.4, sh + 1.9); c.fill(); }
  if (L.btn) { c.fillStyle = '#e8b02c'; for (let i = 0; i < 3; i++) c.fillRect(f * .6, sh + 2 + i * 3, 1.3, 1.3); }
  if (L.sk) { c.fillStyle = L.bot; c.beginPath(); if (sit) c.roundRect(Math.min(-f * 3, f * 8.4), hip - 2.2, 11.4, 5, 2); else { c.moveTo(-w + .3, hip - 1); c.lineTo(w - .3, hip - 1); c.lineTo(w + 1.2, hip + 7.8); c.lineTo(-w - 1.2, hip + 7.8); } c.fill(); }
  c.strokeStyle = L.top; c.lineWidth = 2.9; arm(f * (w - 1.6), arms[0]);
  c.fillStyle = skin; c.fillRect(-1.5, sh - 2.4, 3, 3.2);
  head(c, f * .4, sh - 5.4, 4.3, L, f);
  // a face, as far as one fits
  if (L.gl === 2) { c.fillStyle = INK; c.fillRect(f * .4 + (f > 0 ? -1 : -3.4), sh - 6.6, 4.4, 1.9); } else { c.fillStyle = INK; c.beginPath(); c.arc(f * 2.6, sh - 5.6, .62, 0, 7); c.arc(f * .6, sh - 5.6, .62, 0, 7); c.fill(); if (L.gl) { c.strokeStyle = INK; c.lineWidth = .5; c.strokeRect(f * 2.6 - 1.2, sh - 6.6, 2.4, 2); c.strokeRect(f * .4 - 1.2, sh - 6.6, 2.4, 2); } }
  c.restore();
}

// A head and shoulders for the panel, on a coloured ground.
const cache = new Map();
export function portrait(L, bg, size = 112) {
  const key = JSON.stringify(L) + bg + size;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'), s = size / 40; c.scale(s, s);
  c.fillStyle = bg; c.fillRect(0, 0, 40, 40); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(29, 10, 17, 0, 7); c.fill();
  const w = L.wide ? 15 : 12.6, y0 = L.sm ? 5 : 0;
  c.translate(20, y0);
  if (L.h === 'long' || L.h === 'veil') { c.fillStyle = L.hc; c.beginPath(); c.roundRect(-9.6, 10, 19.2, 22, 7); c.fill(); }
  c.fillStyle = L.top; c.beginPath(); c.moveTo(-w, 42); c.quadraticCurveTo(-w, 28.5, -5, 27.5); c.lineTo(5, 27.5); c.quadraticCurveTo(w, 28.5, w, 42); c.fill();
  c.fillStyle = shade(L.top, .85); c.beginPath(); c.moveTo(-w, 42); c.quadraticCurveTo(-w, 28.5, -5, 27.5); c.lineTo(-3, 27.5); c.quadraticCurveTo(-w + 4, 31, -w + 5, 42); c.fill();
  c.fillStyle = shade(SKIN[L.s].replace('#', '#'), .9); c.fillRect(-3.4, 22, 6.8, 7); c.fillStyle = SKIN[L.s]; c.beginPath(); c.moveTo(-4.4, 27); c.lineTo(0, 31.5); c.lineTo(4.4, 27); c.fill();
  if (L.tie) { c.fillStyle = '#fbf9fd'; c.beginPath(); c.moveTo(-4.8, 27.4); c.lineTo(4.8, 27.4); c.lineTo(0, 40); c.fill(); c.fillStyle = '#d8432b'; c.beginPath(); c.moveTo(-5, 27); c.lineTo(5, 32); c.lineTo(5, 27); c.lineTo(-5, 32); c.fill(); }
  if (L.btn) { c.fillStyle = '#e8b02c'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(1.5, 33 + i * 3.4, .9, 0, 7); c.fill(); } }
  head(c, 0, 17, 9, L, 1);
  c.fillStyle = INK;
  if (L.gl === 2) { c.beginPath(); c.roundRect(-6.6, 14.6, 6, 4.4, 1.6); c.roundRect(.8, 14.6, 6, 4.4, 1.6); c.fill(); c.fillRect(-2, 15.4, 4, 1); } else {
    c.beginPath(); c.arc(-2.6, 17, 1.05, 0, 7); c.arc(3.8, 17, 1.05, 0, 7); c.fill();
    c.strokeStyle = shade(L.hc.length === 7 ? L.hc : '#443344', .8); c.lineWidth = .9; c.beginPath(); c.moveTo(-4.4, 14.2); c.quadraticCurveTo(-2.8, 13.2, -1.2, 14); c.moveTo(2.4, 14); c.quadraticCurveTo(4, 13.2, 5.6, 14.2); c.stroke();
    if (L.gl) { c.strokeStyle = INK; c.lineWidth = .7; c.beginPath(); c.arc(-2.6, 17, 2.7, 0, 7); c.moveTo(6.5, 17); c.arc(3.8, 17, 2.7, 0, 7); c.moveTo(.1, 16.8); c.lineTo(1.1, 16.8); c.stroke(); }
  }
  c.strokeStyle = shade(SKIN[L.s], .72); c.lineWidth = .9; c.lineCap = 'round'; c.beginPath(); c.moveTo(.9, 17.6); c.lineTo(1.6, 19.6); c.lineTo(.5, 19.8); c.stroke();
  c.strokeStyle = L.be === 2 ? SKIN[L.s] : shade(SKIN[L.s], .55); c.beginPath(); c.moveTo(-1.6, 22.2); c.quadraticCurveTo(.6, 23.4, 3, 22); c.stroke();
  const url = cv.toDataURL(); cache.set(key, url); return url;
}
export { shade };
