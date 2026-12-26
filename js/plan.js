// Who is where, when. Each morning at four everyone gets a plan for the day: a list of { t, room, what }.
import { chance, between, int, pick, shuffle } from './rng.js';
import { CABINS, cabinId } from './ship.js';

export const DAY = 1440;
export const START_H = 4;                       // the ship's day turns over at 4 a.m.
export const HORN = 465;                        // minutes into a day in port when she ties up and sounds it

// The crew's hours. 'bed' is asleep in their own bunk, 'own' is awake in it.
const CREW_DAY = {
  captain: '4 bed;7 ward;8 bridge;12 ward;13 own;14 lido;14.7 lobby;15.4 own;19 dining;21 bridge;22 ward;23 bed',
  vane: '4 bed;8 ward;9 prom;10 lobby;11 ward;12 bridge;17 spa;18 own;19 dining;20.8 casino;22.7 bed',
  adeyemi: '4 ward;5 bed;13 mess;14 library;15.7 prom;17 ward;18 own;19.9 bridge',
  pell: '3.9 bridge;5 bridge!doze;6 bridge;8 ward;9 radio;10 bed;14 mess;15 ward;16 bridge;20.1 mess;21 bed',
  finch: '4 bed;7 mess;7.7 office;8.2 lobby!desk;13 mess;13.7 office;14.6 lobby!desk;18 mess;19 ward;20 prom;21.3 office;23.4 bed',
  bea: '4 bed;9 mess;10 prom;11 radio;12.8 lobby!desk;14.7 mess;15.5 own;17.9 lobby!desk;22 mess;23 obs;24.4 bed',
  dragan: '4 bed;6.5 mess;7.2 security;8.2 PATROL;12.5 mess;13.3 security;15 PATROL;18 mess;18.7 security;19.6 PATROL;22 security;23 bed',
  tomasz: '4 PATROL;6 mess;6.8 bed;14.5 mess;15.5 gym;17 own;21 security;22 PATROL;26 galley;26.4 PATROL',
  santos: '4 bed;6.6 lido!serve;9.6 lobby;10.4 galley;12 lido!serve;14 office;15 mess;15.8 lido!serve;17.2 dining!serve;21.4 obs;22.6 bed',
  joon: '4 bed;6.5 mess;7.5 laundry;9 CLEAN;13 mess;14 laundry;15 own;18 mess;18.7 TURN;21 mess;23 bed',
  marisol: '4 bed;6.4 mess;7.4 laundry;9 CLEAN;13.1 mess;14.1 laundry;15 own;18 mess;18.7 TURN;21 mess;22.8 bed',
  keith: '4 bed;6.8 mess;7.8 laundry;9.1 CLEAN;13 mess;14.3 stores;15 own;18.1 mess;18.8 TURN;21.1 mess;23.5 bed',
  roux: '4 bed;5.7 stores;6.2 galley;13.5 mess;14.3 own;16 stores;16.4 galley;21.7 mess;22.6 bed',
  sal: '4 bed;5 galley;13 mess;14 prom;15 bed;17 galley;22 mess;23 bed',
  winston: '4 bed;10 mess;11 obs;12 obs!serve;14 mess;15 own;16 obs!serve;25 bed',
  ivo: '4 bed;6.6 lido!serve;10.1 mess;11 own;11.6 lido!serve;14.6 bed;16.6 mess;17.4 dining!serve;21.6 lido!serve;23.6 mess;24.2 bed',
  magnus: '4 bed;6 control;12 mess;12.8 engine;15 control;18 mess;19 ward;21 bed',
  dee: '4 bed;9 mess;10 gym;11 own;13.4 mess;14 engine;18 control;20 engine;22 mess;23 bed',
  anders: '4 engine;6 mess;7 bed;15 mess;16 prom;17 own;21.6 engine;27 mess;27.5 engine',
  weiss: '4 bed;8 mess;9 medical;12.5 ward;13.6 library;15 medical;18 ward;19 dining;21 obs;22.6 bed',
  skip: '4 bed;8.5 mess;9.4 sun;10.8 obs;12.2 lido;13.2 mess;14.5 theatre;16.4 pool;17.4 own;19 dining;20.6 wardrobe;21 theatre!stage;22.1 obs;23.6 bed',
  coral: '4 bed;11 mess;12 prom;14 theatre!stage;16 own;18 mess;19 own;20.5 wardrobe;21 theatre!stage;22 wardrobe;22.5 obs!piano;24.6 bed',
  odette: '4 bed;6.4 mess;7 laundry;12 mess;12.7 laundry;16.5 own;18 mess;19 prom;20 bed',
  gil: '4 bed;7 mess;7.7 prom;9 bag;11 prom;12 mess;13 bag;15 engine;18 mess;19 obs;21 bed',
};
const BEAT = { cabin1: ['joon', 301, 307], cabin2: ['marisol', 308, 314] };
export const stewardOf = num => num >= 301 && num <= 307 ? 'joon' : num >= 308 && num <= 314 ? 'marisol' : 'keith';
const cabinsOf = id => CABINS.filter(c => stewardOf(c.num) === id).map(c => c.num);

