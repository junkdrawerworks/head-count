// The picture: sky, sea, the cut-open ship and everyone in it.
import { ROOMS, ROOM_LIST, DECKS, STAIRS, H, floorY, WATER } from './ship.js';
import { rooms, bones, lamps, ropes } from './rooms.js';
import { figure, myLook, INK, shade } from './figure.js';
import { hour, today, docked, nailed, darkRoom, awake, sees } from './world.js';
import { START_PORT } from './cast.js';
import { OFF, tipTimes } from './goals.js';

const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const SKY = [[0, '#1a1739', '#40346b'], [4.6, '#1f1c46', '#5b4580'], [6, '#5a5796', '#f2a283'], [7.4, '#7db4cf', '#fbd9b4'], [10, '#62b4d2', '#d3eeee'], [15.5, '#5eafd0', '#dcefe6'], [17.4, '#7f9ccf', '#fbcf9d'], [18.8, '#5c5297', '#f38b63'], [20.2, '#2e285c', '#a8527c'], [21.6, '#1c193d', '#43366f'], [24, '#1a1739', '#40346b']];
// How rough it is, from 0 to 1. It gets up in the first forty minutes of a rough day, at four in the morning, and has blown itself out by
// the end of it.
const gale = (S, t = S.t) => { const D = Math.max(0, Math.floor((t - 240) / 1440)), m = t - 240 - D * 1440; return S.days[D]?.rough ? Math.max(0, Math.min(1, m / 40, (1440 - m) / 40)) : 0; };
function skyAt(h, foul) {
  let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++;
  const [a, b] = [SKY[i], SKY[i + 1]], k = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  let t = mix(a[1], b[1], k), u = mix(a[2], b[2], k);
  if (foul) { t = mix(t, '#5c6377', .55 * foul); u = mix(u, '#8f93a3', .55 * foul); }
  return [t, u];
}
// 1 in full day, 0 at night.
export const daylight = h => Math.max(0, Math.min(1, h < 12 ? (h - 5) / 2.2 : (20.4 - h) / 2.4));

