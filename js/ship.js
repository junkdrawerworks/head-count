// The ship: decks, rooms, places to sit, stairs, and how to walk from one room to another.
// Lengths are in world pixels. The stern is on the left, the bow on the right, deck 0 at the bottom.
export const H = 72;                               // from one floor to the next
export const floorY = d => 640 - d * H;
export const WATER = 512;                          // the waterline
export const SHIP = 'Second Wind';

export const DECK_NAMES = ['Engine Deck', 'Crew Deck', 'B Deck', 'A Deck', 'Main Deck', 'Promenade Deck', 'Lido Deck', 'Sun Deck'];
// How far each deck reaches, stern to bow.
export const DECKS = [[118, 1500], [96, 1545], [84, 1575], [78, 1512], [92, 1470], [130, 1395], [230, 1340], [492, 1300]];

export const STAIRS = [
  { id: 'aft', x: 460, lo: 2, hi: 6, name: 'aft stairs' },
  { id: 'mid', x: 820, lo: 2, hi: 7, name: 'main stairs' },
  { id: 'crew', x: 1135, lo: 0, hi: 7, name: 'crew stairs', crew: true },
];

// zone says who belongs there: 'pax' (anyone with a ticket), 'cabin', or a crew department's own ground.
// open: people inside can see the passage in front, and be seen from it. sign: where its name goes, if not in the middle.
const R = (id, name, d, x0, x1, zone, o = {}) => ({ id, name, d, x0, x1, zone, cx: (x0 + x1) / 2, ...o });
const seats = (l, pose, ...xs) => xs.map(x => ({ x, l, pose }));

