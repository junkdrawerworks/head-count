// The voyage: the clock, everyone's movements, who notices what, and the purser's count.
// Nothing here touches the page. G is { S, P, scene, out }: S is the save (plain data), P the people as written in
// cast.js, scene the conversation on screen, and out a queue of things for the page to show.
import { chance, between, int, pick, shuffle } from './rng.js';
import { ROOMS, CABINS, cabinId, route, zoneAt, STAIRS, the, inThe } from './ship.js';
import { PARTIES, CREW, NOSHOWS, PORTS, HOME_PORT, LOST } from './cast.js';
import { DAY, HORN, calendar, crewPlan, partyPlan, stewardOf } from './plan.js';
import { challenge, foundScene, caughtScene, collapseScene, telegramScene } from './talk.js';
import { ACTS, SHOW, callFor, itsTime } from './acts.js';
import { GOALS, setGoal, goalDone, tooLate } from './goals.js';
import { reason, was, next } from './noticed.js';

export const VOYAGES = {
  weekend: { n: 'Long weekend', nights: 2, d: 'Two nights, one port.' },
  cruise: { n: 'The cruise', nights: 4, d: 'Four nights. Formal evening, and probably weather.' },
  long: { n: 'The long way round', nights: 7, d: 'A week, three ports, and people start to know your face.' },
};
export const OUTFITS = {      // a: how you'd say what somebody's in
  casual: { n: 'Day clothes', a: 'day clothes', k: 'pax' }, swim: { n: 'Swimsuit and robe', a: 'a swimsuit and robe', k: 'pax' }, formal: { n: 'Evening clothes', a: 'evening clothes', k: 'pax' },
  steward: { n: 'Steward’s jacket', a: 'a steward’s jacket', k: 'crew', dept: 'steward' }, cook: { n: 'Kitchen whites', a: 'kitchen whites', k: 'crew', dept: 'cook' },
  boiler: { n: 'Boiler suit', a: 'a boiler suit', k: 'crew', dept: 'boiler' }, officer: { n: 'Officer’s whites', a: 'officer’s whites', k: 'crew', dept: 'officer' },
};
export const LEVELS = [
  { n: 'The count looks right', d: 'Mr. Finch’s sums come to 54, as they should. That’s only the sums: anybody who sees you can still ask who you are.' },
  { n: 'The numbers are off', port: 'numbers are off', d: 'Mr. Finch is recounting. Sit down in the Lido Buffet and a waiter may ask for your card.' },
  { n: 'They’re looking', port: 'they’re looking', d: 'Security searches the places a person could sleep. Don’t spend two nights in the same one.' },
  { n: 'Looking for you', port: 'looking for you', d: 'Every crew member has been told what you were wearing. Change it.' },
];
export const level = S => S.count >= 75 ? 3 : S.count >= 50 ? 2 : S.count >= 25 ? 1 : 0;
export const dayOf = S => Math.floor((S.t - 240) / DAY);                  // days turn over at four
// The number of the day as people say it. The hours after midnight belong to the night of the day before.
export const dayNo = S => Math.max(0, dayOf(S)) + 1;
export const dayName = S => `${hour(S) < 4 ? 'Night' : 'Day'} ${dayNo(S)}`;
export const hour = S => (S.t / 60) % 24;
export const today = S => S.days[Math.max(0, dayOf(S))];
export const clock = t => { const m = Math.floor(t % DAY); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
// People keep time to a few minutes, so anything that isn't on the dot is said to the nearest five.
export const at5 = t => clock(Math.round(t / 5) * 5);
// The stewards' pass key is on its nail while they're off: the afternoon, and the night.
export const nailed = S => { const h = hour(S); return !S.flags.passkey && ((h > 13.2 && h < 18.4) || h > 21 || h < 7.2); };
export const docked = S => { const d = S.days[Math.floor(S.t / DAY)], h = hour(S); return d?.port && h >= 7.75 && (d.last || h < 17) ? d.port : null; };
export const emit = (G, type, data) => G.out.push({ type, ...data });
export const say = (G, text, tone) => emit(G, 'say', { text, tone });
// Something you can't do just now. It sounds like a warning, but nothing's happened, so nothing stops for it.
export const refuse = (G, text) => emit(G, 'say', { text, tone: 'warn', no: 1 });

// ---------- setting out ----------
export function people(S) {
  const P = {};
  for (const c of CREW) P[c.id] = { ...c, crew: 1, nosy: .5, strict: c.sec ? 1 : c.rank >= 1.5 ? .8 : c.rank >= 1 ? .55 : .3, home: null };
  S.parties.forEach((pt, i) => PARTIES[pt.i].forEach((p, k) => { P[pt.ids[k]] = { ...p, id: pt.ids[k], party: i, cabin: pt.cabin }; }));
  return P;
}

export function newGame({ seed = 1, voyage = 'cruise', goal = 'passage' } = {}) {
  const S = { v: 1, seed, r: seed | 0, voyage, nights: VOYAGES[voyage].nights, t: 970, count: 0, ledger: [], tips: [], flags: {}, used: {}, trays: {}, cabins: {}, npc: {},
    stats: { meals: 0, stories: 0, close: 0, met: 0, naps: 0, outfits: 0, cat: 0 }, q: [], wanted: null, id: null, sofa: null, over: null, told: null, nest: {}, beds: {}, hot: {} };
  // Thirty passengers.
  let chosen;
  do {
    chosen = []; let n = 0;
    for (const i of shuffle(S, PARTIES.map((_, i) => i))) if (n + PARTIES[i].length <= 30) { chosen.push(i); n += PARTIES[i].length; }
    if (n !== 30) chosen = null;
  } while (!chosen || chosen.length > 19 || (goal === 'ring' && chosen.filter(i => PARTIES[i].some(p => p.shady)).length < 3));
  // Cabins: 306 is never booked, one has a leak, and somebody booked one and didn't come.
  const free = shuffle(S, CABINS.map(c => c.num).filter(n => n !== 306));
  S.parties = chosen.map((i, k) => ({ i, ids: PARTIES[i].map((_, j) => 'p' + i + 'abcd'[j]), cabin: free[k] }));
  for (const c of CABINS) S.cabins[c.num] = { party: null };
  S.parties.forEach((p, k) => { S.cabins[p.cabin].party = p.ids; });
  const rest = free.slice(chosen.length);
  const [nn, nh, nj] = pick(S, NOSHOWS);
  S.noshow = { n: nn, home: nh, job: nj, cabin: rest[0], joins: null };
  S.leak = rest[1]; S.cabins[rest[1]].leak = 1;
  S.vacant = [306, ...rest];
  S.days = calendar(S, S.nights, PORTS, HOME_PORT);
  if (chance(S, .55)) S.noshow.joins = S.days.findIndex(d => d.port && !d.last);

  const G = { S, P: people(S), scene: null, out: [] };
  for (const id in G.P) S.npc[id] = { x: 900, d: 4, lane: 0, room: null, wp: [], pose: 'stand', plan: [], sus: 0, warm: 0, cool: 0, know: {}, told: null, seen: [0, 0], used: [], v: between(S, 47, 57), f: 1 };
  S.cat = { x: 560, d: 4, lane: .6, room: 'galley', wp: [], pose: 'sit', v: 40, f: 1, next: 0 };
  S.me = { x: 1300, d: 1, lane: .9, room: 'bag', wp: [], pose: 'stand', f: 1, out: 'casual', hat: false, bag: [{ k: 'food', n: 'Half a sandwich', v: 18 }], food: 62, rest: 72, neat: 58, hidden: false, asleep: null, busy: null, at: null };
  // What people have lost, and where it is.
  const grown = Object.values(G.P).filter(p => !p.crew && !p.kid), kids = Object.values(G.P).filter(p => p.kid);
  S.lost = [];
  for (const l of shuffle(S, LOST)) {
    if (S.lost.length >= 5) break;
    const owner = l.kid ? kids[0] : pick(S, grown.filter(p => !S.lost.some(o => o.who === p.id)));
    if (owner) S.lost.push({ id: l.id, who: owner.id, room: pick(S, l.at), got: 0 });
  }
  setGoal(G, goal);
  S.q = [];
  for (let D = 0; D < S.days.length; D++) {
    const b = D * DAY, day = S.days[D];
    if (D) at(S, b + 240, 'newday');
    if (D && !day.last) at(S, b + 1380, 'audit');
    at(S, b + 470, 'trays'); at(S, b + 545, 'notrays'); at(S, b + 1310, 'trays'); at(S, b + 1435, 'notrays');
    if (day.port) { at(S, b + HORN, 'dock'); if (!day.last) at(S, b + 1020, 'sail'); }
    if (day.blackout) { at(S, b + day.blackout * 60, 'dark'); at(S, b + day.blackout * 60 + 25, 'light'); }
    if (day.last) { at(S, b - 360, 'packing'); at(S, b + 960, 'turnaround'); }
    if (S.noshow.joins === D) at(S, b + 940, 'joins');
    if (S.noshow.joins === D + 1) at(S, b + 600, 'telegram');
  }
  at(S, 990, 'cast off'); at(S, 1020, 'drill'); at(S, 1065, 'drillover'); at(S, 1380, 'audit');
  planDay(G, 0, 960);
  for (const id in S.npc) settle(G, id);
  return G;
}
// A ship you can send somebody, for a link: how long, why you're aboard, and the number everything else is dealt from. Nothing about you,
// and nothing you'd have to find out. README.md has it under Links, which people keep, so they have to go on working: the 1 is how
// newGame deals. If a number would ever deal other people, or put them in other cabins, that's 2, and 1 goes on dealing these.
export const shipCode = S => `1-${S.voyage}-${S.goal.id}-${S.seed.toString(36)}`;
export function readShip(code) {
  const [, voyage, goal, n] = /^1-([a-z]+)-([a-z]+)-([0-9a-z]{1,6})$/.exec(code) || [], seed = parseInt(n, 36);
  return Object.hasOwn(VOYAGES, voyage) && Object.hasOwn(GOALS, goal) && seed < 2 ** 31 ? { seed, voyage, goal } : null;
}
// What goes in the save: S, and who was in the middle of asking you something. What you could say back is code, so the
// question itself can't be kept.
export const keepsake = G => ({ ...G.S, talking: G.scene?.who ? { id: G.scene.who, ask: G.scene.ask ?? 0 } : null });
// Whether a save can be opened: it's this version's, and all there.
export const opens = S => S?.v === 1 && Number.isFinite(S.t) && !!(S.days?.length && S.parties?.length && S.goal?.id && S.me?.bag) && ['finch', 'dragan', 'gil'].every(id => S.npc?.[id]?.plan);
// Opens a save. Whoever was asking comes and asks again, and whoever was only talking to you gets on with their day.
export function restore(S) {
  const G = { S, P: people(S), scene: null, out: [] }, k = S.talking, n = k && S.npc[k.id]; delete S.talking;
  for (const a of [S.me, ...Object.values(S.npc)]) if (!a.wp.length) a.d = Math.round(a.d);       // nobody stands between two decks
  if (S.wanted) S.wanted.until ??= S.t + DAY;       // kept from when they never stopped looking
  if (!n) return G;
  n.hold = S.t;
  if (typeof k.ask === 'string') G.scene = caughtScene(G, k.id, k.ask);
  else if (k.ask && n.mode !== 'report') {      // the same question, not a second one
    n.challenged = Math.max(0, (n.challenged || 0) - 1);
    if (ACTS[S.me.busy?.id]?.ask) G.scene = challenge(G, k.id, S.me.busy.id);      // the waiter, and you're still at the table
    else { Object.assign(n, { mode: 'approach', since: S.t, follow: 0 }); S.stats.close = Math.max(0, S.stats.close - 1); }
  }
  return G;
}
const at = (S, t, id) => { S.q.push({ t, id }); S.q.sort((a, b) => a.t - b.t); };

function planDay(G, D, from = D * DAY + 240) {
  const S = G.S;
  for (const c of CREW) join(S.npc[c.id], crewPlan(G, c.id, D), from);
  for (const party of S.parties) { const plans = partyPlan(G, party, D); for (const id in plans) join(S.npc[id], plans[id], from); }
}
// Plans carry over the day's edge: keep what someone is doing until the new day's first entry.
function join(n, plan, from) {
  const old = n.plan.filter(s => s.t < from + 180);
  const cur = old.length ? [old[old.length - 1]] : [];
  n.plan = [...cur.filter(s => s.t < plan[0].t), ...plan];
}
// Put someone straight where their plan says, for the start of a voyage.
function settle(G, id) {
  const n = G.S.npc[id];
  while (n.plan.length > 1 && n.plan[1].t <= G.S.t) n.plan.shift();
  const s = n.plan[0]; if (!s) return;
  if (s.room === 'ashore') { n.room = 'ashore'; return; }
  const room = ROOMS[s.room]; if (!room) return;
  const spot = spotFor(G, id, room, s.what);
  Object.assign(n, { x: spot.x, d: room.d, lane: spot.l, room: room.id, pose: spot.pose, spot: spot.i ?? null, wp: [], what: s.what, set: s });
}

// ---------- getting about ----------
function spotFor(G, id, room, what) {
  const S = G.S, taken = new Set();
  for (const o in S.npc) if (o !== id && S.npc[o].dest === room.id && S.npc[o].spot != null) taken.add(S.npc[o].spot);
  const p = G.P[id];
  if (what === 'desk') return { ...room.staff[id === 'finch' ? 0 : 1] };
  if (what === 'gate') return { ...room.gate };
  if (what === 'gate2') return { x: room.gate.x - 31, l: .5, pose: 'stand' };
  if (what === 'piano') return { ...room.piano, pose: 'piano' };
  if ((what === 'serve' || what === 'stage') && room.staff) return { ...room.staff[what === 'stage' ? (id === 'coral' ? 1 : 0) : (id === 'santos' ? 1 : 0) % room.staff.length], pose: what === 'stage' ? 'sing' : 'stand' };
  if (what === 'asleep') {
    if (room.bunk) { const k = CREW.filter(c => c.bed === room.id).findIndex(c => c.id === id); return { ...room.spots[k % 2], i: k % 2 }; }
    if (room.num) { const k = G.P[id].party != null ? S.parties[p.party].ids.indexOf(id) : 0; return { ...room.spots[k % 2], i: k % 2 }; }
    return { ...room.spots[0], pose: 'lie' };
  }
  let opts = room.spots.map((s, i) => ({ ...s, i })).filter(s => !taken.has(s.i));
  if (what === 'clean' || what === 'turn' || what === 'search' || what === 'towels' || what === 'round') opts = opts.filter(s => s.pose === 'stand');
  else if (['eat', 'dine', 'show', 'event', 'reading', 'playing'].includes(what)) { const sit = opts.filter(s => s.pose === 'sit'); if (sit.length) opts = sit; }
  else if (what === 'off') opts = opts.filter(s => s.pose !== 'lie');
  if (!opts.length) return { x: between(S, room.x0 + 14, room.x1 - 14), l: between(S, .45, .75), pose: 'stand' };
  return pick(S, opts);
}
function send(G, id, roomId, what) {
  const S = G.S, n = S.npc[id];
  n.what = what; n.pose = 'stand'; n.arrived = false;
  const p = G.P[id], way = p.crew ? 1 : -1;
  if (n.room === 'ashore') { if (roomId === 'ashore') return; n.room = null; n.x = 1000; n.d = 4; n.lane = 0; }
  if (roomId === 'ashore') { n.dest = 'ashore'; n.spot = null; n.wp = [...route(n, ROOMS.lobby, { x: 988 }, way), ['ashore']]; return; }
  if (roomId === 'pass3' || roomId === 'pass2') {
    const d = +roomId[4], far = d === 3 ? [110, 1480] : [110, 830], a = n.x < 700 ? far : far.slice().reverse();
    n.dest = roomId; n.spot = null;
    const start = { id: '', d, x0: a[0], x1: a[0] + 20, cx: a[0], lock: 1 };
    n.wp = [...route(n, start, { x: a[0] }, way), ['x', a[1]]]; return;
  }
  const room = ROOMS[roomId], spot = spotFor(G, id, room, what);
  n.dest = roomId; n.spot = spot.i ?? null;
  if (n.room === roomId) n.wp = [['lane', Math.max(.35, spot.l)], ['x', spot.x], ['lane', spot.l], ['pose', spot.pose]];
  else n.wp = [...route(n, room, spot, way), ['in', roomId], ['lane', spot.l], ['x', spot.x], ['pose', spot.pose]];
}
function move(a, dt, v) {
  let left = dt;
  while (left > 1e-6 && a.wp.length) {
    const [k, to] = a.wp[0];
    if (k === 'door') return;                       // the player's own: whether it opens is for moveMe to say
    if (k === 'x') {
      const dx = to - a.x, need = Math.abs(dx) / v;
      if (dx) a.f = dx < 0 ? -1 : 1;
      if (need <= left) { a.x = to; left -= need; a.wp.shift(); } else { a.x += Math.sign(dx) * v * left; left = 0; }
    } else if (k === 'd' || k === 'lane') {
      const rate = k === 'd' ? .5 : 1.6, dv = to - a[k], need = Math.abs(dv) / rate;
      if (k === 'lane' && to === 0) a.room = null;
      if (need <= left) { a[k] = to; left -= need; a.wp.shift(); } else { a[k] += Math.sign(dv) * rate * left; left = 0; }
    } else { if (k === 'in') a.room = to; else if (k === 'pose') a.pose = to; else if (k === 'ashore') { a.room = 'ashore'; } a.wp.shift(); }
  }
}

// Can you get in? A locked room leaves you standing at the door.
export function canEnter(G, roomId) {
  const S = G.S, r = ROOMS[roomId], me = S.me;
  if (!r.lock) return true;
  const has = k => me.bag.some(b => b.k === k);
  if (r.lock === 'keys') {
    if (r.id === 'office' && hour(S) > 7.6 && hour(S) < 23.4 && inside(G, 'office').length) return true;
    return has('keys');
  }
  const c = S.cabins[r.num];
  if (has('passkey') || S.id?.cabin === r.num || S.sofa?.cabin === r.num) return true;
  if (me.bag.some(b => b.k === 'card' && b.cabin === r.num)) return true;
  return inside(G, roomId).some(id => ['clean', 'turn'].includes(S.npc[id].what) && S.npc[id].arrived);      // propped open
}
export const inside = (G, roomId) => Object.keys(G.S.npc).filter(id => G.S.npc[id].room === roomId);

export function goTo(G, roomId) {
  const S = G.S, me = S.me, r = ROOMS[roomId];
  if (me.busy) stopBusy(G);
  if (me.asleep) wake(G);
  me.hidden = false; me.pose = 'stand'; me.at = null;
  const crewy = OUTFITS[me.out].k === 'crew' ? 1 : -1;
  if (me.room === roomId) return;
  const spot = { x: Math.max(r.x0 + 12, Math.min(r.x1 - 12, r.cx + between(S, -.2, .2) * (r.x1 - r.x0))), l: .5 };
  if (r.num) { spot.x = r.cx + 6; spot.l = .55; }
  me.goal = roomId;
  me.wp = [...route(me, r, spot, crewy), ['door', roomId]];
  me.spotx = spot;
}
// Stop where they are, or on the stairs, at the nearest deck.
const halt = a => { a.wp = a.d % 1 ? [['d', Math.round(a.d)]] : []; };
function moveMe(G, dt) {
  const S = G.S, me = S.me;
  if (!me.wp.length) return;
  const slow = (me.food < 15 || me.rest < 15 ? .72 : 1) * (S.chase ? 1.2 : 1) * (today(S).rough ? .88 : 1);
  if (me.wp[0][0] === 'door') {
    const id = me.wp[0][1]; me.wp.shift();
    if (canEnter(G, id)) { enter(G, id); } else { me.at = id; me.goal = null; emit(G, 'arrive', { at: id }); }
    return;
  }
  const had = me.wp.length;
  move(me, dt, 60 * slow);
  if (had && !me.wp.length && me.room) { me.goal = null; emit(G, 'arrive', { room: me.room }); }
}
export function enter(G, id) {
  const me = G.S.me, sp = me.spotx && me.goal === id ? me.spotx : { x: ROOMS[id].cx, l: .55 };
  me.at = null; me.goal = id;
  me.wp = [['in', id], ['lane', sp.l], ['x', sp.x]];
}

// ---------- who sees you ----------
const SIGHT = 150;
export const awake = (S, n) => n.what !== 'doze' && !(n.pose === 'lie' && n.what === 'asleep') && !(n.what === 'asleep' && n.arrived);
export const darkRoom = (S, room) => (S.dark && S.dark > S.t) || (room === 'theatre' && !today(S).last && hour(S) >= SHOW[0] && hour(S) < SHOW[1]);
// Whether you and somebody else could see each other: the same room with the lights on, or near enough out in the open.
function inSight(S, n) {
  const me = S.me;
  if (n.room === 'ashore' || S.dark > S.t) return false;
  if (Math.abs(n.d - me.d) > .5) return false;
  if (me.d % 1 || n.d % 1) return Math.abs(n.x - me.x) < 30 && Math.abs(n.d - me.d) < .6;
  if (n.room && n.room === me.room) return !darkRoom(S, me.room);
  const open = r => !r || ROOMS[r]?.open;
  if (n.room && !open(n.room)) return false;
  if (me.room && !open(me.room)) return false;
  return Math.abs(n.x - me.x) < SIGHT;
}
export const sees = (G, id) => { const S = G.S, n = S.npc[id]; return !S.me.hidden && awake(S, n) && inSight(S, n); };
export const watchers = G => Object.keys(G.S.npc).filter(id => sees(G, id));

// Where the crew have business and passengers don't, and where each uniform does.
const STAFF = ['crew', 'galley', 'engine', 'bridge', 'office'];
const FITS = { steward: ['cabin', 'pax', 'crew', 'galley'], cook: ['galley', 'crew'], boiler: ['engine', 'crew'], officer: ['bridge', 'office', 'pax', 'crew', 'cabin', 'galley', 'engine'] };
const fitsIn = (out, roomId, zone) => FITS[OUTFITS[out].dept].includes(zone) || out === 'cook' && roomId === 'lido';
// What says you don't belong in a room, dressed as you are, if anything does. It's what the crew go by, so it's what the
// list of rooms and the room itself tell you. With no room it's the passage you're standing in.
export function outOfPlace(S, roomId = S.me.room) {
  const zone = roomId ? ROOMS[roomId].zone : zoneAt(Math.round(S.me.d), S.me.x), out = S.me.out;
  return OUTFITS[out].k === 'pax' ? STAFF.includes(zone) ? 'Crew only' : '' : fitsIn(out, roomId, zone) ? '' : 'Wrong uniform';
}

// How odd you look to one person, per minute, how far that alone can push them, and the biggest thing wrong: [rate, cap, why].
// The words for each why are in noticed.js.
export function oddness(G, id) {
  const S = G.S, me = S.me, p = G.P[id], n = S.npc[id], o = OUTFITS[me.out], h = hour(S);
  const room = me.room && ROOMS[me.room], zone = room ? room.zone : zoneAt(Math.round(me.d), me.x), lv = level(S);
  let r = 0, cap = 0, top = 0, why = '';
  const add = (rate, c, k) => { r += rate; cap = Math.max(cap, c); if (rate > top) { top = rate; why = k; } };
  const theirs = room?.num && (G.P[id].cabin === room.num) || room?.bunk && p.bed === room.id;
  if (theirs) {
    const ok = S.sofa?.cabin === room.num || n.ally || n.warm >= 60 || (me.out === 'steward' && room.num && (h > 8.8 && h < 13 || h > 18.5 && h < 21));
    if (!ok) add(28, 100, 'theirs');
  } else if (room?.num && S.id?.cabin !== room.num && S.sofa?.cabin !== room.num && p.crew && me.out !== 'steward') add(stewardOf(room.num) === id ? 9 : 5, 100, 'cabin');
  if (o.k === 'pax') {
    if (outOfPlace(S)) add(p.crew ? 7 : 0, 100, 'zone');
    // The longer the same person sees you about, the more they wonder. Once you've given them an answer it starts again.
    const ex = n.seen[0] * (me.hat ? .6 : 1);
    if (p.crew && !S.id) { add((p.sec ? .5 : .12) + Math.min(.45, ex * .005), Math.min(p.sec ? 78 : 74, (p.sec ? 38 : 26) + ex * .42), 'placed'); if (lv >= 1 && !me.hat) add(.1 * lv, 28 + 14 * lv, 'placed'); }
    else if (!p.crew && !S.id && !p.kid && p.nosy >= .5 && n.told === null) add(.06 + Math.min(.4, ex * .004), Math.min(74, 8 + ex * .4), 'placed');
    if (h >= 1 && h < 5 && zone !== 'crew') add(p.sec ? 2.2 : p.crew ? .5 : 0, p.sec ? 80 : 40, 'night');
    const wet = ['pool', 'sun', 'spa', 'gym', 'prom', 'boat'];
    if (me.out === 'swim' && !(wet.includes(me.room) || (me.room === 'lido' && h < 17) || zone === 'cabin' || !me.room)) add(1, 55, 'swim');
    if (me.room === 'dining' && h > 18 && me.out !== 'formal') add(today(S).formal ? 2 : .8, 58, today(S).formal ? 'formal' : 'dress');
    if (today(S).formal && h > 18 && h < 24 && me.out !== 'formal' && zone === 'pax' && !me.hidden) add(.5, 48, 'formal');
    if (me.out === 'formal' && h > 6 && h < 16) add(.5, 45, 'early');
    if (me.room === 'boat') add(6, 90, 'boat');
  } else if (p.crew) {
    const own = p.dept === o.dept, fits = !outOfPlace(S);
    if (own) add(o.dept === 'officer' ? 4 : 1.9, 100, 'uniform'); else if (fits) add(.3, 45, 'crew');
    if (!fits) add(o.dept === 'boiler' && ['pax', 'cabin'].includes(zone) ? .5 : zone === 'bridge' || zone === 'office' ? 4 : 1.2, o.dept === 'boiler' ? 60 : 90, 'misfit');
    if (p.sec) add(.5, 74, 'sec');
    if (n.worked) r *= .45;
  }
  if (me.neat < 25) add(1.4, 62, 'neat'); else if (me.neat < 45) add(.35, 48, 'neat');
  if (me.asleep && !me.hidden && (h > 22.5 || h < 6) && zone === 'pax' && me.room !== 'medical') add(p.crew ? 2.4 : .4, p.crew ? 85 : 45, 'asleep');
  if (S.wanted && S.wanted.out === me.out && lv >= 2 && p.crew && !me.hat) add(1.2, 60 + lv * 12, 'wanted');
  if (!r) return [0, 0, ''];
  if (lv >= 2) { r *= lv === 3 ? 1.7 : 1.35; cap += lv * 5; }
  if (n.ally) return [0, 0, ''];
  if (n.warm >= 60) r *= .15; else if (n.warm >= 30) r *= .5;
  if (p.kid) r *= .6;
  return [r, Math.min(100, cap), why];
}
// Something somebody saw you do, or heard you say, and how much it bothered them. It stays with them for an hour and a half.
export const mark = (G, id, k, n) => { const S = G.S, q = S.npc[id]; if (n >= 20) q.saw = { k, t: S.t, at: S.me.room, out: S.me.out }; };
// What one person has against you: what they saw, unless you're doing something worse now, and otherwise how you look.
export function odd(G, id, k) {
  const S = G.S, { me } = S, { saw } = S.npc[id], [r, , why] = oddness(G, id);
  if (!k && saw && S.t - saw.t < 90 && !(r >= 5)) return { k: saw.k, at: saw.at, out: saw.out };
  return { k: k || why || 'placed', at: me.room, out: me.out };
}

function perceive(G, dt) {
  const S = G.S, me = S.me, crewy = OUTFITS[me.out].k === 'crew' ? 1 : 0, among = ACTS[me.busy?.id]?.among;
  for (const id in S.npc) {
    const n = S.npc[id], p = G.P[id];
    n.sees = sees(G, id);
    // The last room you saw them in yourself, for the Notebook, and when. Not from under a towel, or in your sleep.
    if (n.room && !me.hidden && !me.asleep && inSight(S, n)) { n.where = n.room; n.when = S.t; }
    if (!n.sees) { if (n.sus > 0 && !n.mode) n.sus = Math.max(0, n.sus - dt * .06); continue; }
    // Whoever you've joined is looking at their own cards. The crew look at you as they always do.
    if (among && !p.crew && n.room === me.room) { if (!n.mode) n.sus = Math.max(0, n.sus - dt * .5); continue; }
    n.seen[crewy] += dt; n.last = S.t; if (!crewy) n.seenToday = (n.seenToday || 0) + dt;
    // The same face in a different jacket.
    if (n.seen[1 - crewy] > 5 && !n.ally && (n.swap ?? -999) < S.t - 600 && n.seen[crewy] > .6) {
      n.swap = S.t;
      const k = (p.crew ? 34 : 26) * (me.hat ? .4 : 1) * (.6 + p.nosy * .7);
      n.sus = Math.min(100, n.sus + k); mark(G, id, 'swap', k);
      if (k > 14) say(G, `${nameOf(G, id)} has seen you dressed as ${crewy ? 'a passenger' : 'crew'}. They’re trying to place you.`, 'warn');
    }
    const [r, cap] = oddness(G, id);
    if (r && n.sus < cap && S.t > n.cool - 200) n.sus = Math.min(cap, n.sus + r * dt * (.6 + p.nosy * .5));
    if (n.mode || S.t < n.cool || n.hold > S.t) continue;
    if (n.sus >= 70 && canAsk(p) && !S.chase) { n.mode = 'approach'; n.since = S.t; n.follow = 0; n.odd = odd(G, id); say(G, `${nameOf(G, id)} is coming over. ${reason(n.odd)}`, 'warn'); }
    else if (n.sus >= 70 && !canAsk(p)) { n.odd = null; startReport(G, id); }
  }
}
const canAsk = p => p.crew || (!p.kid && p.nosy >= .5);
export function startReport(G, id, k) {
  const S = G.S, me = S.me, n = S.npc[id], p = G.P[id];
  if (n.mode === 'report' || n.ally) return;
  if (k || !n.odd) n.odd = odd(G, id, k);
  if (p.kid) { n.sus = 20; n.cool = S.t + 400; evidence(G, 2, `${p.n}, aged ${p.a}, says there’s an extra person. Noted.`); return; }
  // They set off at once, and it's what you had on just now that they'll describe.
  n.lastOut = S.me.out; n.hold = Math.min(n.hold || 0, S.t + 1);
  if (p.sec || id === 'finch') { file(G, id); return; }
  n.mode = 'report'; n.since = S.t; n.pose = 'stand';
  const h = hour(S), to = h > 8.3 && h < 22 ? 'lobby' : 'security';
  const room = ROOMS[to], x = to === 'lobby' ? 916 : 905;
  n.dest = to; n.wp = [...route(n, room, { x }, p.crew ? 1 : -1), ['in', to], ['lane', .6], ['x', x]];
  emit(G, 'report', { id });
  const at = n.room && n.room !== me.room ? inThe(n.room) : n.room ? '' : 'in a passage', him = p.p === 'she' ? 'her' : 'him';
  say(G, `${nameOf(G, id)} is going to tell ${to === 'lobby' ? 'the purser' : 'Security'}. ${him === 'her' ? 'She' : 'He'}’s ${at ? `${at}, ` : ''}on the way ${to === 'lobby' ? `to ${the(to)}` : 'there'}. Catch ${him} and talk.`, 'bad');
}
// Once you've been reported, they look for what you had on for a whole day. Being reported again starts the day again.
export const lookFor = (S, out) => { S.wanted = { out, until: S.t + DAY }; };
const sails = S => S.wanted.until >= (S.days.length - 1) * DAY + 960 && 'until she sails';
// The small hours belong to the night before, so half past midnight is tonight, not today.
export const lookingUntil = S => { const t = S.wanted.until, late = t % DAY < 240; return sails(S) || `until ${at5(t)} ${Math.floor((t - 240) / DAY) > dayOf(S) ? late ? 'tomorrow night' : 'tomorrow' : late ? 'tonight' : 'today'}`; };
const aDay = S => sails(S) || 'until this time tomorrow';
function file(G, id) {
  const S = G.S, n = S.npc[id], p = G.P[id];
  n.mode = null; n.sus = 35; n.cool = S.t + 260; n.go = true;
  lookFor(S, n.lastOut || S.me.out);
  const on = OUTFITS[S.wanted.out].a, told = p.sec || id === 'finch' ? 'has written down' : n.dest === 'security' ? 'has told Security about' : 'has told the purser about';
  const who = p.crew ? inBook(p) : `${p.n}, ${p.cabin}`, o = n.odd || odd(G, id), same = S.wanted.out === S.me.out;
  evidence(G, p.crew ? 11 + Math.round(p.rank * 1.5) : 10, `${who}: a person in ${on} who couldn’t say where they belonged.`, `${nameOf(G, id)} ${told} someone in ${on}. ${was(o)} The crew will look for those clothes ${aDay(S)}. ${same ? o.k === 'wanted' ? 'Wear something else.' : `Wear something else, and next time ${next(o)}.` : `You’ve changed since. Good. Next time, ${next(o)}.`}`);
}
// What goes in the purser's ledger. The line you see at the time can say more than he'd write down.
export function evidence(G, n, text, line = text) {
  const S = G.S;
  if (n <= 0) return;
  S.count = Math.min(100, S.count + n); S.ledger.push({ t: S.t, n, text }); S.lastEv = S.t;
  emit(G, 'count', { n, text: line });
  if (S.count >= 100 && !S.muster && !today(S).last) {
    const h = hour(S), b = Math.floor(S.t / DAY) * DAY;
    const t = h < 7 ? b + 450 : h > 21.5 ? b + DAY + 450 : S.t + 30;
    S.muster = { from: t, to: t + 95 };
    at(S, t, 'muster'); at(S, t + 45, 'musterlook'); at(S, t + 95, 'musterover');
    say(G, `Full muster at ${clock(t)}. Everyone on deck to be counted, and every room searched.`, 'bad');
  }
}
// What you'd call somebody at the start of a sentence: their name, if you know it, or what you can see. lower() is for
// further on in one, tag() for a list, where a passenger is only 'Man with binoculars', and inBook() what the purser writes.
const job = p => p.role === 'Security, nights' ? 'night guard' : p.role.toLowerCase().replace(', nights', '');
const known = (G, id) => { const p = G.P[id], n = G.S.npc[id]; return n.know.name || p.crew && n.warm > 0; };
export const nameOf = (G, id) => { const p = G.P[id]; return known(G, id) ? p.n : `The ${p.crew ? job(p) : p.d[0].toLowerCase() + p.d.slice(1)}`; };
export const lower = s => s.replace(/^The /, 'the ');
export const tag = (G, id) => G.P[id].crew || known(G, id) ? nameOf(G, id) : G.P[id].d;
export const inBook = p => `${p.role.replace(', nights', '')} ${p.n.split(' ').pop()}`;
export const formal = p => ({ dragan: 'Ms. Dragan', finch: 'Mr. Finch', santos: 'Mr. Santos', weiss: 'Dr. Weiss' }[p.id] || p.n);

// ---------- what people do ----------
function follow(G, n, dt) {
  const S = G.S, me = S.me;
  n.follow -= dt;
  if (n.follow > 0) return;
  n.follow = .8;
  const d = Math.round(me.d);
  if (me.room) {
    if (n.room === me.room) n.wp = [['x', me.x + (n.x < me.x ? -13 : 13)]];
    else n.wp = [...route(n, ROOMS[me.room], { x: me.x }, 1), ['in', me.room], ['lane', me.lane || .5], ['x', me.x - 13]];
  } else n.wp = route(n, { id: '', d, x0: me.x - 5, x1: me.x + 5, cx: me.x, lock: 1 }, { x: me.x }, 1);
}
function think(G, id, dt) {
  const S = G.S, n = S.npc[id], me = S.me, p = G.P[id];
  if (n.hold > S.t) return;
  if (n.mode === 'approach' || n.mode === 'chase') {
    const near = Math.abs(n.d - me.d) < .3 && Math.abs(n.x - me.x) < 20 && (n.room || null) === (me.room || null);
    if (n.sees) n.since = S.t;
    if (near && !me.hidden && n.sees) {
      halt(n);
      if (n.mode === 'chase') { stopBusy(G); S.chase = null; n.mode = null; G.scene = caughtScene(G, id, 'chase'); return; }
      stopBusy(G); if (me.asleep) wake(G); halt(me); me.goal = null;
      S.stats.close++;
      G.scene = challenge(G, id); return;
    }
    const lost = S.t - n.since;
    if (lost > (n.mode === 'chase' ? 7 : 18)) {
      if (n.mode === 'chase') { S.chase = null; say(G, `${nameOf(G, id)} has lost you.${S.wanted ? ` They’ll look for someone in ${OUTFITS[S.wanted.out].a} ${aDay(S)}${S.wanted.out === me.out ? ', so wear something else' : ''}.` : ''}`, 'good'); }
      n.mode = null; n.sus = 55; n.cool = S.t + 45; n.go = true; halt(n); return;
    }
    follow(G, n, dt); move(n, dt, n.mode === 'chase' ? 66 : n.v * 1.12); return;
  }
  if (n.mode === 'report') { move(n, dt, n.v * .82); if (!n.wp.length) file(G, id); return; }
  while (n.plan.length > 1 && n.plan[1].t <= S.t) { n.plan.shift(); n.go = true; }
  const s = n.plan[0];
  if (n.go && s) { n.go = false; send(G, id, s.room, s.what); }
  if (n.wp.length) move(n, dt, n.v);
  if (!n.wp.length && !n.arrived) { n.arrived = true; arrived(G, id); }
}
function arrived(G, id) {
  const S = G.S, n = S.npc[id], me = S.me, r = ROOMS[n.room];
  if (id === S.goal.who && tooLate(S) && !S.flags.missed) { S.flags.missed = 1; say(G, `${S.goal.id === 'letter' ? 'Whoever Birdie is, they’ve gone ashore.' : 'Whoever has the ring, they’ve gone ashore with it.'} Get off yourself: she sails at 16:00.`, 'bad'); }
  if (!r) return;
  if (r.num && n.what === 'clean') {
    const c = S.cabins[r.num];
    if (c.slept && !(S.id?.cabin === r.num)) { evidence(G, 7, `Cabin ${r.num}: bed slept in. Nobody is booked there.`); c.slept = 0; }
    if (c.taken) { c.taken = 0; }
  }
  // Sleep in the same place for a second night and it starts to look like somewhere a person sleeps.
  if (G.P[id].crew && nightsIn(S, r.id) > 1 && S.nest[r.id] > 5 && !(me.room === r.id && me.asleep) && n.what !== 'search' && chance(S, .12 + Math.min(.4, (S.nest[r.id] - 5) * .05))) {
    evidence(G, 4 + Math.min(5, Math.round(S.nest[r.id] / 5)), NEST[r.id], `${NEST[r.id]} Two nights in one place shows. Sleep somewhere else.`); S.nest[r.id] = 0; delete S.beds[r.id]; S.hot[r.id] = S.t + 2600;
  }
  if (me.room !== r.id) return;
  const looks = { search: 1, clean: r.num ? .3 : 0, towels: .22, turn: .15 }[n.what];
  if (me.hidden && looks) {
    const q = { boat: .85, bag: .34, linen3: .5, linen2: .5, laundry: .5, stores: .45, engine: .3 }[r.id] ?? .55;
    if (chance(S, q * looks * (1 + .12 * level(S)))) { S.stats.close++; me.hidden = false; if (me.asleep) wake(G); stopBusy(G); G.scene = foundScene(G, id); }
    else if (n.what === 'search') say(G, `${nameOf(G, id)} looked in and went away again.`, 'good');
  } else if (!me.hidden && n.what === 'search') { if (n.sus < 72) { n.sus = 72; mark(G, id, 'search', 72); } }
  const own = G.P[id].cabin === r.num || G.P[id].bed === r.id;
  if (!me.hidden && own && me.asleep && n.sees !== false) { wake(G); }
  if (me.hidden && own && r.num && chance(S, .16)) { S.stats.close++; me.hidden = false; stopBusy(G); G.scene = foundScene(G, id); }
}

// ---------- you ----------
export function wake(G, text) { const me = G.S.me; me.asleep = null; me.pose = 'stand'; emit(G, 'wake', {}); if (text) say(G, text); }
// Whatever you were doing, you've stopped. If it was a meal and the waiter had been, you've had as much of it as you'd time
// for. If he's turned you away you've had nothing, and what comes back says what that cost.
export function stopBusy(G, refused) {
  const me = G.S.me, b = me.busy, a = b && ACTS[b.id];
  if (!b) return;
  me.busy = null; if (b.id === 'talked' && G.S.npc[b.arg]) G.S.npc[b.arg].hold = G.S.t;
  if (!me.asleep) me.pose = 'stand';
  emit(G, 'stopped', {});
  if (a?.ask && refused) return a.refused(G);
  const sat = b.total - b.left; if (a?.ask && b.asked) a.done(G, b.arg, b.at ?? G.S.t - sat, sat / b.total);
}
// The places you've made a bed: how many nights running, near enough, and which was the last. A night's the one you lay down
// for, noon to noon, so sleeping there in the afternoon and again at midnight is one. Leave a place alone for two and it's forgotten.
const nightOf = S => Math.floor(((S.me.asleep?.from ?? S.t) - 720) / DAY);
export const nightsIn = (S, r) => { const b = S.beds?.[r]; return b && nightOf(S) - b.last < 3 ? b.n : 0; };
// Would lying down there now be a second night of it?
export const again = (S, r) => { const n = nightsIn(S, r); return n > 1 || n === 1 && S.beds[r].last !== nightOf(S); };
function usedBed(S, r, h) {
  const n = nightsIn(S, r), last = nightOf(S); S.beds ||= {};
  if (!n || S.beds[r].last !== last) S.beds[r] = { n: n + 1, last };
  S.nest[r] = (n ? S.nest[r] || 0 : 0) + h;
}
// Where you get dirty just by being there.
export const GRIMY = ['engine', 'boat', 'bag'];
// What an hour on your feet takes off the Food bar.
export const HUNGER = 4.1;
function needs(G, dt) {
  const S = G.S, me = S.me, h = dt / 60;
  if (me.asleep) {
    if (NEST[me.room]) usedBed(S, me.room, h);
    me.rest = Math.min(100, me.rest + me.asleep.q * h); me.food = Math.max(0, me.food - 1.5 * h); me.neat = Math.max(0, me.neat - me.asleep.dirt * h);
    if (S.t >= me.asleep.call) wake(G, itsTime(me.asleep.call, callFor(me.asleep.call)));
    else if (S.t >= me.asleep.until || (me.rest >= 100 && !me.asleep.lie)) wake(G, me.rest > 85 ? 'You wake up properly rested.' : 'You wake up.');
    else if (me.food < 6) wake(G, 'You wake up hungry.');
  } else {
    me.rest = Math.max(0, me.rest - 4.6 * h * (S.chase ? 4 : 1)); me.food = Math.max(me.busy?.asked ? Math.min(me.food, .1) : 0, me.food - HUNGER * h);      // nobody starves with their dinner in front of them
    const was = me.neat, grimy = GRIMY.includes(me.room); me.neat = Math.max(0, was - 1.7 * h * (grimy ? 3 : 1));
    if (grimy && was >= 45 && me.neat < 45 && !S.flags.grimy) { S.flags.grimy = 1; say(G, 'It’s grimy in here. You get scruffy three times as fast.'); }
    if (me[S.flags.fell] > 60) delete S.flags.fell;      // you're over it
    if (me.food <= 0 || me.rest <= 0) {
      stopBusy(G); halt(me); me.goal = null;
      G.scene = collapseScene(G, me.food <= 0 ? 'food' : 'rest');
    }
  }
}
function busyStep(G, dt) {
  const me = G.S.me, b = me.busy;
  if (!b) return;
  b.left -= dt;
  // The waiter, once, a few minutes into a meal. You're still sitting down while he asks, and if he believes you, you eat.
  if (!b.asked && ACTS[b.id]?.ask && b.total - b.left >= 3) { b.asked = 1; G.scene = ACTS[b.id].ask(G); if (G.scene) return; }
  if (b.left > 0) return;
  me.busy = null; me.pose = 'stand';
  ACTS[b.id]?.done(G, b.arg, b.at ?? G.S.t - b.total);
}

const NEST = {
  boat: 'Lifeboat 4: canvas warm, one pillow, crumbs. Lifeboats aren’t issued with pillows.', bag: 'Baggage Hold: a fur coat folded into the shape of a bed.',
  linen3: 'A Deck linen: forty towels with a person-shaped dent in them.', linen2: 'B Deck linen: towels slept on. Keith says it wasn’t Keith.',
  stores: 'Stores: a rice sack with a hollow in it, and an olive stone.', engine: 'Engine Room: somebody’s been asleep behind the boiler. Anders says he didn’t see. Anders sees everything.', laundry: 'Laundry: a cart of sheets, slept in, and then folded. Badly.',
};
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'A dozen'], many = n => WORDS[n] || 'More than a dozen';

