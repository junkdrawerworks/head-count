// Why you're aboard, what's left of it to do, what you might overhear, and how each voyage can end.
import { pick } from './rng.js';
import { TOPIC_CLUE, TOPICS } from './cast.js';
import { today, dayOf, docked, OUTFITS, formal } from './world.js';
import { CABINS, inThe } from './ship.js';
import { was, next } from './noticed.js';

// how: what it takes, in the order you'd do it, for the sheet where you choose.
export const GOALS = {
  passage: { n: 'Just get there', d: 'You need to be where the ship is going, and a ticket costs more than you have.', how: 'Stay fed, rested and unnoticed, then find a way down the last gangway. Start with this one.' },
  letter: { n: 'The letter', d: 'It’s forty years late and it’s for someone aboard. The envelope only says “Birdie”. The letter says a little more than that.', how: 'Talk to passengers until one fits the letter’s three clues, and hand it over. Then get off.' },
  ring: { n: 'What’s yours', d: 'Someone aboard talked your grandmother out of her ring for a tenth of what it was worth. She remembered three things about them.', how: 'Find who fits, search their cabin while they’re out, and get off with the ring.' },
  log: { n: 'The wrong logbook', d: 'The Second Wind pumps her bilges out at night and writes down that she doesn’t. Three pages would prove it.', how: 'Photograph a page in the Control Room, on the Bridge and in the Captain’s Cabin. The crew stop you if they’re awake in the room. Then get off. The hardest one.' },
};
// tip: when you could get it, for the Notebook.
export const SHOTS = {
  control: { n: 'the oil record book', where: 'Control Room', tip: 'Empty from about noon until three, and from about eight in the evening until six.' },
  bridge: { n: 'the bridge log', where: 'Bridge', tip: 'There’s always somebody there. Old Pell has the watch from four in the morning, and shuts his eyes from just after five until six.' },
  capt: { n: 'the company’s letter', where: 'Captain’s Cabin', tip: 'It’s locked, and the pass key won’t open it. The Staff Captain’s key ring will, and he leaves it in a Spa locker from about 17:15 to 18:00.', open: 'You have the key. The captain’s up and in there from about one until two, and from about half past three until seven.' },
};
export function setGoal(G, id) {
  const S = G.S, P = Object.values(G.P), g = S.goal = { id, done: false };
  if (id === 'letter') {
    const p = G.P[g.who = pick(S, P.filter(p => !p.crew && p.a >= 55)).id];
    const t = pick(S, p.t);
    g.clues = [TOPIC_CLUE[t], `I still picture you ${p.jc}.`, `I’ve kept the photograph from ${p.home}.`];
    S.me.bag.push({ k: 'letter', n: 'The letter' });
  }
  if (id === 'ring') {
    const p = G.P[g.who = pick(S, P.filter(p => p.shady)).id];
    g.clues = [`They were from ${p.home}, or said they were.`, `They went on and on about ${TOPICS[p.t[0]].toLowerCase()}.`, p.cabin > 400 ? 'The receipt has a cabin number on it. All you can read is the 4 at the front.' : `The receipt has a cabin number on it. All you can read is the ${p.cabin % 10} at the end.`];
  }
  if (id === 'log') g.shots = { control: 0, bridge: 0, capt: 0 };
}
// When each way off is open on the last day, in hours. What you can press in acts.js goes by these, and so does the list in the
// Notebook. The trunks are open from the night before.
export const OFF = { gangway: [8.5, 16], trunk: [21, 8], porter: [7.75, 9] };
const at = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`, span = ([a, b]) => `${at(a)} to ${at(b)}`;
export const PORTER = ['steward', 'boiler'];
export const goalDone = S => S.goal.id === 'passage' || !!S.goal.done;
// On the last day every passenger goes ashore for good, and so does whoever you came for: Birdie, or whoever has the ring, with
// the ring. After that there's nobody to give the letter to, and nothing in the cabin.
export const tooLate = S => ['letter', 'ring'].includes(S.goal.id) && !S.goal.done && !!today(S).last && S.npc[S.goal.who].room === 'ashore';
// The ring's out of the cabin from when they set off for the gangway.
export const ringLeft = S => { const n = S.npc[S.goal.who]; return S.goal.id === 'ring' && !!today(S).last && (n.room === 'ashore' || n.plan[0]?.room === 'ashore'); };
// The cabins with the part of the number you can read on the receipt.
export const onReceipt = G => { const c = G.P[G.S.goal.who].cabin; return CABINS.map(r => r.num).filter(n => c > 400 ? n > 400 : n < 400 && n % 10 === c % 10); };
// Something to show the bosun: a card, or a friend who'd walk you off.
export const pastBosun = G => { const S = G.S; return !!S.id || S.me.bag.some(b => b.k === 'card') || Object.keys(S.npc).some(id => !G.P[id].crew && !G.P[id].kid && (S.npc[id].ally || S.npc[id].warm >= 60)); };
export function goalSteps(G) {
  const S = G.S, g = S.goal, end = S.days.length, port = `${S.days[end - 1].port}, day ${end}, ${span(OFF.gangway)}`;
  const off = [{ t: 'Find a way past the bosun: a card, or a friend’s arm', done: pastBosun(G) }, { t: g.id !== 'passage' && g.done ? `Get off the ship, at any port. The last is ${port}` : `Get off the ship: ${port}`, done: false }];
  if (g.id === 'passage') return [{ t: `Stay aboard until ${S.days[end - 1].port}`, done: !!today(S).last }, ...off];
  if (g.id === 'letter') { const gone = tooLate(S); return [{ t: 'Match somebody to the letter’s three clues', done: g.done, gone }, { t: g.done ? 'Give them the letter' : gone ? 'Give them the letter. They’ve gone ashore, so it’s too late' : `Give them the letter before they go ashore. On day ${end} that’s any time from ${at(OFF.gangway[0])}`, done: g.done, gone }, ...off]; }
  if (g.id === 'ring') { const gone = tooLate(S), knew = !!g.found || g.done; return [{ t: 'Work out who has the ring', done: knew, gone: gone && !knew }, { t: g.done ? 'Get the ring back' : gone ? 'Search their cabin. They’ve gone ashore with the ring, so it’s too late' : `Search their cabin while they’re out. You’ll need the pass key, or a door left open. On day ${end} the ring goes ashore with them, any time from ${at(OFF.gangway[0])}`, done: g.done, gone }, ...off]; }
  return [...Object.keys(SHOTS).map(k => ({ t: `Photograph ${SHOTS[k].n} (${SHOTS[k].where})`, done: !!g.shots[k], how: g.shots[k] ? '' : k === 'capt' && S.me.bag.some(b => b.k === 'keys') ? SHOTS[k].open : SHOTS[k].tip })), ...off];
}
// Every way off at the last port: what it takes, whether you have that, where and when, and whether it's too late for it. The ids
// are the endings they come to, and S.aim is the one you've said you're going for, if you have. The bosun's lunch isn't in the
// list until you've heard about it.
export function waysOff(G) {
  const S = G.S, last = !!today(S).last, h = S.t / 60 - (S.days.length - 1) * 24, bag = S.me.bag, f = S.flags, pax = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid), empty = last && pax.every(id => S.npc[id].room === 'ashore');
  const pal = pax.filter(id => S.npc[id].ally || S.npc[id].warm >= 60).sort((a, b) => !!S.npc[b].ally - !!S.npc[a].ally || S.npc[b].warm - S.npc[a].warm)[0], card = bag.find(b => b.k === 'card'), gate = `Gangway, in the Lobby, ${span(OFF.gangway)}`, late = !S.id && !!(f.joined || f.burnt > 1);
  // With everybody ashore there's still the front desk, which will sometimes print another for somebody who has a cabin to themselves.
  const alone = pax.some(id => S.npc[id].know.name && S.npc[id].know.cabin && S.parties[G.P[id].party].ids.length === 1);
  return [
    { id: 'card', t: 'A card of your own', how: S.id ? `${S.id.n}, ${S.id.cabin}` : f.joined ? 'The missing passenger has come aboard after all' : f.burnt > 1 ? 'The front desk won’t fall for it again' : 'Somebody booked and never came. The front desk will print their card if you know the name and the home town', when: gate, have: !!S.id, gone: late },
    { id: 'family', t: 'A friend’s arm', how: pal ? `${G.P[pal].n} would ${S.npc[pal].room === 'ashore' ? 'come back up and ' : ''}walk down with you` : empty ? 'They’ve all gone ashore' : 'Somebody the People page calls a friend', when: gate, have: !!pal, gone: !pal && empty },
    ...(S.id && !card ? [] : [{ id: 'borrowed', t: 'A borrowed card', how: card ? card.n : !empty ? 'From a passenger you’ve told the truth' : alone ? 'They’ve all gone ashore. The front desk might print one, if you know a name and a cabin' : 'They’ve all gone ashore', when: gate, have: !!card, gone: !card && empty && !alone }]),
    { id: 'trunk', t: 'With the luggage', how: 'Climb into a trunk. You don’t need anything', when: `Baggage Hold, ${at(OFF.trunk[0])} the night before, to ${at(OFF.trunk[1])}`, have: true, gone: h >= OFF.trunk[1] },
    { id: 'porter', t: 'Carrying the bags', how: 'In a steward’s jacket or a boiler suit', when: `Baggage Hold, ${span(OFF.porter)}`, have: PORTER.includes(S.me.out) || bag.some(b => b.k === 'outfit' && PORTER.includes(b.o)), gone: h >= OFF.porter[1] },
    ...(S.tips.includes('gil') ? [{ id: 'lunch', t: 'The bosun’s lunch', how: 'Walk off while there’s nobody on the gangway', when: `Gangway, in the Lobby, at about ${at(11 + 2 / 3)}`, have: true, gone: h >= 13 }] : []),
    ...(f.job ? [{ id: 'job', t: 'Signed on', how: 'Find Mr. Santos and ask about the job', when: last ? `Today, until ${at(OFF.gangway[1])}` : `Any time on day ${S.days.length}, until ${at(OFF.gangway[1])}`, have: true, gone: false }] : []),
  ];
}
// How to check each clue, in the order they come: which question to ask, and which doors the receipt could mean.
export function clueHints(G) {
  const town = 'Where they’re from. Ask “Where’s home?”', love = 'Something they love. Talk to people about it';
  if (G.S.goal.id === 'letter') return [love, 'What they did. Ask “Where’s home?”, then “What do you do?”', town];
  const doors = onReceipt(G); return [town, love, `${doors.length > 1 ? `That’s ${doors.slice(0, -1).join(', ')} or ${doors.at(-1)}` : `That can only be ${doors[0]}`}. Once somebody likes you, ask “Which cabin are you in?”`];
}
// The moment you've done it, across the picture: what you have, and what's left.
export const GOT = { ring: ['You’ve got the ring', 'Now get off the ship with it'], letter: ['Birdie has the letter', 'Now get off the ship'], log: ['All three pages', 'Now get off the ship with them'] };
// Who it turned out to be, for the page about why you're here, and for the end.
export const whose = G => { const p = G.P[G.S.goal.who]; return `${p.n}, cabin ${p.cabin}`; };
// Who you've ruled out, for the page of people: a heading and, if there's something to say, a line under the name. It goes only
// by where somebody's told you they're from, somebody you've asked outright, or a cabin you've been through. Matching the other
// two clues is up to you.
export const GROUPS = { letter: { could: 'Could be Birdie', ask: 'Don’t know where they’re from yet', not: 'Not Birdie', crew: 'Crew and children' }, ring: { could: 'Could have the ring', ask: 'Don’t know where they’re from yet', not: 'Haven’t got the ring', crew: 'Crew and children' } };
export function groupOf(G, id) {
  const S = G.S, g = S.goal, p = G.P[id], n = S.npc[id], k = n.know, home = G.P[g.who].home, there = g.id === 'ring' && k.cabin && S.cabins[p.cabin];
  if (p.crew || p.kid) return ['crew'];
  if (n.wrong) return ['not', `Not ${g.id === 'letter' ? 'Birdie' : 'the one'}. You’ve asked`];
  if (there && there.searched) return ['not', `No ring in ${p.cabin}`];
  if (there && there.box) return ['could', `The ring’s box is in ${p.cabin}. ${Math.floor(there.box / 1440) === Math.floor(S.t / 1440) ? 'Look again after midnight' : ringLeft(S) ? 'They’ve gone ashore with the ring' : 'The ring should be back in it until they go ashore'}`];
  return !k.home ? ['ask'] : p.home !== home ? ['not', `Not from ${home}`] : ['could', `From ${home}, like ${g.id === 'letter' ? 'the photograph' : 'the one you’re after'}. Check the other two clues`];
}
// The line that's always there: what you're doing, where it ends and by when. It has to fit on one line of a small phone.
export function goalLine(G) {
  const S = G.S, g = S.goal, end = S.days.length, done = goalDone(S);
  if (g.clues && !done && today(S).last) { const gone = tooLate(S); return g.id === 'letter' ? gone ? 'Birdie’s gone ashore. Get off by 16:00' : 'Give Birdie the letter before they go ashore' : gone ? 'The ring’s gone ashore. Get off by 16:00' : 'Get the ring back before it goes ashore'; }
  const todo = done ? '' : { letter: () => 'Give Birdie the letter', ring: () => 'Get the ring back', log: () => `Photograph pages unseen (${Object.values(g.shots).filter(Boolean).length}/3)` }[g.id]();
  const have = { letter: 'Birdie has it', ring: 'You have the ring', log: 'You have the pages' }[g.id];
  if (today(S).last) return done ? have ? `${have}. Get off today, by 16:00` : 'Get off today. She sails at 16:00' : `${todo}, ${g.id === 'log' ? '' : 'and be '}off by 16:00`;
  if (g.id === 'passage') return `Get off at ${S.days[end - 1].port} on day ${end}, by 16:00`;
  if (done) return docked(S) ? `${have}. Get off here, or by day ${end}` : `${have}. Now get off, at any port`;
  return g.id === 'log' ? `${todo}, then get off` : `${todo}, then get off by day ${end}`;
}

export const TIPS = {
  trays: () => 'People leave breakfast trays outside their doors by eight, and the stewards clear them at nine. The same again from ten at night.',
  sauna: () => 'Staff Captain Vane takes a sauna at about quarter past five every day, and leaves his key ring in a locker in the Spa until six.',
  passkey: () => 'The stewards’ pass key hangs on a nail in the A Deck Linen Locker from about one until six, and after nine at night.',
  noshow: S => S.flags.joined ? `${S.noshow.n} missed the boat, and came aboard at ${S.days[S.noshow.joins].port}. Cabin ${S.noshow.cabin} is taken now.` : `${S.noshow.n} booked cabin ${S.noshow.cabin} and never boarded.`,
  nohome: S => `${S.noshow.n}, who ${S.flags.joined ? 'came aboard late' : 'never boarded'}, is from ${S.noshow.home} and ${S.noshow.job}.`,
  leak: S => `Cabin ${S.leak} is shut up with a leaking pipe. Nobody goes in, not even the stewards.`,
  empty: () => 'Nobody’s booked in 306. The stewards don’t like it. They look in every other morning.',
  wardrobe: () => 'There’s a rail of evening clothes backstage, and nobody counts them.',
  mess: () => 'The Crew Mess is open all night. If you’re dressed for it, nobody looks up.',
  bea: () => 'Bea has the front desk from just after six in the evening until ten. She’ll print a key card for anyone who looks tired enough.',
  boat: S => { const D = S.days.findIndex((d, i) => d.boats && i * 1440 > S.t - 600); return D > 0 ? `The bosun looks in the lifeboat at half past eight on day ${D + 1}.` : 'The bosun won’t look in the lifeboat again this trip.'; },
  finch: () => 'Mr. Finch does the count in his office every night, from twenty to ten until twenty past eleven. The ledger’s in there. The door locks behind him.',
  pell: () => 'Old Pell has the bridge from four in the morning, and from just after five until six he does his thinking with his eyes shut.',
  gil: S => `On the last morning the bosun has the gangway. He goes for his lunch at twenty to twelve and nobody covers.`,
  trunk: () => 'The bags in the hold go ashore first on the last morning. Climb into a trunk the night before, any time from nine: the bosun’s in there from six.',
  mint: () => 'Odette in the laundry stops at noon for lunch, and for the day at half past four.',
  dolphins: () => 'First thing in the morning, before anyone’s up, there are sometimes dolphins off the bow.',
};
export const tipText = (S, id) => TIPS[id](S);
// The ones with an hour to them, for the day's list in the Notebook: from, to, and what's there then. The hours are the ship's
// day's, which runs from four to four, so one in the morning is 25. An empty list is not today, and null is no more use to you.
const T = (from, to, text) => ({ from, to, text });
const TIMES = {
  trays: ({ D, last }) => [...(D ? [T(8, 9, 'Breakfast trays are outside the cabins, on A Deck and B Deck.')] : []), ...(last ? [] : [T(22, 23.75, 'Supper trays are outside the cabins, on A Deck and B Deck.')])],
  sauna: ({ S, last }) => S.me.bag.some(b => b.k === 'keys') ? null : last ? [] : [T(17.25, 18, 'The Staff Captain’s in the sauna. His keys are in a locker in the Spa.')],
  passkey: ({ S }) => S.flags.passkey ? null : [T(4, 7, 'The stewards’ pass key is on its nail, in the A Deck Linen Locker.'), T(13.25, 18, 'The stewards’ pass key is on its nail, in the A Deck Linen Locker.'), T(21, 28, 'The stewards’ pass key is on its nail, in the A Deck Linen Locker.')],
  bea: ({ S, base, last }) => S.id || S.flags.joined || S.flags.burnt > 1 ? null : last || S.used.desk > base + 1320 ? [] : [T(18.25, 22, 'Bea has the front desk, in the Lobby. She’ll print a key card for anyone who looks tired enough.')],
  boat: ({ day }) => day.boats ? [T(8.5, 8.75, 'The bosun looks in the lifeboat.')] : [],
  finch: ({ S, last }) => S.flags.manifest && S.used.ledger !== undefined && (S.goal.id !== 'log' || S.goal.shots.office) ? null : last ? [] : [T(21.75, 23.25, 'Mr. Finch is in his office with the ledger, and the door’s unlocked.')],
  pell: ({ S, D }) => S.goal.id === 'log' && S.goal.shots.bridge ? null : D ? [T(5 + 1 / 6, 6, 'Old Pell’s asleep on the Bridge, sitting up.')] : [],
  trunk: ({ S, D, last }) => last ? [T(4, 6, 'You can climb into a trunk in the Baggage Hold. The bosun’s in there from six.')] : D === S.days.length - 2 ? [T(OFF.trunk[0], 28, 'You can climb into a trunk in the Baggage Hold. They go ashore in the morning.')] : [],
  mint: ({ D, last }) => [...(D ? [T(12.25, 12 + 2 / 3, 'Odette’s at lunch, and out of the Laundry.')] : []), ...(last ? [] : [T(16.75, 28, 'Odette’s finished in the Laundry for the day.')])],
  dolphins: ({ D, day }) => D && !day.port && !day.rough ? [T(5, 6.5, 'Dolphins, off the bow.')] : [],
};
// What a tip comes to today: its hours, each marked with the tip it came from. On the last day the ship sails at four.
export function tipTimes(S, id) {
  const D = Math.max(0, dayOf(S)), day = S.days[D], got = TIMES[id]?.({ S, D, day, last: day.last, base: D * 1440 }); return got && got.filter(w => !(day.last && w.from >= OFF.gangway[1])).map(w => ({ ...w, to: day.last ? Math.min(w.to, OFF.gangway[1]) : w.to, id }));
}
// The sentences that aren't in the day's list today, and are still some use. Undefined is a tip with no hour at all.
export const tipsKept = S => S.tips.filter(id => { const w = tipTimes(S, id); return w === undefined || w && !w.length; });

// ---------- endings ----------
export const ENDINGS = {
  card: { n: 'Under another name', d: 'Walk off on the missing passenger’s card.' },
  family: { n: 'Arm in arm', d: 'Walk off with a friend.' },
  borrowed: { n: 'Somebody else’s card', d: 'Walk off on a borrowed key card.' },
  porter: { n: 'The help', d: 'Carry the bags off, and keep walking.' },
  trunk: { n: 'Not wanted on voyage', d: 'Leave the way you came: as luggage.' },
  lunch: { n: 'Gone to lunch', d: 'Walk off while nobody’s on the gangway.' },
  bluff: { n: 'Bare-faced', d: 'Talk your way down the gangway with nothing at all.' },
  job: { n: 'Signed on', d: 'Get taken on as crew.' },
  paid: { n: 'Paid in full', d: 'Get caught, and have a friend pay your fare.' },
  early: { n: 'This’ll do', d: 'Get off before the last port.' },
  again: { n: 'Still aboard', d: 'Miss the last gangway, and sail on with her.' },
  caught: { n: 'Handed over', d: 'Get caught.' },
};
// Who caught you, where and at what. Older voyages and giving yourself up don't say.
function caughtBy(G) {
  const S = G.S, o = S.over, p = G.P[o.who]; if (o.trunk) return 'Somebody opened the trunk on the quay, to see what weighed so much.'; if (!p) return '';
  const who = formal(p), at = o.at ? inThe(o.at) : 'in the passage', on = OUTFITS[o.odd?.out]?.a || 'day clothes';
  return { chase: `You ran, and ${who} caught up with you ${at}.`, found: `${who} found you hiding ${at}.`, gate: `${who} stopped you at the gangway.`, collapse: `You collapsed twice. The second time, they sent for ${who}.` }[o.how] || `${who} stopped you ${at}, and didn’t like the answer. You were in ${on}.`;
}
// What did for you, biggest first: the last thing anybody held against you, and the two worst lines in the purser's book.
export function gaveAway(G) {
  const S = G.S, o = S.over; if (o.kind !== 'caught') return [];
  const worst = S.ledger.filter(e => e.n >= 3).sort((a, b) => b.n - a.n).slice(0, 2).map(e => ({ t: e.text, n: Math.round(e.n) }));
  return [...(o.odd && o.how !== 'collapse' ? [{ t: was(o.odd) }] : []), ...worst];
}
// The advice that goes with the purser's biggest entry.
const LEDGER = [
  [/passengers mention someone/, 'spend less time in crowded rooms until you have a key card'], [/couldn’t say where they belonged|pursued/, 'leave when you see a question mark, before they come and ask'], [/came aboard at/, 'watch for the telegram, and stop using a name before its owner arrives'],
  [/bed slept in/, 'make the bed before you leave a cabin'], [/^Sick Bay/, 'eat and sleep before you’re on the floor'], [/one pillow|a fur coat|person-shaped|towels slept on|a rice sack|behind the boiler|a cart of sheets/, 'sleep somewhere different each night, or borrow a sofa: a second night in the same hiding place can give you away'], [/ring missing/, 'do that on the last night, when there’s less time to be looked for'],
];
const WAYS = 'get a key card, make a friend who’ll walk you off, or climb into a trunk in the Baggage Hold the night before';
// Stopped on the gangway: what you had on you that would have done better, or why what you tried mostly works. She only stands
// there at a port of call, so if you'd still something to do aboard, the time to use it was the last port.
const mostly = p => p >= .85 ? 'nearly always works' : p >= .7 ? 'mostly works' : 'works more often than not', SHOW = { card: () => 'hand over your key card', borrowed: () => 'hand over the card you borrowed', family: (G, id) => `walk down with ${G.P[id].n}` };
function atGate(G, { kind, p, who, better: b }) {
  const S = G.S, end = S.days.length, soon = !today(S).last && !(goalDone(S) && S.goal.id !== 'passage'), first = [soon && `wait for ${S.days[end - 1].port} on day ${end}`, kind === 'porter' && 'get out of that uniform'].filter(Boolean);
  if (b) return `Next time, ${first.length ? `${first.join(', ')}, and ` : ''}${SHOW[b.kind](G, b.who)}. That ${mostly(b.p)}.`;
  if (kind === 'family' && !S.npc[who].ally) return `Next time, tell ${G.P[who].n} the truth before you walk down together. With somebody who knows, it nearly always works.`;
  if (kind === 'family' || kind === 'card') return `${kind === 'card' ? 'A key card of your own' : 'Walking down with a friend who knows'} ${mostly(p)}. This time it didn’t.`;
  return kind === 'borrowed' ? 'Next time, get a key card of your own, or make a friend who’ll walk you off. A borrowed card is more of a gamble.' : `Next time, ${WAYS}.`;
}
// One thing to do differently, picked by what was missing. Nothing, if you did what you came for.
export function lesson(G) {
  const S = G.S, o = S.over, end = S.days.length, port = S.days[end - 1].port;
  if (won(S)) return '';
  if (o.kind === 'again') return pastBosun(G) ? 'Next time, be at the gangway in the Lobby before 16:00 on the last day. You had a way off.' : `Next time, ${WAYS}.`;
  if (o.kind === 'early') return `Next time, stay aboard until ${port}. It’s the last port, on day ${end}.`;
  if (o.kind !== 'caught') return { letter: 'Next time, ask more people where they’re from and what they do, then check People against Why in the Notebook.', ring: 'Next time, ask people where they’re from, find who fits what she remembered, and search their cabin while they’re out, before the last morning.', log: 'Next time, look at when each room is empty. The Notebook keeps what you hear, under Today.' }[S.goal.id] || '';
  if (o.trunk) return S.count >= 50 ? 'Next time, climb in while the purser’s less than 50% sure. Above that it’s an even chance.' : 'It works nine times in ten. This was the tenth.';
  if (o.how === 'collapse') return o.why === 'rest' ? 'Next time, lie down before the Sleep bar turns red. Lifeboat 4 and the Baggage Hold are good places.' : 'Next time, eat more. The Lido Buffet serves four times a day.';
  if (o.how === 'gate' && S.tried) return atGate(G, S.tried);
  if (o.how === 'gate' || today(S).last && !pastBosun(G)) return `Next time, ${WAYS}.`;
  const top = S.ledger.filter(e => e.n > 0).sort((a, b) => b.n - a.n)[0], big = S.count >= 75 && top && LEDGER.find(([re]) => re.test(top.text));
  return big ? `Next time, ${big[1]}.` : o.odd ? `Next time, ${next(o.odd)}.` : '';
}
// Done, and not done, however it ended. Being caught doesn't undo it, and paid for with days to go there's still time.
const caught = G => G.S.over.kind === 'caught', time = G => G.S.over.kind === 'paid' && !today(G.S).last ? ' You’ve a ticket now, so there’s still time.' : '';
const had = {
  letter: G => caught(G) ? 'You’d given Birdie the letter, though.' : `Birdie read it twice, standing up. Then ${G.P[G.S.goal.who]?.p === 'she' ? 'she' : 'he'} asked you to read it aloud.`,
  ring: G => caught(G) ? 'You’d got the ring back, though.' : 'Your grandmother’s ring is on your thumb. It’s the only finger it fits.',
  log: G => caught(G) ? 'You’d got all three photographs, though.' : 'Three photographs, slightly blurred. By the end of the month the Second Wind is in dry dock, and there’s a man with a clipboard who isn’t Mr. Finch.',
};
const hadnt = {
  letter: G => { const S = G.S, w = S.goal.who, he = G.P[w].p === 'she' ? 'She' : 'He', ashore = S.npc[w].room === 'ashore'; return `The letter’s still in your pocket. Birdie was ${whose(G)}.${time(G) || (S.over.kind === 'early' ? ` ${he} sailed on without it.` : !today(S).last ? '' : ashore || S.over.kind === 'again' ? ` ${he} went ashore this morning without it.` : ` ${he}’ll walk down that gangway without it.`)}`; },
  ring: G => { const S = G.S, w = S.goal.who, he = G.P[w].p === 'she' ? 'She' : 'He'; return `You didn’t get the ring. ${S.goal.found ? `You’d worked out who had it, though: ${whose(G)}.` : `${G.P[w].n} had it, cabin ${G.P[w].cabin}.`}${time(G) || (S.over.kind === 'early' ? ` ${he} sailed on with it.` : !today(S).last ? '' : S.npc[w].room === 'ashore' || S.over.kind === 'again' ? ` ${he} went ashore with it this morning.` : ` ${he}’ll take it ashore with ${he === 'She' ? 'her' : 'him'}.`)}`; },
  log: G => { const n = Object.values(G.S.goal.shots).filter(Boolean).length; return `${caught(G) ? 'You’d' : 'You’ve'} got ${['none', 'one', 'two'][n]} of the three pages. Without ${['them', 'the others', 'the third'][n]} it’s only a story you tell.${time(G)}`; },
};
export function endingText(G) {
  const S = G.S, o = S.over, last = S.days[S.days.length - 1].port, who = o.who && G.P[o.who], first = who?.n.split(' ')[0] === 'Sister' || who?.n.split(' ')[0] === 'Colonel' ? who.n : who?.n.split(' ')[0];
  const where = o.port || last, out = [], by = o.kind === 'caught' && caughtBy(G); if (by) out.push(by);
  out.push({
    card: () => `${o.gate === 'dragan' ? 'Ms. Dragan' : 'The bosun'} reads your card, reads your face, and says “Thank you, ${S.noshow.n.split(' ')[0]}, mind the step.” You mind it. It’s ${where}, and it’s solid.`,
    family: () => `${first} takes your arm and talks about nothing in particular the whole way down, a little too loudly. At the bottom ${who?.p === 'she' ? 'she' : 'he'} lets go and says, “Well. I never saw you.”`,
    borrowed: () => `The card says ${who?.n}. You are not. But the machine beeps the right beep, and that’s all anyone was listening for.`,
    porter: () => `You carry somebody’s suitcase down the ramp, set it with the others, straighten up, and keep on going. Nobody looks at the person carrying the bags.`,
    trunk: () => `It’s dark and it smells of cedar. You’re lifted, tilted, dropped, wheeled and dropped again. When it’s been quiet for a long time you push up the lid. ${where}.`,
    lunch: () => `There’s a gangway, a clipboard, and an empty stool with half a sandwich on it. You leave the sandwich. You’re not an animal.`,
    bluff: () => 'You say you’ll only be a minute. It’s a terrible thing to say. It works, because there’s a queue behind you, and because you’re already past ' + (o.gate === 'dragan' ? 'her.' : 'him.'),
    job: () => `Mr. Santos needs a steward. He doesn’t ask where you’ve been working, because he’s seen you do it. There’s a form. Under “date of joining” you write today’s, and he looks at it a while, and stamps it.`,
    paid: () => `${who?.n} puts a chequebook on Mr. Finch’s desk and asks what a week costs. “They’re with me,” ${who?.p === 'she' ? 'she' : 'he'} says. “I should have said.” Mr. Finch writes 55, in ink. You’ve never seen a man so happy.`,
    again: () => `You meant to get off at ${last}. But you fell asleep, or you lost track, or you liked it. At four o’clock the engines start, and there are fifty new people aboard with their hats on, all going somewhere else. The manifest says 54.`,
    caught: () => today(S).last ? 'They’re polite about it. You sit in the Purser’s Office with a blanket and a plate of something hot, until two policemen come up the gangway, trying to look as if they do this all the time.' : `They’re polite about it. You sit in the Brig with a blanket and a plate of something hot until ${last}, where two policemen are waiting on the quay, trying to look as if they do this all the time.`,
  }[o.kind]?.() ?? `You walk off at ${where} with everyone else who’s walking off, and at five o’clock you watch her go without you.`);
  // What became of what you came for, and who it was all along. It's over now, so there's no harm in saying.
  if (S.goal.id !== 'passage') out.push((S.goal.done ? had : hadnt)[S.goal.id](G));
  return out;
}
export const won = S => S.over && !['caught', 'again', 'early'].includes(S.over.kind) && goalDone(S);