const list = [
  R('sun', 'Sun Deck', 7, 500, 795, 'pax', { open: 1, out: 1, sign: 716, spots: [...seats(.8, 'lie', 536, 582, 628), ...seats(.6, 'stand', 676, 708, 742, 772)] }),
  R('capt', 'Captain’s Cabin', 7, 850, 982, 'bridge', { lock: 'keys', spots: [...seats(1, 'lie', 950), ...seats(.7, 'sit', 888), ...seats(.6, 'stand', 915)] }),
  R('ward', 'Wardroom', 7, 990, 1110, 'bridge', { spots: [...seats(.8, 'sit', 1012, 1040, 1072), ...seats(.6, 'stand', 1096)] }),
  R('bridge', 'Bridge', 7, 1160, 1292, 'bridge', { spots: seats(.8, 'stand', 1262, 1226, 1192, 1176) }),

  R('pool', 'Pool', 6, 240, 432, 'pax', { open: 1, out: 1, sign: 370, spots: [...seats(.8, 'lie', 262, 302), ...seats(1, 'swim', 346, 372, 396), ...seats(.5, 'stand', 324, 420)] }),
  R('lido', 'Lido Buffet', 6, 490, 790, 'pax', { open: 1, sign: 716, spots: [...seats(.5, 'stand', 520, 548, 576), ...seats(1, 'sit', 616, 642, 676, 702, 736, 762), ...seats(.6, 'sit', 628, 654, 688, 714, 748, 774)], staff: seats(1, 'stand', 534, 562) }),
  R('spa', 'Spa', 6, 850, 972, 'pax', { spots: [...seats(1, 'sit', 872, 888), ...seats(.6, 'stand', 916, 936)] }),
  R('gym', 'Gym', 6, 980, 1110, 'pax', { spots: [...seats(.9, 'ride', 1002), ...seats(.9, 'run', 1044), ...seats(.6, 'stand', 1080, 1098)] }),
  R('obs', 'Lookout Lounge', 6, 1160, 1332, 'pax', { spots: [...seats(.6, 'sit', 1182, 1202, 1222), ...seats(.8, 'sit', 1296, 1318), ...seats(.5, 'stand', 1240, 1280, 1308)], staff: seats(1, 'stand', 1198), piano: { x: 1258, l: .9, pose: 'sit' } }),

  R('boat', 'Lifeboat 4', 5, 142, 256, 'pax', { hide: 'Under the cover', out: 1, spots: seats(1, 'lie', 200) }),
  R('prom', 'Promenade', 5, 264, 432, 'pax', { open: 1, out: 1, spots: seats(.7, 'stand', 280, 302, 324, 346, 368, 390, 412, 426) }),
  R('wardrobe', 'Backstage', 5, 490, 568, 'crew', { spots: seats(.7, 'stand', 530, 550) }),
  R('theatre', 'Theatre', 5, 575, 790, 'pax', { spots: [...seats(1, 'sit', 672, 688, 704, 720, 736, 752, 768), ...seats(.6, 'sit', 680, 696, 712, 728, 744, 760, 776)], staff: seats(.8, 'stand', 604, 628) }),
  R('casino', 'Casino', 5, 850, 982, 'pax', { open: 1, spots: [...seats(.6, 'sit', 872, 892, 912), ...seats(.8, 'stand', 946, 966)] }),
  R('shop', 'Gift Shop', 5, 990, 1110, 'pax', { open: 1, spots: seats(.6, 'stand', 1030, 1056, 1084) }),
  R('library', 'Library', 5, 1160, 1386, 'pax', { spots: [...seats(.8, 'sit', 1184, 1226, 1272, 1298), ...seats(.7, 'stand', 1334, 1362)] }),

  R('dining', 'Dining Room', 4, 108, 432, 'pax', { spots: [...seats(1, 'sit', 128, 154, 180, 206, 232, 258, 284, 310, 336, 362, 388, 414), ...seats(.55, 'sit', 140, 166, 192, 218, 244, 270, 296, 322, 348, 374, 400)], staff: seats(.4, 'stand', 424, 226) }),
  R('galley', 'Galley', 4, 490, 640, 'galley', { spots: seats(.7, 'stand', 520, 560, 604) }),
  R('medical', 'Sick Bay', 4, 648, 790, 'pax', { spots: [...seats(.8, 'sit', 762), ...seats(1, 'lie', 676, 716)] }),
  R('lobby', 'Lobby', 4, 850, 998, 'pax', { open: 1, sign: 900, spots: seats(.6, 'stand', 926, 944, 962), staff: seats(1, 'stand', 880, 898), gate: { x: 993, l: .7, pose: 'stand' } }),
  R('office', 'Purser’s Office', 4, 1006, 1110, 'office', { lock: 'keys', spots: [...seats(.8, 'sit', 1046), ...seats(.6, 'stand', 1080)] }),

  R('security', 'Security', 2, 850, 956, 'office', { spots: [...seats(.8, 'sit', 886), ...seats(.6, 'stand', 926)] }),
  R('brig', 'Brig', 2, 962, 1032, 'office', { spots: seats(.8, 'sit', 990) }),
  R('radio', 'Radio Room', 2, 1038, 1110, 'office', { spots: seats(.8, 'sit', 1070) }),

  R('laundry', 'Laundry', 1, 112, 302, 'crew', { hide: 'In a linen cart', spots: seats(.7, 'stand', 152, 206, 262) }),
  R('mess', 'Crew Mess', 1, 310, 522, 'crew', { spots: [...seats(1, 'sit', 336, 362, 402, 428, 468, 494), ...seats(.6, 'sit', 348, 374, 414, 440, 480)] }),
  R('stores', 'Stores', 1, 530, 702, 'galley', { hide: 'Behind the crates', spots: seats(.7, 'stand', 566, 640) }),
  R('bag', 'Baggage Hold', 1, 1160, 1524, 'crew', { hide: 'Behind the trunks', spots: seats(.7, 'stand', 1196, 1290, 1400) }),

  R('engine', 'Engine Room', 0, 132, 700, 'engine', { hide: 'Behind the boiler', spots: seats(.7, 'stand', 214, 352, 486, 622) }),
  R('control', 'Control Room', 0, 708, 852, 'engine', { spots: [...seats(.8, 'sit', 752), ...seats(.6, 'stand', 806)] }),
];
const cabin = (num, d, x0, x1) => list.push(R('c' + num, 'Cabin ' + num, d, x0, x1, 'cabin', {
  num, lock: 'cabin', hide: 'In the wardrobe',
  spots: [{ x: x0 + 22, l: 1, pose: 'lie' }, { x: x0 + 24, l: .72, pose: 'lie' }, { x: x1 - 27, l: .8, pose: 'sit' }, { x: x0 + 50, l: .6, pose: 'stand' }],
}));
const row = (first, d, x0, w, n) => { for (let i = 0; i < n; i++) cabin(first + i, d, x0 + i * w, x0 + (i + 1) * w - 4); };
cabin(401, 4, 1160, 1300); cabin(402, 4, 1306, 1452);
row(301, 3, 100, 83, 4); row(305, 3, 540, 84, 3); row(308, 3, 850, 87, 3); row(311, 3, 1160, 86, 4);
row(201, 2, 104, 82, 4); row(205, 2, 540, 84, 3);
list.push(R('linen3', 'Linen Locker, A Deck', 3, 490, 534, 'cabin', { hide: 'Behind the towels', linen: 1, spots: seats(.8, 'stand', 512) }));
list.push(R('linen2', 'Linen Locker, B Deck', 2, 490, 534, 'cabin', { hide: 'Behind the towels', linen: 1, spots: seats(.8, 'stand', 512) }));
const bunk = (id, name, d, x0, x1) => list.push(R(id, name, d, x0, x1, 'crew', {
  bunk: 1, spots: [{ x: x0 + 24, l: 1, pose: 'lie' }, { x: x0 + 25, l: 1, pose: 'lie', up: 1 }, { x: x1 - 22, l: .7, pose: 'sit' }, { x: x1 - 40, l: .6, pose: 'stand' }] }));