// What a few people say about your cabin when they compare: the numbers you gave them, if you gave them any.
function theySay(told) {
  const nums = told.filter(t => t > 0), n = nums.length, rest = told.length - n, kinds = new Set(nums).size;
  if (!n) return 'None of them knows which cabin.';
  if (kinds === 1) return rest ? `${many(n)} of them ${n > 1 ? 'say' : 'says'} cabin ${nums[0]}. The ${rest > 1 ? 'rest' : 'other'} couldn’t say.` : `They ${n > 2 ? 'all' : 'both'} say cabin ${nums[0]}.`;
  return kinds === told.length ? 'No two of them agree on the cabin.' : 'They don’t agree on the cabin.';
}

// Whoever never boarded is on their way after all. You're told if you're using their name, or if you know it.
function joining(G, when) {
  const S = G.S, { n } = S.noshow; if (!S.id && !S.flags.noshow) return;
  S.flags.wire ||= S.t; say(G, S.id ? `A telegram for the front desk: ${n} is joining ${when(S)}. Your card is no good after that.` : `${n} is joining the ship ${when(S)}, so don’t use that name.`, S.id ? 'warn' : '');
}
// Where they come aboard, and when, for a line that isn't in the ship's own words.
export const comesAboard = S => { const J = S.noshow.joins, d = J - Math.floor(S.t / DAY); return `at ${S.days[J].port} ${d < 1 ? 'today' : d < 2 ? 'tomorrow' : `on day ${J + 1}`}`; };