const DAY_ROUND = ['lido', 'pool', 'sun', 'prom', 'library', 'casino', 'shop', 'lobby', 'theatre', 'obs', 'gym', 'dining', 'c3', 'c2'];
const NIGHT_ROUND = ['prom', 'lobby', 'galley', 'library', 'theatre', 'c3', 'c2', 'mess', 'stores', 'laundry', 'bag', 'pool', 'lido', 'casino', 'obs', 'boat'];

export const isVacant = (G, num) => !G.S.cabins[num]?.party;
export const show = day => day.show;

export function crewPlan(G, id, D) {
  const S = G.S, day = S.days[D], base = D * DAY, bed = G.P[id].bed, out = [];
  let src = CREW_DAY[id];
  const docked = day.port && !day.last;
  if (day.port && id === 'gil') src = '4 bed;6.5 mess;7.2 lobby!gate;17.6 mess;19 obs;21 bed';      // it's twenty minutes' walk, and she ties up at quarter to eight
  if (day.port && id === 'dragan') src = '4 bed;6.5 mess;7.2 security;7.7 lobby!gate2;10.6 security;12.5 mess;13.3 PATROL;15.6 lobby!gate2;17.6 mess;19.6 PATROL;22 security;23 bed';
  if (day.last && id === 'gil') src = '4 bed;5.5 mess;6 bag;8.2 lobby!gate;11.6 mess;12.6 lobby!gate;16 mess';
  const add = (h, room, what) => out.push({ t: base + h * 60, room, what });
  const items = src.split(';').map(s => { const [h, r] = s.split(' '); return [+h, ...r.split('!')]; });
  items.forEach(([h, r, w], i) => {
    const end = items[i + 1]?.[0] ?? 28;
    const jit = h === START_H ? 0 : between(S, -.06, .1);
    h += jit;
    if (r === 'bed') add(h, bed, 'asleep');
    else if (r === 'own') add(h, bed, 'off');
    else if (r === 'PATROL') {
      const night = h > 21 || h < 8;
      let stops = shuffle(S, night ? NIGHT_ROUND : DAY_ROUND), i2 = 0;
      // Once the numbers are badly out they look in the places a person could sleep.
      const hot = Object.keys(S.hot || {}).filter(k => S.hot[k] > base + h * 60);
      const hides = S.count >= 50 ? shuffle(S, ['boat', 'linen3', 'linen2', 'bag', 'laundry', 'stores', ...S.vacant.map(cabinId)]).sort((a, b) => hot.includes(a) - hot.includes(b)) : hot;
      for (let t = h; t < end - .12; t += between(S, .16, .3)) {
        if (hides.length && chance(S, S.count >= 75 ? .6 : .35)) { add(t, hides.pop(), 'search'); continue; }
        const stop = stops[i2++ % stops.length];
        if (stop === 'c3') add(t, 'pass3', 'round'); else if (stop === 'c2') add(t, 'pass2', 'round'); else add(t, stop, 'round');
      }
    } else if (r === 'CLEAN' || r === 'TURN') {
      const rooms = cabinsOf(id).filter(n => {
        if (S.cabins[n].leak) return false;
        if (isVacant(G, n) && S.id?.cabin !== n) return r === 'CLEAN' && D % 2 === 1;   // empty cabins get a look every other morning
        return true;
      });
      const each = (end - h - .1) / Math.max(1, rooms.length + 1);
      add(h, id === 'keith' ? 'linen2' : 'linen3', 'towels');
      rooms.forEach((n, k) => add(h + .15 + k * each, cabinId(n), r === 'CLEAN' ? 'clean' : 'turn'));
    } else add(h, r, w || 'work');
  });
  // Every other morning the bosun looks in the lifeboat, at half past eight. He's coming from the gangway, so he sets out at ten
  // past. In port Ms. Dragan's on it by then, and he goes back when he's done, so there's somebody checking cards until she sails.
  if (id === 'gil' && day.boats) { add(8.2, 'boat', 'search'); add(8.75, ...(docked ? ['lobby', 'gate'] : ['prom', 'work'])); }
  if (day.drill && ['santos', 'joon', 'marisol', 'keith', 'dee', 'magnus', 'sal', 'odette', 'gil', 'vane'].includes(id)) { cut(out, base + 630, base + 665); add(10.5, chance(S, .5) ? 'prom' : 'sun', 'drill'); add(11.05, afterDrill(id, bed), 'work'); }
  if (day.last) {
    // Turnaround: from one o'clock they go through the whole ship.
    if (['joon', 'marisol', 'keith'].includes(id)) { cut(out, base + 540, base + 1000); cabinsOf(id).forEach((n, k) => add(9.2 + k * .42, cabinId(n), 'clean')); }
    if (['dragan', 'tomasz', 'santos'].includes(id)) {
      cut(out, base + 770, base + 990);
      const all = shuffle(S, ['boat', 'linen3', 'linen2', 'bag', 'laundry', 'stores', 'engine', 'theatre', 'library', 'medical', 'wardrobe', ...S.vacant.map(cabinId)]);
      all.forEach((r, k) => { if (k % 3 === ['dragan', 'tomasz', 'santos'].indexOf(id)) add(13 + Math.floor(k / 3) * .4, r, 'search'); });
    }
  }
  if (docked && ['skip', 'coral', 'weiss', 'winston'].includes(id)) { cut(out, base + 600, base + 960); add(10, 'ashore', 'ashore'); add(16, bed, 'off'); }
  return out.sort((a, b) => a.t - b.t);
}
const afterDrill = (id, bed) => ({ santos: 'galley', dee: bed, magnus: 'control', sal: 'galley', odette: 'laundry', gil: 'prom', vane: 'ward', joon: 'linen3', marisol: 'linen3', keith: 'linen2' }[id]);
function cut(out, a, b) { for (let i = out.length - 1; i >= 0; i--) if (out[i].t >= a && out[i].t < b) out.splice(i, 1); }