for (let i = 0; i < 4; i++) bunk('k2' + i, 'Officers’ Cabin ' + 'ABCD'[i], 2, 1160 + i * 98, 1160 + i * 98 + 94);
for (let i = 0; i < 4; i++) bunk('k1' + i, 'Crew Cabin ' + (i + 1), 1, 710 + i * 101, 710 + i * 101 + 97);

export const ROOMS = Object.fromEntries(list.map(r => [r.id, r]));
export const ROOM_LIST = list;
export const CABINS = list.filter(r => r.num).sort((a, b) => a.num - b.num);
export const cabinId = num => 'c' + num;
// A room in the middle of a sentence, and where you are when you're in it.
export const the = id => { const r = ROOMS[id]; return r.num ? `cabin ${r.num}` : r.linen ? `the Linen Locker on ${r.d === 3 ? 'A' : 'B'} Deck` : /^(Lifeboat|Backstage|Security|Crew Cabin|Officers’ Cabin)/.test(r.name) ? r.name : `the ${r.name}`; };
export const inThe = id => id === 'wardrobe' ? 'backstage' : `${{ sun: 'on', prom: 'on', bridge: 'on', pool: 'at' }[id] || 'in'} ${the(id)}`;

// Whose ground a stretch of passage is.
export function zoneAt(d, x) {
  if (d <= 1) return 'crew';
  if (d === 2 && x > 845) return 'crew';
  if (d === 7 && x > 845) return 'crew';
  return d === 3 || d === 2 || (d === 4 && x > 1150) ? 'cabin' : 'pax';
}

// Way-points from where someone is to a spot in a room. crewWay: 1 prefers the crew stairs, -1 avoids them.
export function route(a, room, spot, crewWay = 0) {
  const wp = [];
  const doorX = room.num || room.linen || room.bunk || room.lock ? room.cx : Math.max(room.x0 + 8, Math.min(room.x1 - 8, spot.x));
  let x = a.x, d = Math.round(a.d);
  if (a.lane > 0) wp.push(['lane', 0]);
  // Part way up a flight: finish it first, all the way if these stairs go there, or to the nearest deck.
  if (a.d % 1) { const s = STAIRS.find(s => Math.abs(s.x - x) < 2); if (s && room.d >= s.lo && room.d <= s.hi && !(s.crew && crewWay < 0)) d = room.d; wp.push(['d', d]); }
  if (d !== room.d) {
    let best = null, cost = Infinity;
    for (const s of STAIRS) {
      if (Math.min(d, room.d) < s.lo || Math.max(d, room.d) > s.hi) continue;
      let c = Math.abs(x - s.x) + Math.abs(s.x - doorX);
      if (s.crew && crewWay < 0) c = c * 3 + 900;
      if (!s.crew && crewWay > 0) c += 260;
      if (c < cost) { cost = c; best = s; }
    }
    wp.push(['x', best.x], ['d', room.d]);
  }
  wp.push(['x', doorX]);
  return wp;
}
export const lengthOf = (a, wp) => { let x = a.x, d = a.d, n = 0; for (const [k, v] of wp) { if (k === 'x') { n += Math.abs(v - x); x = v; } else if (k === 'd') { n += Math.abs(v - d) * 70; d = v; } } return n; };