// ---------- the ship's clock ----------
const DUE = {
  'cast off': G => { emit(G, 'horn', {}); say(G, `The ${'Second Wind'} casts off. Nobody ashore waves at you.`); },
  drill: G => { emit(G, 'bells', {}); say(G, 'Lifeboat drill. Every passenger is out on deck until 17:45. The crew are still about below.', 'good'); },
  drillover: G => say(G, 'The drill is over. People are going down to change for dinner.'),
  newday: G => {
    const S = G.S, D = Math.floor(S.t / DAY), day = S.days[D];
    planDay(G, D);
    const quiet = !(S.lastEv > S.t - 1100);
    S.count = Math.max(0, S.count - (quiet ? 9 : 4));
    S.used = {}; S.table = null;
    // Overnight everybody forgets one of the times they've asked who you are. Once that's all of them, they'll take your old answers again.
    for (const id in S.npc) { const n = S.npc[id]; n.used = []; n.worked = 0; n.seen = n.seen.map(x => x * .5); if (n.challenged && !--n.challenged) n.usedLine = {}; }
    emit(G, 'newday', { D });
  },
  audit: G => {
    const S = G.S; S.audit = true; gossip(G);
    // What the purser hears at the end of the day about somebody nobody can quite place.
    const seen = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid && S.npc[id].seenToday > 12 && S.npc[id].warm < 30 && !S.npc[id].ally);
    if (!S.id && seen.length > 1) evidence(G, Math.min(12, Math.round(seen.length * .8)), `${many(seen.length)} passengers mention someone they keep seeing about. ${theySay(seen.map(id => S.npc[id].told))}`);
    for (const id in S.npc) S.npc[id].seenToday = 0;
  },
  trays: G => { const S = G.S; for (const c of CABINS) if (S.cabins[c.num].party && chance(S, .42)) S.trays[c.num] = hour(S) < 12 ? pick(S, ['Two cold pancakes and a grape', 'Toast, with one bite gone', 'A boiled egg, untouched', 'Half a croissant and jam']) : pick(S, ['Half a club sandwich', 'Chips under a silver lid', 'Most of a cheeseboard', 'A bread roll and a pat of butter']); },
  notrays: G => { G.S.trays = {}; },
  // On the last morning it wakes you. Going back to sleep, and missing the port, is up to you.
  dock: G => { const S = G.S, d = today(S); emit(G, 'horn', {}); if (d.last && S.me.asleep) wake(G, `The horn. You’re tied up at ${d.port}, and the gangway opens at half past eight.`); else say(G, d.last ? `Tied up at ${d.port}, the last port. People start going ashore at half past eight.` : `Tied up at ${d.port}. Most people will be ashore until four.`, 'good'); if (S.noshow.joins === Math.floor(S.t / DAY)) joining(G, () => 'here this afternoon'); },
  sail: G => { emit(G, 'horn', {}); say(G, 'All aboard. The gangway’s up.'); },
  dark: G => { G.S.dark = G.S.t + 25; emit(G, 'dark', {}); say(G, 'The lights go out, all over the ship. Nobody can see a thing.', 'good'); },
  light: G => say(G, 'The lights come back on. The engine room is very sorry.'),
  telegram: G => { G.S.flags.telegram = 1; joining(G, S => `at ${S.days[S.noshow.joins].port} tomorrow afternoon`); },
  joins: G => {
    const S = G.S; S.flags.joined = 1;
    if (S.id) {
      const since = S.id.since; S.id = null; S.me.bag = S.me.bag.filter(b => b.k !== 'idcard');
      evidence(G, 24, `${S.noshow.n} came aboard at ${today(S).port}. ${S.noshow.n} was already aboard.`);
      G.scene = telegramScene(G, since);
    } else say(G, `${S.noshow.n} has come aboard. Cabin ${S.noshow.cabin} is taken now.`);
    S.vacant = S.vacant.filter(n => n !== S.noshow.cabin); S.cabins[S.noshow.cabin].party = [];
  },
  muster: G => {
    const S = G.S, m = S.muster, c = S.chase; emit(G, 'bells', {});
    say(G, 'Full muster. Everyone on deck. Stay out of the way of the search until it’s over.', 'bad');
    if (c) { S.chase = null; say(G, `The bells stop ${G.P[c].p === 'he' ? 'him' : 'her'}. Even whoever’s chasing you is wanted on deck.`, 'good'); }
    // In port the bosun stays on the gangway, or anybody could walk off it, and Keith goes through his share of the rooms.
    const port = S.days[Math.floor(S.t / DAY)].port, searchers = ['dragan', 'tomasz', 'santos', port ? 'keith' : 'gil'];
    const rooms = shuffle(S, ['boat', 'linen3', 'linen2', 'bag', 'laundry', 'stores', 'engine', 'theatre', 'library', 'wardrobe', 'lido', 'galley', 'casino', ...CABINS.map(c => c.id)]);
    for (const id in S.npc) {
      const n = S.npc[id]; if (n.mode || n.room === 'ashore') { n.mode = null; }
      const later = n.plan.filter(s => s.t > S.t && s.t <= m.to).pop() || n.plan[0], after = n.plan.filter(s => s.t > m.to);
      const k = searchers.indexOf(id), mine = [];
      if (port && id === 'gil') mine.push({ t: S.t, room: 'lobby', what: 'gate' });
      else if (k >= 0) rooms.forEach((r, i) => { if (i % 4 === k) mine.push({ t: S.t + 2 + Math.floor(i / 4) * 9.5, room: r, what: 'search' }); });
      else if (['captain', 'pell', 'adeyemi', 'vane'].includes(id) && n.room === 'bridge') mine.push({ t: S.t, room: 'bridge', what: 'work' });
      else if (['dee', 'magnus', 'anders'].includes(id) && n.room === 'control') mine.push({ t: S.t, room: 'control', what: 'work' });
      else mine.push({ t: S.t, room: id === 'finch' ? 'lobby' : G.P[id].crew ? pick(S, ['theatre', 'lobby']) : pick(S, ['prom', 'sun', 'lobby', 'lobby']), what: 'muster' });
      n.plan = [...mine, { ...later, t: m.to }, ...after]; n.go = true;
    }
  },
  musterlook: G => { const S = G.S, r = S.me.room; if (['prom', 'sun', 'lobby'].includes(r) && !S.me.hidden && !S.id) { const f = S.npc.finch; Object.assign(f, { room: r, d: ROOMS[r].d, x: S.me.x - 14, lane: .5, wp: [], go: true }); halt(S.me); S.me.goal = null; stopBusy(G); G.scene = challenge(G, 'finch', 'muster'); } },
  musterover: G => { const S = G.S; S.muster = null; S.count = 58; S.ledger.push({ t: S.t, n: -42, text: 'Full muster. Counted 54. It should have been 55. Counted again. 54.' }); emit(G, 'count', { n: -42 }); say(G, 'The muster’s over. They counted 54, twice, and Mr. Finch is not satisfied.', 'good'); },
  // The evening before the last port. It's the real deadline for the letter and the ring, long before she sails.
  packing: G => { const { goal } = G.S; if (goal.clues && !goal.done) say(G, `Everyone packs tonight. ${goal.id === 'letter' ? 'Whoever Birdie is, they go' : 'Whoever has the ring goes'} ashore from half past eight tomorrow.`, 'warn'); },
  turnaround: G => { const S = G.S; if (!S.over) end(G, 'again'); },
};
// At night people who know each other compare notes. Two different cabins for the same face is a problem.
function gossip(G) {
  const S = G.S, told = Object.keys(S.npc).filter(id => typeof S.npc[id].told === 'number' && !G.P[id].crew);
  const mism = [];
  for (let i = 0; i < told.length; i++) for (let j = i + 1; j < told.length; j++) {
    const a = S.npc[told[i]], b = S.npc[told[j]];
    if (a.told === b.told || a.ally || b.ally || a.compared === told[j]) continue;
    const close = G.P[told[i]].party === G.P[told[j]].party;
    if (chance(S, close ? .9 : .16)) { a.sus = Math.min(100, a.sus + 32); b.sus = Math.min(100, b.sus + 32); a.compared = told[j]; mark(G, told[i], 'notes', 32); mark(G, told[j], 'notes', 32); mism.push([told[i], told[j]]); }
  }
  if (mism.length) { const [a, b] = mism[0]; S.auditNote = `${nameOf(G, a)} and ${lower(nameOf(G, b))} compared notes at dinner. You told one of them cabin ${S.npc[a].told} and the other ${S.npc[b].told}.`; }
}
export function end(G, kind, extra = {}) { G.S.over = { kind, t: G.S.t, ...extra }; G.scene = null; emit(G, 'over', { kind }); }