// A passenger's day: up, breakfast, somewhere they like, whatever's on, lunch, somewhere else, change, dinner, a show, bed.
export function partyPlan(G, party, D) {
  const S = G.S, day = S.days[D], base = D * DAY, home = cabinId(party.cabin), plans = {};
  const idle = day.rough ? ['library', 'obs', 'casino', 'theatre', 'spa', home, home] : ['pool', 'sun', 'prom', 'library', 'gym', 'spa', 'shop', 'casino', 'obs', 'lido'];
  const outside = ['pool', 'sun', 'prom'];
  const lead = {};
  const early = party.ids.some(id => G.P[id].early);
  const wake = early ? 5.4 : between(S, 6.7, 8.8);
  const seating = between(S, 18.9, 19.4), together = party.ids.some(id => G.P[id].kid) ? .85 : .68;
  const goesAshore = day.port && (day.last || chance(S, .78));
  party.ids.forEach((id, k) => {
    const p = G.P[id], out = [];
    const add = (h, room, what) => { if (what !== 'asleep' && day.rough && outside.includes(room)) room = pick(S, idle); out.push({ t: base + h * 60, room, what }); };
    const shared = (key, make) => { if (k === 0 || lead[key] === undefined) lead[key] = make(); return k === 0 || chance(S, together) ? lead[key] : make(); };
    const place = () => chance(S, .5) ? p.haunt : pick(S, idle);
    const what = r => ({ library: 'reading', pool: 'swim', theatre: 'sitting', casino: 'playing', shop: 'looking' }[r] || 'about');
    const at = (key, h) => { const r = shared(key, place); add(h, r, what(r)); };
    if (D === 0) {                                              // sailing day starts at four in the afternoon
      add(15.5, k % 2 ? 'sun' : pick(S, ['prom', 'sun', home, 'pool']), 'about');
      add(16.9, k % 2 ? 'prom' : pick(S, ['prom', 'sun']), 'muster');
      add(17.75, home, 'off');
    } else {
      const up = wake + between(S, 0, .3);
      if (early) add(up, 'prom', 'about');
      add(Math.max(7, up + .3), 'lido', 'eat');
      if (day.last) {
        add(up + .9, home, 'off');
        add(Math.max(up + .9, between(S, 8.6, 10.6)), 'ashore', 'ashore');      // never before they've had breakfast, or a search that morning would bring them back for it
        plans[id] = out; return;
      }
      if (goesAshore) {
        const off = shared('off', () => between(S, 9.1, 10.2)), back = shared('back', () => between(S, 14.8, 16.4));
        add(off, 'ashore', 'ashore'); add(back, home, 'off'); add(back + .7, place(), 'about');
      } else {
        at('m1', between(S, 9, 9.7));
        const ev = day.events.filter(e => e.h > 9.5 && e.h < 12);
        if (ev.length && chance(S, .4)) { const e = pick(S, ev); add(e.h, e.room, 'event'); } else at('m2', between(S, 10.6, 11.2));
        add(shared('lunch', () => between(S, 12, 13.1)), 'lido', 'eat');
        const ev2 = day.events.filter(e => e.h > 13.5 && e.h < 17);
        at('a1', between(S, 13.4, 14));
        if (ev2.length && chance(S, .45)) { const e = pick(S, ev2); add(e.h, e.room, 'event'); } else at('a2', between(S, 15, 15.6));
        if (chance(S, .35)) add(16.3, 'lido', 'eat');
      }
      add(shared('change', () => between(S, 17.2, 18)), home, 'off');
    }
    if (day.formal) add(18.3, chance(S, .7) ? 'lobby' : 'obs', 'event');
    const eats = day.rough ? chance(S, .5) : chance(S, .92);
    if (eats) add(seating, 'dining', 'dine'); else add(seating, home, 'off');
    if (p.kid) { add(20.6, home, 'off'); add(21.2, home, 'asleep'); }
    else {
      const late = shared('late', () => chance(S, .6));
      add(20.8, late ? 'theatre' : chance(S, .5) ? 'casino' : p.haunt === 'pool' || p.haunt === 'gym' || p.haunt === 'spa' ? 'obs' : p.haunt, late ? 'show' : 'about');
      if (late && chance(S, .55)) add(22.1, chance(S, .6) ? 'obs' : 'casino', 'about');
      add(late ? between(S, 22.8, 24.3) : between(S, 22, 23), home, 'asleep');
      if (p.owl) { add(25.4, pick(S, ['prom', 'library']), 'about'); add(26.6, home, 'asleep'); }
    }
    plans[id] = out.sort((a, b) => a.t - b.t);
  });
  return plans;
}