const DOOR = 979;      // the middle of the door to the gangway
export function makeView(canvas) {
  const c = canvas.getContext('2d');
  const V = { canvas, x: 1180, y: 400, z: 1, w: 0, h: 0, dpr: 1, layer: document.createElement('canvas'), key: '', sel: null, hover: null, t: 0, still: false, drag: false, room: null };      // still: draw the weather, but don't have it move
  const stars = Array.from({ length: 90 }, (_, i) => [(i * 7919 % 1000) / 1000, (i * 104729 % 1000) / 1000 * .62, .5 + (i * 31 % 10) / 10]);
  const clouds = Array.from({ length: 7 }, (_, i) => [(i * 397 % 1000) / 1000, .08 + (i * 211 % 100) / 100 * .3, .7 + (i * 53 % 10) / 14]);
  const LX = 40, LY = -70, LW = 1680, LH = 790;
  let layerQ = 0, drawn = 0, swing = false;      // swing: the lamps aren't in the picture that's kept, as they're moving
  // The ship's outline: her decks, the open ones with them, and the hull.
  const outline = new Path2D(); for (const [d, a, b] of [[3, 80, 1518], [4, 86, 1476], [5, 124, 1401], [6, 224, 1346], [7, 486, 1306]]) outline.rect(a, floorY(d) - H, b - a, H + 5);
  outline.moveTo(66, 420); outline.lineTo(1648, 420); outline.quadraticCurveTo(1632, 470, 1610, 500); outline.quadraticCurveTo(1580, 560, 1552, 610); outline.quadraticCurveTo(1534, 664, 1480, 668); outline.lineTo(178, 668); outline.quadraticCurveTo(108, 660, 96, 600); outline.quadraticCurveTo(84, 520, 66, 420);

  V.size = () => { const r = canvas.getBoundingClientRect(); V.dpr = Math.min(2, devicePixelRatio || 1); V.w = r.width; V.h = r.height; canvas.width = Math.round(r.width * V.dpr); canvas.height = Math.round(r.height * V.dpr); V.clamp(); };
  V.fit = () => Math.max(.02, Math.min(V.w / 1690, V.h / 800));
  V.clamp = () => {
    if (V.demo) return;                            // the front page puts the camera where it likes
    V.z = Math.max(Math.min(V.fit(), 1), Math.min(3.2, V.z));
    const hw = V.w / 2 / V.z, hh = V.h / 2 / V.z, lim = (v, a, b, half) => b - a < half * 2 ? (a + b) / 2 : Math.max(a + half, Math.min(b - half, v));
    V.x = lim(V.x, 0, 1700, hw); V.y = lim(V.y, -90, 720, hh);
  };
  V.toWorld = (px, py) => [(px - V.w / 2) / V.z + V.x, (py - V.h / 2) / V.z + V.y];
  V.toScreen = (x, y) => [(x - V.x) * V.z + V.w / 2, (y - V.y) * V.z + V.h / 2];
  V.roomAt = (x, y) => { let best = null; for (const r of ROOM_LIST) { const f = floorY(r.d); if (y <= f + 2 && y > f - H + 2 && x >= r.x0 - 1 && x <= r.x1 + 1) best = r; } return best; };
  const footY = a => floorY(a.d) - 1.4 - a.lane * 8;
  V.footY = footY;
  // Whoever's nearest a point. meant is who you're most likely after: the one with the ring round them, or somebody coming over.
  // In a crowd a finger can't be exact, so within 11 pixels of one of them it's them, whoever's beside them, and within 22 if there's
  // nobody nearer. It's in pixels because your finger stays the size it is when you zoom out. In another room it has to be a near miss.
  V.personAt = (G, x, y, meant = []) => {
    const far = (n, k = .62) => Math.hypot(x - n.x, (y - (footY(n) - 15)) * k), { npc } = G.S; let best = null, bd = 16; for (const id in npc) { if (npc[id].room === 'ashore') continue; const dd = far(npc[id]); if (dd < bd) { bd = dd; best = id; } }
    const id = meant.slice().sort((a, b) => far(npc[a]) - far(npc[b]))[0], r = id && V.roomAt(x, y);
    if (!id) return best; const next = r && npc[id].room && r.id !== npc[id].room, px = far(npc[id], next ? 1 : .62) * V.z; return px < 11 || px < 22 && !next && !best ? id : best;
  };

  function hull(g) {
    // superstructure
    g.fillStyle = '#f7f4fa'; g.strokeStyle = INK; g.lineWidth = 2;
    const box = (d, a, b, r = 4) => { const f = floorY(d); g.beginPath(); g.roundRect(a, f - H + .5, b - a, H + 3, [r, r, 0, 0]); g.fill(); };
    box(3, 84, 1518, 6); box(4, 88, 1462, 6); box(5, 126, 1400, 6); box(6, 226, 1344, 6); box(7, 488, 1304, 8);
    // funnel and mast, behind the sun deck
    const f7 = floorY(7) - H;
    // hull
    g.fillStyle = '#b3a0cb'; g.beginPath(); g.moveTo(66, 424 - 2); g.lineTo(1648, 424 - 2); g.quadraticCurveTo(1632, 470, 1610, 500); g.quadraticCurveTo(1580, 560, 1552, 610); g.quadraticCurveTo(1534, 664, 1480, 668); g.lineTo(178, 668); g.quadraticCurveTo(108, 660, 96, 600); g.quadraticCurveTo(84, 520, 66, 422); g.fill();
    g.save(); g.clip(); g.fillStyle = '#8a2b3a'; g.fillRect(0, WATER + 20, 1700, 200); g.fillStyle = '#f7f4fa'; g.fillRect(0, WATER + 13, 1700, 7); g.fillStyle = 'rgba(43,27,51,.14)'; g.fillRect(0, 640, 1700, 40); g.restore();
    g.fillStyle = '#d8432b'; g.fillRect(68, 420, 1579, 5);
    // the bow: an anchor, and what's on the foredeck
    g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(1606, 446); g.lineTo(1606, 468); g.moveTo(1597, 452); g.lineTo(1615, 452); g.moveTo(1594, 460); g.quadraticCurveTo(1596, 470, 1606, 470); g.quadraticCurveTo(1616, 470, 1618, 460); g.stroke(); g.lineCap = 'butt';
    g.strokeStyle = '#fbf9fd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(1520, 408); g.lineTo(1643, 408); g.moveTo(1520, 414); g.lineTo(1643, 414); for (let x = 1524; x < 1646; x += 13) { g.moveTo(x, 408); g.lineTo(x, 421); } g.stroke();
    g.fillStyle = '#5d6478'; g.beginPath(); g.roundRect(1546, 404, 30, 17, 3); g.fill(); g.fillStyle = '#dba93a'; g.beginPath(); g.arc(1561, 405, 9, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(1561, 405, 3, 0, 7); g.fill();
    g.fillStyle = '#d8432b'; for (const x of [1592, 1604]) { g.beginPath(); g.roundRect(x, 410, 6, 11, 2); g.fill(); g.fillRect(x - 1.5, 409, 9, 3); }
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(1634, 420); g.lineTo(1634, 372); g.stroke(); g.fillStyle = '#2b858a'; g.beginPath(); g.moveTo(1634, 373); g.lineTo(1616, 378); g.lineTo(1634, 385); g.fill();
    // her name, on the roof over the bridge
    const roof = floorY(7) - H; g.strokeStyle = '#6d6077'; g.lineWidth = 1.4; g.beginPath(); for (let x = 1066; x <= 1282; x += 24) { g.moveTo(x, roof + 2); g.lineTo(x, roof - 12); g.moveTo(x, roof + 2); g.lineTo(x + 12, roof - 12); } g.moveTo(1060, roof - 5); g.lineTo(1288, roof - 5); g.stroke();
    g.font = '700 31px Corben, serif'; g.textAlign = 'center'; g.fillStyle = '#8a2b3a'; g.fillText('Second Wind', 1175.6, roof - 8.4); g.fillStyle = '#fbf3ea'; g.fillText('Second Wind', 1174, roof - 10);
  }
  // Fuel, water and ballast: the bottom of the ship that isn't engine.
  function tanks(g) {
    const f = floorY(0);
    for (const [x, w, col, t] of [[866, 76, '#7c8597', 'FUEL'], [950, 76, '#7c8597', 'FUEL'], [1034, 72, '#6f93a3', 'FRESH'], [1166, 96, '#6f93a3', 'FRESH'], [1272, 96, '#7c8597', 'BALLAST'], [1378, 96, '#7c8597', 'BALLAST']]) {
      g.fillStyle = '#4d5468'; g.fillRect(x + 8, f - 8, 8, 8); g.fillRect(x + w - 16, f - 8, 8, 8);
      g.fillStyle = col; g.beginPath(); g.roundRect(x, f - 54, w, 48, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(x + 5, f - 50, w - 10, 7, 3.5); g.fill();
      g.strokeStyle = 'rgba(43,27,51,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + w * .33, f - 54); g.lineTo(x + w * .33, f - 6); g.moveTo(x + w * .67, f - 54); g.lineTo(x + w * .67, f - 6); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.62)'; g.font = '700 7.5px Jost, sans-serif'; g.textAlign = 'center'; g.fillText(t, x + w / 2, f - 27);
    }
    g.fillStyle = '#d8432b'; g.fillRect(860, f - 61, 250, 2.4); g.fillRect(1160, f - 61, 322, 2.4);
  }
  function funnel(g, h, t) {
    const f7 = floorY(7) - H;
    g.save(); g.translate(0, f7);
    g.fillStyle = '#d8432b'; g.beginPath(); g.moveTo(636, 2); g.lineTo(650, -78); g.quadraticCurveTo(694, -92, 738, -78); g.lineTo(752, 2); g.fill();
    g.save(); g.clip(); g.fillStyle = 'rgba(43,27,51,.16)'; g.fillRect(636, -100, 34, 110); g.fillStyle = '#f7f4fa'; g.fillRect(620, -52, 160, 12); g.fillStyle = INK; g.fillRect(620, -100, 160, 34); g.restore();
    g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(1010, 2); g.lineTo(1010, -74); g.moveTo(990, -50); g.lineTo(1030, -50); g.moveTo(1010, -70); g.lineTo(980, 2); g.moveTo(1010, -70); g.lineTo(1040, 2); g.stroke();
    g.fillStyle = '#d8432b'; g.beginPath(); g.moveTo(1010, -72); g.lineTo(1034, -66); g.lineTo(1010, -59); g.fill();
    g.restore();
  }
  function layer(G) {
    const S = G.S, lt = Math.floor(S.t / 24) * 24, lh = lt / 60 % 24, bad = !!today(S).rough, [a, b] = skyAt(lh, gale(S, lt)), sky = mix(a, b, .5), night = 1 - daylight(lh), q = Math.min(V.z * V.dpr, 2.4, 8000 / LW), key = [q.toFixed(2), sky, night.toFixed(2), nailed(S) ? 1 : 0, S.vacant.length, bad].join();
    if (V.key === key || (V.key && V.busy && layerQ)) return;
    // When the hours fly past, the light in the windows can be a moment behind: a slow phone stumbles each time she's drawn.
    if (V.key && V.fast && layerQ === q && performance.now() - drawn < 1500) return;
    if (!V.key) plates = null;      // the lettering has only just arrived
    V.key = key; layerQ = q; drawn = performance.now(); swing = bad;
    const L = V.layer; L.width = Math.round(LW * q); L.height = Math.round(LH * q);
    const g = L.getContext('2d'); g.scale(q, q); g.translate(-LX, -LY);
    funnel(g); hull(g);
    // open decks are open: cut them out of the white
    for (const id of ['sun', 'pool', 'boat', 'prom']) { const r = ROOMS[id], f = floorY(r.d); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(id === 'pool' ? 220 : id === 'boat' ? 120 : r.x0 - 8, f - H - 1, (r.x1 - r.x0) + (id === 'pool' ? 18 : id === 'boat' ? 24 : 12), H); g.restore(); }
    // a roof line over the open decks
    g.fillStyle = '#f7f4fa'; g.fillRect(126, floorY(5) - H - 1, 312, 6); 
    // passages: the wall you see between the rooms
    for (let d = 0; d < 8; d++) { const f = floorY(d), [a, b] = DECKS[d]; const col = d < 2 ? '#8b93a3' : d === 2 ? '#c9b3a0' : d === 3 ? '#d6bfa6' : '#e6d9c8'; const open = d === 7 ? 800 : d === 6 ? 440 : d === 5 ? 440 : a; g.fillStyle = col; g.fillRect(open, f - 67, b - open, 67); }
    tanks(g); bones(g, S, sky); rooms(g, sky, S, bad); if (bad) ropes(g); else lamps(g);
    if (night > .05) { g.save(); g.globalCompositeOperation = 'source-atop'; for (const r of ROOM_LIST) if (r.out) { g.fillStyle = `rgba(24,18,58,${night * .52})`; g.fillRect(r.x0 - 4, floorY(r.d) - 66, r.x1 - r.x0 + 8, 66); } g.restore(); }
    // floors, seen edge on
    for (let d = 0; d < 8; d++) { const f = floorY(d), [a, b] = DECKS[d]; g.fillStyle = d <= 3 ? '#efe9f4' : '#fbf9fd'; g.fillRect(a - 6, f, b - a + 12, 5); g.fillStyle = INK; g.fillRect(a - 6, f + 4.2, b - a + 12, .9); }
    // walls, seen edge on
    for (const r of ROOM_LIST) { if (r.out) continue; const f = floorY(r.d); g.fillStyle = '#fbf9fd'; g.fillRect(r.x0 - 2.2, f - 67, 2.6, 58); g.fillRect(r.x1 - .4, f - 67, 2.6, 58); g.fillStyle = 'rgba(43,27,51,.5)'; g.fillRect(r.x0 - 2.4, f - 67, .6, 58); g.fillRect(r.x1 + 2, f - 67, .6, 58); }
  }

  // A sign in every room, along the top, with its name as Go to has it. They're the same size however far away you are, so one that's
  // wider than its room, or would hang half way down it, isn't there until you're closer. They're painted once and put up where they go
  // in each frame, on whole pixels, so the words stay sharp.
  const TALL = 15; let plates = null;
  function paint() {
    const q = V.dpr, cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `600 ${11 * q}px Jost, sans-serif`, h = Math.round(TALL * q); g.font = font;
    const all = ROOM_LIST.map((r, i) => { const n = r.num ? String(r.num) : r.name.replace(/, [AB] Deck$/, ''); return { r, n, y: i * h, w: Math.ceil(g.measureText(n).width + 9 * q) }; });
    cv.width = Math.max(...all.map(s => s.w)); cv.height = all.length * h; g.font = font; g.textAlign = 'center';
    for (const s of all) { g.fillStyle = '#fbf9fd'; g.beginPath(); g.roundRect(0, s.y, s.w, h, 3 * q); g.fill(); g.fillStyle = INK; g.fillText(s.n, s.w / 2, s.y + 11.2 * q); }
    return { q, cv, all, h };
  }
  V.signs = () => {
    if (V.plain || TALL > V.z * 33) return [];
    if (plates?.q !== V.dpr) plates = paint();
    const k = V.z * V.dpr, h = plates.h, up = [];
    for (const { r, n, y, w } of plates.all) {
      if (w + 4 * V.dpr > (r.x1 - r.x0) * k) continue;
      const x = Math.round(((r.sign ?? r.cx) - V.x) * k + canvas.width / 2 - w / 2), top = Math.round((floorY(r.d) - 67 - V.y) * k + canvas.height / 2 + 2 * V.dpr);
      if (x < canvas.width && x + w > 0 && top < canvas.height && top + h > 0) up.push({ r, n, x, top, w, h, y });
    }
    return up;
  };
  // On the two decks with nothing overhead they're on posts.
  function names(up, night) {
    const k = V.z * V.dpr; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const { r, x, top, w, h, y } of up) {
      if (r.d > 5 && r.out) { const foot = (floorY(r.d) - 19 - V.y) * k + canvas.height / 2; c.fillStyle = mix('#fbf9fd', '#6d6486', night); for (const px of [x + w * .2, x + w * .8]) c.fillRect(px - .8 * k, top + h, 1.6 * k, foot - top - h); }
      c.drawImage(plates.cv, 0, y, w, h, x, top, w, h);
    }
    c.restore();
  }

  // With the lights out she's a dark shape: the outline, and whatever sticks up from it, like the funnel and the rails.
  function shade() {
    if (V.shade?.key === V.key) return V.shade;
    const s = V.shade ||= document.createElement('canvas'), q = Math.min(layerQ, 1.5), g = s.getContext('2d'); s.key = V.key; s.width = Math.round(LW * q); s.height = Math.round(LH * q);
    g.scale(q, q); g.translate(-LX, -LY); g.drawImage(V.layer, LX, LY, LW, LH); g.fill(outline); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(14,9,32,.84)'; g.fillRect(LX, LY, LW, LH); return s;
  }

  V.draw = (G, dt) => {
    const S = G.S, h = hour(S), day = today(S), t = V.t += dt, foul = gale(S), w = foul && V.still ? 2 : t, dl = daylight(h) * (1 - .18 * foul), dark = S.dark > S.t, me = S.me;
    const [skyT, skyB] = skyAt(h, foul), sky = mix(skyT, skyB, .5), k = V.z * V.dpr;
    const W = canvas.width, Hh = canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const at = y => (y - V.y) * k + Hh / 2, ax = x => (x - V.x) * k + W / 2;
    // sky
    const water = at(WATER), hor = at(WATER - 62);
    let g = c.createLinearGradient(0, at(-90), 0, hor); g.addColorStop(0, skyT); g.addColorStop(1, skyB); c.fillStyle = g; c.fillRect(0, 0, W, Math.max(0, water + 4));
    if (dl < .55) { c.fillStyle = '#fff'; for (const [x, y, s] of stars) { c.globalAlpha = (1 - foul) * (1 - dl * 1.8) * (.45 + .4 * Math.sin(t * s * 1.6 + x * 40)); if (c.globalAlpha > .02) c.fillRect(x * W, at(-90 + y * 520), s * 1.8 * V.dpr, s * 1.8 * V.dpr); } c.globalAlpha = 1; }
    { // sun, or moon: along an arc
      const up = (h - 6) / 13, sx = ax(120 + up * 1460), sy = at(330 - Math.sin(Math.max(0, Math.min(1, up)) * Math.PI) * 330);
      c.globalAlpha = 1 - foul; if (up > -.05 && up < 1.05) { c.fillStyle = mix('#fff6dc', '#ff8a4c', Math.pow(Math.abs(up - .5) * 2, 3)); c.beginPath(); c.arc(sx, sy, 40 * k, 0, 7); c.fill(); }
      const mu = ((h + 24 - 18.5) % 24) / 12; if (mu > 0 && mu < 1) { const mx = ax(200 + mu * 1300), my = at(330 - Math.sin(mu * Math.PI) * 330); c.fillStyle = '#f7efe0'; c.beginPath(); c.arc(mx, my, 24 * k, -2.2, 1.1, true); c.arc(mx + 9.5 * k, my - 5.6 * k, 20.6 * k, 1.42, -2.5); c.fill(); }
      c.globalAlpha = 1;
    }
    const cl = mix(mix(skyB, '#ffffff', .55 - .4 * foul), skyT, .35 * (1 - dl));
    for (const [x, y, s] of clouds) { const q = ((x + t * .0016 * s + S.t * .00012) % 1.2 - .1) * 2000 - 150, cx = ax(q), cy = at(-90 + y * 720); c.fillStyle = cl; c.globalAlpha = .8; c.beginPath(); for (const [dx, dy, r] of [[-46, 0, 17], [-20, -11, 24], [12, -7, 20], [40, 1, 15]]) { c.moveTo(cx + (dx + r) * k * s, cy + dy * k * s); c.arc(cx + dx * k * s, cy + dy * k * s, r * k * s, 0, 7); } c.rect(cx - 62 * k * s, cy, 116 * k * s, 16 * k * s); c.fill(); c.globalAlpha = 1; }
    // what's on the horizon
    const port = docked(S) || (S.t < 1010 && START_PORT);
    if (port) {
      const far = mix(mix('#4d7a72', skyB, .45), '#1d1a3c', .55 * (1 - dl)), near = mix('#e9d3b4', '#2b2550', .75 * (1 - dl));
      c.fillStyle = far; c.beginPath(); c.moveTo(ax(-200), hor + 2); for (let x = -200; x <= 1900; x += 60) c.lineTo(ax(x), at(WATER - 100 - 62 * Math.abs(Math.sin(x * .0031 + port.length)) - 24 * Math.sin(x * .011))); c.lineTo(ax(1900), hor + 30 * k); c.lineTo(ax(-200), hor + 30 * k); c.fill();
      for (let i = 0; i < 46; i++) { const x = -160 + i * 44, hh = 26 + (i * 37 % 5) * 11 + (i % 7 === 3 ? 34 : 0), ww = 38, col = mix(['#f0d9b5', '#e7a48b', '#f3ece4', '#a9cfc9', '#e8c26f'][(i * 3 + port.length) % 5], '#2b2550', .72 * (1 - dl)); c.fillStyle = col; c.fillRect(ax(x), at(WATER - 58 - hh), ww * k, (hh + 4) * k); c.fillStyle = mix('#b5553a', '#241d44', .7 * (1 - dl)); c.beginPath(); c.moveTo(ax(x - 3), at(WATER - 58 - hh)); c.lineTo(ax(x + ww / 2), at(WATER - 72 - hh - (i % 7 === 3 ? 26 : 0))); c.lineTo(ax(x + ww + 3), at(WATER - 58 - hh)); c.fill(); c.fillStyle = dl < .5 ? '#ffd98a' : mix(col, '#2b1b33', .35); for (let q = 0; q < 3; q++) if ((i + q) % 4) c.fillRect(ax(x + 6 + q * 11), at(WATER - 48 - hh), 5 * k, 7 * k); }
    }
    // sea behind the ship
    const s1 = mix(mix('#3aa3a8', '#4c7f8c', foul), '#1b2a55', .8 * (1 - dl)), s2 = mix('#12495f', '#0d1638', .75 * (1 - dl)), s3 = mix('#0a2a47', '#080c26', .7 * (1 - dl));
    const amp = 2.6 + 4.4 * foul, wave = (x, p) => Math.sin(x * .021 + w * 1.1 + p) * amp + Math.sin(x * .047 - w * .8) * amp * .5;
    c.fillStyle = mix(s1, skyB, .28); c.fillRect(0, hor, W, Math.max(0, water - hor + amp * 1.5 * k + 2));      // to the bottom of the deepest trough, or there'd be a gap in it
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.3 * k; for (let i = 0; i < 26; i++) { const x = ((i * 173 + w * 3) % 1900) - 100, y = WATER - 54 + (i * 41 % 48); c.beginPath(); c.moveTo(ax(x), at(y)); c.lineTo(ax(x + 26 + i % 3 * 12), at(y)); c.stroke(); }
    if (foul) rain(foul, V.still ? 0 : dt, dl, W, water);
    // below the waterline
    g = c.createLinearGradient(0, water, 0, at(760)); g.addColorStop(0, s1); g.addColorStop(.35, s2); g.addColorStop(1, s3); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, Hh); for (let px = 0; px <= W + 8; px += 8 * V.dpr) { const x = (px - W / 2) / k + V.x; c.lineTo(px, at(WATER + wave(x, 0))); } c.lineTo(W, Hh); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2 * k; c.beginPath(); for (let px = 0; px <= W + 8; px += 8 * V.dpr) { const x = (px - W / 2) / k + V.x; px ? c.lineTo(px, at(WATER + wave(x, 0))) : c.moveTo(px, at(WATER + wave(x, 0))); } c.stroke();
    c.setTransform(k, 0, 0, k, W / 2 - V.x * k, Hh / 2 - V.y * k);
    if (foul) foam(foul, w, wave, W / k);
    // things that live there
    const fishCol = mix(s2, '#ffffff', .16);
    for (let i = 0; i < 9; i++) { const x = ((i * 211 + t * (7 + i % 4 * 3)) % 1960) - 130, y = 690 + (i * 17 % 26) - 4; c.fillStyle = fishCol; c.beginPath(); c.ellipse(x, y, 7, 2.6, 0, 0, 7); c.moveTo(x - 6, y); c.lineTo(x - 11, y - 3); c.lineTo(x - 11, y + 3); c.fill(); }
    // Two dolphins off the bow, in the hours the Notebook gives for them. They leap ahead of her, and drop back under the water.
    if (h < 7 && tipTimes(S, 'dolphins').some(w => h >= w.from && h < w.to)) for (const i of [0, 1]) {
      const f = t * 1.8 + i * 2.3, x = 1634 + i * 42 - Math.cos(f) * 19, y = WATER + 5 - Math.sin(f) * 27, wet = Math.max(0, Math.min(1, (y - WATER + 3) / 8)), night = .55 * (1 - dl);
      c.save(); c.translate(x, y); c.rotate(-Math.cos(f) * .85); c.globalAlpha = 1 - .62 * wet; c.fillStyle = mix('#3d5272', '#262d55', night);
      c.beginPath(); c.moveTo(17, 2.4); c.quadraticCurveTo(13, .4, 11, -1.6); c.bezierCurveTo(5, -7.4, -5, -6.6, -12, -.4); c.lineTo(-19, -3.4); c.lineTo(-16.4, 1); c.lineTo(-18.4, 5); c.lineTo(-11.4, 2.2); c.bezierCurveTo(-4, 5.6, 6, 6, 11, 3.4); c.fill(); c.beginPath(); c.moveTo(1.5, -5); c.quadraticCurveTo(-2, -10, -6.5, -10.6); c.quadraticCurveTo(-5, -6.6, -5, -4); c.moveTo(5, 3); c.lineTo(-1.5, 9); c.lineTo(0, 3); c.fill();
      c.fillStyle = mix('#dbe6ee', '#8d99c2', night); c.beginPath(); c.moveTo(16, 2.8); c.quadraticCurveTo(6, 1.4, -6, 3.4); c.quadraticCurveTo(4, 6.6, 11, 3.6); c.fill(); c.restore();
      if (Math.abs(y - WATER) < 7) { c.fillStyle = 'rgba(255,255,255,.8)'; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(x - 9 + q * 6, WATER - 2 - (q * 7 % 5), 1.1 + q % 2 * .7, 0, 7); c.fill(); } }
    }
    // smoke
    if (!docked(S)) for (let i = 0; i < 6; i++) { const p = (t * .12 + i / 6) % 1; c.fillStyle = mix(skyT, '#ffffff', .3); c.globalAlpha = .35 * (1 - p); c.beginPath(); c.arc(690 - p * 190, -20 - p * 46, 8 + p * 22, 0, 7); c.fill(); } c.globalAlpha = 1;
    // the ship
    layer(G);
    c.drawImage(V.layer, LX, LY, LW, LH);
    if (swing) lamps(c, V.still ? .16 : foul * (Math.sin(w * 1.25) * .27 + Math.sin(w * 2.7) * .05));
    // trays outside doors
    for (const n in S.trays) { const r = ROOMS['c' + n], f = floorY(r.d); c.fillStyle = '#cfc4da'; c.fillRect(r.cx - 16, f - 2.6, 11, 1.6); c.fillStyle = '#fbf9fd'; c.beginPath(); c.arc(r.cx - 10.5, f - 2.6, 3.6, Math.PI, 0); c.fill(); }
    if (docked(S)) gangway(!day.last || h >= OFF.gangway[0], dl, skyB);
    const up = V.signs(); names(up, 1 - dl);
    const out = V.leave?.k > .5; if (out) leaving(G); people(G, t, dark); if (V.leave && !out) leaving(G);      // past whoever's on the gangway, and then beyond them
    lights(G, h, dl, dark, up);
    marks(G, t, dark);
    // bow wave
    if (!docked(S) && S.t > 990) { c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 7; i++) { const p = (w * .8 + i / 7) % 1; c.beginPath(); c.arc(1606 + p * 40 + i * 2, WATER + 3 + wave(1610, 0) - Math.sin(p * 3.1) * (8 + 14 * foul), 4.4 * (1 - p) + 1, 0, 7); c.fill(); c.beginPath(); c.arc(84 - p * 70, WATER + 2 + wave(80, 0) + (i % 3) * 2, 4 * (1 - p) + 1, 0, 7); c.fill(); } }
  };

  // Where each streak starts from, with no pattern to it, or they'd fall in columns.
  const DROPS = Array.from({ length: 260 }, (_, i) => [127.1, 269.5].map(q => { const v = Math.sin(i * q + q) * 43758.5; return v - Math.floor(v); }));
  // Rain, blown towards the stern as she goes. It's behind the ship, so it's in the sky and beyond the open decks, and never in a room. It
  // stays where it is when you move the picture about, as the clouds do. How far it's fallen, and how far the picture's been moved, are
  // added up a frame at a time: worked out afresh from how close you are, they'd have every drop somewhere else as you pinched.
  const air = { fell: [0, 0], x: 0, y: 0 };
  function rain(foul, dt, dl, W, water) {
    const k = V.z * V.dpr, s = Math.max(.75, Math.min(1.5, V.z)) * V.dpr, wrap = (v, n) => (v % n + n) % n, high = canvas.height, n = Math.min(DROPS.length, Math.round(W * high / (1500 * V.dpr * V.dpr)));
    air.x += (V.x - (air.vx ?? V.x)) * k; air.y += (V.y - (air.vy ?? V.y)) * k; air.vx = V.x; air.vy = V.y; if (water <= 0) return;
    for (const near of [0, 1]) {
      const len = (near ? 24 : 15) * s, tall = high + len, wide = W + len, fell = air.fell[near] = (air.fell[near] + dt * (near ? 620 : 430) * s / tall) % 1; c.strokeStyle = `rgba(236,242,250,${(near ? .5 : .32) * foul * (.45 + .55 * dl)})`; c.lineWidth = (near ? 1.3 : .9) * s; c.beginPath();
      for (let i = near; i < n; i += 2) { const y = wrap((DROPS[i][1] + fell) * tall - air.y, tall); if (y - len > water) continue; const x = wrap(DROPS[i][0] * wide - y * .36 - air.x, wide); c.moveTo(x, y - len); c.lineTo(x - len * .36, y); }
      c.stroke();
    }
  }
  // White tops on the waves: one on the crest of each, thick in the middle and trailing off behind it, and scraps of it further out.
  function foam(foul, w, wave, wide) {
    c.fillStyle = `rgba(255,255,255,${.92 * foul})`; c.beginPath();
    for (let n = Math.floor(((V.x - wide / 2 - 80) * .021 + w * 1.1) / 6.283), x; (x = (n * 6.283 - 1.571 - w * 1.1) / .021) <= V.x + wide / 2 + 80; n++) {
      for (let i = 0; i <= 12; i++) c[i ? 'lineTo' : 'moveTo'](x - 46 + i * 7, WATER - 1 + wave(x - 46 + i * 7, 0)); for (let i = 12; i >= 0; i--) c.lineTo(x - 46 + i * 7, WATER - 1 + wave(x - 46 + i * 7, 0) + Math.sin(i / 12 * 3.14) * (5 + i % 2 * 2.4));
    }
    for (let i = 0; i < 18; i++) { const x = ((i * 211 - w * 9) % 1960 + 1960) % 1960 - 130, y = WATER - 52 + (i * 47 % 44), l = 9 + i % 4 * 4; c.moveTo(x - l, y); c.quadraticCurveTo(x - l * .3, y - 5, x + l * .2, y - 3.4); c.lineTo(x + l * 1.6, y); }
    c.fill();
  }

  // The way off, while she's tied up: a door in the Lobby with a ramp down to the quay, and a sign that's lit when you can use it.
  function gangway(open, dl, sky) {
    const f = floorY(4), x = DOOR - 13, dim = col => mix(col, '#2b2550', .72 * (1 - dl)); c.save(); c.beginPath(); c.rect(x, f - 46, 26, 46); c.clip();
    if (open) {
      c.fillStyle = sky; c.fillRect(x, f - 46, 26, 46);
      for (const [a, w, hh, col] of [[-2, 9, 12, '#f0d9b5'], [7, 8, 17, '#e7a48b'], [15, 13, 10, '#a9cfc9']]) { c.fillStyle = dim(col); c.fillRect(x + a, f - 20 - hh, w, hh); c.fillStyle = dim('#b5553a'); c.beginPath(); c.moveTo(x + a - 1, f - 20 - hh); c.lineTo(x + a + w / 2, f - 25 - hh); c.lineTo(x + a + w + 1, f - 20 - hh); c.fill(); }
      c.fillStyle = dim('#d9c3a0'); c.fillRect(x, f - 20, 26, 20); c.fillStyle = dim('#8f7a66'); c.beginPath(); c.moveTo(x + 2, f); c.lineTo(x + 24, f); c.lineTo(x + 18, f - 16); c.lineTo(x + 8, f - 16); c.fill();
      c.strokeStyle = '#8a2b3a'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + 1, f - 13); c.lineTo(x + 8, f - 22); c.moveTo(x + 25, f - 13); c.lineTo(x + 18, f - 22); c.stroke();
    } else { c.fillStyle = '#a9927f'; c.fillRect(x, f - 46, 26, 46); c.fillStyle = '#6d5a55'; c.beginPath(); c.arc(x + 21, f - 22, 1.6, 0, 7); c.fill(); }
    c.restore(); c.strokeStyle = '#6d5a55'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, f); c.lineTo(x, f - 46); c.lineTo(x + 26, f - 46); c.lineTo(x + 26, f); c.stroke();
    c.fillStyle = open ? '#17686d' : '#5d5169'; c.beginPath(); c.roundRect(DOOR - 26, f - 60, 46, 11, 2.5); c.fill(); c.fillStyle = open ? '#fff' : '#c9bfd4'; c.font = '800 7.6px Jost, sans-serif'; c.textAlign = 'center'; c.fillText('GANGWAY', DOOR - 3, f - 51.8);
  }
  // Walking off: across the Lobby to the door, then away down the ramp. V.leave is { k, who }: how far along you are, from 0 to 1, and
  // the friend beside you, if there is one.
  function leaving(G) {
    const { k, who } = V.leave, me = G.S.me, a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1), all = [[myLook(me), who ? 5 : 0, 0]]; if (who) all.unshift([G.P[who].look, -6, -12]);
    for (const [look, dx, from] of all) { const x0 = me.x + from, y = footY(me) + (floorY(4) - 1.4 - footY(me)) * a - 15 * b, s = 1 - .45 * b; c.save(); c.globalAlpha = Math.min(1, (1 - b) * 5); c.translate(x0 + (DOOR + dx * s - x0) * a, y); c.scale(s, s); figure(c, 0, 0, look, { pose: 'walk', f: 1, ph: k * 30 + from }); c.restore(); }
  }
  function people(G, t, dark) {
    const S = G.S, me = S.me, list = [];
    const x0 = V.x - V.w / 2 / V.z - 40, x1 = V.x + V.w / 2 / V.z + 40;
    for (const id in S.npc) { const n = S.npc[id]; if (n.room !== 'ashore' && n.x > x0 && n.x < x1 && V.leave?.who !== id) list.push([n, id]); }
    if (!V.leave) list.push([me, 'me']); if (S.cat.room !== null || S.cat.wp.length) list.push([S.cat, 'cat']);
    list.sort((a, b) => (b[0].lane - a[0].lane) || (a[0].x - b[0].x));
    for (const [n, id] of list) {
      const y = footY(n);
      if (id === 'cat') { cat(n, y, t); continue; }
      if (id === 'me') { if (!me.hidden) drawMe(me, y, t); continue; }
      const p = G.P[id], moving = n.wp.length && ['x', 'd', 'lane'].includes(n.wp[0][0]) && !(n.hold > S.t);
      n.ph = (n.ph || 0) + (moving ? Math.min(1.2, V.dtw * n.v * .115) : 0);
      const act = n.what, bunkUp = n.pose === 'lie' && ROOMS[n.room]?.spots[n.spot]?.up;
      let pose = moving ? 'walk' : n.pose === 'lie' ? (act === 'asleep' ? 'sleep' : 'lie') : n.pose;
      if (!moving && ['clean', 'turn', 'search', 'work'].includes(act) && pose === 'stand' && p.crew && !(n.hold > S.t)) pose = act === 'work' && !['galley', 'engine', 'laundry', 'stores', 'bag', 'control'].includes(n.room) ? 'stand' : 'work';
      let look = p.look; if (n.room === 'pool' && pose !== 'walk' && !p.crew) look = { ...look, bot: SKINBOT(look) };
      const faceMe = n.hold > S.t || n.mode === 'approach';
      const seatY = pose === 'sit' && ['obs'].includes(n.room) && n.x < 1230 ? 12 : pose === 'sit' ? 8 : pose === 'ride' ? 17 : 9;
      figure(c, n.x, y - (bunkUp ? 24 : 0) + (pose === 'swim' ? 5 : 0), look, { pose, f: faceMe ? (me.x < n.x ? -1 : 1) : n.f, ph: n.ph, t: t + (n.v % 7), seat: seatY });
      if (n.what === 'muster' && !moving) { c.fillStyle = '#ef8a3a'; c.beginPath(); c.roundRect(n.x - 5, y - 24 * (p.look.sm ? .7 : 1), 10, 9, 2); c.fill(); }
    }
  }
  const SKINBOT = l => l.bot;
  function drawMe(me, y, t) {
    const moving = me.wp.length > 0; me.ph = (me.ph || 0) + (moving ? Math.min(1.2, V.dtw * 60 * .115) : 0);
    const pose = moving ? 'walk' : me.asleep ? 'sleep' : me.pose;
    figure(c, me.x, y, myLook(me), { pose: pose === 'hide' ? 'stand' : pose, f: me.f, ph: me.ph, t, seat: 8 });
  }
  function cat(n, y, t) {
    const m = n.wp.length > 0; c.save(); c.translate(n.x, y); c.scale(n.f, 1); c.fillStyle = '#e08a3c'; c.strokeStyle = '#e08a3c'; c.lineCap = 'round';
    if (m) { c.beginPath(); c.ellipse(0, -5, 6, 2.8, 0, 0, 7); c.fill(); c.lineWidth = 1.5; for (const x of [-4, -2, 2.4, 4.4]) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x + Math.sin(t * 14 + x) * 1.6, 0); c.stroke(); } c.beginPath(); c.moveTo(-5.6, -6); c.quadraticCurveTo(-10, -8, -9, -13); c.stroke(); c.beginPath(); c.arc(6.6, -8, 2.8, 0, 7); c.fill(); c.beginPath(); c.moveTo(4.6, -9.6); c.lineTo(5, -12.6); c.lineTo(6.6, -10.6); c.lineTo(8.4, -12.4); c.lineTo(8.8, -9.4); c.fill(); } else { c.beginPath(); c.ellipse(0, -4.4, 4, 4.6, 0, 0, 7); c.fill(); c.beginPath(); c.arc(1, -10.4, 3, 0, 7); c.fill(); c.beginPath(); c.moveTo(-1.6, -12); c.lineTo(-1.2, -15); c.lineTo(.8, -13); c.lineTo(3, -15); c.lineTo(3.4, -12); c.fill(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3, -1); c.quadraticCurveTo(-8, 0, -8, -4 + Math.sin(t * 2)); c.stroke(); }
    c.restore();
  }
  // How dark each room is, and what's lit. The signs are never as dark as the room, so that you can read them.
  function lights(G, h, dl, dark, up) {
    const S = G.S, night = 1 - dl, me = S.me;
    const lit = {};
    for (const id in S.npc) { const n = S.npc[id]; if (n.room && n.room !== 'ashore' && awake(S, n) && !(n.pose === 'lie' && n.what !== 'about')) lit[n.room] = 1; }
    if (me.room && !me.hidden && !me.asleep && !ROOMS[me.room].num) lit[me.room] = lit[me.room] || .5;
    if (dark) { c.drawImage(shade(), LX, LY, LW, LH); torch(me); return; }
    V.shade = null;
    for (const r of ROOM_LIST) {
      const f = floorY(r.d), y = f - 67, w = r.x1 - r.x0, below = r.d < 2;
      if (r.out) { if (night > .5) for (let x = r.x0 + 30; x < r.x1; x += 76) { const q = c.createRadialGradient(x, f - 40, 2, x, f - 26, 44); q.addColorStop(0, `rgba(255,214,150,${night * .2})`); q.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = q; c.fillRect(x - 44, f - 66, 88, 66); } continue; }
      let a = r.id === 'theatre' ? (darkRoom(S, 'theatre') ? .5 : lit[r.id] ? .1 : .34) : lit[r.id] === 1 ? 0 : lit[r.id] ? .16 : below ? .46 : .1 + night * .5;
      const publicOpen = r.zone === 'pax' && h > 6.4 && h < 24.6; if (publicOpen && r.id !== 'theatre') a = Math.min(a, .06 + night * .06);
      if (a > .02) {
        const s = up.find(s => s.r === r), k = V.z * V.dpr, sign = () => c.roundRect((s.x - canvas.width / 2) / k + V.x, (s.top - canvas.height / 2) / k + V.y, s.w / k, s.h / k, 3 / V.z);
        c.beginPath(); c.rect(r.x0, y, w, 67); if (s) sign(); c.fillStyle = `rgba(24,16,52,${a})`; c.fill('evenodd'); if (s) { c.beginPath(); sign(); c.fillStyle = `rgba(24,16,52,${a * .45})`; c.fill(); }
      }
      else if (night > .4 || below) { c.fillStyle = 'rgba(255,205,130,.10)'; c.fillRect(r.x0, y, w, 67); }
      if (r.id === 'theatre' && darkRoom(S, 'theatre')) { c.fillStyle = 'rgba(255,236,180,.34)'; c.beginPath(); c.moveTo(700, y + 2); c.lineTo(596, f - 20); c.lineTo(644, f - 20); c.fill(); }
      if (a > .28 && r.id === me.room && !me.hidden && !me.asleep) torch(me);
    }
    if (night > .3) for (const s of STAIRS) for (let d = s.lo; d <= s.hi; d++) { c.fillStyle = `rgba(24,16,52,${night * .16})`; c.fillRect(s.x - 17, floorY(d) - 67, 34, 67); }
  }
  function torch(me) { const y = footY(me) - 16; const g = c.createRadialGradient(me.x + me.f * 12, y, 2, me.x + me.f * 16, y, 40); g.addColorStop(0, 'rgba(255,232,170,.55)'); g.addColorStop(1, 'rgba(255,232,170,0)'); c.fillStyle = g; c.fillRect(me.x - 46, y - 46, 104, 92); }

  // Things drawn over the top: who's noticed you, where you're going, what's picked out.
  function marks(G, t, dark) {
    if (V.demo || V.leave) return;
    const S = G.S, me = S.me, z = V.z, u = Math.max(.75, Math.min(1.5, 1.1 / z));
    const box = (r, col, w) => { const f = floorY(r.d); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.roundRect(r.x0 - 1, f - 68, r.x1 - r.x0 + 2, 69, 3); c.stroke(); };
    // The room the pointer's on. The walls are white too, so on its own a white line wouldn't show.
    if (V.hover && !V.drag) { box(ROOMS[V.hover], INK, 3.6 * u); box(ROOMS[V.hover], '#fff', 1.8 * u); }
    // Where the yellow box is sending you.
    const h = V.hint; if (h?.do && ROOMS[h.room] && me.room !== h.room && me.at !== h.room && !(me.goal === h.room && me.wp.length)) { c.setLineDash([7 * u, 5 * u]); box(ROOMS[h.room], INK, 5 * u); box(ROOMS[h.room], '#ffd35c', 2.8 * u); c.setLineDash([]); }
    if (me.goal && me.wp.length) { const r = ROOMS[me.goal]; c.setLineDash([6 * u, 5 * u]); c.lineDashOffset = -t * 12; box(r, '#fff', 2.2 * u); c.setLineDash([]); }
    // you
    const y = footY(me) - (me.asleep || me.pose === 'lie' ? 16 : 40) - 3 * u + Math.sin(t * 3) * 1.4;
    if (me.hidden) { const f = floorY(me.d); c.save(); c.globalAlpha = .9; c.fillStyle = INK; c.beginPath(); c.roundRect(me.x - 11 * u, f - 25 * u, 22 * u, 13 * u, 6.5 * u); c.fill(); c.fillStyle = '#fff'; const blink = me.asleep || (t % 4) < .13; for (const s of [-1, 1]) { if (blink) c.fillRect(me.x + s * 4.4 * u - 2.4 * u, f - 18.6 * u, 4.8 * u, 1.1 * u); else { c.beginPath(); c.arc(me.x + s * 4.4 * u, f - 18.6 * u, 2.6 * u, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(me.x + s * 4.4 * u + Math.sin(t * .9) * 1.1 * u, f - 18.6 * u, 1.2 * u, 0, 7); c.fill(); c.fillStyle = '#fff'; } } c.restore(); }
    const my = me.hidden ? floorY(me.d) - 34 * u + Math.sin(t * 3) * 1.4 : y;
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(me.x - 8.4 * u, my - 11 * u); c.lineTo(me.x + 8.4 * u, my - 11 * u); c.lineTo(me.x, my + 1.8 * u); c.closePath(); c.fill();
    c.fillStyle = '#d8432b'; c.beginPath(); c.moveTo(me.x - 5.8 * u, my - 9.4 * u); c.lineTo(me.x + 5.8 * u, my - 9.4 * u); c.lineTo(me.x, my - .8 * u); c.closePath(); c.fill();
    if (me.busy) { const k = 1 - me.busy.left / me.busy.total; c.fillStyle = INK; c.beginPath(); c.roundRect(me.x - 14 * u, my - 20 * u, 28 * u, 5 * u, 2.5 * u); c.fill(); c.fillStyle = '#ffd35c'; c.beginPath(); c.roundRect(me.x - 13 * u, my - 19 * u, 26 * u * k, 3 * u, 1.5 * u); c.fill(); }
    if (me.asleep) { c.fillStyle = '#fff'; c.font = `700 ${9 * u}px Jost, sans-serif`; c.textAlign = 'left'; const q = t % 2; c.globalAlpha = 1 - q / 2; c.fillText('z', me.x + 10 * u + q * 5, my - 6 * u - q * 9); c.globalAlpha = 1; }
    // everyone who has you in mind
    for (const id in S.npc) {
      const n = S.npc[id]; if (n.room === 'ashore') continue;
      const sleeping = !awake(S, n), ny = footY(n) - (n.pose === 'lie' && !n.wp.length ? 20 : n.pose === 'sit' && !n.wp.length ? 37 : 42) * (G.P[id].look.sm ? .74 : 1) - (n.pose === 'lie' && ROOMS[n.room]?.spots[n.spot]?.up ? 24 : 0);
      if (h?.who === id || n.mode === 'report') { c.strokeStyle = INK; c.lineWidth = 4.4 * u; c.beginPath(); c.ellipse(n.x, footY(n) + .6, 12, 3.8, 0, 0, 7); c.stroke(); c.strokeStyle = '#ffd35c'; c.lineWidth = 2.4 * u; c.stroke(); }
      if (V.sel === id) { c.strokeStyle = '#fff'; c.lineWidth = 1.8 * u; c.beginPath(); c.ellipse(n.x, footY(n) + .6, 10, 3, 0, 0, 7); c.stroke(); }
      if (sleeping) { if ((t + n.v) % 3 < 1.6 && !dark) { c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `600 ${7 * u}px Jost, sans-serif`; c.textAlign = 'center'; c.fillText('z', n.x + 4, ny); } continue; }
      if (n.ally) { c.fillStyle = '#ee7aa0'; heart(n.x, ny - 5 * u, 3.4 * u); continue; }
      const alert = n.mode, show = alert || (n.sees && n.sus > 14) || n.sus > 45;
      if (!show) continue;
      const col = alert || n.sus >= 70 ? '#d8432b' : n.sus >= 40 ? '#ef8a3a' : '#ffd35c', r = 6.4 * u * (alert ? 1.15 + Math.sin(t * 9) * .1 : 1), cy = ny - 6 * u;
      c.fillStyle = INK; c.beginPath(); c.arc(n.x, cy, r + 1.4 * u, 0, 7); c.moveTo(n.x - 2.6 * u, cy + r); c.lineTo(n.x, cy + r + 4 * u); c.lineTo(n.x + 2.6 * u, cy + r); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(n.x, cy, r, 0, 7); c.fill();
      c.fillStyle = col; c.save(); c.beginPath(); c.arc(n.x, cy, r, 0, 7); c.clip(); c.fillRect(n.x - r, cy + r - 2 * r * Math.min(1, n.sus / 72 || 1), r * 2, r * 2); c.restore();
      c.fillStyle = INK; c.font = `800 ${9.6 * u}px Jost, sans-serif`; c.textAlign = 'center'; c.fillText(alert === 'report' || alert === 'chase' ? '!' : '?', n.x, cy + 3.4 * u);
    }
  }
  const heart = (x, y, r) => { c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .8, y - r * 1.5, x, y - r * .4); c.bezierCurveTo(x + r * .8, y - r * 1.5, x + r * 1.9, y - r * .3, x, y + r); c.fill(); };
  V.dtw = 0; V.leave = null; V.door = DOOR;
  return V;
}
// The picture on your postcard: the whole ship, wherever she was when it ended, in the light of that hour. If you've gone down the
// gangway you aren't in it, and nor is a friend who walked you off. If they caught you aboard, there you are. It's as wide as the page
// about it gets, twice over for a sharp screen. Nothing, if the browser won't let a page read back what it has drawn: some hand over
// noise instead, and some a blank white sheet. A shade out is near enough.
const aboard = o => ['paid', 'job', 'again', 'caught'].includes(o.kind) && !o.trunk, TRY = [180, 60, 120];
export function photo(G, w = 1160) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), V = makeView(cv), o = G.S.over, h = w / 2; cv.width = w; cv.height = h;
  c.fillStyle = `rgb(${TRY})`; c.fillRect(0, 0, 1, 1); const got = c.getImageData(0, 0, 1, 1).data; if (TRY.some((v, i) => Math.abs(got[i] - v) > 8)) return '';
  Object.assign(V, { demo: true, plain: true, w, h, z: w / 1740, x: 850, y: 342, leave: aboard(o) ? null : { k: 1, who: o.was === 'family' ? o.who : null } });
  V.draw(G, 0); return cv.toDataURL('image/jpeg', .8);
}