function catStep(G, dt) {
  const S = G.S, c = S.cat;
  if (S.t > c.next) { c.next = S.t + between(S, 25, 90); const r = ROOMS[pick(S, ['galley', 'lido', 'stores', 'library', 'engine', 'obs', 'linen3', 'prom', 'mess', 'c306', 'sun', 'theatre'])]; const x = between(S, r.x0 + 14, r.x1 - 14); c.wp = [...route(c, r, { x }, 1), ['in', r.id], ['lane', .7], ['x', x]]; }
  move(c, dt, c.v);
}

// Who's after you, if anybody still is. Whatever took their mind off it (the bells, the Sick Bay), it's over.
function chased(S) { if (S.npc[S.chase]?.mode !== 'chase') S.chase = Object.keys(S.npc).find(id => S.npc[id].mode === 'chase') || null; }
// A borrowed sofa is yours until nine, asleep or not.
function sofaOver(G) { const S = G.S, m = S.me, on = m.room && ROOMS[m.room].num === S.sofa.cabin && S.id?.cabin !== S.sofa.cabin; S.sofa = null; if (on) { stopBusy(G); if (m.asleep) wake(G); say(G, 'It’s nine. They’ll want their sofa back.', 'warn'); } }

function step(G, dt) {
  const S = G.S;
  S.t += dt;
  while (S.q.length && S.q[0].t <= S.t) { const e = S.q.shift(); DUE[e.id]?.(G); if (S.over) return; }
  if (S.sofa && S.sofa.until <= S.t) sofaOver(G);
  chased(S);
  needs(G, dt); if (G.scene || S.over) return;
  busyStep(G, dt); if (G.scene || S.over) return;
  moveMe(G, dt);
  perceive(G, dt);
  for (const id in S.npc) { think(G, id, dt); if (G.scene || S.over) return; }
  catStep(G, dt);
  if (S.dark && S.dark < S.t) S.dark = 0;
  if (S.wanted && S.t >= S.wanted.until) { say(G, `The crew have stopped looking for someone in ${OUTFITS[S.wanted.out].a}.`, 'good'); S.wanted = null; }
}
// Runs the ship for some minutes, stopping when somebody speaks to you.
export function tick(G, mins) {
  while (mins > 1e-6 && !G.scene && !G.S.over) { const dt = Math.min(.25, mins); step(G, dt); mins -= dt; }
}
export { goalDone };
