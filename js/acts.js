// What you can do where you are. Each act: label, a line about it, how long it takes, when it's offered, what it does.
import { chance, pick, deal, between, shuffle } from './rng.js';
import { ROOMS, CABINS, cabinId, zoneAt } from './ship.js';
import { LOST, lostThing, TOPICS } from './cast.js';
import { OUTFITS, GRIMY, nailed, hour, dayOf, today, clock, at5, level, docked, inside, watchers, evidence, say, refuse, emit, nameOf, canEnter, enter, end, awake, darkRoom, mark as saw, odd, comesAboard, again, nightsIn } from './world.js';
import { challenge, deskScene, gangwayScene, onGate, talk } from './talk.js';
import { SHOTS, TIPS, OFF, PORTER, ringLeft } from './goals.js';
import { HORN } from './plan.js';

const has = (S, k) => S.me.bag.some(b => b.k === k);
export const BAG = 6;
// Room for one more? A key card takes up no room at all.
export const full = S => S.me.bag.length >= BAG;
const put = (G, item) => { const me = G.S.me; if (full(G.S) && !['card', 'idcard'].includes(item.k)) { refuse(G, 'Your bag’s full. Drop something first.'); return false; } me.bag.push(item); emit(G, 'bag', { item }); return true; };
// What you've got, where nothing else says.
const bagged = (G, n) => say(G, `${n}. ${/^(Two|Three|Chips|A .* and a) /.test(n) ? 'They’re' : 'It’s'} in your bag.`);
export const give = put;
const feed = (S, v) => { S.me.food = Math.min(100, S.me.food + v); };
// What's on in the Lido, and from when to when.
export const MEALS = [['breakfast', 7, 10], ['lunch', 12, 14.5], ['tea', 16, 17.2], ['supper', 22, 23.6]];
export const meal = h => MEALS.find(([, a, b]) => h >= a && h < b)?.[0] ?? null;
const once = (S, k) => S.used[k] === undefined;
const mark = (S, k) => { S.used[k] = S.t; };
const asPax = S => OUTFITS[S.me.out].k === 'pax';
// Who'd stop you taking a photograph in here: anybody from the crew who's awake, unless they're a friend, or it's too dark to see you.
const minders = G => G.S.dark > G.S.t ? [] : crewIn(G, G.S.me.room).filter(id => { const n = G.S.npc[id]; return !n.ally && n.warm < 60; });
// What the photograph button says about whoever's in the room with you. It has to agree with what pressing it does, in ACTS.shoot.
const whoMinds = G => {
  const S = G.S, here = inside(G, S.me.room), up = here.filter(id => awake(S, S.npc[id])), no = minders(G);
  if (!here.length) return 'Nobody’s in here';
  if (!up.length) return here.length > 1 ? 'They’re all asleep' : `${nameOf(G, here[0])}’s asleep`;
  if (S.dark > S.t) return 'It’s dark. They won’t see you';
  return no.length ? `${no.length > 1 ? 'The crew in here' : nameOf(G, no[0])} would stop you. Wait until ${no.length > 1 ? 'they’re' : `${G.P[no[0]].p === 'she' ? 'she' : 'he'}’s`} out, or asleep` : up.every(id => S.npc[id].ally || S.npc[id].warm >= 60) ? 'They like you. They won’t say anything' : 'Nobody in here would stop you';
};
// You've done what you came for. The good news goes first, before anything it adds to the ledger, and there's a banner.
const got = (G, text) => { G.S.goal.done = true; emit(G, 'goal', {}); emit(G, 'say', { text, tone: 'good', loud: 1 }); };
// Everybody watching sees you do it. k is what it was, for when they come and ask.
const nosy = (G, n, why, k = 'took') => { for (const id of watchers(G)) { const q = G.S.npc[id]; if (!q.ally && q.warm < 60) { const more = n * (.5 + G.P[id].nosy * .6); q.sus = Math.min(100, q.sus + more); saw(G, id, k, more); if (n > 25 && G.P[id].crew) q.cool = 0; } } if (why && watchers(G).length) say(G, why, 'warn'); };
const crewIn = (G, room) => inside(G, room).filter(id => G.P[id].crew && awake(G.S, G.S.npc[id]));
const learn = (G, id) => { const S = G.S; if (!S.tips.includes(id)) { S.tips.push(id); if (id === 'noshow') S.flags.noshow = 1; if (id === 'nohome') { S.flags.noshow = 1; S.flags.nohome = 1; } emit(G, 'tip', { id }); return true; } return false; };
export { learn };
// Dinner is the one meal with a waiter for every table, and everybody dressed for it.
const dinnerSub = S => { const dressed = S.me.out === 'formal', guest = S.table === dayOf(S);
  return guest ? dressed ? 'You’re expected' : 'You’re expected, but the waiters will notice your clothes' : S.id || S.npc.ivo.warm >= 50 ? `${S.id ? 'It’s on your card' : 'Ivo won’t ask'}${dressed ? '' : ', but everyone’s dressed up'}` : dressed ? 'The waiter knows every table' : 'Everyone’s dressed up, and a waiter asks'; };
const BEDS = { boat: [8.5, 1.3, 'Under the canvas in Lifeboat 4'], bag: [8.5, 1.2, 'Behind the trunks, on somebody’s fur coat'], linen3: [8, .4, 'On forty clean towels'], linen2: [8, .4, 'On forty clean towels'], stores: [6.5, .8, 'On a sack of rice'], engine: [6, 2.6, 'Behind the boiler, where it’s warm'], laundry: [7, .3, 'In a cart of warm sheets'] };
const NAPS = { sun: 7.5, pool: 7, library: 7.5, theatre: 7 };

// What's on for the passengers on a day at sea, by its name on the Today page: what it's called in the list of rooms, the button,
// how it went, and whether you sit down to it. Each is on for an hour. The show's at nine, and the lights are down until ten.
export const EVENT = 1, SHOW = [21, 22];
const JOIN = {
  Quoits: ['Quoits', 'Join in the quoits', 'One of yours went into the sea.'], 'Napkin folding': ['Napkin folding', 'Join in the napkin folding', 'Yours is meant to be a swan.', 1], 'Deck walk, led by Skip': ['Deck walk', 'Join in the deck walk', 'Six times round, and you’re back where you started.'],
  'Stretching for the reluctant': ['Stretching', 'Join in the stretching', 'Something clicked. You don’t know what.'], 'Trivia quiz': ['Quiz', 'Join in the quiz', 'You came fourth.', 1], Bingo: ['Bingo', 'Join in the bingo', 'You needed one more number the whole way through.', 1],
  'Tea dance': ['Dancing', 'Join in the dancing', 'Nobody was hurt.'], 'Watercolours of the sea': ['Painting', 'Join in the painting', 'Yours is mostly blue.', 1], 'Whist drive': ['Whist', 'Join in the whist', 'You lost, politely.', 1], 'Talk: Knots and Why': ['A talk', 'Sit in on the talk', 'You can do one knot now, and you can’t undo it.', 1],
};
const onNow = (S, room) => today(S).events.find(e => e.room === room && JOIN[e.n] && hour(S) >= e.h && hour(S) < e.h + EVENT);
// For the list of rooms.
export const whatsOn = (S, room) => { const e = onNow(S, room); return e ? `${JOIN[e.n][0]} until ${clock((e.h + EVENT) * 60)}` : ''; };
// Who's at it. The crew who are in there are working.
const players = G => inside(G, G.S.me.room).filter(id => !G.P[id].crew && !G.P[id].kid && awake(G.S, G.S.npc[id]) && !G.S.npc[id].mode);
// How much more somebody likes you for half an hour of it: about a third of what a good conversation does.
const JOINED = 8;