const SHOWS = ['Skip Delaney’s Songs You Know', 'Coral Vance Sings the Weather', 'An Evening of Mild Hypnosis', 'The Great Tombola', 'Magic, Within Reason', 'Coral Vance Remembers Brass', 'Staff Talent, Probably'];
const MORNING = [['Quoits', 'sun', 10], ['Napkin folding', 'lido', 10.5], ['Deck walk, led by Skip', 'prom', 9.7], ['Stretching for the reluctant', 'gym', 10], ['Trivia quiz', 'obs', 11]];
const AFTERNOON = [['Bingo', 'theatre', 14.5], ['Tea dance', 'obs', 15.5], ['Watercolours of the sea', 'sun', 14.5], ['Whist drive', 'casino', 15], ['Talk: Knots and Why', 'library', 14.5]];

// The whole voyage, day by day, settled before it starts.
export function calendar(S, nights, ports, home) {
  const days = [], last = nights;
  const stops = nights <= 2 ? [1] : nights <= 4 ? [2] : [2, 4, 6];
  const names = shuffle(S, ports), shows = shuffle(S, SHOWS), sea = [];
  for (let D = 0; D <= last; D++) {
    const port = D === last ? home : stops.includes(D) ? names.pop() : null;
    const d = { port, last: D === last, show: D === last ? null : shows[D % shows.length], events: [], boats: D > 0 && D < last && D % 2 === 0 };
    if (D > 0 && !port) { d.events = [...shuffle(S, MORNING).slice(0, 2), ...shuffle(S, AFTERNOON).slice(0, 2)].map(([n, room, h]) => ({ n, room, h })).sort((a, b) => a.h - b.h); sea.push(D); }
    days.push(d);
  }
  if (nights > 2) {
    days[last - 1].formal = true;
    const quiet = sea.filter(D => !days[D].formal);
    if (quiet.length) { const D = pick(S, quiet); if (chance(S, .6)) { days[D].rough = true; days[D].events = days[D].events.filter(e => !['sun', 'pool', 'prom'].includes(e.room)); } }
    const others = sea.filter(D => !days[D].rough);
    if (others.length) { const D = pick(S, others); days[D].drill = true; }
  }
  const dark = int(S, nights > 2 ? 1 : 0, last - 1);
  days[dark].blackout = between(S, 20.2, 23.2);
  return days;
}