// arg is what the act is about: an item's place in the bag, a cabin number, an outfit. done also gets when you started,
// because breakfast is still breakfast if they clear it away while you're sitting there. adds means it goes in your bag, so
// it's no good if that's full. among means that the passengers in the room are taken up with it too, and stop wondering about you.
// Getting the Staff Captain's keys out of his locker before he comes out of the sauna: on your own, and with somebody else there.
const LOCKER = { alone: .88, seen: .45 }, lockerOdds = G => watchers(G).some(id => id !== 'vane') ? LOCKER.seen : LOCKER.alone;
export const ACTS = {
  hide: { label: G => 'Hide ' + ROOMS[G.S.me.room].hide.replace(/^./, c => c.toLowerCase()), sub: G => watchers(G).length ? 'Someone’s watching' : 'Get out of sight', mins: 1, off: G => watchers(G).length > 0,
    when: (G, r) => r?.hide && !G.S.me.hidden, done(G) { if (watchers(G).length) { refuse(G, 'Not while someone’s looking.'); return; } G.S.me.hidden = true; G.S.me.pose = 'hide'; emit(G, 'hid', {}); if (G.S.chase && !G.S.npc[G.S.chase].sees) say(G, 'You keep very still.'); } },
  unhide: { label: () => 'Come out', sub: G => { const w = inside(G, G.S.me.room).filter(id => awake(G.S, G.S.npc[id])); return w.length ? `${w.length} ${w.length > 1 ? 'people' : 'person'} would see` : 'Nobody’s about'; }, mins: 0, when: G => G.S.me.hidden, done(G) { G.S.me.hidden = false; G.S.me.pose = 'stand'; emit(G, 'unhid', {}); } },

  // Food
  eatitem: { label: (G, i) => `Eat: ${G.S.me.bag[i]?.n.toLowerCase()}`, sub: () => 'From your bag', mins: 4, bag: 1, done(G, i) { const b = G.S.me.bag.splice(i, 1)[0]; if (b) { feed(G.S, b.v); G.S.stats.meals++; emit(G, 'ate', {}); } } },
  buffet: { label: G => `Have ${meal(hour(G.S))}`, sub: G => G.S.id ? 'Fill up. It’s on your card' : 'Fill up. Mr. Finch counts plates', mins: 20, cost: G => G.S.id ? 0 : 2, when: (G, r) => r?.id === 'lido' && meal(hour(G.S)) && once(G.S, 'buffet' + meal(hour(G.S))),
    ask(G) {
      const S = G.S, waiter = ['ivo', 'santos'].find(id => S.npc[id].room === 'lido');
      return !S.id && !has(S, 'card') && asPax(S) && level(S) >= 1 && waiter && S.npc[waiter].warm < 50 && chance(S, .25 + .15 * level(S)) ? challenge(G, waiter, 'buffet') : null;
    },
    refused: G => meal(hour(G.S)) ? `You haven’t eaten. You can sit down again until ${at5(MEALS.find(m => m[0] === meal(hour(G.S)))[2] * 60)}.` : 'You haven’t eaten.',
    done(G, _, at, part = 1) {
      const S = G.S, m = meal(hour({ t: at }));
      mark(S, 'buffet' + m); feed(S, 48 * part); S.stats.meals++; emit(G, 'ate', {});
      if (part < 1) say(G, `You got through ${part < .4 ? 'a little' : part < .75 ? 'about half' : 'most'} of your ${m}.`);
      if (!S.id) evidence(G, 2, `Lido: one more ${m} served than passengers aboard.`);
    } },
  pocket: { label: () => 'Pocket something for later', sub: () => 'Rolls, in a napkin', mins: 3, adds: 1, when: (G, r) => r?.id === 'lido' && meal(hour(G.S)) && once(G.S, 'pocket' + meal(hour(G.S))),
    done(G, _, at) { const S = G.S; const n = pick(S, ['Two bread rolls', 'A banana and a muffin', 'Cheese in a napkin', 'Three small sausages']); if (put(G, { k: 'food', n, v: 22 })) { bagged(G, n); mark(S, 'pocket' + meal(hour({ t: at }))); nosy(G, 7); if (!S.id && chance(S, .5)) evidence(G, 1, 'Lido: a napkin and several rolls unaccounted for.'); } } },
  tray: { label: (G, n) => 'Take what’s left on the tray', sub: (G, n) => G.S.trays[n], mins: 2, adds: 1, door: 1, when: (G, r, n) => n && G.S.trays[n],
    done(G, n) { const S = G.S, t = S.trays[n]; if (!t) { say(G, 'Somebody’s taken the tray away.'); return; } if (put(G, { k: 'food', n: t, v: 24 })) { bagged(G, t); delete S.trays[n]; nosy(G, 12, 'Somebody saw you take that.'); } } },
  galley: { label: () => 'Take something from the cold room', sub: G => crewIn(G, 'galley').length && G.S.me.out !== 'cook' ? 'With them standing there' : 'A proper meal. Chef counts', mins: 5, adds: 1, cost: () => 3, when: (G, r) => r?.id === 'galley' && once(G.S, 'galley'),
    done(G) { const S = G.S; if (put(G, { k: 'food', n: pick(S, ['Half a cold roast chicken', 'A slab of lasagne', 'Tomasz’s pie']), v: 46 })) { mark(S, 'galley'); nosy(G, S.me.out === 'cook' ? 14 : 45, 'They saw you take it.'); evidence(G, 3, 'Galley: a dinner missing from the cold room. Chef Roux has counted, and she’s sure.'); } } },
  messmeal: { label: () => 'Help yourself to a hot meal', sub: G => asPax(G.S) ? 'Crew only. They’ll ask who you are' : 'Nobody looks up', mins: 15, cost: G => asPax(G.S) ? 2 : 1, when: (G, r) => r?.id === 'mess' && !(G.S.used.mess > G.S.t - 240),
    done(G) { const S = G.S; mark(S, 'mess'); feed(S, 52); S.stats.meals++; emit(G, 'ate', {}); evidence(G, asPax(S) ? 2 : 1, 'Crew Mess: one plate over.'); } },
  tin: { label: () => 'Take a tin of crackers', sub: () => 'For your bag. Half a meal', mins: 4, adds: 1, cost: () => 1, when: (G, r) => r?.id === 'stores' && once(G.S, 'tin'), done(G) { const S = G.S; if (put(G, { k: 'food', n: pick(S, ['A tin of crackers', 'A tin of peaches', 'A jar of olives']), v: 28 })) { mark(S, 'tin'); evidence(G, 1, 'Stores: a tin short.'); } } },
  olives: { label: () => 'Eat the olives', sub: () => 'And the nuts. They’re free', mins: 10, when: (G, r) => r?.id === 'obs' && hour(G.S) > 11 && !(G.S.used.olives > G.S.t - 150), done(G) { mark(G.S, 'olives'); feed(G.S, 11); emit(G, 'ate', {}); } },
  dinner: { label: G => G.S.table === dayOf(G.S) ? 'Sit down to dinner with your friends' : 'Take an empty place at dinner', sub: G => dinnerSub(G.S), mins: 50, cost: G => G.S.id || G.S.table === dayOf(G.S) ? 0 : 4,
    when: (G, r) => r?.id === 'dining' && hour(G.S) >= 18.8 && hour(G.S) < 20.3 && once(G.S, 'dinner'),
    ask: G => { const S = G.S; return S.table !== dayOf(S) && !S.id && S.npc.ivo.warm < 50 && chance(S, .55 + .1 * level(S)) ? challenge(G, 'ivo', 'dinner') : null; },
    refused: G => { mark(G.S, 'dinner'); return 'You haven’t eaten, and that was tonight’s dinner.'; },
    done(G, _, at, part = 1) {
      const S = G.S, guest = S.table === dayOf(S); mark(S, 'dinner');
      feed(S, 88 * part); S.stats.meals++; emit(G, 'ate', {});
      if (part < 1) say(G, `You got through ${part < .35 ? 'the soup' : part < .7 ? 'the soup and the fish' : 'everything but the pudding'}.`);
      else if (guest) { for (const id of S.tableWith || []) S.npc[id].warm = Math.min(100, S.npc[id].warm + 8); say(G, 'Four courses, and nobody asked you anything harder than red or white.', 'good'); }
      if (!guest && !S.id) evidence(G, 4, 'Dining Room: 55 covers.');
    } },

  // What's on. It's only for an hour, so it comes ahead of what you could do any time.
  join: { label: G => JOIN[onNow(G.S, G.S.me.room).n][1], sub: G => players(G).length ? 'Learn a name or two. The passengers here stop wondering about you' : 'Nobody’s turned up', off: G => !players(G).length, mins: 35, among: 1,
    when: (G, r) => { const e = r && asPax(G.S) && onNow(G.S, r.id); return e && once(G.S, 'join' + e.n); },
    done(G, _, at) {
      const S = G.S, e = onNow({ ...S, t: at }, S.me.room); if (!e) return; mark(S, 'join' + e.n); S.stats.joined = (S.stats.joined || 0) + 1;
      // Two of them, and strangers before anybody you know: who they are, and one thing they like.
      const news = id => { const k = S.npc[id].know; return !k.name * 2 + G.P[id].t.some((_, i) => !k['t' + i]); }, with2 = shuffle(S, players(G)).sort((a, b) => news(b) - news(a)).slice(0, 2), told = [];
      for (const id of with2) { const p = G.P[id], n = S.npc[id], i = p.t.findIndex((_, i) => !n.know['t' + i]); n.know.name = n.joined = 1; n.warm = Math.min(100, n.warm + JOINED); if (i >= 0) { n.know['t' + i] = 1; told.push(`${p.n} likes ${TOPICS[p.t[i]].toLowerCase()}`); } }
      say(G, `${JOIN[e.n][2]} ${told.length ? `${told.join(', and ')}. That’s in your Notebook.` : with2.length ? 'You know everybody here by now.' : 'Everybody else had gone by the end.'}`, with2.length ? 'good' : undefined);
    } },
  watch: { label: () => 'Watch the show', sub: () => `In the dark until ${clock(SHOW[1] * 60)}, where nobody can see you`, mins: G => Math.ceil((SHOW[1] - hour(G.S)) * 60 - .01), when: (G, r) => r?.id === 'theatre' && !!today(G.S).show && hour(G.S) >= SHOW[0] && hour(G.S) < SHOW[1] - .1, done(G) { say(G, 'The lights come up. It was what it said on the poster.'); } },

  // Sleep
  nap: { label: () => 'Have a nap', sub: G => `An hour and a half, until ${clock(G.S.t + 90)}`, mins: 0, when: (G, r) => r && NAPS[r.id] && !today(G.S).last && !(r.id === 'theatre' && hour(G.S) > 20), done(G) { sleep(G, NAPS[G.S.me.room], .3, 90); } },
  sleep: { label: G => 'Sleep', sub: G => bedOff(G) || `${bed(G)[2]}. ${wakeLine(G)}${GRIMY.includes(G.S.me.room) ? '. You’ll wake up grubbier' : ''}${again(G.S, G.S.me.room) ? `. ${nightsIn(G.S, G.S.me.room) > 1 ? 'Another' : 'A second'} night here can give you away` : ''}`, mins: 0, off: G => !!bedOff(G), when: (G, r) => r && bed(G) && G.S.me.rest < 88, done(G) { const b = bed(G); if (bedOff(G)) { refuse(G, 'Not with someone watching.'); return; } sleep(G, b[0], b[1], 600, !!b[3]); } },
  makebed: { label: () => 'Make the bed', sub: () => 'So nobody can tell', mins: 8, when: (G, r) => r?.num && G.S.cabins[r.num].slept, done(G) { G.S.cabins[ROOMS[G.S.me.room].num].slept = 0; say(G, 'Hospital corners.'); } },
  sick: { label: () => 'Say you feel faint', sub: () => 'A real bed, some broth, a few questions', mins: 0, cost: G => G.S.id ? 0 : 6, when: (G, r) => r?.id === 'medical' && inside(G, 'medical').includes('weiss') && once(G.S, 'sick') && asPax(G.S),
    done(G) { const S = G.S; mark(S, 'sick'); feed(S, 25); sleep(G, 13, 0, 200, false); if (!S.id) evidence(G, 6, 'Sick Bay: a passenger treated for exhaustion. No file under the name they gave.'); } },

  // Getting presentable
  wash: { label: () => 'Tidy up in the washroom', sub: () => 'Better than nothing', mins: 9, when: (G, r) => r?.id === 'lobby' && G.S.me.neat < 58, done(G) { G.S.me.neat = Math.max(G.S.me.neat, 60); emit(G, 'washed', {}); } },
  shower: { label: () => 'Take a shower', sub: G => ROOMS[G.S.me.room].bunk ? 'Somebody’s soap' : 'Hot water, for once', mins: 14, when: (G, r) => r && (r.id === 'spa' || r.num || r.bunk) && G.S.me.neat < 90 && !(r.id === 'spa' && !showers(G.S)), done(G) { G.S.me.neat = 100; emit(G, 'washed', {}); } },
  dip: { label: () => 'Go for a swim', sub: () => 'It counts as washing', mins: 16, when: (G, r) => r?.id === 'pool' && G.S.me.out === 'swim' && hour(G.S) > 6 && hour(G.S) < 21, done(G) { G.S.me.neat = Math.max(74, G.S.me.neat); G.S.me.rest = Math.max(0, G.S.me.rest - 2); emit(G, 'washed', {}); } },
  press: { label: () => 'Press your clothes', sub: () => 'Ten minutes with the big iron', mins: 11, when: (G, r) => r?.id === 'laundry' && G.S.me.neat < 85, done(G) { G.S.me.neat = Math.min(92, G.S.me.neat + 38); emit(G, 'pressed', {}); say(G, 'Creases you could cut a sandwich with.'); } },

  // Clothes and keys
  rack: { label: (G, o) => `Take ${{ steward: 'a steward’s jacket', cook: 'some kitchen whites', boiler: 'a boiler suit', casual: 'clean day clothes' }[o]}`, sub: (G, o) => ({ steward: 'Passengers won’t look at you. Stewards will', cook: 'For the Galley and Crew Mess', boiler: 'For Engine Deck and Crew Deck', casual: 'What passengers wear' })[o], mins: 3, adds: 1, cost: (G, o) => o === 'casual' ? 1 : 3, args: G => ['steward', 'cook', 'boiler', 'casual'].filter(o => once(G.S, 'rack' + o) && !G.S.me.bag.some(b => b.o === o) && (o === 'casual' ? G.S.me.out !== 'casual' : G.S.me.out !== o)),
    when: (G, r) => r?.id === 'laundry', done(G, o) { if (!put(G, { k: 'outfit', o, n: OUTFITS[o].n })) return; mark(G.S, 'rack' + o); G.S.stats.outfits++; nosy(G, asPax(G.S) ? 34 : 9, 'They saw you take it.'); evidence(G, o === 'casual' ? 1 : 3, `Laundry: ${OUTFITS[o].n.toLowerCase()} not returned.`); } },
  costume: { label: (G, o) => o === 'formal' ? 'Take some evening clothes' : 'Take the officer’s costume', sub: (G, o) => o === 'formal' ? 'From the rail' : 'Good from ten feet. Not from two', mins: 4, adds: 1, cost: (G, o) => o === 'officer' ? 2 : 0, args: G => ['formal', 'officer'].filter(o => !G.S.me.bag.some(b => b.o === o) && G.S.me.out !== o), when: (G, r) => r?.id === 'wardrobe',
    done(G, o) { if (put(G, { k: 'outfit', o, n: OUTFITS[o].n })) { G.S.stats.outfits++; if (o === 'formal') say(G, 'Evening clothes, in your bag. Put them on where nobody’s looking.'); nosy(G, 22, 'They saw you take it.'); if (o === 'officer') evidence(G, 2, 'Wardrobe: the Admiral’s costume is missing from Act Two.'); } } },
  robe: { label: () => 'Take a robe and a swimsuit', sub: () => 'For the Pool, Sun Deck and Spa. Odd indoors', mins: 2, adds: 1, when: (G, r) => (r?.id === 'spa' || r?.id === 'gym') && G.S.me.out !== 'swim' && !G.S.me.bag.some(b => b.o === 'swim'), done(G) { if (put(G, { k: 'outfit', o: 'swim', n: OUTFITS.swim.n })) say(G, 'A robe and a swimsuit, in your bag. Put them on and you could be anybody.'); } },
  hat: { label: () => 'Pocket a sunhat and dark glasses', sub: () => 'Harder to recognise', mins: 3, cost: () => 2, when: (G, r) => r?.id === 'shop' && !G.S.me.hat && hour(G.S) > 8, done(G) { G.S.me.hat = true; nosy(G, 24, 'Someone saw you walk out in it.'); evidence(G, 2, 'Gift Shop: a sunhat and sunglasses missing. Tag found in the plant.'); say(G, 'Hat on. People will find you harder to place.', 'good'); emit(G, 'changed', {}); } },
  trunk: { label: () => 'Go through a trunk', sub: G => G.S.flags.trunk ? 'Something useful, or eleven pairs of trousers' : 'There’s a clean shirt in one of these', mins: 10, when: (G, r) => r?.id === 'bag' && (G.S.flags.trunk || 0) < 5,
    done(G) {
      const S = G.S, k = S.flags.trunk = (S.flags.trunk || 0) + 1;
      const l = S.lost.find(l => l.room === 'bag' && !l.got);
      if (k === 1) { S.me.neat = Math.max(S.me.neat, 84); say(G, 'A clean shirt, more or less your size. You look like someone with a ticket.', 'good'); emit(G, 'changed', {}); return; }
      if (l && k === 2) { if (!found(G, l)) S.flags.trunk = k - 1; return; }
      if (k === 4 && !S.flags.noshow && !S.flags.joined) { learn(G, 'noshow'); say(G, `A suitcase that nobody’s collected. The tag says ${S.noshow.n}, cabin ${S.noshow.cabin}, and the rest has got wet.`, 'good'); return; }
      const c = S.flags.packed || pick(S, ['formal', 'food', 'hat', 'nothing']); delete S.flags.packed;
      if (full(S) && (c === 'formal' || c === 'food')) { S.flags.packed = c; S.flags.trunk = k - 1; refuse(G, c === 'formal' ? 'Evening clothes, folded round a bottle of something. Your bag’s full. They’re still there.' : 'A fruitcake, gift-wrapped. Your bag’s full. It’s still there.'); return; }
      if (c === 'formal' && put(G, { k: 'outfit', o: 'formal', n: OUTFITS.formal.n })) say(G, 'Evening clothes, folded round a bottle of something.', 'good');
      else if (c === 'food' && put(G, { k: 'food', n: 'A whole fruitcake', v: 40 })) say(G, 'A fruitcake, gift-wrapped. Not any more.', 'good');
      else if (c === 'hat' && !S.me.hat) { S.me.hat = true; say(G, 'A sunhat and dark glasses. You try them on.', 'good'); emit(G, 'changed', {}); } else say(G, 'Eleven pairs of the same beige trousers.');
      evidence(G, 1, 'Baggage Hold: a trunk with its strap undone.');
    } },
  passkey: { label: () => 'Take the pass key off its nail', sub: G => nailed(G.S) ? 'Opens every cabin' : 'The stewards are on. They’d miss it', off: G => !nailed(G.S), mins: 2, adds: 1, cost: () => 4, when: (G, r) => r?.id === 'linen3' && !has(G.S, 'passkey') && once(G.S, 'passkey') && !G.S.flags.passkey,
    done(G) { if (put(G, { k: 'passkey', n: 'Pass key' })) { G.S.flags.passkey = 1; mark(G.S, 'passkey'); evidence(G, 4, 'A Deck: the stewards’ pass key isn’t on its nail. Joon says Keith had it. Keith says “no”.'); } } },
  cart: { label: () => 'Lift the pass key off the cart', sub: G => 'While their back’s turned', mins: 1, adds: 1, door: 1, when: (G, r, n) => n && !has(G.S, 'passkey') && inside(G, cabinId(n)).some(id => ['clean', 'turn'].includes(G.S.npc[id].what)),
    done(G, n) { const S = G.S, id = inside(G, cabinId(n)).find(id => ['clean', 'turn'].includes(S.npc[id].what)); if (!id) { say(G, 'They’ve moved on, and the cart’s gone with them.'); return; } if (chance(S, .68 - level(S) * .08)) { if (put(G, { k: 'passkey', n: 'Pass key' })) { S.flags.passkey = 1; evidence(G, 3, `${G.P[id].n.split(' ')[0]}’s pass key is missing from the cart.`); say(G, 'It’s in your pocket, and the vacuum’s still going.', 'good'); } } else { S.npc[id].sus = 88; S.npc[id].cool = 0; S.npc[id].mode = 'approach'; S.npc[id].since = S.t; S.npc[id].follow = 0; S.npc[id].odd = odd(G, id, 'cart'); say(G, 'The vacuum stops. They’ve seen you at the cart.', 'warn'); } } },
  sauna: { label: () => 'Go through the Staff Captain’s locker', sub: G => `He’s in the sauna${lockerOdds(G) < LOCKER.alone ? ', but you’re being watched' : ''}`, p: G => lockerOdds(G), mins: 4, adds: 1, when: (G, r) => r?.id === 'spa' && inside(G, 'spa').includes('vane') && !has(G.S, 'keys'),
    done(G) { const S = G.S; if (chance(S, lockerOdds(G))) { if (put(G, { k: 'keys', n: 'Officer’s key ring' })) { S.flags.keys = S.t; say(G, 'Six keys and a tag from the Foxtrot Society. They’re yours.', 'good'); evidence(G, 4, 'Staff Captain Vane has “mislaid” his keys. He’d like it kept quiet.'); } } else { S.npc.vane.sus = 90; S.npc.vane.cool = 0; saw(G, 'vane', 'locker', 90); say(G, 'The sauna door opens.', 'warn'); } } },
  borrow: { label: () => 'Borrow something to wear', sub: () => 'They might recognise it', mins: 7, adds: 1, cost: () => 3, when: (G, r) => r?.num && G.S.cabins[r.num].party?.length && once(G.S, 'borrow' + r.num) && G.S.sofa?.cabin !== r.num,
    done(G) { const S = G.S, r = ROOMS[S.me.room]; const o = S.me.out === 'formal' || S.me.bag.some(b => b.o === 'formal') ? 'casual' : 'formal'; if (put(G, { k: 'outfit', o, n: OUTFITS[o].n })) { mark(S, 'borrow' + r.num); evidence(G, 3, `Cabin ${r.num}: ${o === 'formal' ? 'evening clothes' : 'a shirt and trousers'} missing.`); } } },

  // Finding things out
  look: { label: () => 'Look around', sub: () => 'Lost things, and things people say', mins: 7, when: (G, r) => r && !r.num && once(G.S, 'look' + r.id) && !G.S.me.hidden, done(G) { const S = G.S, r = ROOMS[S.me.room]; if (lookIn(G, r) !== false) mark(S, 'look' + r.id); } },
  ransack: { label: () => 'Search the cabin', sub: G => cleared(G) ? 'They’ve gone ashore for good. So has the ring, if it was here' : 'Who lives here, and what they’ve got', mins: 15, cost: G => G.S.cabins[ROOMS[G.S.me.room].num].party?.length ? 2 : 0, when: (G, r) => r?.num && !G.S.cabins[r.num].leak && G.S.id?.cabin !== r.num && once(G.S, 'ransack' + r.num), done(G) { const S = G.S, r = ROOMS[S.me.room]; mark(S, 'ransack' + r.num); searchCabin(G, r); } },
  manifest: { label: () => 'Read the manifest', sub: () => 'Every name, cabin and home town', mins: 9, when: (G, r) => r?.id === 'office' && !G.S.flags.manifest, done(G) { const S = G.S; S.flags.manifest = 1; for (const id in S.npc) if (!G.P[id].crew) { S.npc[id].know.cabin = 1; S.npc[id].know.home = 1; S.npc[id].know.listed = 1; } learn(G, 'nohome'); learn(G, 'noshow'); learn(G, 'leak'); nosy(G, 40, '', 'papers'); say(G, `Thirty passengers, and where they sleep. And one line ${S.flags.joined ? 'crossed out, and written in again' : 'crossed out'}: ${S.noshow.n}, ${S.noshow.home}, ${S.noshow.cabin}. ${S.flags.joined ? 'Came aboard late' : 'Did not board'}.`, 'good'); } },
  ledger: { label: () => 'Correct the count', sub: () => 'He does it in ink. So can you', mins: 14, when: (G, r) => r?.id === 'office' && once(G.S, 'ledger') && G.S.count > 0, done(G) { const S = G.S; if (crewIn(G, 'office').length) { nosy(G, 80, 'Not while he’s sitting there.', 'papers'); return; } mark(S, 'ledger'); const n = Math.min(S.count, 30); S.count -= n; S.ledger.push({ t: S.t, n: n < 1 ? 0 : -Math.round(n), text: 'Several entries struck out, initialled O.F. Mr. Finch doesn’t remember doing it.' }); emit(G, 'count', { n: -n }); say(G, 'You initial it “O.F.” It’s quite a good O.F.', 'good'); } },
  wire: { label: () => 'Read the telegrams', sub: () => 'Who’s been writing to the ship', mins: 5, when: (G, r) => r?.id === 'radio' && once(G.S, 'wire'), done(G) { const S = G.S; mark(S, 'wire'); S.flags.wired = 1; learn(G, 'noshow'); if (S.noshow.joins && !S.flags.joined) { S.flags.wire ||= S.t; say(G, `“MISSED BOAT STOP WILL JOIN AT ${S.days[S.noshow.joins].port.toUpperCase()} STOP HOLD CABIN STOP ${S.noshow.n.toUpperCase()}.” ${S.id ? `They come aboard ${comesAboard(S)}, and your card is no good after that.` : `So don’t use ${S.noshow.n}’s name. They come aboard ${comesAboard(S)}.`}`, 'warn'); } else say(G, S.flags.joined ? 'Mostly weather, and one about a piano.' : `“NOT COMING STOP KEEP DEPOSIT STOP ${S.noshow.n.toUpperCase()}.” ${S.id ? 'So nobody’s coming for your cabin.' : 'So nobody’s using that name, or that cabin.'}`, 'good'); } },
  work: { label: G => ({ laundry: 'Fold sheets for a while', galley: 'Peel potatoes', lido: 'Carry plates', engine: 'Hold the lamp', control: 'Read out the gauges', mess: 'Do the washing-up' }[G.S.me.room]), sub: () => 'People stop wondering about someone useful', mins: 35,
    when: (G, r) => r && !asPax(G.S) && ({ laundry: ['steward'], galley: ['cook', 'steward'], lido: ['steward', 'cook'], engine: ['boiler'], control: ['boiler'], mess: ['steward', 'cook', 'boiler'] }[r.id] || []).includes(G.S.me.out) && crewIn(G, r.id).length && once(G.S, 'work' + r.id),
    done(G) { const S = G.S, r = S.me.room; mark(S, 'work' + r); S.flags.worked = (S.flags.worked || 0) + 1; S.me.rest = Math.max(0, S.me.rest - 4); if (['galley', 'lido', 'mess'].includes(r)) feed(S, 14); for (const id of crewIn(G, r)) { const n = S.npc[id]; n.sus = Math.max(0, n.sus - 34); n.warm = Math.min(100, n.warm + 13); n.worked = 1; n.know.name = 1; } say(G, 'Nobody asks who you are. They ask if you’ve finished.', 'good'); } },
  cat: { label: () => 'Stroke the cat', sub: () => 'He’s called Ballast', mins: 2, when: G => { const S = G.S, c = S.cat, me = S.me; return !me.hidden && Math.abs(c.d - me.d) < .1 && Math.abs(c.x - me.x) < 70 && (c.room || null) === (me.room || null) && !(S.used.cat > S.t - 60); }, done(G) { const S = G.S; mark(S, 'cat'); S.stats.cat++; emit(G, 'purr', {}); say(G, pick(S, ['He leans his whole weight on you.', 'He isn’t on the manifest either.', 'He has had, by your count, nine breakfasts.', 'He looks at you as if you’re the one who’ll have to explain.'])); if (S.stats.cat === 3) { S.me.rest = Math.min(100, S.me.rest + 6); } } },

  // Why you're here
  shoot: { label: G => `Photograph ${SHOTS[G.S.me.room].n}`, sub: G => whoMinds(G), off: G => minders(G).length > 0, mins: 4, when: (G, r) => G.S.goal.id === 'log' && r && SHOTS[r.id] && !G.S.goal.shots[r.id],
    done(G) { const S = G.S, g = S.goal, [who] = minders(G); if (who) { nosy(G, 80, `${nameOf(G, who)} saw the camera before you’d taken it. Try again when there’s nobody awake in here.`, 'camera'); return; } g.shots[S.me.room] = 1; const left = Object.values(g.shots).filter(x => !x).length; if (left) say(G, `Got it. ${left === 2 ? 'Two' : 'One'} to go.`, 'good'); else got(G, 'Got it. That’s all three.'); } },

  // Getting off
  desk: { label: () => 'Tell the desk you’ve lost your key card', sub: G => G.S.used.desk > G.S.t ? 'Not again today' : `${G.P[deskAt(G)]?.n} is on`, mins: 1, off: G => G.S.used.desk > G.S.t, when: (G, r) => r?.id === 'lobby' && !G.S.id && asPax(G.S) && (G.S.used.desk > G.S.t || deskAt(G) && !(G.S.used.desk > G.S.t - 40)), done(G) { const id = deskAt(G); if (!id) { say(G, 'Nobody’s on the desk now.'); return; } mark(G.S, 'desk'); G.scene = deskScene(G, id); } },
  gangway: { label: G => 'Go down the gangway', sub: G => ({ gil: 'The bosun’s checking cards', dragan: 'Ms. Dragan’s checking cards' }[onGate(G)] || 'Nobody’s on it'), mins: 1, when: (G, r) => r?.id === 'lobby' && docked(G.S) && (!today(G.S).last || hour(G.S) >= OFF.gangway[0]), done(G) { G.scene = gangwayScene(G); } },
  intrunk: { label: () => 'Empty a trunk and climb in', sub: () => 'Ends the voyage. You go ashore with the bags', p: G => trunkOdds(G.S), mins: 8, when: (G, r) => { const S = G.S, D = Math.floor(S.t / 1440); return r?.id === 'bag' && ((D === S.days.length - 2 && hour(S) >= OFF.trunk[0]) || (S.days[D]?.last && hour(S) < OFF.trunk[1])); },
    done(G) { const S = G.S; if (watchers(G).length) { refuse(G, 'Not while someone’s looking.'); return; } S.t = (S.days.length - 1) * 1440 + 520; if (chance(S, trunkOdds(S))) end(G, 'trunk'); else end(G, 'caught', { trunk: 1 }); } },
  porter: { label: () => 'Carry bags ashore with the porters', sub: () => 'Nobody looks at the person with the bags', p: G => porterOdds(G.S), mins: 10, when: (G, r) => r?.id === 'bag' && today(G.S).last && hour(G.S) >= OFF.porter[0] && hour(G.S) < OFF.porter[1] && PORTER.includes(G.S.me.out), done(G) { const S = G.S; if (chance(S, porterOdds(S))) end(G, 'porter'); else G.scene = challenge(G, 'gil', 'porter'); } },
  signon: { label: () => 'Ask Mr. Santos about the job', sub: () => 'He needs a steward', mins: 2, when: (G, r) => G.S.flags.job && today(G.S).last && r && G.S.npc.santos.room === r.id, done(G) { end(G, 'job'); } },
  talked: { done() {} }, knockdown: { done() {} },
};
// How likely the two ways out through the hold are to come off. The buttons say so in a word, like anything you'd say.
export const trunkOdds = S => level(S) >= 2 ? .5 : .9;
export const porterOdds = S => .9 - level(S) * .14 - (S.npc.gil.sus > 40 ? .3 : 0);
// Something that's here, and not now: a line for the room to say, where the button would be if it were.
export function shut(G) {
  const S = G.S, r = S.me.room, h = hour(S), on = meal(h), next = MEALS.find(([, a]) => a > h) || MEALS[0], late = today(S).last || dayOf(S) === S.days.length - 2 && (h > 18 || h < 4);
  if (r === 'lido' && !(on && once(S, 'buffet' + on))) return `${on ? `You’ve had your ${on}.` : 'Nothing’s being served.'} ${next[0].replace(/^./, c => c.toUpperCase())} is at ${clock(next[1] * 60)}.`;
  if (r === 'dining' && !(h >= 18.8 && h < 20.3)) return today(S).last ? '' : h > 19 || h < 4 ? 'Dinner’s over for tonight.' : 'Nothing’s being served. Dinner is at 19:00.';
  if (r === 'spa' && !showers(S)) return 'The showers are off until 6:30.';
  if (r === 'lobby' && !S.id && !deskAt(G)) return `Nobody’s on the desk.${S.tips.includes('bea') && !late ? ' Bea’s on it from 18:15 until 22:00.' : ''}`;
  return '';
}
const showers = S => hour(S) >= 6.5 && hour(S) <= 21.5;
// What's on in the Lido Buffet, if you haven't had it, for the list of rooms.
export const serving = S => { const m = MEALS.find(([, a, b]) => hour(S) >= a && hour(S) < b); return m && once(S, 'buffet' + m[0]) ? `${m[0].replace(/^./, c => c.toUpperCase())} until ${at5(m[2] * 60)}` : ''; };
const deskAt = G => ['bea', 'finch'].find(id => G.S.npc[id].room === 'lobby' && G.S.npc[id].what === 'desk');
function bed(G) {
  const S = G.S, r = ROOMS[S.me.room]; if (!r) return null;
  if (BEDS[r.id]) return BEDS[r.id];
  if (r.num) return [13, 0, S.id?.cabin === r.num ? 'In your own bed. Listen to that' : S.sofa?.cabin === r.num ? 'On the sofa. They’ve left you a blanket' : S.cabins[r.num].party?.length ? 'In somebody else’s bed' : S.cabins[r.num].leak ? 'With a towel under the drip' : 'In a real bed', 1];
  if (r.bunk) return [12, .1, 'In somebody’s bunk', 1];
  return null;
}
// Why you can't lie down just now, if you can't: anywhere but a cabin there's somebody watching, and in one you'd have to
// come out of the wardrobe in front of them.
const bedOff = G => { const { me, npc } = G.S, r = ROOMS[me.room]; return r.num ? me.hidden && inside(G, r.id).some(id => awake(G.S, npc[id])) ? 'Someone’s in here' : '' : watchers(G).length ? 'Someone’s watching' : ''; };
// When the horn wakes you: on the last morning, as she ties up.
export const horn = S => (S.days.length - 1) * 1440 + HORN;
// When you'd wake if you lay down now: rested, hungry, ten hours on, when they want their sofa back, or when the horn goes on the
// last morning, whichever comes first.
export function wakesAt(G, q = bed(G)?.[0] ?? 8.5) { const { t, me, sofa } = G.S, goes = horn(G.S), till = sofa && ROOMS[me.room]?.num === sofa.cabin && G.S.id?.cabin !== sofa.cabin ? sofa.until - t : 600; return Math.min(goes > t ? goes : Infinity, t + Math.max(0, Math.min(600, till, (100 - me.rest) / q * 60, (me.food - 6) / 1.5 * 60))); }
// Once you're asleep there's a longest you'll sleep for, as well, and there's whatever you've asked to be woken at.
const byYourself = G => Math.min(wakesAt(G, G.S.me.asleep.q), G.S.me.asleep.until);
export const wakeTime = G => Math.min(byYourself(G), G.S.me.asleep.call ?? Infinity);
// “Wake me at”, while you're asleep: a quarter to five if you've still to photograph the Bridge, or seven, for breakfast. Nothing, if
// you'd be awake by then anyway.
export const BRIDGE_CALL = 285;
export function wakeCall(G) {
  const S = G.S, on = m => { const t = Math.floor(S.t / 1440) * 1440 + m; return t > S.t ? t : t + 1440; }, t = Math.min(on(MEALS[0][1] * 60), S.goal.id === 'log' && !S.goal.shots.bridge ? on(BRIDGE_CALL) : Infinity);
  return S.me.asleep.call ?? (t < byYourself(G) ? t : null);
}
export const callFor = t => t % 1440 === BRIDGE_CALL ? 'Old Pell shuts his eyes on the Bridge just after five.' : 'Breakfast is on in the Lido Buffet.';
// What you're told at a time you've slept or waited until.
export const itsTime = (t, now) => `It’s ${clock(t)}. ${now}`;
function wakeLine(G) {
  const S = G.S, t = wakesAt(G), last = (S.days.length - 1) * 1440, at = at5(t);
  return t > last + 960 ? 'You’d sleep past 16:00, and she sails' : t === horn(S) ? `Until the ship’s horn, at ${at}` : t > last + 510 ? `Until about ${at}, after the gangway opens` : `Until about ${at}`;
}
function sleep(G, q, dirt, mins, inBed) {
  const S = G.S, me = S.me, r = ROOMS[me.room];
  me.hidden = !!BEDS[r?.id];      // out of sight, or out of the wardrobe and into bed
  me.wp = []; me.pose = 'lie'; me.asleep = { q, dirt, from: S.t, until: S.t + mins }; S.stats.naps++;
  if (r?.num && !S.cabins[r.num].party?.length && S.id?.cabin !== r.num && !S.cabins[r.num].leak) S.cabins[r.num].slept = 1;
  emit(G, 'sleep', {});
}
// Something somebody's lost, and whose it is, if they've told you. With no room for it you leave it where it is, and false says so.
function found(G, l) {
  const S = G.S, d = LOST.find(x => x.id === l.id), { many, it } = lostThing(l.id), gone = S.npc[l.who].room === 'ashore' && today(S).last;
  if (full(S)) { refuse(G, `${d.n}. Your bag’s full. ${many ? 'They’re' : 'It’s'} still there.`); return false; }
  put(G, { k: 'lost', id: l.id, n: d.n }); l.got = 1;
  say(G, `${d.n}. ${l.id === 'ring' && S.goal.id === 'ring' ? 'Not your grandmother’s. ' : ''}${l.asked ? `${many ? 'They’re' : 'That’s'} ${G.P[l.who].n}’s.` : `Somebody will be missing ${many ? 'those' : 'that'}.`}${gone ? '' : ` Give ${it} back and ${l.asked ? 'you’ve a friend' : 'they’ll like you for it'}.`}`, 'good'); return true;
}
// Nobody tells you what they do themselves as if it were somebody else, and once the missing passenger's aboard, nobody says they aren't.
const OWN = { vane: ['sauna'], bea: ['bea'], finch: ['finch'], pell: ['pell'], odette: ['mint'], gil: ['boat', 'gil', 'trunk'] };
export function gossipTip(G, by) {
  const S = G.S, order = ['trays', 'passkey', 'noshow', 'sauna', 'wardrobe', 'mess', 'bea', 'empty', 'boat', 'leak', 'nohome', 'mint', 'finch', ...(S.goal.id === 'log' ? ['pell'] : []), 'dolphins', ...(dayOf(S) >= S.days.length - 2 ? ['gil', 'trunk'] : [])].filter(t => !S.tips.includes(t) && !OWN[by]?.includes(t) && !(S.flags.joined && /^no(show|home)$/.test(t)));
  if (!order.length) return null;
  const id = order[Math.floor(between(S, 0, Math.min(5, order.length)))];
  learn(G, id); return TIPS[id](S);
}
// What there is to see in a room with nothing in it for you.
const NOTHING = {
  sun: ['One flip-flop. The other one’s in the sea.'], capt: ['Four books about other ships.'], ward: ['A birthday card going round. Nobody’s written anything but their name.'], bridge: ['A great many dials, and a mug that says WORLD’S OKAYEST SAILOR.'],
  pool: ['No diving, it says, in four languages. Somebody’s underlined the English.'], lido: ['A tray of small spoons. There aren’t any large ones, anywhere.'], spa: ['Twelve white towels, and cat hair on all of them.'], gym: ['A bicycle that’s done four thousand miles, and is still here.'], obs: ['Sheet music on the piano, with the sad bits crossed out.'],
  boat: ['Thirty tins of water, a whistle, and instructions for both.'], prom: ['Water, all the way to the edge.'], wardrobe: ['Nineteen sailor suits, and not one that’s ever met a sailor.'], theatre: ['A single tap shoe.'], casino: ['One chip, under the table. It’s been there long enough to have a ring.'], shop: ['Forty snow globes of a ship that isn’t this one.'], library: ['Four hundred books and somebody’s boarding pass from 1988.', 'The jigsaw’s two-thirds sky.'],
  dining: ['A fish fork in the wrong place. You leave it for somebody to find.'], galley: ['A list headed KNIVES, with somebody’s name against every one.'], medical: ['A jar of lollipops, and a chart of the human foot.'], lobby: ['Leaflets for a castle that’s shut on the day you’re there.'], office: ['Pencils, in order of length.'],
  security: ['A board of photographs, headed BARRED. One of them’s the cat.'], brig: ['Somebody’s scratched five lines on the wall and then, very neatly, crossed them out.'], radio: ['Yesterday’s weather, typed out and filed.'], linen3: ['Forty clean towels. One’s folded into a swan that’s given up.'], linen2: ['Pillowcases, in a pile taller than you are.'],
  laundry: ['A jar of buttons, no two the same.'], mess: ['A rota for whose turn it is to write the rota.'], stores: ['Nine hundred tins of tomatoes and one of pears, with a lock on it.'], bag: ['A suitcase with a label that says NOT MINE.'], engine: ['Behind the boiler there are eleven tomato plants under a lamp.'], control: ['A gauge with a note stuck to it. IGNORE THIS ONE.'],
};
function lookIn(G, r) {
  const S = G.S, l = S.lost.find(l => l.room === r.id && !l.got), files = r.id === 'medical' && learn(G, 'nohome');
  if (files) emit(G, 'say', { text: TIPS.nohome(S), tone: 'good', loud: 1 });      // it's what the yellow box sends you to the Sick Bay for, so it comes before anything somebody's left there
  if (l) return found(G, l);
  if (files) return;
  const fixed = { linen3: 'passkey', linen2: 'passkey', spa: 'sauna', wardrobe: 'wardrobe', mess: 'mess', boat: 'boat', laundry: 'mint', security: 'boat', bag: 'trunk', lobby: 'bea', galley: 'trays' }[r.id];
  if (fixed && learn(G, fixed)) { say(G, TIPS[fixed](S), 'good'); return; }
  if (chance(S, .4)) { const t = gossipTip(G); if (t) { const near = Object.keys(S.npc).filter(id => { const n = S.npc[id]; return n.room !== 'ashore' && awake(S, n) && Math.abs(n.d - S.me.d) < .3 && Math.abs(n.x - S.me.x) < 260; }).length; say(G, `${near > 1 ? 'Two people talking, just out of sight.' : 'A note on the back of a menu, in somebody’s handwriting.'} ${t}`, 'good'); return; } }
  say(G, deal(S, NOTHING[r.id] ? 'look ' + r.id : 'look', NOTHING[r.id] || ['Nothing you can use.', 'A pen that works. You leave it.', 'A list of names. It’s for the raffle.']));
}
// Looking for the ring on the last day, in a cabin everybody's left for good. You can see that much from the door.
const cleared = G => { const S = G.S, who = S.cabins[ROOMS[S.me.room].num].party; return S.goal.id === 'ring' && !S.goal.done && !!today(S).last && !!who?.length && who.every(id => S.npc[id].room === 'ashore'); };
function searchCabin(G, r) {
  const S = G.S, who = S.cabins[r.num].party || [], g = S.goal; S.cabins[r.num].searched = 1;      // what isn't here today won't be here tomorrow
  const no = g.id === 'ring' && !g.done ? 'No ring. ' : '';
  if (!who.length) { say(G, no + (r.num === 306 ? 'Everything’s in its place. The bed’s made. There’s one chair, facing the door.' : 'Nothing but a Bible and a sewing kit.')); return; }
  for (const id of who) { const k = S.npc[id].know; k.name = 1; k.cabin = 1; k.home = 1; k.job = 1; }
  const been = () => evidence(G, 2, `Cabin ${r.num}: “someone’s been through my things”.`);
  if (g.id === 'ring' && !g.done && who.includes(g.who)) {
    const worn = today(S).formal && hour(S) > 17.5 && !who.some(id => S.npc[id].room === r.id);
    g.found = 1;
    if (ringLeft(S)) { been(); const p = G.P[g.who]; say(G, `A ring box, open, empty. ${p.n} ${S.npc[g.who].room === 'ashore' ? 'has gone ashore, and so has' : 'is on the way to the gangway, and so is'} the ring.`, 'bad'); return; }
    if (worn) { been(); say(G, 'A ring box, open, empty. They’re wearing it. It’s formal night. It’ll be back in the cabin after midnight.', 'warn'); delete S.used['ransack' + r.num]; delete S.cabins[r.num].searched; S.cabins[r.num].box = S.t; return; }
    got(G, 'It’s in a sock, in a shoe, in a bag. Garnet, three small pearls, one gone. It’s hers.'); been(); evidence(G, 9, `Cabin ${r.num}: a ring missing. The owner’s vague about where they got it.`); return;
  }
  been();
  const names = who.map(id => G.P[id].n).join(' and ');
  if (chance(S, .4) && S.me.bag.length < BAG) { put(G, { k: 'food', n: 'A box of chocolates', v: 20 }); say(G, `${no}${names}. Home town, family photographs, and a box of chocolates, which you take.`); } else say(G, `${no}${names}. You know where they’re from now, and what they do, and that they fold their socks.`);
}

export function actsHere(G) {
  const S = G.S, me = S.me, out = [];
  if (me.busy || me.asleep || G.scene || S.over) return out;
  const r = !me.wp.length && me.room ? ROOMS[me.room] : null, num = me.wp.length ? null : ROOMS[me.at || me.room]?.num;      // the cabin you're outside, or just inside the door of
  const push = (id, arg) => { const a = ACTS[id], off = a.off?.(G), no = !off && a.adds && full(S); out.push({ id, arg, label: a.label(G, arg), sub: no ? 'Your bag’s full' : a.sub(G, arg), p: a.p?.(G), cost: no || off ? 0 : a.cost?.(G, arg) || 0, mins: no ? 0 : lasts(G, a), off: no || off }); };
  if (me.hidden) { if (r) { for (const id of ['sleep', 'intrunk', 'unhide', 'eatitem']) { if (id === 'eatitem') { const i = me.bag.findIndex(b => b.k === 'food'); if (i >= 0) push(id, i); } else if (ACTS[id].when(G, r)) push(id); } } return out; }
  for (const id in ACTS) {
    const a = ACTS[id];
    if (!a.when || id === 'unhide') continue;
    if (a.door) { if (a.when(G, r, num)) push(id, num); continue; }
    if (!r || !a.when(G, r)) continue;
    if (a.args) for (const arg of a.args(G)) push(id, arg); else push(id);
  }
  return out;
}
const lasts = (G, a) => typeof a.mins === 'function' ? a.mins(G) : a.mins;
export function start(G, id, arg) {
  const S = G.S, me = S.me, a = ACTS[id], mins = a && lasts(G, a);
  if (!a || me.busy || me.asleep || id === 'join' && !onNow(S, me.room)) return;
  if (!mins) { a.done(G, arg); return; }
  me.pose = ['buffet', 'dinner', 'messmeal', 'olives', 'eatitem', 'watch'].includes(id) ? 'sit' : id === 'join' ? JOIN[onNow(S, me.room).n][3] ? 'sit' : 'stand' : 'work';
  me.busy = { id, arg, at: S.t, left: mins, total: mins, label: a.label(G, arg) };
}
export function change(G, i) {
  const S = G.S, me = S.me, b = me.bag[i];
  if (b?.k !== 'outfit') return;
  if (watchers(G).length) { refuse(G, 'Not with people watching. Find somewhere out of sight.'); return; }
  me.bag[i] = { k: 'outfit', o: me.out, n: OUTFITS[me.out].n };
  me.out = b.o; me.neat = Math.max(me.neat, 50); emit(G, 'changed', {});
  if (OUTFITS[me.out].k === 'crew') say(G, `${OUTFITS[me.out].n}. Passengers won’t look at you now. The people who really wear one will.`);
}
// What you leave isn't gone for good, if it's something you might want again. The pass key goes back on its nail, and
// something somebody lost can be found again, where you left it or where it was.
export function drop(G, i) {
  const S = G.S, b = S.me.bag.splice(i, 1)[0], r = ROOMS[S.me.room]; if (!b) return; emit(G, 'bag', {});
  if (b.k === 'passkey') { delete S.flags.passkey; delete S.used.passkey; }
  const l = b.k === 'lost' && S.lost.find(l => l.id === b.id); if (l) { l.got = 0; if (r && !r.num) l.room = r.id; delete S.used['look' + l.room]; }
  say(G, `Left behind: ${b.n}.${b.k === 'passkey' ? ' Somebody will hang it back on its nail, in the Linen Locker on A Deck.' : ''}`);
}
