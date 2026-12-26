import './nodom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inside, newGame, restore, tick, goTo, startReport, canEnter, evidence, end, end as end_, level, hour, odd, oddness, watchers, VOYAGES, OUTFITS } from '../js/world.js';
import { ROOMS, ROOM_LIST, CABINS, STAIRS, route, the } from '../js/ship.js';
import { start, actsHere, ACTS, drop, MEALS, give, wakesAt, wakeTime, wakeCall, callFor, trunkOdds, porterOdds, gossipTip } from '../js/acts.js';
import { challenge, gangwayScene, onGate, collapseScene, caughtScene, canTalk, talk, deskScene, foundScene, telegramScene, feeling } from '../js/talk.js';
import { ENDINGS, GOALS, endingText, won, goalSteps, goalLine, tipText, tipTimes, tipsKept, gaveAway, lesson, waysOff, TIPS } from '../js/goals.js';
import { advice, guide, gate, fits, cabins, aimed, tour, onTour, stopped, TOUR, nextUp, untilLabel, hint } from '../js/guide.js';
import { play } from './bots.mjs';
import { PORTS, START_PORT, HOME_PORT, TOPICS, LOST } from '../js/cast.js';
import { reason, was, next, KEYS } from '../js/noticed.js';
import { HEAR } from '../js/sound.js';
import { deal } from '../js/rng.js';
import { shipCode, readShip, again, wake, nameOf, tag, stopBusy, keepsake, nailed, awake, clock, docked, LEVELS } from '../js/world.js';
import { notebook, herePanel, placesSheet, ending, endSheet, dayAndTime, titleHTML, setupSheet, awaySheet, shareText, steady, scenePanel, albumSheet, howSheet, auditSheet, backPanel, menuSheet, aimLine } from '../js/ui.js';

// Runs the clock on with you out of the way, fed and rested.
const skip = (G, t) => { while (G.S.t < t) { Object.assign(G.S.me, { food: 90, rest: 90, neat: 90, hidden: true, wp: [] }); G.S.count = 0; tick(G, Math.min(10, t - G.S.t)); G.scene = null; G.S.audit = false; } G.S.me.hidden = false; G.out.length = 0; };
const put = (G, room) => Object.assign(G.S.me, { room, at: null, d: ROOMS[room].d, x: ROOMS[room].cx, lane: .5, wp: [], busy: null, asleep: null });
const last = G => (G.S.days.length - 1) * 1440;
const fresh = (o = {}) => newGame({ seed: 3, voyage: 'weekend', goal: 'passage', ...o });

test('54 people on the manifest, all with somewhere to sleep and a name of their own', () => {
  for (let seed = 1; seed <= 60; seed++) for (const voyage of Object.keys(VOYAGES)) {
    const G = newGame({ seed, voyage, goal: Object.keys(GOALS)[seed % 4] }), ps = Object.values(G.P);
    assert.equal(ps.length, 54); assert.equal(new Set(ps.map(p => p.n)).size, 54);
    for (const p of ps) if (!p.crew) assert.ok(ROOMS['c' + p.cabin] || ROOM_LIST.some(r => r.num === p.cabin), `${p.n} has no cabin`);
    assert.ok(!ps.some(p => p.cabin === G.S.noshow.cabin), 'the empty cabin isn’t empty');
  }
});

test('every room can be walked to, and only the locked ones stop you at the door', () => {
  for (const r of ROOM_LIST) {
    const G = fresh(); G.S.me.hidden = false; goTo(G, r.id);
    for (let i = 0; i < 90 && G.S.me.wp.length; i++) { G.S.me.food = G.S.me.rest = 90; for (const id in G.S.npc) G.S.npc[id].sus = 0; tick(G, 1); G.scene = null; }
    if (canEnter(G, r.id)) assert.equal(G.S.me.room, r.id, r.name); else assert.equal(G.S.me.at, r.id, `${r.name} should be locked`);
  }
});

test('changing your mind on the stairs still gets you there, on a deck, whichever step you’re on', () => {
  // By the way-points alone: every quarter of a deck, every staircase, every room. You only change deck on stairs that go there.
  for (const s of STAIRS) for (let d = s.lo; d <= s.hi; d += .25) for (const r of ROOM_LIST) for (const way of [1, -1]) {
    let x = s.x, now = d; for (const [k, v] of route({ x, d, lane: 0 }, r, { x: r.cx }, way)) { if (k === 'x') { assert.ok(!(now % 1), `off the ${s.name} at deck ${now} on the way to ${r.name}`); x = v; } else if (k === 'd') { const on = STAIRS.find(o => o.x === x); assert.ok(on && Math.min(now, v) >= on.lo && Math.max(now, v) <= on.hi, `no stairs there to ${r.name}`); now = v; } }
    assert.equal(now, r.d, `${s.name}, deck ${d}, to ${r.name}`);
  }
  // And really walking it: you can talk to whoever's there. A save from between two decks puts you on one.
  for (const [x, d, id] of [[820, 4.62, 'casino'], [820, 5.25, 'lobby'], [460, 2.75, 'lido'], [1135, 6.5, 'library'], [1135, .75, 'bag']]) {
    const G = fresh(); skip(G, 1440 + 700); Object.assign(G.S.me, { x, d, lane: 0, room: null, at: null, wp: [], food: 90, rest: 90 }); goTo(G, id); for (let i = 0; i < 200 && G.S.me.wp.length; i++) { tick(G, .5); G.scene = null; } assert.deepEqual([G.S.me.room, G.S.me.d], [id, ROOMS[id].d]); G.S.me.hidden = false; const who = inside(G, id).filter(p => canTalk(G, p)); if (['casino', 'lobby', 'lido'].includes(id)) assert.ok(who.length, `nobody to talk to in the ${id}`);
    Object.assign(G.S.me, { d: 4.78, room: 'casino', wp: [] }); G.S.npc.sal.wp = []; G.S.npc.sal.d = 1.3; const B = restore(JSON.parse(JSON.stringify(G.S))); assert.equal(B.S.me.d, 5); assert.equal(B.S.npc.sal.d, 1);
  }
  // Stopped on the stairs by a question, you walk on to the nearest deck afterwards.
  const G = fresh(), S = G.S; skip(G, 1440 + 700); Object.assign(S.me, { x: 820, d: 4.6, lane: 0, room: null, wp: [['d', 6]] }); Object.assign(S.npc.dragan, { x: 822, d: 4.6, lane: 0, room: null, wp: [], mode: 'approach', since: S.t, follow: 0, hold: 0, sus: 90 }); tick(G, 1); assert.equal(G.scene?.who, 'dragan'); G.scene = null; S.npc.dragan.mode = null; S.npc.dragan.hold = S.t + 30; tick(G, 2); assert.equal(S.me.d, 5);
});

test('a question always has two answers or more, whatever you’ve used up and wherever you are', () => {
  let some = 0;
  for (const muster of [0, 1]) for (const out of ['casual', 'steward']) for (const r of ROOM_LIST) for (const id of ['dragan', 'p4a', 'finch', 'keith']) {
    const G = fresh(), S = G.S; Object.assign(S.me, { room: r.id, d: r.d, x: r.cx, out, wp: [], bag: [] }); if (muster) S.muster = { until: S.t + 40 };
    const n = S.npc[id]; n.usedLine = { fresh: 1, cover: 1, lost: 1, wrong: 1 }; if (r.num) G.P[id].cabin = r.num;
    const q = challenge(G, id, muster ? 'muster' : undefined); assert.ok(q.opts.length > 1, `${q.opts.length} at ${r.name}, ${out}, asked by ${id}${muster ? ', at a muster' : ''}`);
    const quiet = q.opts.find(o => o.t === 'Say nothing'); if (quiet) { some++; const next = quiet.f(); assert.ok(next.opts.length); assert.ok(id === 'dragan' ? next.opts.some(o => o.t === 'Go quietly') : id === 'finch' ? S.count > 0 : n.mode === 'report', 'saying nothing got you off'); }
  }
  assert.ok(some > 20);
});

test('a chase ends when the bells do, and a borrowed sofa ends at nine', () => {
  const chased = () => { const G = fresh(), S = G.S; skip(G, 1440 + 700); Object.assign(S.me, { food: 95, rest: 95, room: 'bag', d: ROOMS.bag.d, x: ROOMS.bag.cx, wp: [] }); Object.assign(S.npc.dragan, { mode: 'chase', since: S.t, follow: 0, hold: 0, room: 'lido', d: 6, wp: [] }); S.chase = 'dragan'; return G; };
  let G = chased(), S = G.S; S.muster = { from: S.t + 1, to: S.t + 96 }; S.q.unshift({ t: S.t + 1, id: 'muster' }); tick(G, 3); assert.equal(S.npc.dragan.mode, null); assert.equal(S.chase, null, 'still running from somebody who’s stopped'); assert.ok(G.out.some(e => /The bells stop her/.test(e.text || '')), 'nobody said so');
  // Whatever stops her, you stop running; and with two of them after you, losing one isn't losing both.
  G = chased(); S = G.S; S.npc.dragan.mode = null; tick(G, 1); assert.equal(S.chase, null);
  G = chased(); S = G.S; Object.assign(S.npc.tomasz, { mode: 'chase', since: S.t + 60, follow: 0, hold: 0, room: 'lobby', wp: [] }); S.npc.dragan.since = S.t - 9; tick(G, 1); assert.equal(S.chase, 'tomasz');
  // The sofa. Asleep on it, awake in the cabin, and nowhere near it.
  for (const how of ['asleep', 'awake', 'away']) {
    G = fresh(); S = G.S; skip(G, 2 * 1440 + 480); Object.assign(S.me, { food: 95, rest: 20, out: 'casual' }); S.sofa = { cabin: 312, until: 2 * 1440 + 540 }; for (const id in S.npc) S.npc[id].warm = 90; put(G, how === 'away' ? 'bag' : 'c312'); if (how === 'asleep') { assert.ok(wakesAt(G) <= 2 * 1440 + 540, 'it says you’d sleep past nine'); start(G, 'sleep'); assert.ok(S.me.asleep); }
    for (let i = 0; i < 62; i++) { tick(G, 1); G.scene = null; } assert.equal(S.sofa, null); assert.equal(S.me.asleep, null); assert.equal(G.out.some(e => /want their sofa back/.test(e.text || '')), how !== 'away', how);
  }
});

test('somebody who came over to ask you something goes back to what they were doing', () => {
  let won = 0, lost = 0; const noon = fresh(); skip(noon, 1440 + 810); const then = JSON.stringify(noon.S);
  for (const id of ['dragan', 'keith', 'joon', 'odette', 'coral', ...Object.values(fresh().P).filter(p => !p.crew && !p.kid).slice(0, 8).map(p => p.id)]) for (let r = 1; r <= 6; r++) {
    // They cross the library to you, they ask, and you give the first answer with odds on it.
    const G = restore(JSON.parse(then)), S = G.S, me = S.me, n = S.npc[id]; put(G, 'library'); if (['library', 'ashore'].includes(n.plan[0].room)) continue;
    Object.assign(n, { room: 'library', d: me.d, x: me.x + 14, lane: me.lane, wp: [], mode: 'approach', since: S.t, follow: 0, hold: 0, cool: 0, sus: 90, sees: 1 }); for (const o in S.npc) if (o !== id) S.npc[o].sus = 0;
    tick(G, .25); assert.equal(G.scene?.who, id); S.r = r * 7919; const next = G.scene.opts.find(o => o.p).f(); G.scene = null; const yes = next.opts[0].t === 'Go'; if (!yes && id === 'dragan') continue;
    for (let i = 0; i < 12; i++) { for (const o in S.npc) S.npc[o].sus = 0; me.food = me.rest = 90; tick(G, .5); G.scene = null; }
    yes ? won++ : lost++; assert.ok(n.room !== 'library' || n.wp.length, `${id} is still standing there, ${yes ? 'satisfied' : 'on the way to the purser'}`);
  }
  assert.ok(won > 5 && lost > 5, `${won} satisfied, ${lost} not`);
});

test('a meal is the one you sat down to, even if it’s cleared away while you eat', () => {
  const next = { breakfast: 'lunch', lunch: 'tea', tea: 'supper', supper: 'breakfast' };
  for (const [name, a, b] of MEALS) for (const id of ['buffet', 'pocket']) for (const old of [0, 1]) {
    const G = fresh(), S = G.S; skip(G, 1440 + b * 60 - (id === 'buffet' ? 9 : 2)); put(G, 'lido'); Object.assign(S.me, { food: 20, rest: 90, bag: [] }); S.count = 0;
    assert.ok(actsHere(G).some(x => x.id === id), `no ${id} at ${name}`); start(G, id); if (old) delete S.me.busy.at; for (let i = 0; i < 25 && S.me.busy; i++) { for (const n in S.npc) S.npc[n].sus = 0; tick(G, 1); }
    assert.deepEqual(Object.keys(S.used).filter(k => k.startsWith(id)), [id + name]); if (id === 'buffet') assert.ok(S.me.food > 60 && !S.ledger.some(l => /Lido: one more (null|undefined)/.test(l.text)) && S.ledger.some(l => l.text.includes(`one more ${name} served`)));
    else assert.equal(S.me.bag.length, 1); skip(G, (next[name] === 'breakfast' ? 2 : 1) * 1440 + MEALS.find(m => m[0] === next[name])[1] * 60 + 5); put(G, 'lido'); assert.ok(actsHere(G).some(x => x.id === id), `${name} used up the ${next[name]}`);
  }
});

test('whoever comes over has a reason, and everywhere it’s shown it’s the biggest thing wrong with you', () => {
  // Alone in a room with one person, at a time and in some clothes: what they'd say was wrong.
  const see = (id, room, t, me = {}, npc = {}) => { const G = fresh({ voyage: 'cruise' }), S = G.S; S.t = t; put(G, room); Object.assign(S.me, { neat: 90, hidden: false }, me); for (const o in S.npc) S.npc[o].room = 'ashore'; Object.assign(S.npc[id], { room, d: ROOMS[room].d, x: S.me.x + 20, lane: .5, wp: [], pose: 'stand', what: 'work', arrived: true, cool: 0, hold: 0 }, npc); return G; };
  const noon = 1440 + 760, eve = 1440 + 1165, pax = Object.values(fresh({ voyage: 'cruise' }).P).find(p => !p.crew && !p.kid && p.nosy >= .8).id;
  for (const [k, words, ...at] of [
    ['zone', 'Passengers aren’t allowed in the Laundry.', 'odette', 'laundry', noon], ['zone', 'Passengers aren’t allowed on the Bridge.', 'pell', 'bridge', noon], ['cabin', 'You’re in a cabin that isn’t yours.', 'keith', 'c306', noon],
    ['dress', 'Everyone else is in evening clothes.', pax, 'dining', eve], ['placed', 'They keep seeing you, and can’t place you.', 'sal', 'library', noon, {}, { seen: [40, 0] }], ['neat', 'You look slept-in.', 'sal', 'library', noon, { neat: 10 }],
    ['uniform', 'You’re wearing their uniform, and they know everyone who has one.', 'odette', 'laundry', noon, { out: 'steward' }], ['misfit', 'Nobody in a boiler suit belongs in the Galley.', 'roux', 'galley', noon, { out: 'boiler' }],
    ['swim', 'You’re in a swimsuit indoors.', 'sal', 'library', noon, { out: 'swim' }], ['early', 'You’re in evening clothes in the daytime.', 'sal', 'library', noon, { out: 'formal' }], ['night', 'Nobody should be up at this hour.', 'dragan', 'library', 1440 + 150],
    ['boat', 'Passengers don’t climb into lifeboats.', 'gil', 'boat', noon], ['asleep', 'You’re asleep in a public room.', 'sal', 'library', 1440 + 1380, { asleep: { q: 0, dirt: 0, until: 9e9 } }],
  ]) {
    const G = see(...at), id = at[0], n = G.S.npc[id]; assert.equal(oddness(G, id)[2], k, words); assert.equal(reason(odd(G, id)), words);
    // They come over: the caption, the row and the question all say the same, and so does the yellow box while they're on the way.
    Object.assign(n, { sus: 80, mode: null }); G.out.length = 0; tick(G, .25); if (G.scene) continue; assert.equal(n.mode, 'approach', k); assert.ok(G.out.some(e => e.text?.endsWith(`is coming over. ${words}`)), k);
    if (!G.S.me.asleep) { const html = herePanel(G, {}); assert.ok(html.includes(`Coming for you. ${words}`), k); if (k !== 'zone') assert.ok(guide(G).why.includes(words), guide(G).why); }
    G.scene = talk(G, id); assert.ok(scenePanel(G).includes(`Why they’re asking: ${words[0].toLowerCase()}${words.slice(1)}`), k);
  }
  // Being seen doing something counts for more than how you look, for a while.
  const G = see('sal', 'laundry', noon), S = G.S; ACTS.rack.done(G, 'steward'); assert.equal(odd(G, 'sal').k, 'zone'); S.me.room = 'library'; assert.equal(reason(odd(G, 'sal')), 'They saw you take something.'); S.t += 91; assert.notEqual(odd(G, 'sal').k, 'took');
  for (const k of KEYS) for (const out of Object.keys(OUTFITS)) for (const at of ['laundry', null]) { const o = { k, at, out }; for (const s of [reason(o), was(o)]) assert.match(s, /^[A-Z].*[^.]\.$/, k); assert.match(next(o), /^[a-z].*[^.]$/, k); }
});

test('the dark in the Theatre says so, and dinner says what the waiters will notice', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 1290); put(G, 'theatre'); S.me.hidden = false; assert.ok(inside(G, 'theatre').length > 2); assert.equal(watchers(G).length, 0);
  const html = herePanel(G, { allFolk: true }); assert.match(html, /It’s dark\. Nobody can see you/); assert.match(html, /disabled><img[^>]*><span>[^<]*<small>Watching the show/);
  const sub = o => { const G = fresh({ voyage: 'cruise' }), S = G.S; S.t = 1440 + 1165; put(G, 'dining'); Object.assign(S.me, o.me); if (o.guest) S.table = 1; return actsHere(G).find(a => a.id === 'dinner').sub; };
  assert.equal(sub({}), 'Everyone’s dressed up, and a waiter asks'); assert.equal(sub({ me: { out: 'formal' } }), 'The waiter knows every table'); assert.equal(sub({ guest: 1, me: { out: 'formal' } }), 'You’re expected'); assert.match(sub({ guest: 1 }), /^You’re expected, but the waiters will notice your clothes$/);
});

test('somebody off to report you goes straight away, and describes what they saw', () => {
  // Every way of setting them off while you're talking: they're walking inside two minutes, whatever they were in the middle of.
  const who = G => Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid && !['ashore', null].includes(G.S.npc[id].room) && G.P[id].nosy < .9);
  for (const [t, desk] of [[1440 + 810, 'the purser'], [1440 + 1350, 'Security']]) for (const swap of [0, 1]) {
    const G = fresh(), S = G.S, me = S.me; skip(G, t); put(G, 'library'); const id = who(G), n = S.npc[id]; Object.assign(n, { room: 'library', d: me.d, x: me.x + 16, lane: .5, wp: [], warm: 60, hold: 0, mode: null, sus: 0, lastOut: 'boiler' }); n.know.name = 1;
    G.out.length = 0; G.scene = talk(G, id); startReport(G, id); G.scene = null; const x = n.x, said = G.out.filter(e => e.tone === 'bad').map(e => e.text); for (const o in S.npc) if (o !== id) S.npc[o].sus = 0; tick(G, 2); assert.equal(n.mode, 'report'); assert.ok(n.room !== 'library' || Math.abs(n.x - x) > 5, 'still standing there');
    if (swap) me.out = 'steward'; for (let i = 0; i < 200 && n.mode === 'report'; i++) { Object.assign(me, { food: 90, rest: 90, hidden: true }); for (const o in S.npc) if (o !== id) S.npc[o].sus = 0; tick(G, 1); G.scene = null; }
    assert.equal(S.wanted.out, 'casual', 'it’s what you had on when they saw you'); assert.match(S.ledger.at(-1).text, /a person in day clothes who couldn’t/);
    const line = G.out.filter(e => e.type === 'count').at(-1).text; assert.ok(line.includes(`has told ${desk} about someone in day clothes. `), line); assert.ok(line.includes(swap ? '. You’ve changed since. Good. Next time, ' : '. Wear something else, and next time '), line); assert.ok(line.includes(was(n.odd)) && line.endsWith(`${next(n.odd)}.`), line);
    assert.match(said[0], new RegExp(`is going to tell ${desk}\\. (He|She)’s (in .*, |on the .*, |at the .*, )?on the way (to the Lobby|there)\\. Catch (him|her) and talk\\.$`));
  }
});

test('a tray’s there for the taking with the pass key or without, and so’s the key on a steward’s cart', () => {
  const walk = (G, id) => { goTo(G, id); for (let i = 0; i < 90 && G.S.me.wp.length; i++) { Object.assign(G.S.me, { food: 90, rest: 90 }); for (const n in G.S.npc) G.S.npc[n].sus = 0; tick(G, 1); G.scene = null; } return actsHere(G); };
  for (const key of [0, 1]) for (const c of CABINS) {
    const G = fresh(), S = G.S; skip(G, 1440 + 560); S.trays = { [c.num]: 'Toast, with one bite gone' }; S.me.bag = key ? [{ k: 'passkey', n: 'Pass key' }] : []; put(G, 'lobby');
    const a = walk(G, c.id).find(a => a.id === 'tray'); assert.ok(a, `no tray at ${c.num}${key ? ' with the key' : ''}`); S.me.food = 30; start(G, 'tray', a.arg); for (let i = 0; i < 4; i++) { for (const n in S.npc) S.npc[n].sus = 0; tick(G, 1); G.scene = null; } assert.ok(S.me.bag.some(b => b.n === 'Toast, with one bite gone')); assert.deepEqual(S.trays, {});
  }
  // Any cabin a steward's in the middle of cleaning. They've propped the door, so you're inside with them.
  let carts = 0; for (const t of [560, 620, 680, 740]) { const G = fresh(), S = G.S; skip(G, 1440 + t); S.me.bag = []; const id = Object.keys(S.npc).find(id => S.npc[id].what === 'clean' && S.npc[id].arrived && ROOMS[S.npc[id].room]?.num); if (!id) continue; const r = S.npc[id].room; put(G, r); carts++; const a = actsHere(G).find(a => a.id === 'cart'); assert.ok(a, `no cart in ${r}`); assert.equal(a.arg, ROOMS[r].num); S.npc[id].room = 'mess'; assert.ok(!actsHere(G).some(a => a.id === 'cart'), 'a cart, and no steward'); } assert.ok(carts > 1, `${carts} being cleaned`);
  // And when you're starving, with the key, the box sends you to one, but not into a cabin with somebody in it.
  const G = fresh(), S = G.S; skip(G, 1440 + 660); put(G, 'lobby'); S.me.bag = [{ k: 'passkey', n: 'Pass key' }]; S.me.food = 12; const busy = CABINS.find(c => inside(G, c.id).length), free = CABINS.find(c => !inside(G, c.id).length && !Object.values(S.npc).some(n => n.plan.slice(0, 3).some(p => p.room === c.id)));
  assert.ok(busy && free); S.trays = { [free.num]: 'Toast, with one bite gone' }; let s = guide(G); assert.equal(s.act, 'tray'); assert.equal(s.room, free.id); S.trays = { [busy.num]: 'Toast, with one bite gone' }; s = guide(G); assert.notEqual(s.act, 'tray');
});

test('a full bag costs you nothing: no chance used up, nothing promised you don’t get', () => {
  const six = () => Array.from({ length: 6 }, (_, i) => ({ k: 'food', n: `Roll ${i + 1}`, v: 5 })), calm = G => { for (const n in G.S.npc) G.S.npc[n].sus = 0; };
  const noon = fresh(); skip(noon, 1440 + 1050); const then = JSON.stringify(noon.S), seen = new Set();
  for (const r of ROOM_LIST) for (const t of [0, 1]) {
    const G = restore(JSON.parse(then)), S = G.S; if (t) S.t = 1440 + 780; if (r.id === 'bag') S.flags.trunk = 1; if (r.id === 'spa') Object.assign(S.npc.vane, { room: 'spa' }); if (r.num) S.trays[r.num] = 'Toast, with one bite gone'; put(G, r.id); S.me.bag = []; const free = actsHere(G).map(a => a.id + a.arg);
    S.me.bag = six(); for (const a of actsHere(G)) { if (a.sub === 'Your bag’s full') { seen.add(a.id); assert.ok(a.off, a.id); } else if (ACTS[a.id].adds && !a.off) assert.fail(`${a.id} in ${r.name} isn’t stopped`); assert.ok(free.includes(a.id + a.arg)); }
    // Whatever you can still press either does something, or leaves everything as it was.
    for (const a of actsHere(G).filter(a => ['look', 'trunk'].includes(a.id))) for (let seed = 1; seed < 9; seed++) {
      const B = restore(JSON.parse(JSON.stringify(S))), s = B.S; s.r = seed * 991; s.lost.forEach((l, i) => { if (!i) l.room = r.id; }); if (seed > 4 && a.id === 'trunk') { s.flags.trunk = 2; s.flags.noshow = 1; } const was = s.flags.trunk; ACTS[a.id].done(B, a.arg, s.t); assert.equal(s.me.bag.length, 6);
      const line = B.out.filter(e => e.type === 'say').at(-1)?.text || ''; if (!/still there/.test(line)) continue; seen.add(a.id + ' left'); assert.ok(a.id === 'look' ? s.used['look' + r.id] === undefined : s.flags.trunk === was, line);
      const what = line.split(/[.,]/)[0]; s.me.bag = []; B.out.length = 0; ACTS[a.id].done(B, a.arg, s.t); assert.equal(s.me.bag.length, 1, `it said it was still there: ${line}`); assert.ok(B.out.some(e => e.text?.startsWith(what) || what === 'A fruitcake'), what);
    }
  }
  for (const id of ['pocket', 'galley', 'tin', 'rack', 'costume', 'robe', 'passkey', 'sauna', 'borrow', 'tray', 'look left', 'trunk left']) assert.ok(seen.has(id), `never tried ${id}`);
  // The desk's cards go in whatever you're carrying. A friend's plate waits till you've room, and says so.
  let G = restore(JSON.parse(then)), S = G.S; put(G, 'lobby'); S.me.bag = six(); S.flags.noshow = S.flags.nohome = 1; for (let i = 1; i < 60 && !S.id; i++) { S.flags.burnt = 0; delete S.used.desk; S.r = i; const o = deskScene(G, 'bea').opts[0].f().opts.find(o => o.s === 'You know this one'); o.f(); } assert.ok(S.id && S.me.bag.some(b => b.k === 'idcard')); assert.match(herePanel(G, {}), /Your bag’s full/);
  const id = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid); S.id = null; S.t = 1440 + 780; Object.assign(S.npc[id], { warm: 50, told: 'vague', sus: 0 }); S.npc[id].know.name = 1; const plate = o => /something from the buffet/.test(o.t); let q = talk(G, id).opts.find(plate); assert.ok(q.off && q.s === 'Your bag’s full'); S.me.bag = []; q = talk(G, id).opts.find(plate); assert.ok(!q.off); q.f(); assert.equal(S.me.bag.length, 1);
});

test('looking around the Sick Bay always finds the files, whatever else has been left there', () => {
  let both = 0; for (let seed = 1; seed <= 200; seed++) {
    const G = fresh({ seed, voyage: seed % 2 ? 'cruise' : 'weekend' }), S = G.S, l = S.lost.find(l => l.room === 'medical'), look = () => { G.out.length = 0; start(G, 'look'); while (S.me.busy) { for (const id in S.npc) S.npc[id].sus = 0; tick(G, 1); G.scene = null; } return G.out.filter(e => e.type === 'say').map(e => e.text); }; S.t = 1440 + 720; S.q = []; put(G, 'medical'); S.me.food = S.me.rest = 90;
    if (l) S.me.bag = Array.from({ length: 6 }, (_, i) => ({ k: 'food', n: `Roll ${i + 1}`, v: 5 })); let said = look(); assert.ok(S.flags.nohome, `seed ${seed}: ${said}`); assert.ok(said[0].includes(S.noshow.home), said[0]); if (!l) { assert.equal(said.length, 1); continue; }
    // With a full bag you've still read them, and what's left there is still there. With room, it's the same press.
    both++; assert.match(said[1], /Your bag’s full\. .* still there\.$/); assert.ok(!l.got && actsHere(G).some(a => a.id === 'look')); S.me.bag = []; said = look(); assert.equal(said.length, 1); assert.ok(l.got && S.me.bag.length === 1);
    delete S.flags.nohome; S.tips = []; delete S.used.lookmedical; l.got = 0; S.me.bag = []; said = look(); assert.equal(said.length, 2); assert.ok(said[0].includes(S.noshow.home) && l.got && !actsHere(G).some(a => a.id === 'look'), said.join());
  }
  assert.ok(both > 20, `${both}`);
});

test('what you leave behind can be got back', () => {
  const G = fresh(), S = G.S; skip(G, 1035); put(G, 'linen3'); assert.ok(actsHere(G).some(a => a.id === 'passkey')); ACTS.passkey.done(G); assert.ok(!actsHere(G).some(a => a.id === 'passkey')); const i = S.me.bag.findIndex(b => b.k === 'passkey');
  G.out.length = 0; drop(G, i); assert.match(G.out.at(-1).text, /back on its nail, in the Linen Locker on A Deck/); assert.ok(actsHere(G).some(a => a.id === 'passkey'), 'the nail’s empty');
  const l = S.lost[0]; put(G, l.room); ACTS.look.done(G); assert.equal(l.got, 1); put(G, 'casino'); S.used.lookcasino = S.t; drop(G, S.me.bag.findIndex(b => b.k === 'lost')); assert.ok(actsHere(G).some(a => a.id === 'look')); ACTS.look.done(G); assert.equal(l.got, 1); assert.ok(S.me.bag.some(b => b.id === l.id));
});

test('the same start and the same moves give the same voyage, and a save carries on where it left off', () => {
  const run = save => {
    let G = fresh({ goal: 'letter' });
    for (let i = 0; i < 400; i++) { G.S.me.food = G.S.me.rest = 80; if (i % 25 === 0 && !G.scene) goTo(G, ROOM_LIST[(i * 7) % ROOM_LIST.length].id); tick(G, 3); if (G.scene) { const n = G.scene.opts[0].f(); G.scene = G.S.over ? null : n || null; } G.S.audit = false; if (save && i === 210) { G.scene = null; G = restore(JSON.parse(JSON.stringify(G.S))); } else if (i === 210) G.scene = null; }
    delete G.S.auditNote; return JSON.stringify(G.S);
  };
  const a = run(false); assert.equal(run(false), a); assert.equal(run(true), a);
});

test('the purser gets surer as evidence comes in, and stops at a hundred', () => {
  const G = fresh(); assert.equal(level(G.S), 0);
  evidence(G, 30, 'a'); assert.ok(G.S.count > 0 && level(G.S) >= 1); for (let i = 0; i < 9; i++) evidence(G, 30, 'b' + i);
  assert.equal(G.S.count, 100); assert.ok(G.S.ledger.length >= 10);
});

test('what the passengers tell the purser about your cabin is what you told them', () => {
  // You're seen by some passengers all day and by nobody else, and each of them was told a cabin, or fobbed off, or never asked.
  const tell = (...told) => { const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 1379); put(G, 'bag'); S.me.hidden = true; for (const n of Object.values(S.npc)) n.seenToday = 0;
    Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid).slice(0, told.length).forEach((id, i) => Object.assign(S.npc[id], { seenToday: 20, warm: 0, told: told[i] })); tick(G, 2); assert.ok(S.audit); return [S.ledger.at(-1).text, G]; };
  const START = /^(\w+( \w+){0,3}) passengers mention someone they keep seeing about\. /, cabin = (...told) => { const [t] = tell(...told); assert.match(t, START); return t.replace(START, ''); };
  assert.equal(cabin(null, 'vague', undefined), 'None of them knows which cabin.');
  assert.equal(cabin(202, null, 202, 202, 'vague'), 'Three of them say cabin 202. The rest couldn’t say.'); assert.equal(cabin(202, null, null), 'One of them says cabin 202. The rest couldn’t say.'); assert.equal(cabin(202, 202, null), 'Two of them say cabin 202. The other couldn’t say.'); assert.equal(cabin(202, 202, 202), 'They all say cabin 202.'); assert.equal(cabin(202, 202), 'They both say cabin 202.');
  assert.equal(cabin(202, 303), 'No two of them agree on the cabin.'); assert.equal(cabin(202, 303, 304), 'No two of them agree on the cabin.'); for (const told of [[202, 202, 303], [202, 303, null]]) assert.equal(cabin(...told), 'They don’t agree on the cabin.');
  assert.match(tell(...Array(12).fill(null))[0], /^A dozen passengers/); assert.match(tell(...Array(15).fill(202))[0], /^More than a dozen passengers .* They all say cabin 202\.$/);
  // His page says what to do about it, in the words the last page would use, every night; and the first night, why they noticed.
  const [, G] = tell(202, 202); for (const first of [true, false]) { const h = auditSheet(G, first); assert.match(h, /Spend less time in crowded rooms until you have a key card\./); assert.equal(/They noticed you because/.test(h), first); } G.S.ledger.pop(); assert.doesNotMatch(auditSheet(G, true), /crowded rooms/);
});

test('nothing in the purser’s ledger is worth nothing, or minus nothing', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 1130); Object.assign(G0.S.flags, { noshow: 1, nohome: 1 }); const kept = JSON.stringify(G0.S), printed = G => [auditSheet(G, false), notebook(G, 'count')].map(h => h.match(/<b>([^<]*)<\/b><\/li>/)[1]);
  for (const [count, says] of [[0, ''], [.3, ''], [.7, ''], [1.2, '−1'], [40, '−16']]) for (const how of ['card', 'pen']) {
    const G = restore(JSON.parse(kept)), S = G.S, n = how === 'pen' && count > 30 ? '−30' : says; S.ledger = []; S.lastAudit = S.t - 1; S.count = count; if (how === 'pen' && !count) continue;
    if (how === 'card') { put(G, 'lobby'); for (const id of ['bea', 'finch']) Object.assign(S.npc[id], { room: id === 'bea' ? 'lobby' : 'office', what: id === 'bea' ? 'desk' : 'work', mode: null, sus: 0 }); for (let i = 0; i < 30 && !S.id; i++) { S.r = i * 7919; delete S.used.desk; S.flags.burnt = 0; const c = deskScene(G, 'bea').opts.find(o => o.t.includes(S.noshow.n)).f(); S.count = count; c.opts.find(o => o.s === 'You know this one').f(); } S.ledger = S.ledger.slice(-1); }
    else { put(G, 'office'); for (const n of Object.values(S.npc)) if (n.room === 'office') n.room = 'sun'; ACTS.ledger.done(G); }
    assert.equal(S.ledger.length, 1); assert.ok(!Object.is(S.ledger[0].n, -0)); assert.deepEqual(printed(G), [n, n], `${how}, with the count at ${count}`);
    if (how === 'card') assert.equal(S.ledger[0].text, `${S.noshow.n}, ${S.noshow.cabin}: aboard after all. ${says ? 'That accounts for a good deal' : 'One less to look for'}.`);
  }
});

test('there’s a way to every ending', () => {
  const got = new Set();
  // Tries a thing on a run of different voyages until it comes off (most of these are a matter of odds).
  const reach = (kind, fn) => { for (let seed = 1; seed < 40; seed++) { const G = fresh({ seed }); fn(G); if (G.S.over?.kind === kind) { got.add(kind); assert.ok(endingText(G).every(t => t && !/undefined/.test(t)), kind); return; } } assert.fail(`never got to “${ENDINGS[kind].n}”`); };
  const ashore = (G, re, before = () => {}) => { skip(G, last(G) + 540); before(); put(G, 'lobby'); G.S.npc.gil.room = 'lobby'; G.S.npc.gil.what = 'gate'; const s = gangwayScene(G), o = s.opts.find(o => re.test(o.t)); assert.ok(o, `${re}: ${s.opts.map(o => o.t)}`); o.f(); };
  const pal = G => Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid);
  reach('card', G => ashore(G, /your key card/, () => { G.S.id = { n: G.S.noshow.n, cabin: G.S.noshow.cabin }; }));
  reach('borrowed', G => { give(G, { k: 'card', n: 'Somebody’s key card', cabin: 301, who: pal(G) }); ashore(G, /you borrowed/); });
  reach('family', G => { G.S.npc[pal(G)].ally = 1; ashore(G, /^Walk down with/); });
  reach('bluff', G => ashore(G, /only be a minute/));
  reach('porter', G => { skip(G, last(G) + 475); G.S.me.out = 'steward'; put(G, 'bag'); const a = actsHere(G).find(a => a.id === 'porter'); assert.ok(a); start(G, 'porter'); for (let i = 0; i < 12 && G.S.me.busy; i++) tick(G, 1); });
  reach('trunk', G => { skip(G, last(G) - 120); put(G, 'bag'); assert.ok(actsHere(G).find(a => a.id === 'intrunk')); start(G, 'intrunk'); for (let i = 0; i < 12 && G.S.me.busy; i++) tick(G, 1); });
  reach('lunch', G => { skip(G, last(G) + 700); put(G, 'lobby'); for (const id of ['gil', 'dragan', 'finch', 'bea']) G.S.npc[id].room = 'galley'; gangwayScene(G).opts[0].f(); });
  reach('job', G => { skip(G, last(G) + 540); G.S.flags.job = 1; put(G, 'galley'); G.S.npc.santos.room = 'galley'; start(G, 'signon'); for (let i = 0; i < 12 && G.S.me.busy; i++) tick(G, 1); });
  reach('paid', G => { G.S.npc[pal(G)].ally = 1; put(G, 'lobby'); caughtScene(G, 'dragan', 'card').opts.find(o => /^Ask for/.test(o.t)).f(); });
  reach('early', G => { skip(G, 1440 + 700); if (!G.S.days[1].port) return; put(G, 'lobby'); for (const id of ['gil', 'dragan', 'finch', 'bea']) G.S.npc[id].room = 'galley'; gangwayScene(G).opts[0].f(); });
  reach('again', G => { skip(G, last(G) + 700); let i = 0; while (!G.S.over && i++ < 200) { Object.assign(G.S.me, { food: 90, rest: 90, hidden: true }); G.scene = null; tick(G, 4); } });
  reach('caught', G => { put(G, 'lobby'); caughtScene(G, 'dragan', 'card').opts.find(o => /quietly/.test(o.t)).f(); });
  assert.deepEqual([...got].sort(), Object.keys(ENDINGS).sort());
  const G = fresh(); end(G, 'card', {}); assert.ok(won(G.S));
});

test('questions always have at least two answers, and going under wakes you in the Sick Bay', () => {
  for (const id of Object.keys(fresh().P)) { const G = fresh(); if (G.P[id].kid) continue; put(G, 'lido'); const s = challenge(G, id); assert.ok(s.opts.length >= 2, G.P[id].n); for (const o of s.opts) assert.ok(o.p === undefined || (o.p > 0 && o.p < 1)); }
  const G = fresh(); put(G, 'gym'); const s = collapseScene(G, 'food'); s.opts[0].f(); assert.equal(G.S.me.room, 'medical'); assert.ok(hour(G.S) >= 0);
});

test('she sails from one port and ends at another, and nothing calls the last port home', () => {
  assert.ok(START_PORT && START_PORT !== HOME_PORT && !PORTS.includes(START_PORT));
  for (const voyage of Object.keys(VOYAGES)) for (const goal of Object.keys(GOALS)) for (const seed of [1, 2, 3]) {
    const G = newGame({ seed, voyage, goal }), S = G.S, end = S.days.length - 1, lines = [];
    assert.equal(S.days[end].port, HOME_PORT); assert.ok(!S.days.some(d => d.port === START_PORT), 'she calls in again where she started');
    assert.match(notebook(G, 'today'), new RegExp(`Sail from ${START_PORT}`));
    for (let D = 0; D <= end; D++) { if (D) { G.out.length = 0; const say = []; while (S.t < D * 1440 + 560) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true, wp: [] }); S.count = 0; tick(G, 10); G.scene = null; } for (const e of G.out) if (e.text) say.push(e.text); lines.push(...say); } lines.push(notebook(G, 'today'), notebook(G, 'why'), advice(G), ...goalSteps(G).map(s => s.t)); }
    for (const kind of Object.keys(ENDINGS)) { S.over = { kind, t: S.t }; const who = Object.keys(S.npc).find(id => !G.P[id].crew); S.over.who = who; lines.push(ENDINGS[kind].n, ENDINGS[kind].d, endSheet(G, true)); }
    for (const l of lines) assert.ok(!/\bhome\b(?! town)|[Rr]ound again|Sail again/i.test(l.replace(/data-do="home"|“Where’s home\?”/g, '')), l.match(/.{0,60}(\bhome\b|[Rr]ound again|Sail again).{0,60}/i)?.[0]);
  }
});

test('the people in a room keep their places, and only somebody on their way over moves up', () => {
  const none = () => false; assert.deepEqual(steady([], ['a', 'b', 'c'], none), ['a', 'b', 'c']); assert.deepEqual(steady(['a', 'b', 'c'], ['c', 'd', 'b', 'a'], none), ['a', 'b', 'c', 'd']);
  assert.deepEqual(steady(['a', 'b', 'c'], ['e', 'c', 'a'], none), ['a', 'c', 'e']); assert.deepEqual(steady(['a', 'b', 'c'], ['a', 'b', 'c'], id => id === 'c'), ['c', 'a', 'b']);
  // Whoever's under the yellow box leaves their place empty if they had one. When it's somebody else's turn, they go back to it, or take the place of whoever it is now.
  assert.deepEqual(steady([], ['a', 'b', 'c'], none, 'a', null), ['b', 'c']); assert.deepEqual(steady(['b', 'c', 'd'], ['a', 'b', 'c', 'd'], none, 'c', 'a'), ['b', 'a', 'd']); assert.deepEqual(steady(['b', 'a', 'd'], ['a', 'b', 'c', 'd'], none, 'c', 'c'), ['b', 'a', 'd']);
  assert.deepEqual(steady(['b', 'c', 'd'], ['b', 'c', 'd'], none, 'c', null), ['b', 'c', 'd']); assert.deepEqual(steady(['b', 'c', 'd'], ['b', 'c', 'd'], none, null, 'c'), ['b', 'c', 'd']); assert.deepEqual(steady(['b', 'c', 'd'], ['a', 'b', 'c', 'd'], none, null, 'a'), ['b', 'c', 'd', 'a']); assert.deepEqual(steady(['b', 'c', 'd'], ['b', 'c', 'd'], id => id === 'd', 'd', null), ['b', 'c', 'd']);
  // Whoever the box means is there to be tapped, straight under it, and nobody's shown or counted twice.
  const G = fresh(); skip(G, 1440 + 760); put(G, 'lido'); const s = guide(G), ids = inside(G, 'lido'); if (s.who) { for (const folk of [undefined, [...ids.filter(id => id !== s.who), s.who], [s.who, ...ids.filter(id => id !== s.who)]]) { const h = herePanel(G, { folk }), seen = h.match(/class="person[^"]*" data-do="talk" data-arg="\w+"/g).map(b => b.split('"').at(-2)); assert.match(h, /<\/button><div class="named"><button type="button" class="person[^"]* next"/); assert.equal(seen[0], s.who); assert.equal(new Set(seen).size, seen.length); assert.equal(+h.match(/and (\d+) more/)[1], ids.length - seen.length); assert.equal(/class="gap"/.test(h), folk?.[0] === s.who); } }
  assert.ok(ids.length > 8 && s.who, 'nobody at lunch');
});

test('everybody forgets one of the times they’ve asked you each night, and the question says if they’ve asked before', () => {
  const G = fresh({ voyage: 'long' }), S = G.S, id = 'magnus', n = S.npc[id]; skip(G, 1440 + 600);
  const ask = () => { put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); Object.assign(n, { warm: 0, saw: null, odd: null, mode: null }); S.count = 0; const c = challenge(G, id); return { ...c, lost: c.opts.find(o => /completely lost/.test(o.t)), page: scenePanel({ ...G, scene: c }) }; };
  let c = ask(); const fresh1 = c.lost.p; assert.equal(c.hint, ''); assert.doesNotMatch(c.page, /asked you/); c.lost.f(); Object.assign(n, { mode: null, sus: 0 });
  c = ask(); assert.equal(c.hint, 'He’s asked you before, so he’s harder to convince, and an excuse you’ve used on him won’t work again.'); assert.ok(c.page.includes('He’s asked you before')); assert.equal(c.lost, undefined);
  c = ask(); assert.match(c.hint, /^He’s asked you twice before/); c = ask(); assert.match(c.hint, /^He’s asked you three times before/); assert.equal(n.challenged, 4);
  // One a night. The old answers come back with the last of them, and as good as they ever were.
  for (let left = 3; left >= 0; left--) { skip(G, (4 - left + 1) * 1440 + 300); assert.equal(n.challenged, left); assert.equal(!!n.usedLine.lost, left > 0, `${left} left`); }
  c = ask(); assert.equal(c.hint, ''); assert.equal(c.lost.p, fresh1); skip(G, 7 * 1440 + 300); assert.equal(n.challenged, 0, 'forgot something that never happened');
  // With nothing of yours used up it doesn't say there is, and they're he or she.
  Object.assign(S.npc.dee, { challenged: 1, usedLine: {} }); assert.equal(challenge(G, 'dee').hint, `${G.P.dee.p === 'she' ? 'She' : 'He'}’s asked you before, so ${G.P.dee.p}’s harder to convince.`);
});

test('when one of them believes you, the others on their way over turn back, except Security, and if you’re not believed they all still come', () => {
  const scene = (room, ids, h = 10) => { const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + h * 60); put(G, room); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); S.id = { n: 'A. Person', cabin: 301 }; for (const id in S.npc) if (S.npc[id].room === room) Object.assign(S.npc[id], { room: 'dining', d: ROOMS.dining.d, x: ROOMS.dining.cx, wp: [], mode: null, sus: 0 });
    ids.forEach((id, i) => Object.assign(S.npc[id], { room, d: S.me.d, x: S.me.x + 30 + 12 * i, lane: .5, wp: [], hold: 0, warm: 0, ally: 0, know: {}, sus: 90, cool: 0, mode: 'approach', since: S.t, odd: { k: 'place' } })); G.out.length = 0; return G; };
  const lines = G => G.out.filter(e => e.type === 'say').map(e => e.text), say = (G, id, re) => challenge(G, id).opts.find(o => re.test(o.t)).f();
  // Two of them and Security, and one in the next room.
  let G = scene('bridge', ['vane', 'finch', 'dragan']), S = G.S; Object.assign(S.npc.magnus, { room: 'ward', d: ROOMS.ward.d, x: ROOMS.ward.cx, mode: 'approach', sus: 90, warm: 0, know: {} });
  say(G, 'vane', /^Show your key card/); assert.deepEqual(['finch', 'dragan', 'magnus'].map(id => S.npc[id].mode), [null, 'approach', 'approach']); assert.deepEqual(lines(G), ['The purser heard that, and goes back to work.']); assert.ok(S.npc.finch.sus <= 18 && S.npc.dragan.sus === 90);
  // They really do go, and aren't back with the same question for a good while. The plural, and people with no work to go back to.
  Object.assign(S.npc.dragan, { mode: null, sus: 0, cool: S.t + 900 }); S.npc.magnus.mode = null; S.npc.magnus.sus = 0; for (let i = 0; i < 30; i++) { Object.assign(S.me, { food: 90, rest: 90 }); tick(G, 1); assert.ok(S.npc.finch.mode !== 'approach' && G.scene?.who !== 'finch', 'he came anyway'); }
  G = scene('mess', ['magnus', 'joon', 'keith', 'odette'], 10.5); say(G, 'magnus', /^Show your key card/); assert.match(lines(G)[0], /^The \S.*, the .+ and the .+ heard that, and go back to work\.$/);
  const [pax] = Object.keys(G.P).filter(id => !G.P[id].crew && !G.P[id].kid); G = scene('library', ['joon', pax], 11); G.P[pax].nosy = 1; say(G, 'joon', /^Show your key card/); assert.match(lines(G)[0], / heard that, and leaves it there\.$/); assert.equal(G.S.npc[pax].mode, null);
  G = scene('mess', ['joon'], 10.5); say(G, 'joon', /^Show your key card/); assert.deepEqual(lines(G), [], 'nobody else was coming');
  // Not believed: whoever was coming still comes.
  G = scene('bridge', ['vane', 'finch']); G.S.id = null; for (let r = 1, c; r < 60; r++) { G.S.r = r; Object.assign(G.S.npc.vane, { mode: null, usedLine: {}, challenged: 0 }); c = challenge(G, 'vane'); c.opts.find(o => /completely lost/.test(o.t)).f(); if (G.S.npc.vane.mode === 'report') break; G.S.npc.finch.mode = 'approach'; } assert.equal(G.S.npc.vane.mode, 'report'); assert.equal(G.S.npc.finch.mode, 'approach'); assert.ok(!lines(G).at(-1).includes('heard that'));
});

test('once you’re reported they look for those clothes until the same time tomorrow, and it says so, and says once when they’ve stopped', () => {
  const G = fresh({ voyage: 'long' }), S = G.S; skip(G, 1440 + 900); put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); const n = S.npc.dragan, before = S.t, said = f => G.out.filter(e => f.test(e.text || '')).map(e => e.text), stops = /have stopped looking/;
  Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], odd: null, warm: 0, ally: 0, know: {} }); G.out.length = 0; startReport(G, 'dragan', 'took'); assert.deepEqual(S.wanted, { out: 'casual', until: before + 1440 });
  assert.match(G.out.find(e => e.type === 'count').text, /^.* has written down someone in day clothes\. They saw you take something\. The crew will look for those clothes until this time tomorrow\. Wear something else, and next time /);
  // While they are, day clothes stand out to the crew, the box says how long for, and so does the Count page.
  const wary = () => { S.count = 60; put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual', hidden: false }); Object.assign(S.npc.joon, { room: 'library', d: S.me.d, x: S.me.x + 20, sus: 0, mode: null, cool: 0, warm: 0, ally: 0 }); return odd(G, 'joon').k; }; assert.equal(wary(), 'wanted');
  give(G, { k: 'outfit', o: 'formal', n: 'Evening clothes' }); S.t = 1440 + 1080; for (const id in S.npc) if (S.npc[id].room === 'library') S.npc[id].room = 'dining'; G.hint = null; const s = guide(G); assert.equal(s.why, 'The crew are looking for someone in day clothes until 15:00 tomorrow.'); assert.ok(notebook(G, 'count').includes('The crew are looking for someone in day clothes until 15:00 tomorrow.'));
  S.count = 80; assert.match(notebook(G, 'count'), /told what you were wearing/); assert.equal(level(S), 3);
  // A minute before, they still are. Then they've stopped, and it says so the once. Nothing says they're looking for you when they aren't.
  G.out.length = 0; const till = t => { while (S.t < t) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true, wp: [] }); S.count = 40; tick(G, Math.min(5, t - S.t)); G.scene = null; S.audit = false; } }, seen = []; const poll = t => { till(t); seen.push(...said(stops)); G.out.length = 0; };
  poll(before + 1439); assert.ok(S.wanted && !seen.length); poll(before + 1442); assert.equal(S.wanted, null); poll(before + 2000); assert.deepEqual(seen, ['The crew have stopped looking for someone in day clothes.']);
  assert.notEqual(wary(), 'wanted'); S.count = 80; assert.doesNotMatch(notebook(G, 'count'), /told what you were wearing|are looking for someone/);
  // Reported again and it's a day from then. In the last day it's until she sails. One kept from before there was an end gets a day.
  skip(G, 4 * 1440 + 600); startReport(G, 'finch', 'took'); const first = S.wanted.until; skip(G, 4 * 1440 + 1000); startReport(G, 'finch', 'took'); assert.equal(S.wanted.until, first + 400);
  skip(G, last(G) + 500); G.out.length = 0; startReport(G, 'finch', 'took'); assert.match(G.out.find(e => e.type === 'count').text, /The crew will look for those clothes until she sails\. /); assert.match(notebook(G, 'count'), /in day clothes until she sails\./);
  { const B = fresh({ voyage: 'cruise' }); B.S.t = 1440 + 700; B.S.wanted = { out: 'steward' }; const C = restore(JSON.parse(JSON.stringify(B.S))); assert.ok(notebook(C, 'count').includes('in a steward’s jacket until 11:40 tomorrow.')); tick(C, 1); assert.ok(Math.abs(C.S.wanted.until - C.S.t - 1440) < 2); }
  // When Security lose you it says the same, and to change only if you haven't.
  for (const swap of [0, 1]) { const B = fresh({ voyage: 'cruise' }), T = B.S; T.t = 1440 + 700; put(B, 'library'); Object.assign(T.npc.dragan, { room: 'library', d: T.me.d, x: T.me.x + 20, wp: [], mode: null, warm: 0 }); challenge(B, 'dragan').opts.find(o => o.t === 'Run').f(); if (swap) T.me.out = 'steward'; put(B, 'bag'); Object.assign(T.me, { food: 90, rest: 90, hidden: true }); Object.assign(T.npc.dragan, { since: T.t - 8, hold: 0 }); B.out.length = 0; tick(B, .5); assert.equal(B.out.find(e => /has lost you/.test(e.text || '')).text, `The chief of security has lost you. They’ll look for someone in day clothes until this time tomorrow${swap ? '' : ', so wear something else'}.`); }
  // Reported in the small hours, it's over in the small hours, and those belong to the night before: at breakfast that's tonight, not today.
  { const B = fresh({ voyage: 'long' }), page = t => { B.S.t = 2 * 1440 + t; return notebook(B, 'count').match(/in day clothes (.*?)\.</)[1]; }; B.S.wanted = { out: 'casual', until: 3 * 1440 + 90 }; assert.deepEqual([90, 239, 480, 1300, 1500].map(page), ['until 1:30 tomorrow night', 'until 1:30 tomorrow night', 'until 1:30 tonight', 'until 1:30 tonight', 'until 1:30 tonight']); B.S.wanted.until = 3 * 1440 + 1410; assert.deepEqual([1420, 1500, 1690].map(page), ['until 23:30 tomorrow', 'until 23:30 tomorrow', 'until 23:30 today']); }
});

test('getting caught says who, where and why, what gave you away, and one thing to do differently', () => {
  // Every way of being caught, in the middle of a voyage and in the last port.
  const at = (t, room = 'laundry', o = {}) => { const G = fresh({ voyage: 'cruise', ...o }), S = G.S; S.t = t; put(G, room); evidence(G, 10, 'Eleven passengers mention someone they keep seeing about.'); evidence(G, 2, 'Lido: one more lunch served than passengers aboard.'); evidence(G, 1, 'Stores: a tin short.'); return G; };
  const quietly = s => s.opts.find(o => o.t === 'Go quietly').f(), all = G => [...endingText(G), ...gaveAway(G).map(e => e.t), lesson(G)].join(' '), sea = 1440 + 760, G0 = fresh({ voyage: 'cruise' }), end = last(G0) + 600;
  for (const t of [sea, end]) {
    const G = at(t), S = G.S; let q = challenge(G, 'dragan'); S.r = 1; let s = q; while (s.ask !== 'card') { S.scene = null; q = challenge(G, 'dragan'); s = q.opts[0].f(); } quietly(s);
    assert.deepEqual([S.over.who, S.over.at, S.over.how, S.over.odd.k], ['dragan', 'laundry', 'card', 'zone']); assert.match(endingText(G)[0], /^Ms\. Dragan stopped you in the Laundry, and didn’t like the answer\. You were in day clothes\.$/);
    assert.deepEqual(gaveAway(G), [{ t: 'Passengers aren’t allowed in the Laundry.' }, { t: 'Eleven passengers mention someone they keep seeing about.', n: 10 }]);
    assert.equal(lesson(G), t === sea ? 'Next time, wear the right uniform there, or stay out.' : 'Next time, get a key card, make a friend who’ll walk you off, or climb into a trunk in the Baggage Hold the night before.');
    assert.equal(/until Port Amity/.test(endingText(G)[1]), t === sea); assert.match(endSheet(G, true), /What gave you away<\/h3>.*\+10<.*class="lesson">Next time/);
  }
  let G = at(sea, 'prom'); quietly(caughtScene(G, 'tomasz', 'chase')); assert.equal(endingText(G)[0], 'You ran, and Tomasz Zielinski caught up with you on the Promenade.');
  G = at(sea); G.S.flags.collapsed = 1; quietly(collapseScene(G, 'food')); assert.match(all(G), /collapsed twice.*eat more\. The Lido Buffet serves four times a day/); G = at(sea); G.S.flags.collapsed = 1; quietly(collapseScene(G, 'rest')); assert.match(lesson(G), /lie down before/);
  for (const ashore of [0, 1]) { G = at(sea); G.S.flags.collapsed = 1; if (ashore) G.S.npc.weiss.room = 'ashore'; quietly(collapseScene(G, 'food')); assert.equal(endingText(G)[0], `You collapsed twice. The second time, they sent for Ms. Dragan.`); }
  G = at(end, 'lobby'); quietly(caughtScene(G, 'dragan', 'gate')); assert.match(all(G), /stopped you at the gangway.*Next time, get a key card/);
  G = at(sea); G.S.count = 80; quietly(caughtScene(G, 'dragan', 'card')); assert.equal(lesson(G), 'Next time, spend less time in crowded rooms until you have a key card.', 'the biggest entry, once he’s 75% sure');
  G = at(end); end_(G, 'caught', { trunk: 1 }); assert.match(all(G), /opened the trunk.*nine times in ten/); G = at(sea); end_(G, 'caught'); assert.match(all(G), /^They’re polite about it/);
  // Every ending, with what you came for done and not done.
  for (const goal of Object.keys(GOALS)) for (const kind of Object.keys(ENDINGS)) for (const done of [false, true]) {
    G = at(end, 'lobby', { goal }); const S = G.S; S.goal.done = done; end_(G, kind, { who: Object.keys(S.npc).find(id => !G.P[id].crew), port: kind === 'early' ? 'Cape Thorn' : HOME_PORT }); const s = all(G), html = endSheet(G, true);
    assert.ok(!/undefined|null|NaN|\.\.|  /.test(s), s); assert.equal(lesson(G) === '', won(S), `${goal}, ${kind}, ${done}`); assert.equal(/class="lesson"/.test(html), !won(S)); assert.equal(/What gave you away/.test(html), kind === 'caught');
  }
});

test('a passenger you haven’t met is a man or a woman, and the crew go by their jobs', () => {
  const G = fresh({ voyage: 'cruise' }); for (const id in G.P) { const p = G.P[id], s = nameOf(G, id); assert.match(s, /^The [a-z]/); assert.ok(p.crew || tag(G, id) === p.d); assert.ok(!/,/.test(s), s); G.S.npc[id].know.name = 1; assert.equal(nameOf(G, id), p.n); }
  assert.ok(!Object.values(G.P).some(p => p.role && /nights/.test(nameOf(fresh(), p.id))));
});

test('the first voyage has a tour of six ideas on the box’s own steps, one at a time, and it’s over the first night', () => {
  for (const goal of ['passage', 'letter', 'ring', 'log']) for (const seed of [3, 21]) {
    let t = null, at = 0, done = 0; const shown = [], check = G => { const S = G.S; if (!t) { t = S.tour = []; const l = tour(G, { id: 'first', do: 'x' }); shown.push([l.k, l.n]); onTour(G, { id: 'first', do: 'x' }); } if (!S.tour) return;      // the player's on the first trunk before anybody's looked
      if (S.me.asleep && S.tour.includes('sleep') || S.t > 1440 + 240) { delete S.tour; at = S.t; return; }
      if (G.scene || S.me.busy || S.me.asleep) return; const s = guide(G), was = JSON.stringify(s), l = tour(G, s); assert.equal(JSON.stringify(s), was); const html = herePanel(G, {}); assert.ok(html.includes('Skip the tour')); assert.doesNotMatch(html, /clock starts/);
      // Between one idea and the next the line says how many you've done, and it only ever goes up.
      if (l.k) assert.ok(html.includes(`<span>First voyage, ${l.n} of 6</span>`) && html.includes(TOUR[l.k])); else assert.ok(html.includes(l.done ? `<span>First voyage, ${l.done} of 6 done</span>` : '<span>First voyage</span>') && !/class="idea"/.test(html), html);
      if (l.fresh) shown.push([l.k, l.n]); if (s.act === 'desk') assert.ok(!l.k, 'nobody can see you, at the front desk'); const n = onTour(G, s); if (n) { assert.equal(n, done + 1); done = n; assert.ok(herePanel(G, { ticked: n }).includes(`<span>Done: ${n} of 6</span>`)); } assert.equal(tour(G, s).done, done); };
    play({ seed, voyage: 'weekend', goal, style: 'box', check });
    assert.deepEqual(shown.slice(0, 3), [['shirt', 1], ['drill', 2], ['key', 3]], `${goal} ${seed}`); assert.equal(new Set(shown.map(s => s[0])).size, shown.length); assert.deepEqual(shown.at(-1), ['sleep', 6]); if (goal !== 'log') assert.equal(shown.length, 6, `${goal} ${seed}: ${shown}`); assert.ok(at > 0 && at < 1440 + 241, 'it went on after the first night');
  }
  const G = fresh(); assert.equal(tour(G, guide(G)), null); assert.doesNotMatch(herePanel(G, {}), /First voyage/);
  // Something that can't wait doesn't finish an idea, and the box moving on does. One you've finished with doesn't come round again.
  const B = fresh(), S = B.S; S.tour = []; const first = { id: 'first', do: 'x' }, hot = { id: 'stared', do: 'x', hot: 1 }, other = { id: 'idle', do: 'x', wait: 1 }; assert.deepEqual([onTour(B, first), tour(B, first).n, onTour(B, hot), tour(B, hot).k, onTour(B, {}), tour(B, first).k, onTour(B, other), tour(B, other).done, tour(B, first).k, onTour(B, other)], [0, 1, 0, undefined, 0, 'shirt', 1, 1, undefined, 0]);
  S.flags.trunk = 1; S.tour = []; S.learnt = 0; assert.equal(tour(B, first).k, undefined, 'the shirt’s out of the trunk'); S.waits = 1; assert.match(herePanel(B, {}), />The clock starts when you do\.</);
  // The first trunk waits for you, on a first voyage. The others don't, and on any other voyage it doesn't either.
  for (const [t, trunk, on, yes] of [[1014, 0, 1, true], [1100, 0, 1, true], [1014, 1, 1, false], [1014, 0, 0, false], [1100, 0, 0, false]]) { const C = fresh(); skip(C, t); C.scene = null; for (const id in C.S.npc) if (C.S.npc[id].room === 'bag') C.S.npc[id].room = 'ashore'; if (on) C.S.tour = []; C.S.flags.trunk = trunk; Object.assign(C.S.me, { food: 90, rest: 90, neat: 90 }); put(C, 'theatre'); assert.equal(guide(C).act === 'trunk', yes, `${t} ${trunk} ${on}: ${guide(C).do}`); }
  for (const s of Object.values(TOUR)) assert.ok(s.length < 105 && /^[A-Z].*\.$/.test(s), s);
});

test('asleep, the page says when you’ll wake and what’s worth getting up for, and it’s true', () => {
  const lie = (G, o = {}) => { Object.assign(G.S.me, { hidden: true, food: 80, rest: 20, ...o }); start(G, 'sleep'); return herePanel(G, {}); };
  let G = fresh({ voyage: 'cruise' }); skip(G, 1440 + 1400); put(G, 'bag'); let h = lie(G); const at = h.match(/You’ll wake about (\d+):(\d+), or if somebody finds you\./); assert.ok(at, h); assert.match(h, /Breakfast is on in the Lido Buffet from 7:00 until 10:00\./);
  for (const id in G.S.npc) G.S.npc[id].room = 'ashore'; const from = G.S.t; while (G.S.me.asleep && G.S.t < from + 700) { tick(G, 1); for (const id in G.S.npc) G.S.npc[id].room = 'ashore'; G.scene = null; G.S.audit = false; } assert.ok(Math.abs(G.S.t % 1440 - at[1] * 60 - at[2]) < 8, `said ${at[1]}:${at[2]}, woke ${G.S.t % 1440 / 60}`);
  G = fresh({ voyage: 'cruise', goal: 'log' }); skip(G, 1440 + 1400); put(G, 'bag'); assert.match(lie(G), /Old Pell shuts his eyes on the Bridge/); G.S.goal.shots.bridge = 1; assert.match(herePanel(G, {}), /Breakfast is on/);
  G = fresh({ voyage: 'cruise' }); skip(G, last(G) - 100); put(G, 'bag'); assert.match(lie(G), /The gangway opens at 8:30\./); skip(G, last(G) + 800); put(G, 'bag'); assert.match(lie(G, { rest: 5 }), /sleep past 16:00.*The gangway’s open until 16:00\./);
  G = fresh({ voyage: 'cruise' }); skip(G, 1440 + 780); put(G, 'bag'); assert.match(lie(G), /Lunch is on in the Lido Buffet until 14:30\./);
});

test('a button that always adds to the count says how much, and that’s what it adds', () => {
  const tried = new Set();
  for (const [day, h] of [[1, 10.6], [1, 13], [1, 19], [1, 22.2]]) { const then = fresh({ voyage: 'cruise' }); skip(then, day * 1440 + h * 60); const kept = JSON.stringify(then.S); for (const out of ['casual', 'steward']) for (const card of [false, true]) for (const r of ROOM_LIST) {
    if (r.num && r.num % 100 > 4) continue; const G = restore(JSON.parse(kept)), S = G.S; S.me.out = out; S.me.bag = []; S.npc.ivo.warm = S.npc.santos.warm = 60; if (card) S.id = { n: 'x', cabin: S.noshow.cabin }; give(G, { k: 'passkey', n: 'Pass key' }); if (r.id === 'linen3') S.me.bag = []; put(G, r.id); if (!inside(G, r.id).length || r.num) for (const id in S.npc) if (id !== 'weiss') S.npc[id].room = 'ashore';
    for (const a of actsHere(G)) {
      if (a.off || a.id === 'sleep' || a.id === 'nap' || a.id === 'desk' || a.id === 'gangway') continue; const B = restore(JSON.parse(JSON.stringify(S))); B.S.count = 0; for (const id in B.S.npc) B.S.npc[id].sus = 0; ACTS[a.id].done(B, a.arg, B.S.t); const n = B.S.count;
      if (a.cost) { assert.ok(n === a.cost || n === 0 && B.scene || a.id === 'cart' || n - a.cost === 9, `${a.id} said ${a.cost} and added ${n}`); if (n) tried.add(a.id); const html = herePanel(G, { counted: true }); assert.ok(html.includes(`>+${a.cost}</b>`)); assert.doesNotMatch(herePanel(G, { counted: false }), />\+\d<\/b>/); }
      else assert.ok(!n || ['pocket', 'trunk', 'sauna', 'cart', 'ledger'].includes(a.id), `${a.label} added ${n} and never said`);
    }
  } }
  for (const id of ['buffet', 'galley', 'messmeal', 'tin', 'dinner', 'sick', 'rack', 'costume', 'hat', 'passkey', 'borrow', 'ransack']) assert.ok(tried.has(id), `never tried ${id}`);
});

test('what people say fits the time, the place and who they are', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, says = (id, f) => { S.r += 1; return f(); }, id = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid && G.P[id].nosy > .4), sub = (room, act) => { put(G, room); return actsHere(G).find(a => a.id === act); };
  // Somebody you've talked to knows you, and asks accordingly.
  skip(G, 1440 + 560); put(G, 'library'); assert.match(challenge(G, id).text, /place you|who are you with/i); talk(G, id).opts.at(-1).f(); S.me.busy = null; for (let i = 0; i < 9; i++) { S.r += 77; S.npc[id].sus = 80; const s = challenge(G, id); assert.match(s.text, /never did say|We’ve talked/); assert.doesNotMatch(s.text, /place you/); }
  S.npc[id].told = 312; assert.match(challenge(G, id).text, /did you say|Remind me/); S.npc.dragan.spoke = 1; assert.match(challenge(G, 'dragan').text, /You again|We’ve met/);
  for (const [t, re] of [[560, /Enjoy your morning/], [800, /Enjoy your afternoon/], [1150, /Enjoy your evening/], [1500, /Get some sleep/]]) { S.t = 1440 + t; const seen = []; for (let i = 0; i < 60; i++) { S.r += 31; S.npc[id].challenged = 0; S.npc[id].usedLine = {}; const s = challenge(G, id).opts.find(o => /I’m in/.test(o.t)).f(); if (/Right you are/.test(s.text)) seen.push(s.text); S.npc[id].mode = null; } assert.ok(seen.length && seen.every(x => re.test(x)), seen[0]); }
  // The pass key's button says when, and so does the tip. The key's only drawn while it's there to take.
  S.t = 1440 + 660; let a = sub('linen3', 'passkey'); assert.ok(a.off); assert.equal(a.sub, 'The stewards are on. They’d miss it'); assert.equal(a.cost, 0); S.t = 1440 + 840; a = sub('linen3', 'passkey'); assert.ok(!a.off); assert.equal(a.sub, 'Opens every cabin'); assert.match(tipText(S, 'passkey'), /about one until six, and after nine at night/); S.me.bag = Array.from({ length: 6 }, () => ({ k: 'food', n: 'Roll', v: 1 })); assert.equal(sub('linen3', 'passkey').sub, 'Your bag’s full'); S.me.bag = [];
  // Food from the buffet while there's a buffet, and a chair at dinner while there's a dinner to come.
  Object.assign(S.npc[id], { warm: 50, told: 'vague', sus: 0, mode: null }); const can = re => talk(G, id).opts.some(o => re.test(o.t)); for (const [t, plate, chair] of [[1440 + 780, true, true], [1440 + 1010, true, true], [1440 + 1090, false, true], [1440 + 1160, false, false], [last(G) + 580, true, false]]) { S.t = t; S.table = null; assert.equal(can(/from the buffet/), plate, `plate at ${t}`); assert.equal(can(/your table tonight/), chair, `dinner at ${t}`); }
  // Nobody tells you their own business as if it were somebody else's.
  for (const [who, tip] of [['vane', 'sauna'], ['bea', 'bea'], ['finch', 'finch'], ['pell', 'pell'], ['odette', 'mint'], ['gil', 'trunk']]) { const B = fresh({ voyage: 'cruise', goal: 'log' }); skip(B, last(B) + 1); for (let i = 0; i < 400; i++) { B.S.tips = []; B.S.r = i * 97; gossipTip(B, who); assert.ok(!B.S.tips.includes(tip), `${who} told you about ${tip}`); } }
  // Nobody's overheard where there's nobody.
  for (const n of [0, 1, 3]) { const seen = new Set(); for (let i = 0; i < 60; i++) { const B = fresh({ voyage: 'cruise' }); B.S.t = 1440 + 700; put(B, 'casino'); B.S.tips = []; B.S.lost = []; B.S.r = i * 97; Object.keys(B.S.npc).forEach((id, j) => Object.assign(B.S.npc[id], j < n ? { room: 'casino', d: B.S.me.d, x: B.S.me.x + 20 } : { room: 'ashore' })); ACTS.look.done(B); for (const e of B.out) if (e.type === 'say') seen.add(/^Two people talking/.test(e.text) ? 'talk' : /^A note on the back/.test(e.text) ? 'note' : ''); } assert.equal(seen.has('talk'), n > 1, `${n} there`); assert.equal(seen.has('note'), n < 2, `${n} there`); }
  // Once the missing passenger's aboard, nothing says they aren't, and their cabin's theirs.
  S.noshow.joins = 2; S.flags.joined = 1; for (const t of ['noshow', 'nohome']) assert.doesNotMatch(tipText(S, t), /never boarded/); S.told = S.noshow.cabin; S.npc[id].told = null; assert.equal(challenge(G, id).opts.find(o => o.t.includes(S.noshow.cabin)).s, `${S.noshow.n}’s in there now`);
  // Wherever you're found, that's where you are. The doctor isn't in when she's ashore. And Ms. Dragan's a woman.
  S.t = 1440 + 600; for (const r of ['stores', 'engine', 'laundry', 'linen3', 'bag', 'boat']) { put(G, r); assert.equal(/towels/.test(foundScene(G, 'sal').text), r === 'linen3', r); } put(G, 'prom'); const lost = challenge(G, 'keith').opts.find(o => /completely lost/.test(o.t)); assert.equal(lost.s, 'You’re standing on the Promenade');
  S.npc.weiss.room = 'ashore'; for (const c of [0, 1]) { S.flags.collapsed = c; const s = collapseScene(G, 'food'); assert.notEqual(s.who, 'weiss'); assert.match(s.text, /The doctor’s ashore/); }
  const D = fresh({ voyage: 'cruise' }), port = D.S.days.findIndex(d => d.port && !d.last); skip(D, port * 1440 + 700); put(D, 'lobby'); D.S.npc.dragan.room = 'lobby'; assert.equal(actsHere(D).find(a => a.id === 'gangway').sub, 'Ms. Dragan’s checking cards'); for (let i = 0; i < 40; i++) { D.S.r = i * 101; D.scene = null; D.S.over = null; delete D.S.used.minute; const s = gangwayScene(D).opts.find(o => /only be a minute/.test(o.t)).f(); if (s?.text) assert.doesNotMatch(s.text, /\bhe\b/i); }
  D.S.over = null; D.S.goal = { id: 'letter', done: true, who: id }; end(D, 'bluff', { port: 'x', gate: 'dragan' }); assert.match(endingText(D)[0], /already past her/); D.S.over = null; end(D, 'bluff', { port: 'x' }); assert.match(endingText(D)[0], /already past him/);
  // The puzzle at the desk says how long you've had the card, and a voyage from before that was kept still opens.
  S.t = 2 * 1440 + 900; for (const [t, says] of [[2 * 1440 + 600, 'since this morning'], [2 * 1440 + 800, 'already'], [1440 + 600, 'since yesterday'], [400, 'since the day before yesterday'], [undefined, 'already']]) assert.ok(telegramScene(G, t).text.includes(`in ${S.noshow.cabin} ${says}.”`), telegramScene(G, t).text);
});

test('the page at the end fits how it ended, and one of anything is one', () => {
  const at = (goal, kind, t, o = {}) => { const G = fresh({ voyage: 'cruise', goal }); skip(G, t); G.S.stats = { met: 1, stories: 1, meals: 1, close: 1, naps: 0, outfits: 0, cat: 0 }; const pal = Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid); G.S.npc[pal].warm = 80; end(G, kind, { who: pal, ...o }); return G; };
  const G0 = fresh({ voyage: 'cruise' }), end4 = last(G0) + 700, port = G0.S.days.findIndex(d => d.port && !d.last), call = port * 1440 + 700, sea = 1000 + 1440 * (port === 1 ? 2 : 1), P = G0.S.days[port].port, line = G => endingText(G).at(-1);
  const it = (G, re) => { const p = G.P[G.S.goal.who]; assert.match(line(G), new RegExp(re.source.replace('NAME', p.n).replace('N°', p.cabin).replace('HE', p.p === 'she' ? 'She' : 'He'))); };
  it(at('letter', 'card', end4, { port: HOME_PORT }), /^The letter’s still in your pocket\. Birdie was NAME, cabin N°\. HE went ashore this morning without it\.$/); it(at('letter', 'porter', last(G0) + 480, { port: HOME_PORT }), /\. HE’ll walk down that gangway without it\.$/); it(at('letter', 'early', call, { port: P }), /\. HE sailed on without it\.$/); it(at('letter', 'again', end4), /\. HE went ashore this morning without it\.$/); it(at('letter', 'paid', sea), /Birdie was NAME, cabin N°\. You’ve a ticket now, so there’s still time\.$/); it(at('letter', 'caught', sea), /^The letter’s still in your pocket\. Birdie was NAME, cabin N°\.$/);
  let G = at('ring', 'card', end4, { port: HOME_PORT }); it(G, /^You didn’t get the ring\. NAME had it, cabin N°\. HE went ashore with it this morning\.$/); G.S.goal.found = 1; it(G, /^You didn’t get the ring\. You’d worked out who had it, though: NAME, cabin N°\. HE went ashore with it this morning\.$/);
  it(at('ring', 'porter', last(G0) + 480, { port: HOME_PORT }), /cabin N°\. HE’ll take it ashore with (her|him)\.$/); it(at('ring', 'early', call, { port: P }), /\. HE sailed on with it\.$/); it(at('ring', 'again', end4), /\. HE went ashore with it this morning\.$/); it(at('ring', 'paid', sea), /NAME had it, cabin N°\. You’ve a ticket now, so there’s still time\.$/); it(at('ring', 'caught', sea), /^You didn’t get the ring\. NAME had it, cabin N°\.$/);
  G = at('log', 'card', end4, { port: HOME_PORT }); assert.equal(line(G), 'You’ve got none of the three pages. Without them it’s only a story you tell.'); G.S.goal.shots.capt = 1; assert.equal(line(G), 'You’ve got one of the three pages. Without the others it’s only a story you tell.'); G.S.goal.shots.bridge = 1; assert.equal(line(G), 'You’ve got two of the three pages. Without the third it’s only a story you tell.');
  G = at('passage', 'paid', sea); let h = endSheet(G); assert.match(h, /AT SEA<br>DAY/); assert.match(h, /Paid for, and staying aboard</); assert.match(shareText(G), /paid my fare on day \d/); G = at('passage', 'paid', call); assert.ok(endSheet(G).includes(P.toUpperCase())); assert.ok(shareText(G).includes(`at ${P}.`)); assert.match(endSheet(at('passage', 'paid', end4)), /free to go/);
  assert.match(endSheet(at('passage', 'caught', sea)), /AT SEA<br>/); for (const s of ['1</b>person met', '1</b>friend made', '1</b>story told', '1</b>meal you', '1</b>close call<']) assert.ok(h.includes(s), s); assert.match(shareText(G), /1 person met, 1 story told/);
});

test('the timetable greys what’s over, and not what’s still on', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, past = re => notebook(G, 'today').match(new RegExp(`<li class="(past|)"><time>[^<]*</time><span>${re}`))[1] === 'past';
  for (const [t, what, over] of [[760, 'Lunch', false], [880, 'Lunch', true], [500, 'Breakfast', false], [620, 'Breakfast', true], [1190, 'Dinner', false], [1190, 'Tea', true]]) { S.t = 1440 + t; assert.equal(past(what), over, `${what} at ${t}`); }
  assert.doesNotMatch(notebook(G, 'today'), /What just happened/); S.said = [{ t: 1500, n: 0, text: 'One.' }, { t: 1501, n: 3, text: 'Two.' }]; assert.match(notebook(G, 'today'), /What just happened<\/h3>.*Two\.<\/span><b>\+3<.*One\./);
});

test('the bosun looks in the lifeboat when he’s said to, and the yellow box doesn’t send you to bed in it the night before', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const G = fresh({ seed, voyage: 'cruise', goal: 'passage' }), S = G.S, D = S.days.findIndex(d => d.boats); skip(G, D * 1440 - 130); let sent = 0;
    for (const id in S.npc) S.npc[id].sus = 0; S.nest = { linen3: 6 }; S.beds = { linen3: { n: 1, last: D - 2 } }; for (const r of ['laundry', 'lobby', 'prom', 'sun']) { put(G, r); Object.assign(S.me, { rest: 12, food: 95, neat: 90, hidden: false }); sent += guide(G).room === 'boat'; } assert.equal(sent, 0, 'sent to bed where he looks');
    skip(G, D * 1440 + 516); assert.equal(S.npc.gil.room, 'boat', `day ${D + 1}, 8:36`); skip(G, D * 1440 + 535); assert.notEqual(S.npc.gil.room, 'boat');
  }
});

test('every hour the notebook gives for something you’ve found out is when it’s really so', () => {
  // Five minutes inside each end, because nobody aboard keeps better time than that.
  const so = { trays: S => Object.keys(S.trays).length > 2, sauna: S => S.npc.vane.room === 'spa', passkey: S => nailed(S), bea: S => S.npc.bea.room === 'lobby' && S.npc.bea.what === 'desk', boat: S => S.npc.gil.room === 'boat', finch: (S, G) => S.npc.finch.room === 'office' && canEnter(G, 'office'),
    pell: S => S.npc.pell.room === 'bridge' && !awake(S, S.npc.pell), mint: S => S.npc.odette.room !== 'laundry', trunk: (S, G) => { const at = { ...S.me }; put(G, 'bag'); S.me.hidden = false; const ok = actsHere(G).some(a => a.id === 'intrunk') && S.npc.gil.room !== 'bag'; Object.assign(S.me, at); return ok; }, dolphins: () => true }, hits = {};
  for (let seed = 1; seed <= 20; seed++) {
    const G = fresh({ seed, voyage: 'cruise', goal: 'log' }), S = G.S, end = (S.days.length - 1) * 1440 + 950;
    while (S.t < end) { skip(G, S.t + 4); const D = Math.max(0, Math.floor((S.t - 240) / 1440)), h = (S.t - D * 1440) / 60; for (const id in so) for (const w of tipTimes(S, id) || []) if (h > w.from + 1 / 12 && h < w.to - 1 / 12) { hits[id] = (hits[id] || 0) + 1; assert.ok(so[id](S, G), `${id}, seed ${seed}, day ${D + 1} at ${h.toFixed(2)}`); } }
  }
  for (const id in so) assert.ok(hits[id] > 5, `${id} was never looked at`);
  assert.deepEqual(Object.keys(TIPS).filter(id => tipTimes(fresh().S, id) === undefined).sort(), ['empty', 'gil', 'leak', 'mess', 'nohome', 'noshow', 'wardrobe']);      // the rest have no hour, or keep it to themselves
});

test('what you’ve found out goes in the day’s list, and at the top while it’s open', () => {
  const G = fresh({ voyage: 'cruise', goal: 'log' }), S = G.S, page = t => { S.t = 1440 + t; return notebook(G, 'today'); }, part = (html, h) => html.split('<h3>').find(x => x.startsWith(h)) || '';
  S.tips = ['sauna', 'leak']; let html = page(700); const day = part(html, 'Day 2'), at = x => day.indexOf(x); assert.ok(at('Tea, in the Lido') < at('Staff Captain') && at('Staff Captain') < at('Dinner'), 'in the order it happens'); assert.match(day, /17:15<small>to 18:00.*You found out.*Staff Captain’s in the sauna/);
  assert.equal(part(html, 'Now'), ''); assert.match(part(html, 'What you’ve picked up'), /leaking pipe/); assert.doesNotMatch(part(html, 'What you’ve picked up'), /sauna/);
  html = page(1050); assert.match(part(html, 'Now'), /until<\/small>18:00<\/time><span>The Staff Captain’s in the sauna/); assert.doesNotMatch(part(html, 'Day 2'), /Staff Captain/); assert.match(page(1090), /<li class="past"><time>17:15<small>/);
  S.me.bag.push({ k: 'keys', n: 'Officer’s key ring' }); for (const t of [700, 1050]) assert.doesNotMatch(page(t), /sauna/, 'you’ve got the keys');
  // Nothing you've picked up goes missing: a tip is in the day's list, or it's kept as a sentence, unless there's no more use in it.
  S.tips = Object.keys(TIPS); S.me.bag = []; for (let D = 0; D < 5; D++) { S.t = D * 1440 + 1000 - (D === 4) * 400; html = notebook(G, 'today'); for (const id of S.tips) { const w = tipTimes(S, id); assert.ok(w?.length ? w.every(w => html.includes(w.text)) : html.includes(tipText(S, id)), `${id} on day ${D + 1}`); } }
  S.flags.passkey = 1; assert.ok(!tipsKept(S).includes('passkey')); assert.doesNotMatch(notebook(G, 'today'), /on its nail|hangs on a nail/);
  // After midnight it's still tonight.
  S.flags.passkey = 0; S.t = 2 * 1440 + 90; assert.match(part(notebook(G, 'today'), 'Now'), /until<\/small>4:00<\/time><span>The stewards’ pass key/);
  // What's new comes first, as you heard it.
  html = notebook(G, 'today', false, { tabs: ['people'], tips: ['leak'] }); assert.ok(html.indexOf('Just found out') < html.indexOf('<h3>Now')); assert.equal(html.split('leaking pipe').length, 2); assert.match(html, /data-arg="people">People<i class="new">/);
});

test('the notebook has your story, whose table you’re at, whose sofa you’re on and who’s joining', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, pax = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid), people = () => notebook(G, 'people'), today_ = () => notebook(G, 'today'); S.t = 1440 + 700;
  assert.doesNotMatch(people(), /Your story/); S.told = 302; S.npc[pax[0]].told = 302; assert.match(people(), /Your story.*You’ve been telling people you’re in 302/); assert.match(people(), /You told them you’re in 302/); assert.ok(!people().includes(G.P[pax[0]].n), 'you don’t know their name'); assert.ok(people().includes(G.P[pax[0]].d));
  S.id = { n: S.noshow.n, cabin: S.noshow.cabin, since: S.t }; S.npc[pax[1]].told = S.noshow.cabin; assert.match(people(), new RegExp(`You’re ${S.noshow.n}, cabin ${S.noshow.cabin}`)); assert.match(people(), /You told one person something else/); S.id = null;
  assert.match(today_(), /Dinner in the Dining Room, by table/); S.table = 1; S.tableWith = [pax[0]]; assert.match(today_(), /Dinner at your friends’ table/); S.npc[pax[0]].know.name = 1; assert.ok(today_().includes(`Dinner at ${G.P[pax[0]].n}’s table, in the Dining Room`)); S.t += 1440; assert.match(today_(), /by table/); S.t -= 1440;
  assert.doesNotMatch(today_(), /sofa/); S.sofa = { cabin: 303, until: 2 * 1440 + 540 }; assert.match(today_(), /<h3>Now<\/h3><ul class="lines now"><li><time><small>until<\/small>9:00<\/time><span>The sofa in 303 is yours/);
  const D = S.noshow.joins = S.days.findIndex(d => d.port && !d.last); assert.ok(!today_().includes('aboard at')); S.flags.wire = 1; for (const d of [D - 1, D]) { S.t = d * 1440 + 600; assert.ok(today_().includes(`${S.noshow.n} comes aboard at ${d === D ? S.days[D].port : '15:40'}`), `day ${d + 1}`); }
  // And that's when they do.
  for (let seed = 1; seed < 9; seed++) { const G = fresh({ seed, voyage: 'cruise' }), S = G.S; if (!S.noshow.joins) continue; skip(G, S.noshow.joins * 1440 + 938); assert.ok(!S.flags.joined); skip(G, S.noshow.joins * 1440 + 944); assert.ok(S.flags.joined); }
});

test('the day has one number everywhere, and the small hours belong to the night before', () => {
  const G = newGame({ seed: 5, voyage: 'cruise', goal: 'passage' }), S = G.S;
  for (const [t, says, n] of [[1439, 'Day 1, 23:59', 1], [1441, 'Night 1, 0:01', 1], [1485, 'Night 1, 0:45', 1], [1679, 'Night 1, 3:59', 1], [1681, 'Day 2, 4:01', 2], [2 * 1440 + 200, 'Night 2, 3:20', 2]]) {
    S.t = t; assert.equal(dayAndTime(S), says);
    assert.match(notebook(G, 'today'), new RegExp(`<h3>${says.split(',')[0]} of 5`), `the notebook at ${says}`);
    assert.match(titleHTML(S), new RegExp(`Carry on: ${says.toLowerCase()}<`));
    S.over = { kind: 'caught', t }; assert.match(endSheet(G), new RegExp(`Caught on day ${n}<`)); assert.match(endSheet(G), new RegExp(`<br>DAY ${n}<`)); assert.match(shareText(G), new RegExp(`on day ${n}\\.`)); S.over = null;
  }
  // The bosun's morning at the lifeboat is on the day the header will be showing at half past eight.
  const D = S.days.findIndex(d => d.boats); S.t = 1000; const day = +tipText(S, 'boat').match(/on day (\d+)/)[1]; S.t = D * 1440 + 510; assert.equal(dayAndTime(S), `Day ${day}, 8:30`);
});

test('the line under the needs says what you came to do, where and by when', () => {
  for (const voyage of Object.keys(VOYAGES)) for (const goal of Object.keys(GOALS)) {
    const G = newGame({ seed: 4, voyage, goal }), S = G.S, end = S.days.length, seen = [], at = t => { S.t = t; const l = goalLine(G); seen.push(l); return l; };
    const sea = 1000, port = S.days.findIndex(d => d.port) * 1440 + 700, last = (end - 1) * 1440;
    if (goal === 'passage') assert.equal(at(sea), `Get off at ${HOME_PORT} on day ${end}, by 16:00`); else { assert.match(at(sea), new RegExp(`${{ letter: 'Birdie', ring: 'ring', log: 'pages unseen \\(0/3\\)' }[goal]}.*, then get off`)); if (goal === 'log') assert.match(at(last + 600), /pages unseen.*by 16:00/); else assert.equal(at(last + 480), { letter: 'Give Birdie the letter before they go ashore', ring: 'Get the ring back before it goes ashore' }[goal]); }
    if (goal === 'letter') { const b = S.npc[S.goal.who], was = b.room; b.room = 'ashore'; assert.equal(at(last + 600), 'Birdie’s gone ashore. Get off by 16:00'); assert.match(notebook(G, 'why'), /class="gone">Give them the letter\. They’ve gone ashore, so it’s too late</); b.room = was; assert.match(notebook(G, 'why'), new RegExp(`>Give them the letter before they go ashore\\. On day ${end} that’s any time from 8:30<`)); }
    if (goal === 'ring') { const b = S.npc[S.goal.who], was = b.room; b.room = 'ashore'; assert.equal(at(last + 600), 'The ring’s gone ashore. Get off by 16:00'); assert.match(notebook(G, 'why'), /class="gone">Work out who has the ring<\/li><li class="gone">Search their cabin\. They’ve gone ashore with the ring, so it’s too late</); b.room = was; assert.match(notebook(G, 'why'), new RegExp(`>Search their cabin while they’re out\\. [^<]*On day ${end} the ring goes ashore with them, any time from 8:30<`)); }
    if (goal === 'log') { S.goal.shots.control = 1; assert.match(at(sea), /\(1\/3\)/); }
    if (goal !== 'passage') { S.goal.done = true; const has = { letter: 'Birdie has it', ring: 'You have the ring', log: 'You have the pages' }[goal]; assert.equal(at(port), `${has}. Get off here, or by day ${end}`); assert.equal(at(sea), `${has}. Now get off, at any port`); assert.equal(at(last + 300), `${has}. Get off today, by 16:00`); }
    else assert.equal(at(last + 300), 'Get off today. She sails at 16:00');
    for (const l of seen) assert.ok(l.length <= 46, `too long for a phone: ${l}`);
    const steps = goalSteps(G); assert.match(steps.at(-1).t, new RegExp(`${HOME_PORT}, day ${end}, 8:30 to 16:00`));
    const past = () => goalSteps(G).find(s => /past the bosun/.test(s.t)).done; assert.equal(past(), false);
    S.id = { n: 'x', cabin: 301 }; assert.equal(past(), true); S.id = null; const pal = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid); S.npc[pal].warm = 60; assert.equal(past(), true); S.npc[pal].warm = 0; give(G, { k: 'card', n: 'a', cabin: 301, who: pal }); assert.equal(past(), true);
  }
  assert.match(setupSheet({ goal: 'passage' }), /Start with this one/); assert.equal(setupSheet({}).match(/class="how"/g).length, 4); assert.match(titleHTML(null), /You’re a stowaway/);
});

test('the ways out through the hold say how likely they are, and the trunk is there while you hide', () => {
  const G = fresh(), S = G.S; skip(G, last(G) - 120); put(G, 'bag'); S.me.hidden = true;
  const trunk = () => actsHere(G).find(a => a.id === 'intrunk'); assert.ok(trunk(), 'hidden behind the trunks, you can’t climb into one'); assert.equal(trunk().p, .9); assert.match(trunk().sub, /Ends the voyage/);
  assert.match(herePanel(G, {}), /Empty a trunk and climb in<\/span><small[^>]*>[^<]*<\/small><em class="o3">Very likely</); S.count = 60; assert.equal(trunk().p, .5); assert.match(herePanel(G, {}), /<em class="o2">Better than even</);
  // What the button says is what happens.
  for (const [count, p] of [[0, .9], [60, .5]]) { let off = 0; for (let seed = 1; seed <= 300; seed++) { const G = fresh({ seed }); G.S.count = count; G.S.r = seed * 7919; G.S.t = last(G) - 60; put(G, 'bag'); for (const id in G.S.npc) G.S.npc[id].room = 'ashore'; start(G, 'intrunk'); tick(G, 9); off += G.S.over?.kind === 'trunk'; } assert.ok(Math.abs(off / 300 - p) < .08, `said ${p}, came off ${off} times in 300`); }
  skip(G, last(G) + 475); S.me.out = 'steward'; put(G, 'bag'); assert.equal(actsHere(G).find(a => a.id === 'porter').p, porterOdds(S)); assert.ok(trunkOdds(S) > 0);
});

test('lying down says when you’d wake, and says so when that’s too late', () => {
  for (const [rest, food, room] of [[20, 80, 'bag'], [60, 80, 'linen3'], [30, 14, 'stores'], [0.5, 90, 'engine']]) {
    const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 1330); put(G, room); Object.assign(S.me, { rest, food }); for (const id in S.npc) S.npc[id].room = S.npc[id].room === room ? null : S.npc[id].room;
    const says = wakesAt(G); assert.match(actsHere(G).find(a => a.id === 'sleep').sub, /Until about \d+:\d\d(\. You’ll wake up grubbier)?$/); start(G, 'sleep'); while (S.me.asleep && S.t < says + 60) { tick(G, 1); G.scene = null; }
    assert.ok(Math.abs(S.t - says) <= 2, `${room}: said ${says}, woke at ${S.t}`);
  }
  const G = fresh(), S = G.S; put(G, 'bag'); const sub = (t, rest) => { S.t = t; S.me.rest = rest; return actsHere(G).find(a => a.id === 'sleep').sub; };
  assert.match(sub(last(G) + 120, 40), /Until the ship’s horn, at 7:45/); assert.match(sub(last(G) + 480, 80), /Until about 10:20, after the gangway opens/); assert.match(sub(last(G) + 480, 20), /sleep past 16:00, and she sails/); assert.ok(!/after|past/.test(sub(last(G) - 60, 60)));
  S.t = 1440 + 780; S.days[1] = { ...S.days[1], last: false }; put(G, 'library'); assert.match(actsHere(G).find(a => a.id === 'nap').sub, /until 14:30/);
});

test('the ship’s horn wakes you on the last morning, and everything that says when you’d wake says so; after that, sleeping past her sailing is up to you', () => {
  const alone = G => { for (const id in G.S.npc) Object.assign(G.S.npc[id], { room: 'ashore', mode: null, sus: 0, hold: 1e9 }); }, run = (G, t) => { while (G.S.t < t && G.S.me.asleep && !G.S.over) { alone(G); tick(G, 1); G.scene = null; G.S.audit = false; } };
  for (const [voyage, room, t, o] of [['weekend', 'bag', 360, {}], ['long', 'linen3', 300, {}], ['cruise', 'card', 200, {}], ['cruise', 'bag', -90, { rest: 8 }], ['weekend', 'sofa', 240, {}]]) {
    const G = fresh({ voyage }), S = G.S; skip(G, last(G) + t); alone(G); if (room === 'card') S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; if (room === 'sofa') S.sofa = { cabin: 304, until: last(G) + 540 };
    put(G, room === 'card' ? `c${S.noshow.cabin}` : room === 'sofa' ? 'c304' : room); Object.assign(S.me, { rest: 2, food: 90, ...o }); assert.match(actsHere(G).find(a => a.id === 'sleep').sub, /Until the ship’s horn, at 7:45/, room); start(G, 'sleep'); assert.match(herePanel(G, {}), /You’ll wake at 7:45, when the ship’s horn goes/); G.out.length = 0; run(G, last(G) + 900);
    assert.equal(S.me.asleep, null); assert.equal(clock(S.t), '7:45', `${room}, ${voyage}`); assert.deepEqual(G.out.filter(e => e.type === 'say').map(e => e.text), ['The horn. You’re tied up at Port Amity, and the gangway opens at half past eight.']);
    if (S.sofa || S.id) continue;      // a sofa's theirs again at nine, and in a bed of your own you'd be up by a quarter past three
    Object.assign(S.me, { rest: 2, hidden: false }); assert.match(actsHere(G).find(a => a.id === 'sleep').sub, /You’d sleep past 16:00, and she sails/); start(G, 'sleep'); run(G, last(G) + 965); assert.equal(S.over?.kind, 'again', `${room}, ${voyage}: you couldn’t have gone back to sleep`);
  }
  // At a port on the way she lets you sleep, and awake on the last morning you're told the same as ever.
  let G = fresh({ voyage: 'cruise' }); skip(G, 2 * 1440 + 420); put(G, 'bag'); alone(G); Object.assign(G.S.me, { rest: 20, food: 90 }); start(G, 'sleep'); run(G, 2 * 1440 + 500); assert.ok(G.S.me.asleep && G.S.t >= 2 * 1440 + 500);
  G = fresh(); skip(G, last(G) + 460); tick(G, 10); assert.ok(G.out.some(e => /^Tied up at Port Amity, the last port\./.test(e.text)));
});

test('asleep, “Wake me at” gets you up for the Bridge or for breakfast, and nothing changes unless you press it', () => {
  const alone = G => { for (const id in G.S.npc) Object.assign(G.S.npc[id], { room: 'ashore', mode: null, sus: 0, hold: 1e9 }); }, button = h => h.match(/data-do="call" aria-pressed="(true|false)">Wake me at (\d+:\d\d)</), run = G => { for (let i = 0; i < 700 && G.S.me.asleep; i++) { alone(G); tick(G, 1); G.scene = null; G.S.audit = false; } return clock(G.S.t); };
  const lie = (goal, t, o = {}) => { const G = fresh({ voyage: 'cruise', goal }); skip(G, t); put(G, 'bag'); alone(G); Object.assign(G.S.me, { hidden: true, food: 90, rest: 5, ...o }); start(G, 'sleep'); G.out.length = 0; return G; }, says = G => G.out.filter(e => e.type === 'say').map(e => e.text);
  const DAY = 1440;
  for (const [goal, t, at, line, o] of [['passage', DAY + 1350, '7:00', 'It’s 7:00. Breakfast is on in the Lido Buffet.'], ['log', DAY + 1350, '4:45', 'It’s 4:45. Old Pell shuts his eyes on the Bridge just after five.'], ['log', 2 * DAY + 60, '4:45', 'It’s 4:45. Old Pell shuts his eyes on the Bridge just after five.'], ['log', 2 * DAY + 290, '7:00', 'It’s 7:00. Breakfast is on in the Lido Buffet.']]) {
    // Left alone you sleep as long as you ever did, and the button says what it'll do and that it's done it.
    let G = lie(goal, t, o); const me = G.S.me, longer = wakeTime(G); assert.deepEqual(button(herePanel(G, {})).slice(1), ['false', at]); run(G); assert.ok(Math.abs(G.S.t - longer) <= 2, `${G.S.t}, not ${longer}`); assert.doesNotMatch(says(G).join(), /It’s/);
    G = lie(goal, t, o); G.S.me.asleep.call = wakeCall(G); let h = herePanel(G, {}); assert.deepEqual(button(h).slice(1), ['true', at]); assert.match(h, new RegExp(`You’ll wake at ${at}, or if somebody finds you\\.`));
    // It's kept if you leave the page.
    G = restore(JSON.parse(JSON.stringify(keepsake(G)))); assert.equal(run(G), at); assert.equal(says(G).at(-1), line);
  }
  // With the picture taken it's breakfast. Once you'd be up by yourself anyway, there's nothing to offer.
  let G = lie('log', DAY + 1350); G.S.goal.shots.bridge = 1; assert.equal(button(herePanel(G, {}))[2], '7:00');
  for (const [t, o] of [[DAY + 1350, { rest: 90 }], [DAY + 780, {}], [last(G) + 480, {}]]) assert.equal(button(herePanel(lie('passage', t, o), {})), null, clock(t));
  // Hunger, being found and Get up all come first.
  G = lie('passage', DAY + 1350, { food: 12 }); G.S.me.asleep.call = 2 * DAY + 420; run(G); assert.ok(G.S.t < 2 * DAY + 420); assert.equal(says(G).at(-1), 'You wake up hungry.');
  G = lie('passage', DAY + 1350); G.S.me.asleep.call = 2 * DAY + 420; wake(G); start(G, 'sleep'); assert.equal(button(herePanel(G, {}))[1], 'false', 'last time’s call');
});

test('the box keeps to one thing while you walk to it, and looking at it changes nothing', () => {
  const G = fresh(); skip(G, 1440 + 720); G.S.me.food = 50; put(G, 'library'); const s = guide(G), before = JSON.stringify(G.S);
  assert.match(s.do, /^Go to the Lido Buffet and press “Have lunch”/); assert.match(s.do, /until 14:30/); for (let i = 0; i < 5; i++) guide(G); assert.equal(JSON.stringify(G.S), before);
  goTo(G, 'lido'); while (G.S.me.room !== 'lido') { G.scene = null; tick(G, .5); if (G.S.me.room !== 'lido') assert.equal(guide(G).do, s.do); }
  while (G.S.me.wp.length) tick(G, .5); assert.match(guide(G).do, /^Press “Have lunch”/);
});

test('the box says what friends are for once, and after that how close you are to one', () => {
  const WHAT = /Friends bring you food, lend you a sofa/;
  // One more talk means one more, and two more means one isn't enough. Strict people take longer.
  const G = fresh({ voyage: 'cruise', seed: 9 }), S = G.S, says = () => { G.hint = null; return guide(G); }; skip(G, 1440 + 700); S.id = { n: 'x', cabin: 301 }; for (const id in S.npc) Object.assign(S.npc[id], { sus: 0, mode: null, know: {}, room: 'dining', d: 4 });
  const one = pal(G), p = G.P[one], she = p.p; let named = 0; for (const strict of [0, .5, 1]) for (let warm = 5; warm < 60; warm += 5) {
    p.strict = strict; const n = beside(G, one, { warm, met: 1, spoke: 0, used: [], know: { name: 1, home: 1, job: 1, t0: 1, t1: 1 } }), s = says(), m = s.why.match(/(One more|Two more|Three more|Four more|Five more|A few more) talks? about (.+) and (she|he)’s a friend\.$/);
    assert.equal(s.id, 'friend'); assert.ok(m, s.why); assert.equal(m[3], she); assert.equal(/ likes you\. /.test(s.why), warm >= 34, s.why); let k = 0; while (n.warm < 60) { Object.assign(n, { used: [], told: 'vague', sus: 0 }); talk(G, one).opts.find(o => /^You know/.test(o.s || '')).f(); k++; } S.me.busy = null;
    if (m[1] !== 'A few more') assert.equal(k, ['One more', 'Two more', 'Three more', 'Four more', 'Five more'].indexOf(m[1]) + 1, `${s.why} It took ${k}`); if (k === 1) { named++; assert.ok(s.do.includes(`“Talk about ${m[2]}”`), `${s.do} ${s.why}`); } }
  assert.ok(named > 3);
  // Somebody who likes you comes before a stranger, even if you've still to find what else they like.
  Object.assign(p, { strict: 0 }); beside(G, one, { warm: 31, met: 1, spoke: 0, used: [p.t[0]], know: { name: 1, home: 1, t0: 1 } }); const other = Object.keys(S.npc).find(id => id !== one && !G.P[id].crew && !G.P[id].kid && id !== S.goal.who), s = says(); Object.assign(S.npc[other], { room: 'library', d: S.me.d, x: S.me.x + 2, what: 'sit' });
  assert.equal(s.who, one); assert.match(s.do, /and talk\. Try “Talk about…” until you find what else (she|he) likes\.$/); G.named = null; assert.equal(says().who, one);
  // Nobody to go back to: what a friend's for, until you've talked to somebody, and then where you stand.
  Object.assign(S.npc[one], { room: 'dining', d: 4 }); S.stats.met = 0; assert.match(says().why, WHAT); S.stats.met = 1; assert.equal(says().why, 'One friend is enough to walk you off if the card fails.'); S.id = null; Object.assign(S.flags, { wire: 1, joined: 1 }); assert.match(says().why, /^You’ve no way past the bosun yet\. A friend can walk you off\.$/); S.npc[one].warm = 60; assert.equal(says().why, 'You have a friend to walk you off.');
  for (let i = 1; i <= 3; i++) { let was = '', told = 0, all = 0; play({ seed: i * 13 + 7, voyage: 'cruise', goal: 'passage', style: 'box', check(G) { if (G.S.over || G.scene || G.S.me.busy || G.S.me.asleep) return; const s = guide(G); if (s.do === was) return; was = s.do; if (['meet', 'friend'].includes(s.id)) all++; if (WHAT.test(s.why)) told++; } }); assert.ok(told < 6 && all > told * 2, `${told} of ${all}`); }
});

test('sent to a room with people in it, you find somebody there; and with nobody about, it says where they’ll be', () => {
  let sent = 0, later = 0;
  for (let seed = 1; seed <= 40; seed++) for (const [t, room] of [[101, 'linen3'], [1440 + 600, 'laundry'], [1440 + 835, 'bag'], [1440 + 1035, 'library'], [1440 + 1130, 'gym'], [1440 + 1275, 'lobby']]) {
    const G = fresh({ seed, voyage: seed % 2 ? 'cruise' : 'weekend', goal: ['passage', 'letter', 'ring'][seed % 3] }), S = G.S, me = S.me, calm = () => { G.scene = null; Object.assign(me, { food: 90, rest: 90, neat: 90, busy: null }); for (const id in S.npc) if (S.npc[id].mode || G.P[id].crew) Object.assign(S.npc[id], { mode: null, sus: 0 }); };
    skip(G, t < 200 ? 960 + t : t); Object.assign(S, { id: { n: 'x', cabin: 301 }, count: 0 }); give(G, { k: 'passkey', n: 'Pass key' }); calm(); put(G, room); G.hint = null; const s = guide(G), says = `seed ${seed}, ${clock(S.t)}: ${s.do} ${s.why}`, at = `${s.do} ${s.why}`.match(/“Wait until people turn up, (\d+):(\d+)”\. They’ll be (?:in|on|at) (the [^.]+)\./);
    if (s.some) { sent++; goTo(G, s.room); for (let i = 0; i < 300 && me.room !== s.room; i++) { calm(); tick(G, .25); } calm(); assert.equal(me.room, s.room, says); const n = guide(G); assert.ok(n.who && canTalk(G, n.who), `${says} At ${clock(S.t)}: ${n.do}`); }
    if (at) { later++; const r = Object.keys(ROOMS).find(r => the(r) === at[3]); skip(G, Math.floor(S.t / 1440) * 1440 + +at[1] * 60 + +at[2] + 5); assert.ok(Object.keys(S.npc).filter(id => S.npc[id].room === r && !G.P[id].crew).length > 1, `${says} At ${clock(S.t)} there’s nobody`); }
  }
  assert.ok(sent > 40 && later > 40, `${sent}, ${later}`);
});

test('with somebody suspicious of you in every room there is to talk in, the box still says what to do', () => {
  const rooms = ['lido', 'obs', 'library', 'casino', 'pool', 'sun', 'prom', 'gym', 'spa', 'shop', 'lobby', 'theatre'];
  for (const goal of ['passage', 'letter', 'ring', 'log']) {
    const G = fresh({ voyage: 'cruise', goal }), S = G.S; skip(G, 1440 + 640); Object.assign(S, { id: { n: 'x', cabin: 301 }, count: 0 }); give(G, { k: 'passkey', n: 'Pass key' }); put(G, 'c301'); Object.assign(S.me, { food: 90, rest: 90, neat: 90 });
    for (const n of Object.values(S.npc)) if (n.room === 'c301') n.room = 'ashore';
    const ids = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid); rooms.forEach((room, i) => Object.assign(S.npc[ids[i]], { room, sus: 80 })); G.hint = null; const s = guide(G); assert.ok(s.do && !s.some, s.do);
  }
});

test('stand still and the box keeps to the person it’s named, until you’ve talked or they can’t be', () => {
  let long = 0;
  for (const [seed, goal, t, room] of [[3, 'passage', 2 * 1440 + 1275, 'casino'], [4, 'letter', 1440 + 1275, 'casino'], [5, 'ring', 1440 + 640, 'library'], [6, 'passage', 1440 + 700, 'lido'], [7, 'letter', 2 * 1440 + 620, 'sun'], [8, 'passage', 1440 + 1290, 'obs']]) {
    const G = fresh({ seed, voyage: 'cruise', goal }), S = G.S, me = S.me; skip(G, t); Object.assign(S, { id: { n: 'x', cabin: 301 }, count: 0 }); put(G, room); G.hint = null; let was = null, since = S.t;
    for (let i = 0; i < 240; i++) {
      Object.assign(me, { food: 90, rest: 90, neat: 90, bag: me.bag.filter(b => b.k !== 'food') }); for (const k in S.npc) if (G.P[k].crew) S.npc[k].sus = 0; if (G.scene) G.scene = null; tick(G, .25); if (me.room !== room) break;
      const s = guide(G), who = ['meet', 'friend', 'goal'].includes(s.id) && s.who || null, n = S.npc[was]; if (who === was) { if (was && S.t - since > 10) { long++; since = S.t; } continue; }
      if (was && who) assert.ok(n.room !== room || n.mode || n.sus >= 40 || !canTalk(G, was), `${G.P[was].n} to ${G.P[who].n} after ${(S.t - since).toFixed(2)} minutes, in the ${room}`); was = who; since = S.t;
    }
    // Talking to them is the other thing that moves it on.
    if (was) { S.npc[was].spoke = S.t; assert.notEqual(guide(G).who, was); }
  }
  assert.ok(long > 5, `${long}`);
});

test('it doesn’t send you on to talk to somebody you’ve just talked to on the way', () => {
  for (const seed of [3, 4, 5]) {
    const G = fresh({ seed, voyage: 'cruise' }), S = G.S; skip(G, 1440 + 700); Object.assign(S, { id: { n: 'x', cabin: 301 }, count: 0 }); S.stats.met = 12; const id = pal(G), n = S.npc[id], me = S.me; for (const k in S.npc) Object.assign(S.npc[k], { sus: 0, mode: null, know: {} });
    Object.assign(n, { plan: [{ t: 0, room: 'pool', what: 'swim' }], room: 'pool', d: ROOMS.pool.d, x: ROOMS.pool.cx, wp: [], warm: 20, met: 1, know: { name: 1, t0: 1 }, used: [], hold: S.t + 300 }); put(G, 'library'); G.hint = null; const s = guide(G); assert.deepEqual([s.id, s.who, s.room], ['friend', id, 'pool'], s.do);
    goTo(G, 'pool'); for (let i = 0; i < 400 && me.room; i++) tick(G, .25); assert.equal(guide(G).do, s.do, 'it changed its mind on the way');
    Object.assign(n, { d: me.d, x: me.x + 10, room: null }); talk(G, id).opts.find(o => o.topic && /You know/.test(o.s)).f(); Object.assign(n, { d: ROOMS.pool.d, x: ROOMS.pool.cx, room: 'pool' }); const now = guide(G); assert.notEqual(now.who, id, `still: ${now.do}`); assert.ok(me.wp.length, 'you stopped');
  }
});

test('told to be up by a quarter to five, you aren’t still being told it at ten to', () => {
  let kept = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const G = fresh({ seed, goal: 'log', voyage: 'cruise' }), S = G.S; skip(G, 2 * 1440 + 283); Object.assign(S.me, { rest: 40, food: 90, neat: 90 }); for (const k in S.goal.shots) if (k !== 'bridge') S.goal.shots[k] = 1; put(G, 'prom'); G.hint = null;
    for (const m of [0, 1, 1, 1, 3, 4]) { S.t += m; const s = guide(G), says = /Be up by 4:45/.test(`${s.do} ${s.why}`); if (says) kept++; assert.ok(!says || S.t % 1440 < 285, `${s.do} ${s.why}, at ${S.t % 1440 - 240} past four`); if (!m && s.room) goTo(G, s.room); } }
  assert.ok(kept, 'it never says it');
});

test('the box never knows more than you do', () => {
  for (const goal of ['letter', 'ring']) {
    const G = fresh({ goal, voyage: 'cruise' }), S = G.S, w = S.goal.who, says = () => { G.hint = null; return advice(G); }; skip(G, 1440 + 800); Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); S.flags.passkey = 1; give(G, { k: 'passkey', n: 'Pass key' });
    put(G, S.npc[w].room && !ROOMS[S.npc[w].room]?.num ? S.npc[w].room : 'library'); assert.deepEqual(fits(G), []); assert.ok(!says().includes(G.P[w].n)); assert.doesNotMatch(says(), /Somebody (you know|in your)/);
    S.npc[w].know.home = 1; assert.deepEqual(fits(G), [], 'one clue isn’t enough'); S.npc[w].know.t0 = S.npc[w].know.t1 = 1; assert.ok(fits(G).includes(w)); assert.ok(!says().includes(G.P[w].n), 'it gave the name away');
    // Anybody else who fits as well is in there too, and a wrong guess isn't made twice.
    S.npc[w].wrong = 1; assert.ok(!fits(G).includes(w));
  }
  // A cabin to use somebody's name for, only while they really are missing.
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 1120); Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); put(G, 'library'); assert.ok(!advice(G).includes(S.noshow.n)); Object.assign(S.flags, { noshow: 1, nohome: 1, wired: 1 }); G.hint = null;
  assert.match(advice(G), new RegExp(`Lobby.*Say you’re ${S.noshow.n}, from ${S.noshow.home}`)); S.flags.wire = 1; G.hint = null; assert.ok(!advice(G).includes(S.noshow.n)); S.flags.wire = 0; S.flags.joined = 1; G.hint = null; assert.ok(!advice(G).includes(S.noshow.n));
});

test('the box doesn’t look for Birdie or the ring once they’ve gone ashore for good, or send you back to a cabin that hasn’t got the ring', () => {
  // On the last morning, from before the first of them leaves until after the last of them has.
  let gone = 0; for (let seed = 1; seed <= 30; seed++) {
    const G = fresh({ seed, goal: 'letter' }), S = G.S, b = S.goal.who, looks = /One of them is Birdie|Birdie goes ashore|fits the letter/; S.t = last(G) - 600; skip(G, last(G) + 500); let before = 0;
    for (; S.t < last(G) + 660; skip(G, S.t + 20)) { put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); G.hint = null; const says = advice(G), ashore = S.npc[b].room === 'ashore'; if (ashore) { gone++; assert.doesNotMatch(says, looks, `seed ${seed} at ${S.t % 1440 / 60}`); } else if (looks.test(says)) before++; }
    assert.ok(before, `seed ${seed}: the box never looked for them that morning`);
  }
  assert.ok(gone > 60, `${gone}`);
  // The ring's the same: with a key and somebody who fits, with nobody who does, and with nothing at all. It says how long you've got, and it doesn't send you to the cabin of somebody who's left.
  gone = 0; for (let seed = 1; seed <= 12; seed++) for (const have of [2, 1, 0]) {
    const G = fresh({ seed, goal: 'ring' }), S = G.S, w = S.npc[S.goal.who], soon = /Whoever has the ring takes it ashore this morning, any time from half past eight\./; S.t = last(G) - 600; skip(G, last(G) + 425); if (have) { S.flags.passkey = 1; S.me.bag = [{ k: 'passkey', n: 'Pass key' }]; } if (have > 1) Object.assign(w.know, { home: 1, t0: 1 }); let before = 0;
    for (; S.t < last(G) + 660; skip(G, S.t + 15)) { put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); G.hint = null; const s = guide(G), says = `${s.do} ${s.why}`; for (const r of cabins(G)) assert.ok((S.cabins[ROOMS[r].num].party || []).every(id => S.npc[id].room !== 'ashore'), `${r}, and they’ve left`); if (w.room === 'ashore') { gone++; assert.doesNotMatch(says, /ring|receipt|grandmother/, `seed ${seed} at ${S.t % 1440 / 60}`); } else if (soon.test(says)) before++; else assert.doesNotMatch(says, /has the ring|receipt|grandmother/, says); }
    assert.ok(before, `seed ${seed}, ${have}: the box never said how long you’d got`);
  }
  assert.ok(gone > 60, `${gone}`);
  // Every wrong cabin the receipt fits, gone through on day 2, isn't worth going through again on day 3. Nor is whoever lives there worth asking about.
  let searched = 0; for (let seed = 1; seed <= 12; seed++) {
    const G = fresh({ seed, goal: 'ring', voyage: 'cruise' }), S = G.S, w = G.P[S.goal.who]; S.me.bag = [{ k: 'passkey', n: 'Pass key' }]; S.flags.passkey = 1; skip(G, 1440 + 700); const c = cabins(G).filter(r => ROOMS[r].num !== w.cabin); for (const r of c) { put(G, r); ACTS.ransack.done(G); S.me.bag = S.me.bag.slice(0, 1); searched++; }
    const there = c.flatMap(r => S.cabins[ROOMS[r].num].party || []); assert.ok(there.every(id => !fits(G).includes(id)), 'it hasn’t got the ring, and they still fit');
    skip(G, 2 * 1440 + 700); for (const r of c) assert.ok(!cabins(G).includes(r), `${r} again, the day after`); assert.ok(!S.goal.done);
    // The right one's box, empty on formal night, is another matter.
    const f = S.days.findIndex(d => d.formal); skip(G, f * 1440 + 1170); for (const id in S.npc) if (S.npc[id].room === 'c' + w.cabin) S.npc[id].room = 'dining'; put(G, 'c' + w.cabin); ACTS.ransack.done(G); assert.ok(G.out.some(e => /It’ll be back in the cabin after midnight\.$/.test(e.text))); assert.ok(!S.goal.done && S.goal.found); assert.ok(fits(G).includes(w.id), 'the right cabin was ruled out'); assert.match(notebook(G, 'people'), new RegExp(`Could have the ring</h3>[^]*The ring’s box is in ${w.cabin}\\. Look again after midnight<`));
    skip(G, last(G) + 20); assert.match(notebook(G, 'people'), new RegExp(`The ring’s box is in ${w.cabin}\\. The ring should be back in it until they go ashore<`)); for (const id in S.npc) if (S.npc[id].room === 'c' + w.cabin) S.npc[id].room = 'dining'; put(G, 'c' + w.cabin); assert.ok(actsHere(G).some(a => a.id === 'ransack')); ACTS.ransack.done(G); assert.ok(S.goal.done, 'it wasn’t back after midnight');
  }
  assert.ok(searched > 6, `${searched}`);
});

test('the letter has to be handed over, and the ring got back, before whoever it is goes ashore for good, and you’re told the evening before, that morning and once it’s too late', () => {
  const LINES = { letter: [/^Everyone packs tonight\. Whoever Birdie is, they go ashore from half past eight tomorrow\.$/, /^Whoever Birdie is, they’ve gone ashore\. Get off yourself: she sails at 16:00\.$/], ring: [/^Everyone packs tonight\. Whoever has the ring goes ashore from half past eight tomorrow\.$/, /^Whoever has the ring, they’ve gone ashore with it\. Get off yourself: she sails at 16:00\.$/] }, lines = Object.values(LINES).flat();
  const STRIP = { letter: ['Birdie’s gone ashore. Get off by 16:00', 'Give Birdie the letter before they go ashore'], ring: ['The ring’s gone ashore. Get off by 16:00', 'Get the ring back before it goes ashore'] };
  for (const voyage of Object.keys(VOYAGES)) for (let seed = 1; seed <= 6; seed++) for (const [goal, done] of [['letter', false], ['letter', true], ['ring', false], ['ring', true], ['log', false], ['passage', false]]) {
    if (seed > 2 && (!LINES[goal] || done)) continue; const G = newGame({ seed, voyage, goal }), S = G.S, at = lines.map(() => []), ids = Object.keys(G.P).filter(id => !G.P[id].crew); let gone = null; S.goal.done = done; S.t = last(G) - 700;
    while (S.t < last(G) + 780) {
      Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true, room: 'bag', d: 1, wp: [] }); S.count = 0; tick(G, 1); G.scene = null; S.audit = false; for (const e of G.out.splice(0)) lines.forEach((l, i) => { if (l.test(e.text)) at[i].push([S.t, e.tone]); });
      const strip = goalLine(G); assert.ok(strip.length <= 46, strip); if (STRIP[goal] && !done && S.t >= last(G) + 240) { const g = S.npc[S.goal.who].room === 'ashore'; if (g) gone ??= S.t; assert.equal(strip, STRIP[goal][g ? 0 : 1]); }
    }
    if (!LINES[goal] || done) { assert.deepEqual(at.flat(), [], `${goal}, ${done}`); continue; }
    const other = at.filter((_, i) => !LINES[goal].includes(lines[i])).flat(); assert.deepEqual(other, [], 'it was told about the other one'); at.splice(0, at.length, ...at.filter((_, i) => LINES[goal].includes(lines[i])));
    // Once each, on time, in a voice that stops you waiting; and nobody is off before half past eight or aboard after eleven.
    assert.deepEqual(at.map(a => a.length), [1, 1], `${voyage} ${seed}`); assert.ok(Math.abs(at[0][0][0] - (last(G) - 360)) <= 1.1); assert.ok(Math.abs(at[1][0][0] - gone) <= 1.1); assert.deepEqual(at.map(a => a[0][1]), ['warn', 'bad']); assert.ok(gone > last(G) + 510 && gone < last(G) + 660, `gone at ${gone % 1440 / 60}`);
    for (const id of ids) assert.ok(S.npc[id].room === 'ashore', id); for (const l of lines) assert.ok(!l.source.includes(G.P[S.goal.who].n.split(' ')[0]));
  }
  // That morning the box says it too, whichever step it's on.
  for (const known of [0, 1]) { const G = fresh({ goal: 'letter' }), S = G.S, w = S.npc[S.goal.who]; skip(G, last(G) + 500); if (known) Object.assign(w.know, { home: 1, job: 1 }); Object.assign(w, { room: 'lido', d: ROOMS.lido.d, x: ROOMS.lido.cx, what: 'eat', pose: 'sit' }); put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); const s = guide(G); assert.equal(s.tab, known ? 'people' : undefined); assert.match(s.why, /^Birdie goes ashore this morning, any time from half past eight\./); if (known) assert.match(s.why, /“I think this is for you\.”$/); }
  // And so does the bed you're in, the last night.
  for (const goal of ['letter', 'ring']) { const G = fresh({ goal }); skip(G, last(G) - 100); put(G, 'bag'); Object.assign(G.S.me, { hidden: true, food: 80, rest: 20 }); start(G, 'sleep'); assert.match(herePanel(G, {}), goal === 'letter' ? /Birdie goes ashore tomorrow, any time from 8:30\./ : /Whoever has the ring goes ashore tomorrow, any time from 8:30\./); }
});

test('the ring’s in the cabin until its owner sets off for the gangway on the last morning, and not after', () => {
  const hears = G => G.out.filter(e => e.type === 'say').map(e => e.text).join(' '), alone = (G, r) => { for (const id in G.S.npc) if (G.S.npc[id].room === r) G.S.npc[id].room = 'dining'; put(G, r); G.out.length = 0; }; let left = 0;
  for (const voyage of Object.keys(VOYAGES)) for (let seed = 1; seed <= 8; seed++) {
    const G0 = newGame({ seed, voyage, goal: 'ring' }), w = G0.P[G0.S.goal.who], room = 'c' + w.cabin, look = (G, f) => { const B = restore(JSON.parse(JSON.stringify(G.S))); alone(B, room); f?.(B); ACTS.ransack.done(B); return [!!B.S.goal.done, hears(B), B]; };
    // Ashore for the day at a port of call, they've left it behind.
    const port = G0.S.days.findIndex(d => d.port && !d.last); if (port > 0) { skip(G0, port * 1440 + 700); assert.ok(look(G0)[0], 'gone at a port of call'); G0.S.npc[w.id].room = 'ashore'; assert.ok(look(G0)[0], 'gone at a port of call'); }
    skip(G0, last(G0) + 500); const n = G0.S.npc[w.id]; assert.ok(look(G0)[0], 'gone before half past eight');
    while (n.plan[0].room !== 'ashore') { assert.ok(look(G0)[0], 'gone before they were'); skip(G0, G0.S.t + 5); }
    // On the way down with it, they can still be asked for it, and the cabin says where they are.
    if (n.room !== 'ashore') { left++; const [got, says] = look(G0); assert.ok(!got, 'they left it behind'); assert.match(says, new RegExp(`${w.n} is on the way to the gangway, and so is the ring\\.$`)); }
    skip(G0, G0.S.t + 30); assert.equal(n.room, 'ashore'); const [got, says, B] = look(G0); assert.ok(!got, 'they left it behind'); assert.match(says, new RegExp(`${w.n} has gone ashore, and so has the ring\\.$`)); assert.ok(B.S.goal.found && !/No ring\./.test(says)); assert.match(goalSteps(B)[0].t, /Work out who/); assert.ok(goalSteps(B)[0].done && goalSteps(B)[1].gone);
    // The button in a cabin they've all left says so before you've spent the time, whoever's it was.
    skip(G0, last(G0) + 670); for (const r of CABINS) { put(G0, r.id); const a = actsHere(G0).find(a => a.id === 'ransack'); if (a) assert.equal(/^They’ve gone ashore for good\. So has the ring, if it was here$/.test(a.sub), !!G0.S.cabins[r.num].party?.length, a.sub); }
  }
  assert.ok(left > 5, `${left}`);
  // A muster that morning holds everybody up, but they still all go, and nobody comes back up for the breakfast they missed.
  for (let seed = 1; seed <= 6; seed++) { const G = fresh({ seed, goal: 'ring' }), S = G.S; skip(G, last(G) - 60); S.count = 99; evidence(G, 10, 'One too many.'); assert.equal(S.muster.from, last(G) + 450); skip(G, last(G) + 700); assert.deepEqual(Object.keys(S.npc).filter(id => !G.P[id].crew && S.npc[id].room !== 'ashore'), [], `seed ${seed}: still aboard`); assert.equal(goalLine(G), 'The ring’s gone ashore. Get off by 16:00'); }
  // Nobody who isn't after a ring is told about one.
  const G = fresh(); skip(G, last(G) + 670); put(G, CABINS.find(r => G.S.cabins[r.num].party?.length).id); assert.doesNotMatch(actsHere(G).find(a => a.id === 'ransack').sub, /ring/);
});

test('doing what you came for is the first thing you’re told, before what it cost you, and you can see you’ve done it', () => {
  const alone = (G, r) => { for (const id in G.S.npc) if (G.S.npc[id].room === r) Object.assign(G.S.npc[id], { room: 'dining', d: ROOMS.dining.d, x: ROOMS.dining.cx, wp: [] }); put(G, r); G.out.length = 0; }, bag = G => herePanel(G, {}).replace(/^[^]*(?=<h3>Wearing)/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const good = (G, text, free) => { const at = f => G.out.findIndex(f), t = at(e => e.type === 'goal'); assert.equal(G.out.filter(e => e.type === 'goal').length, 1); assert.equal(at(e => e.type === 'say' && text.test(e.text) && e.tone === 'good' && e.loud), t + 1, 'it isn’t the first thing you hear'); const cost = at(e => e.type === 'count' || e.tone === 'warn'); assert.ok(free ? cost < 0 : cost > t + 1, free ? 'it cost something' : 'what it cost came first'); };
  for (let seed = 1; seed <= 8; seed++) {
    // The ring: in her cabin, and then on you, not in the bag.
    let G = fresh({ seed, goal: 'ring' }), S = G.S, p = G.P[S.goal.who]; skip(G, 1440 + 700); alone(G, 'c' + p.cabin); assert.doesNotMatch(bag(G), /your grandmother’s ring/); const had = S.me.bag.length; ACTS.ransack.done(G); good(G, /^It’s in a sock/); assert.equal(G.out.filter(e => e.type === 'count').length, 2);
    assert.equal(S.me.bag.length, had); assert.match(bag(G), /^Wearing: day clothes, and your grandmother’s ring/); assert.ok(notebook(G, 'why').includes(`>It was ${p.n}, cabin ${p.cabin}.<`)); assert.doesNotMatch(notebook(G, 'why'), /What she remembered/);
    // The letter: the last thing to press says what you've got out of it, and it's true.
    G = fresh({ seed, goal: 'letter' }); S = G.S; p = G.P[S.goal.who]; const n = S.npc[p.id]; skip(G, 1440 + 700); put(G, 'library'); Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], mode: null, sus: 0, warm: 30, what: 'sit', pose: 'sit' }); let c = talk(G, p.id); for (let i = 0; i < 3 && !c.opts.some(o => /this is for you/.test(o.t)); i++) c = c.opts[0].f(); G.out.length = 0;
    c = c.opts.find(o => /this is for you/.test(o.t)).f(); assert.deepEqual([G.out.filter(e => e.type === 'goal').length, c.opts.length, c.opts[0].s], [1, 1, 'They’ll walk down the gangway with you']); assert.ok(notebook(G, 'why').includes(`>Birdie is ${p.n}, cabin ${p.cabin}.<`)); assert.doesNotMatch(bag(G), /The letter/);
    skip(G, last(G) + 520); for (const id in S.npc) if (id !== p.id) S.npc[id].warm = 0; put(G, 'lobby'); if (n.room !== 'ashore') assert.ok(gangwayScene(G).opts.some(o => o.t.includes(p.n.split(' ')[0]) || /Walk|with/.test(o.t)), 'they won’t');
    // The photographs, with an officer who's a friend looking on: counted from the first one, and nobody minds.
    G = fresh({ seed, goal: 'log' }); S = G.S; skip(G, 1440 + 700); assert.doesNotMatch(bag(G), /Photographs/); let k = 0;
    for (const r of ['control', 'capt', 'bridge']) { alone(G, r); if (r === 'bridge') Object.assign(S.npc.capt ?? S.npc.finch, { room: r, d: S.me.d, x: S.me.x + 10, wp: [], what: 'work', pose: 'stand', f: -1, ally: 1 }); const sack = S.me.bag.length; ACTS.shoot.done(G); k++; assert.match(bag(G), new RegExp(`Photographs: ${k} of 3`)); assert.equal(S.me.bag.length, sack); if (k < 3) assert.ok(!G.out.some(e => e.type === 'goal')); }
    good(G, /^Got it\. That’s all three\.$/, true);
  }
});

test('the Notebook sorts people by what you’ve found out, and never puts anybody in the wrong half', () => {
  const heads = html => html.split('<h3>').slice(1).map(s => [s.split('</h3>')[0], [...s.matchAll(/<strong>([^<]+)</g)].map(m => m[1])]), under = (G, id) => heads(notebook(G, 'people')).find(([, names]) => names.includes(G.P[id].n.replace(/&/g, '&amp;')))?.[0], line = (G, id) => notebook(G, 'people').split('<div class="known">').find(r => r.includes(`<strong>${G.P[id].n}<`));
  const NOT = { letter: 'Not Birdie', ring: 'Haven’t got the ring' }, COULD = { letter: 'Could be Birdie', ring: 'Could have the ring' };
  for (const goal of ['letter', 'ring']) for (let seed = 1; seed <= 60; seed++) {
    const G = newGame({ seed, voyage: Object.keys(VOYAGES)[seed % 3], goal }), S = G.S, g = S.goal, w = G.P[g.who]; let r = seed * 7919; const some = () => (r = r * 48271 % 2147483647) / 2147483647 < .5;
    // Learn some things about some people, hand the letter to some of them, and go through some cabins. The one it is only ever turns out right.
    for (const id in S.npc) { const k = S.npc[id].know; for (const f of ['name', 'home', 'job', 'cabin', 't0', 't1']) if (some()) k[f] = 1; if (goal === 'letter' && !G.P[id].crew && !G.P[id].kid && id !== g.who && some() && some()) S.npc[id].wrong = 1; }
    if (goal === 'ring') for (const c of CABINS) if (c.num !== w.cabin && some() && some()) { put(G, c.id); S.used = {}; ACTS.ransack.done(G); S.me.bag.length = 1; }
    const page = notebook(G, 'people'), says = heads(page);
    for (const id in S.npc) {
      const p = G.P[id], n = S.npc[id], k = n.know, at = under(G, id); if (!(k.name || k.home || k.job)) { assert.equal(at, undefined); continue; }
      const empty = goal === 'ring' && k.cabin && S.cabins[p.cabin]?.searched, away = k.home && p.home !== w.home;
      assert.equal(at, p.crew || p.kid ? 'Crew and children' : n.wrong || empty || away ? NOT[goal] : k.home ? COULD[goal] : 'Don’t know where they’re from yet', `${goal} ${seed}: ${p.n}`);
      if (n.wrong) assert.match(line(G, id), /Not Birdie\. You’ve asked/); else if (empty && !p.crew && !p.kid) assert.match(line(G, id), new RegExp(`No ring in ${p.cabin}`));
    }
    assert.notEqual(under(G, g.who), NOT[goal]); assert.ok(says.every(([, names]) => names.length), 'a heading with nobody under it');
    // Nothing it says needs you to have been told a job, a subject or a number of people, and it never does the other two clues for you.
    const plain = page.replace(/<[^>]+>/g, ' '); assert.doesNotMatch(plain, /\d+ (of|people|left)|ruled out|like the letter|fits/); for (const c of g.clues) assert.ok(page.includes(c.replace(/&/g, '&amp;')), c);
    S.npc[g.who].know = { name: 1, home: 1 }; const bare = line(G, g.who); S.npc[g.who].know = { name: 1, home: 1, job: 1, t0: 1, t1: 1, cabin: 1 }; const note = s => s.match(/class="told">([^<]*)/)[1]; assert.equal(note(line(G, g.who)), note(bare), 'it gave it away'); assert.match(note(bare), /Check the other two clues$/);
    // Done, or with nobody to look for, it's one list again.
    g.done = true; assert.doesNotMatch(notebook(G, 'people'), /<h3>|<details/); g.done = false; assert.match(notebook(G, 'people'), /<details class="fold" open>/); assert.match(notebook(G, 'people', true), /<details class="fold">/);
  }
  assert.doesNotMatch(notebook(fresh(), 'people'), /<h3>|<details/); const G = fresh({ goal: 'letter' }); for (const id in G.S.npc) G.S.npc[id].know = {}; assert.match(notebook(G, 'people'), /<details[^]*You haven’t met anybody yet/);
});

test('nobody’s offered the letter twice, a wrong guess says so, and so does a cabin with no ring in it', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const G = fresh({ seed, goal: 'letter' }), S = G.S; skip(G, 1440 + 700); const id = Object.keys(G.P).find(id => { const p = G.P[id]; return !p.crew && !p.kid && id !== S.goal.who && S.npc[id].room !== 'ashore'; }), n = S.npc[id], near = () => { put(G, 'library'); Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], mode: null, sus: 0, warm: 30, told: 'vague', what: 'sit', pose: 'sit' }); };
    near(); let c = talk(G, id); const give = c => c.opts.findIndex(o => /I think this is for you/.test(o.t)); assert.equal(give(c), -1, 'before you’ve said a word'); c = c.opts.find(o => o.topic).f(); const i = give(c), last = c.opts.findLastIndex(o => o.topic || /Where’s home|What do you do|Heard anything/.test(o.t));
    assert.ok(last >= 0 && i > last, 'the letter’s in front of the questions'); assert.ok(i < c.opts.length - 1); c = c.opts[i].f(); assert.match(c.text, /\nNot Birdie, then\.$/); assert.equal(give(c), -1, 'offered to them again');
    near(); c = talk(G, id); for (let k = 0; k < 3 && c?.opts.some(o => o.topic); k++) { c = c.opts.find(o => o.topic).f(); assert.equal(give(c), -1, 'and again, the next time you talked'); }
  }
  for (let seed = 1; seed <= 6; seed++) for (const goal of ['ring', 'passage']) { const G = fresh({ seed, goal }), S = G.S; skip(G, 1440 + 700); for (const r of CABINS) { if (goal === 'ring' && r.num === G.P[S.goal.who].cabin) continue; put(G, r.id); S.me.bag = []; G.out.length = 0; ACTS.ransack.done(G); assert.equal(/^No ring\. [A-Z]/.test(G.out.filter(e => e.type === 'say').at(-1).text), goal === 'ring', `${r.num}`); } }
});

test('each clue says how to check it, and the letter and the receipt open the page they’re on', () => {
  const chips = G => herePanel(G, {}).match(/<ul class="bag">([^]*?)<\/ul>/)?.[1].split('<li').slice(1) ?? [], heading = G => herePanel(G, {}).match(/([^<>]*(?:in your bag|bag’s full))<\/h3>$/)[1]; let one = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const G = fresh({ seed, goal: 'ring' }), S = G.S, w = G.P[S.goal.who], page = notebook(G, 'why'), hint = page.match(/<small>(That[^<]*\d)\. Once somebody likes you, ask “Which cabin are you in\?”</)[1], doors = hint.match(/\d+/g).map(Number), all = CABINS.map(c => c.num), last = /at the end/.test(S.goal.clues[2]);
    // The doors it lists are every one the receipt could mean, and one of them is right.
    assert.ok(doors.includes(w.cabin)); assert.deepEqual(doors, all.filter(n => last ? n < 400 && String(n).endsWith(S.goal.clues[2].match(/the (\d) at the end/)[1]) : String(n).startsWith('4'))); assert.match(hint, doors.length > 1 ? /^That’s \d+(, \d+)* or \d+$/ : /^That can only be \d+$/); if (doors.length === 1) one++;
    // The receipt's there until you've got the ring. It isn't in your bag, so there's no leaving it behind, and it takes up no room.
    assert.equal(S.me.bag.length, 1); assert.deepEqual(chips(G).map(c => [/data-do="why"/.test(c), /class="x/.test(c)]), [[true, false], [false, true]]); assert.match(chips(G)[0], /Read<\/em> The receipt</); assert.equal(heading(G), '1 of 6 in your bag'); S.me.bag = []; assert.equal(heading(G), 'Nothing else in your bag'); S.goal.done = true; assert.deepEqual([chips(G).length, heading(G)], [0, 'There’s nothing in your bag']);
  }
  assert.ok(one > 1, 'no receipt with only one door');
  const asks = ['“Where’s home?”', '“What do you do?”'];
  for (const goal of ['letter', 'ring']) for (let seed = 1; seed <= 10; seed++) {
    const G = fresh({ seed, goal }), S = G.S, w = G.P[S.goal.who], hints = [...notebook(G, 'why').matchAll(/<p class="clue">([^<]*)<small>([^<]*)</g)].map(m => [m[1], m[2]]); assert.equal(hints.length, 3);
    // Under the clue it belongs to: the town, the job, or what they love. And the questions are the ones you'll be offered, in that order.
    for (const [clue, how] of hints) assert.match(how, clue.includes(w.home) ? /^Where they’re from\. Ask “Where’s home\?”$/ : goal === 'letter' && clue.includes(w.jc) ? /^What they did\. Ask “Where’s home\?”, then “What do you do\?”$/ : /cabin number/.test(clue) ? /^That(’s| can only be) \d/ : /^Something they love\. Talk to people about it$/);
    if (goal === 'letter') assert.match(chips(G).find(c => /The letter/.test(c)), /data-do="why"><em>Read<\/em> The letter<\/button><\/li>/);
    skip(G, 1440 + 700); const n = S.npc[w.id]; put(G, 'library');
    // The box, in a room with somebody you haven't met, asks only what the clues can use.
    { for (const id in S.npc) Object.assign(S.npc[id], { room: 'dining', d: 4, sus: 0, mode: null }); Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], hold: S.t + 60 }); G.hint = null; assert.match(advice(G), goal === 'ring' ? /and talk\. Ask “Where’s home\?”, then “Talk about…” until you find what they like\./ : /and talk\. Ask “Where’s home\?” and “What do you do\?”/); }
    Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], mode: null, sus: 0, warm: 30, told: 'vague', what: 'sit', pose: 'sit' }); let c = talk(G, w.id); for (const q of asks) { assert.equal(c.opts.filter(o => asks.includes(o.t)).map(o => o.t).join(), q); c = c.opts.find(o => o.t === q).f(); }
  }
  // Go to… says whose cabin it is, once you know both.
  const G = fresh({ goal: 'ring' }), S = G.S, w = G.P[S.goal.who], n = S.npc[w.id], tile = () => placesSheet(G).match(new RegExp(`data-arg="c${w.cabin}">[^]*?</button>`))[0]; for (const id in S.npc) S.npc[id].know = {};
  assert.doesNotMatch(placesSheet(G), /<i>/); n.know = { name: 1 }; assert.doesNotMatch(tile(), /<i>/); n.know = { cabin: 1 }; assert.doesNotMatch(tile(), /<i>/); n.know = { name: 1, cabin: 1 }; assert.ok(tile().includes(`${w.cabin}<i>${w.n.split(' ').pop()}</i>`));
});

test('the photograph button says who’s in the room, and what they’ll do about it, and it’s right', () => {
  const seen = {};
  for (let seed = 1; seed <= 6; seed++) { const G = fresh({ seed, voyage: 'cruise', goal: 'log' }), S = G.S; for (const [h, dark] of [[9.2, 0], [12, 1], [13.5, 0], [16, 0], [19.5, 0], [22.4, 0], [25.5, 0], [29.2, 0], [30, 1]]) for (const room of ['control', 'bridge', 'capt']) {
    for (const id in S.npc) Object.assign(S.npc[id], { mode: null, sus: 0, cool: 0 }); Object.assign(S.goal, { shots: { control: 0, bridge: 0, capt: 0 }, done: false }); Object.assign(S, { dark: 0, chase: null, hot: {}, count: 0, wanted: null }); G.scene = null; skip(G, 1440 + h * 60); put(G, room); Object.assign(S.me, { out: 'casual', food: 90, rest: 90, neat: 90 }); S.dark = dark ? S.t + 40 : 0;
    const here = inside(G, room), up = here.filter(id => S.npc[id].what !== 'doze' && S.npc[id].what !== 'asleep'), says = actsHere(G).find(a => a.id === 'shoot').sub, page = herePanel(G, {});
    const stop = up.length && !dark, she = id => G.P[id].p === 'she' ? 'she' : 'he', kind = !here.length ? 'Nobody’s in here' : !up.length ? `${nameOf(G, here[0])}’s asleep` : dark ? 'It’s dark. They won’t see you' : up.length > 1 ? 'The crew in here would stop you. Wait until they’re out, or asleep' : `${nameOf(G, up[0])} would stop you. Wait until ${she(up[0])}’s out, or asleep`; assert.equal(says, kind, `${seed}, ${room} at ${h}`); assert.equal(says === 'Nobody’s in here', !/<h3>In here<\/h3>/.test(page), 'the button and the list don’t agree');
    seen[!here.length ? 'nobody' : !up.length ? 'asleep' : dark ? 'dark' : 'up'] = 1;
    // The button won't press while they'd stop you. If they walk in while you're at it you don't get the page, and they come over.
    assert.equal(!!actsHere(G).find(a => a.id === 'shoot').off, !!stop); assert.equal(/<button type="button" class="act[^"]*"[^>]*data-id="shoot"[^>]*disabled/.test(page), !!stop, 'the button and what it says don’t agree');
    ACTS.shoot.done(G); assert.equal(S.goal.shots[room], stop ? 0 : 1, `${seed}, ${room} at ${h}`); assert.equal(up.some(id => S.npc[id].sus > 30), up.length > 0 && !dark); assert.equal(G.out.some(e => /saw the camera before you’d taken it/.test(e.text)), !!stop); G.out.length = 0; let came = false; if (up.length && !dark) { for (let i = 0; i < 40 && !came; i++) { Object.assign(S.me, { food: 90, rest: 90 }); tick(G, 1); came = !!G.scene || up.some(id => S.npc[id].mode); } assert.ok(came, `${seed}, ${room} at ${h}: nobody came`); }
  } }
  assert.deepEqual(Object.keys(seen).sort(), ['asleep', 'dark', 'nobody', 'up']);
  // When the box means the page in another room, the button for the one in here isn't ringed.
  { const G = fresh({ goal: 'log', voyage: 'cruise', seed: 8 }); skip(G, 2 * 1440 + 90); put(G, 'capt'); Object.assign(G.S.me, { food: 90, rest: 90, neat: 90 }); const s = guide(G); assert.deepEqual([s.room, s.act], ['control', 'shoot']); const h = herePanel(G, {}); assert.match(h, /data-id="shoot"/); assert.doesNotMatch(h, /class="act next"/); put(G, 'control'); assert.match(herePanel(G, {}), /class="act next" data-do="act" data-id="shoot"/); }
  // Somebody who's on your side doesn't come over, and it doesn't say they will.
  const G = fresh({ goal: 'log', voyage: 'cruise' }), S = G.S; skip(G, 1440 + 570); put(G, 'bridge'); const up = inside(G, 'bridge'); for (const id of up) Object.assign(S.npc[id], { ally: 1, sus: 0 }); assert.equal(ACTS.shoot.sub(G), 'They like you. They won’t say anything'); ACTS.shoot.done(G); assert.ok(up.length && up.every(id => S.npc[id].sus === 0)); assert.equal(S.goal.shots.bridge, 1);
  S.goal.shots.bridge = 0; S.npc[up[0]].ally = 0; S.npc[up[0]].warm = 0; assert.equal(ACTS.shoot.off(G), true, 'one friend doesn’t speak for the rest');
  // A passenger who followed you in isn't crew, so they don't stop you, and it doesn't say that they like you.
  { const p = Object.keys(G.P).find(id => !G.P[id].crew && !G.P[id].kid); for (const id of up) Object.assign(S.npc[id], { room: 'dining' }); Object.assign(S.npc[p], { room: 'bridge', what: 'about', pose: 'stand', warm: 0, ally: 0, sus: 0 }); assert.equal(ACTS.shoot.off(G), false); assert.equal(ACTS.shoot.sub(G), 'Nobody in here would stop you'); }
});

test('all three photographs are there to be had at the times the Notebook gives, on every voyage', () => {
  // When the Notebook says each room's empty, or Old Pell's asleep. The key ring comes first, for the Captain's Cabin.
  const times = { control: [[12.75, 14.6], [20.6, 29.5]], bridge: [[5.35, 5.8]], capt: [[8, 12.6], [14.6, 15.2], [19.6, 30]] };
  for (const voyage of Object.keys(VOYAGES)) for (let seed = 1; seed <= 8; seed++) {
    const G = fresh({ seed, voyage, goal: 'log' }), S = G.S, why = () => notebook(G, 'why'), said = why(); assert.match(said, /The crew stop you taking a photograph if they’re awake in the room/);
    assert.match(said, /Empty from about noon until three, and from about eight in the evening until six/); assert.match(said, /shuts his eyes from just after five until six/); assert.match(said, /he leaves it in a Spa locker from about 17:15 to 18:00/);
    give(G, { k: 'keys', n: 'Officer’s key ring' }); assert.match(why(), /up and in there from about one until two, and from about half past three until seven/);
    for (let D = 1; D < S.days.length - 1; D++) for (const [room, h] of Object.entries(times).flatMap(([r, w]) => w.flat().map(h => [r, h])).sort((a, b) => a[1] - b[1])) { if (D * 1440 + h * 60 < S.t) continue; skip(G, D * 1440 + h * 60); S.goal.shots[room] = 0; put(G, room); assert.equal(!!ACTS.shoot.off(G), false, `${voyage} ${seed}: ${ACTS.shoot.sub(G)} ${room}, day ${D + 1}, ${h}`); }
    S.goal.shots.control = 1; assert.doesNotMatch(why(), /Empty from about noon/);
  }
});

test('the ways off are open when the Notebook says, ticked when you have what they take, and crossed out when it’s too late', () => {
  const way = (G, t) => waysOff(G).find(w => w.t === t), page = G => notebook(G, 'why').split('<h3>Ways off at ')[1], min = s => { const [h, m] = s.split(':'); return h * 60 + +m; };
  for (const voyage of Object.keys(VOYAGES)) for (const out of ['steward', 'boiler', 'casual']) {
    const G = fresh({ voyage, goal: 'letter' }), S = G.S, open = {}; S.flags.job = 1; skip(G, last(G) - 360); assert.match(page(G), new RegExp(`^${HOME_PORT}, day ${S.days.length}<`));
    // Every five minutes from the evening before: which of the buttons are there.
    const acts = { intrunk: 'bag', porter: 'bag', gangway: 'lobby', signon: S.npc.santos.room }, says = { intrunk: 'With the luggage', porter: 'Carrying the bags', gangway: 'A friend’s arm', signon: 'Signed on' };
    for (; S.t < last(G) + 958; skip(G, S.t + 5)) for (const [id, room] of Object.entries(acts)) { const w = way(G, says[id]); const r = id === 'signon' ? S.npc.santos.room : room; if (!ROOMS[r]) continue; put(G, r); S.me.out = out; const on = ACTS[id].when(G, ROOMS[S.me.room]); if (on) (open[id] ||= []).push(S.t - last(G)); if (id !== 'gangway') assert.ok(!(on && w.gone), `${id} is crossed out at ${S.t % 1440 / 60}, and it’s there`); if (open[id] && !on && id !== 'signon') assert.ok(w.gone, `${id} is over, and isn’t crossed out`); }
    const near = (t, m, what) => assert.ok(Math.abs(t - m) <= 5, `${what}: ${t} for ${m}`), hours = t => way(G, t).when.match(/\d+:\d\d/g).map(min);
    { const [a, b] = hours('With the luggage'); near(open.intrunk[0], a - 1440, 'into the trunk'); near(open.intrunk.at(-1), b, 'out of trunks'); assert.match(way(G, 'With the luggage').when, /the night before, to/); }
    { const [a, b] = hours('A card of your own'); near(open.gangway[0], a, 'the gangway'); near(open.gangway.at(-1), b, 'she sails'); assert.equal(b, 960); }
    if (out === 'casual') assert.equal(open.porter, undefined); else { const [a, b] = hours('Carrying the bags'); near(open.porter[0], a, 'the bags'); near(open.porter.at(-1), b, 'the last bag'); }
    assert.ok(open.signon[0] <= 250 && open.signon.at(-1) >= 900, `the job, from ${open.signon[0]} to ${open.signon.at(-1)}`); assert.match(way(G, 'Signed on').when, /until 16:00$/);
    // By now they're all ashore, so there's nobody left to be a friend or lend you a card. The front desk's another matter.
    assert.ok(way(G, 'A friend’s arm').gone && way(G, 'A borrowed card').gone); const single = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid && S.parties[G.P[id].party].ids.length === 1); S.npc[single].know = { name: 1, cabin: 1 }; assert.ok(!way(G, 'A borrowed card').gone && deskScene(G, 'bea').opts.some(o => o.t.includes(G.P[single].n)));
  }
  // What's ticked is what you'd be offered on the gangway, or could wear, and nothing's ticked that isn't.
  const G = fresh({ goal: 'ring' }), S = G.S, has = () => waysOff(G).filter(w => w.have).map(w => w.t), offers = () => { const was = { ...S.npc.gil }; Object.assign(S.npc.gil, { room: 'lobby', what: 'gate' }); const o = gangwayScene(G).opts.map(o => o.t).join('|'); Object.assign(S.npc.gil, was); return [/key card/.test(o), /Walk down with/.test(o), /borrowed/.test(o)]; }; skip(G, last(G) + 520); put(G, 'lobby'); S.me.out = 'casual';
  assert.deepEqual([has(), offers()], [['With the luggage'], [false, false, false]]); assert.ok(!way(G, 'Signed on')); const id = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid && S.npc[id].room !== 'ashore');
  S.npc[id].warm = 62; assert.deepEqual([has(), offers()], [['A friend’s arm', 'With the luggage'], [false, true, false]]); assert.equal(way(G, 'A friend’s arm').how, `${G.P[id].n} would walk down with you`);
  give(G, { k: 'card', n: 'Somebody’s key card', cabin: 301, who: id }); assert.deepEqual([has(), offers()], [['A friend’s arm', 'A borrowed card', 'With the luggage'], [false, true, true]]); S.id = { n: 'x', cabin: 301 }; assert.deepEqual([has()[0], offers()[0]], ['A card of your own', true]);
  S.id = null; give(G, { k: 'outfit', o: 'steward', n: 'Steward’s jacket' }); assert.ok(has().includes('Carrying the bags')); for (const f of [{ joined: 1 }, { burnt: 2 }]) { S.flags = { noshow: 1, ...f }; assert.ok(way(G, 'A card of your own').gone); assert.ok(!deskScene(G, 'bea').opts.some(o => /booked, and never boarded/.test(o.s))); } S.flags = { noshow: 1 }; assert.ok(!way(G, 'A card of your own').gone);
  // It doesn't mention the bosun's lunch. Any port will do once you've done what you came for, unless you came to get there.
  for (const goal of Object.keys(GOALS)) { const G = fresh({ goal }), p = page(G); assert.doesNotMatch(p, /lunch|11:40|nobody covers/); assert.match(p, /Crew search every room from 13:00, and she sails at 16:00\./); assert.equal(/any port will do/.test(p), goal !== 'passage'); if (goal !== 'passage') { assert.match(p, /Once you’ve done what you came for, any port/); G.S.goal.done = true; assert.match(page(G), /You’ve done what you came for, so any port/); } }
});

test('choose your way off, and the box works towards that one, once you’re fed and rested, and goes back to what’s best when it’s too late', () => {
  // A way off for every row that isn't crossed out, and the bosun's lunch only once you've heard about it.
  const page = G => notebook(G, 'why').split('<h3>Ways off at ')[1], goes = G => [...page(G).matchAll(/data-do="aim" data-arg="(\w+)"[^>]*>([^<]+)</g)].map(m => [m[1], m[2]]);
  const well = { food: 90, rest: 90, neat: 90, hidden: false }, at = (min, room, o = {}, S0 = {}) => { const G = fresh({ seed: 6, ...o }); skip(G, last(G) + min); Object.assign(G.S.me, well); Object.assign(G.S, S0); put(G, room); return G; }, going = (G, aim) => { G.S.aim = aim; G.hint = null; return guide(G); };
  { const G = at(-1440 + 600, 'library'); assert.deepEqual(goes(G), ['card', 'family', 'borrowed', 'trunk', 'porter'].map(id => [id, 'Go for this'])); going(G, 'lunch'); assert.equal(aimed(G), null); going(G, undefined); G.S.tips.push('gil'); G.S.flags.job = 1; assert.deepEqual(goes(G).map(g => g[0]), ['card', 'family', 'borrowed', 'trunk', 'porter', 'lunch', 'job']);
    for (const [id] of goes(G)) { going(G, id); assert.equal(aimed(G).id, id); assert.deepEqual(goes(G).filter(g => g[1] !== 'Go for this'), [[id, 'Stop going for this']]); assert.equal(page(G).match(/You’re going for this/g).length, 1); }
    for (const junk of ['x', 7, null, {}]) { const was = going(G, undefined), s = going(G, junk); assert.deepEqual([s.do, s.why], [was.do, was.why]); assert.doesNotMatch(page(G), /going for this<\/small>/); } }
  // Each has something to do that the box wouldn't have told you.
  const step = (G, aim) => { const was = going(G, undefined), s = going(G, aim); assert.notEqual(s.do, was.do, `${aim}: ${s.do}`); return `${s.do} ${s.why}`; }, me = { n: 'Jo Bell', cabin: 301, since: 0 }, friendly = G => { const id = pal(G); Object.assign(G.S.npc[id], { ally: 1, warm: 100, sus: 0 }); G.S.npc[id].know.name = 1; return id; };
  { const G = at(-1440 + 730, 'library'); for (const id in G.S.npc) if (G.S.npc[id].room === 'laundry') G.S.npc[id].room = 'mess'; assert.match(step(G, 'porter'), /^Go to the Laundry and press “Take a steward’s jacket”\. You need it to carry the bags ashore on the last morning\./); G.S.me.food = 20; assert.equal(going(G, 'porter').id, 'food'); }
  { const G = at(-1440 + 600, 'lido'), id = friendly(G), n = G.S.npc[id]; Object.assign(n, { room: 'lido', d: G.S.me.d, x: G.S.me.x + 20, wp: [], what: 'sit', pose: 'sit' }); assert.equal(step(G, 'borrowed'), `Tap ${G.P[id].n} and press “Could I borrow your key card?”. They know the truth, and they’ll say they’ve lost it.`); assert.ok(talk(G, id).opts.some(o => o.t === '“Could I borrow your key card?”')); Object.assign(n, { ally: 0, warm: 70 }); assert.match(step(G, 'borrowed'), /press “Tell them the truth”\. They like you enough to be told, and somebody who knows will lend you their key card\.$/); }
  { const G = at(-155, 'library', {}, { id: { ...me } }); assert.match(step(G, 'trunk'), /^Go to the Baggage Hold and press “Empty a trunk and climb in”\. It ends the voyage\./); G.S.count = 60; assert.match(`${going(G, 'trunk').why}`, /^They’re looking for you now, and a trunk would be an even chance, so it’s back to whatever’s best\./); assert.match(page(G), /You were going for this\. The yellow box is back to whatever’s best/); }
  { const G = at(475, 'bag', {}, { id: { ...me } }); for (const id in G.S.npc) if (G.S.npc[id].room === 'bag') G.S.npc[id].room = 'mess'; give(G, { k: 'outfit', o: 'steward', n: 'Steward’s jacket' }); assert.match(step(G, 'porter'), /^Press “Wear Steward’s jacket”/); G.S.me.out = 'steward'; assert.match(going(G, 'porter').do, /^Press “Carry bags ashore with the porters”/); }
  // On the last morning, tired or not, it doesn't send you back to bed through the porters. Before it's light it can, and says when to be up.
  for (const rest of [60, 78]) for (const min of [330, 395, 425, 445]) { const G = at(min, 'library'); give(G, { k: 'outfit', o: 'steward', n: 'Steward’s jacket' }); G.S.me.rest = rest; const s = going(G, 'porter'); if (min < 390) assert.match(`${s.do} ${s.why}`, /press “Sleep”\. The bags go ashore from 7:45\. Be up by 7:30\.$/); else { assert.notEqual(s.act, 'sleep', `${min}, ${rest}`); assert.match(s.why, /Be in the Baggage Hold today, between 7:45 and 9:00\.$/); } }
  { const G = at(560, 'lobby', {}, { id: { ...me } }), id = friendly(G); assert.match(going(G, undefined).do, /“Hand over your key card”/); assert.match(step(G, 'family'), new RegExp(`“Go down the gangway”\\. Then “Walk down with ${G.P[id].n}”`)); G.S.tips.push('gil'); assert.match(step(G, 'lunch'), /At 11:40 the bosun goes for his lunch, and nobody covers the gangway\.$/); skip(G, last(G) + 725); Object.assign(G.S.me, well); put(G, 'lobby'); assert.match(going(G, 'lunch').do, /Then “Walk off”/);
    G.S.flags.job = 1; skip(G, last(G) + 740); Object.assign(G.S.me, well); put(G, 'lobby'); const r = G.S.npc.santos.room; if (ROOMS[r]) assert.match(going(G, 'job').do, /press “Ask Mr\. Santos about the job”/); assert.doesNotMatch(going(G, 'lunch').do, /Santos/); }
  // After two it stops counting on Mr. Santos, or on the desk, but they're still there: it doesn't say that they won't work, least of all while it's sending you to him.
  { let him = 0, not = 0; for (const seed of [4, 6, 9]) for (const min of [842, 860, 880, 900]) { const G = at(min, 'library', { seed }, { flags: { ...fresh({ seed }).S.flags, job: 1 } }), s = going(G, 'job'); assert.equal(aimed(G), null); if (s.act === 'signon') { him++; assert.match(s.why, /^He’s a steward short/); } else { not++; assert.match(s.why, /^You’re running out of time for signing on, so it’s back to whatever’s best\./); } } assert.ok(him && not, `${him} ${not}`);
    const G = at(692, 'library', { seed: 4, voyage: 'cruise' }); assert.ok(!G.S.flags.joined); delete G.S.flags.wire; assert.match(going(G, 'card').why, /^You’re running out of time for a card of your own, so/); G.S.flags.wire = G.S.t - 200; assert.match(going(G, 'card').why, /^A card of your own won’t work now, so/); }
  // A port of call is no use to somebody waiting for the last one.
  { const G = fresh({ voyage: 'cruise', goal: 'ring', seed: 6 }), port = G.S.days.findIndex(d => d.port && !d.last); skip(G, port * 1440 + 640); Object.assign(G.S.me, well); put(G, 'lobby'); G.S.goal.done = true; G.S.id = { ...me }; assert.equal(going(G, undefined).id, 'early'); assert.notEqual(going(G, 'trunk').id, 'early'); assert.equal(going(G, 'card').id, 'early'); assert.notEqual(going(G, 'family').id, 'early'); friendly(G); assert.match(going(G, 'family').do, /Walk down with/); }
  // On the last morning, one more talk is for whatever you're going for.
  { const G = at(425, 'dining'), id = pal(G); for (const k in G.S.npc) Object.assign(G.S.npc[k], { sus: 0, mode: null, room: 'dining', d: 4 }); beside(G, id, { warm: 48, met: 1, spoke: 0, used: [], know: { name: 1, home: 1, t0: 1 } }); assert.match(going(G, 'borrowed').why, / and (she|he)’s a friend\. A friend who knows the truth will lend you their key card\.$/); assert.match(going(G, 'family').why, /A friend can walk you down the gangway\. It opens at 8:30\.$/); }
  // Too late: it says so for an hour and a half, and tells you what it would have told you anyway.
  { const G = at(560, 'lobby', {}, { id: { ...me } }), was = going(G, undefined), s = going(G, 'porter'); assert.equal(s.do, was.do); assert.equal(s.why, `Carrying the bags won’t work now, so it’s back to whatever’s best. ${was.why}`); assert.match(page(G), /<li class="gone"><b>Carrying the bags<\/b>.*?You were going for this/); assert.ok(!goes(G).some(g => g[0] === 'porter')); G.S.t += 100; G.hint = null; assert.doesNotMatch(guide(G).why, /back to whatever/); }
});

test('Mr. Santos says when to come and ask him about the job', () => {
  for (const [t, says] of [[1440 + 700, /“Find me on the last day and ask about the job\.”$/], [2 * 1440 + 420, /“Ask me about the job\.”$/]]) {
    const G = fresh(), S = G.S; skip(G, t); put(G, 'library'); Object.assign(S.npc.santos, { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], mode: null, sus: 0, warm: 100, told: 'vague', what: 'sit', pose: 'sit' }); S.id = { n: 'x', cabin: 301 }; const c = talk(G, 'santos').opts.find(o => o.t === 'Tell them the truth').f(); assert.equal(S.flags.job, 1); assert.match(c.text, says);
  }
});

test('a link to a voyage deals the same ship, says nothing about you or who anybody is, and one that can’t be read is no link', () => {
  const link = G => shareText(G).match(/https:\/\/head-count\.junkdrawer\.works\/\?ship=(\S+)$/)?.[1];
  for (const seed of [0, 1, 35, 36, 123456789, 2 ** 31 - 1]) for (const voyage of Object.keys(VOYAGES)) for (const goal of Object.keys(GOALS)) {
    const G = newGame({ seed, voyage, goal }), was = JSON.stringify(G.S), code = shipCode(G.S); assert.deepEqual(readShip(code), { seed, voyage, goal }); assert.equal(JSON.stringify(newGame(readShip(code)).S), was);
    assert.match(code, /^1-(weekend|cruise|long)-(passage|letter|ring|log)-[0-9a-z]{1,6}$/); assert.equal(encodeURIComponent(code), code); if (seed === 36 && voyage === 'weekend') { Object.assign(G.S.me, { face: 4, out: 'cook' }); G.S.count = 71; G.S.stats.met = 9; G.S.goal.done = true; skip(G, 1440 + 700); end(G, 'caught'); assert.equal(link(G), code, 'it isn’t the last thing in the result, or it says something about you'); }
  }
  for (const bad of [null, undefined, '', '1', '1-cruise-letter', '1-cruise-letter-', '0-cruise-letter-5', '2-cruise-letter-5', '1-cruise-letter-5-5', '1-cruise-letter-zik0zk', '1-cruise-letter-zzzzzz', '1-cruise-letter-1000000', '1-cruise-letter--5', '1-cruise-letter-5.', ' 1-cruise-letter-5', '1-voyage-letter-5', '1-cruise-birdie-5', '1-constructor-letter-5', '1-cruise-constructor-5', '1-CRUISE-letter-5', '1-cruise-letter-5\n']) assert.equal(readShip(bad), null, JSON.stringify(bad));
  // The same ship begun again in another tab is a new voyage, and not this one gone on.
  { const mine = newGame({ seed: 7 }).S, old = newGame({ seed: 7 }).S; mine.t = 2000; old.t = 2030; assert.match(awaySheet(old, mine), /open in another tab/); old.t = 990; assert.match(awaySheet(old, mine), /There’s a new voyage/); old.t = 2030; old.voyage = 'long'; assert.match(awaySheet(old, mine), /There’s a new voyage/); }
  // Links people have been sent go on dealing these. If this fails, somebody's friend has other people aboard: see Links in README.md.
  const deals = code => { const { S, P } = newGame(readShip(code)); return [S.parties.map(p => `${P[p.ids[0]].n} ${p.cabin}`).join(', '), `${S.noshow.n} ${S.noshow.cabin}, leak ${S.leak}`, S.goal.who ? P[S.goal.who].n : '', S.days.map(d => d.port || 'sea').join(', ')]; };
  assert.deepEqual(deals('1-weekend-letter-0'), ['Ursula Voss 207, Arnold Bixby 305, Alun Griffiths 203, Walt Hobbs 204, Ada Novak 301, Rosa Castellanos 205, Kenji Mori 308, Imogen Hart 314, Nathaniel Crane 310, Colonel Hugh Faversham 311, Yusuf Demir 401, Harriet Bell 313, Magda Szabo 202, Theo Blum 312, Per Lindqvist 303, Winifred Abernathy 201, Gerald Stroud 302, Frank Delgado 309, Vivian Moreau 304', 'Robin Ellery 206, leak 402', 'Gerald Stroud', 'sea, Balmoor, Port Amity']);
  assert.deepEqual(deals('1-cruise-letter-k3f9x'), ['Nathaniel Crane 202, Colonel Hugh Faversham 301, Kenji Mori 313, Per Lindqvist 302, Sister Maeve Doyle 314, Lou Petrakis 305, Theo Blum 203, Emeka Okafor 207, Magda Szabo 401, Otis Grady 312, Ada Novak 309, Imogen Hart 310, Vivian Moreau 308, Walt Hobbs 204, Rosa Castellanos 307, Gerald Stroud 304, Dev Rao 205, Alun Griffiths 201, Dolores Pike 402', 'Alex Tibbett 206, leak 303', 'Ada Novak', 'sea, sea, St. Odile, sea, Port Amity']);
  assert.deepEqual(deals('1-long-ring-zik0zj'), ['Imogen Hart 203, Emeka Okafor 314, Frank Delgado 312, Dev Rao 204, Alun Griffiths 310, Rosa Castellanos 206, Gerald Stroud 304, Ursula Voss 207, Dolores Pike 305, Ada Novak 201, Winifred Abernathy 308, Harriet Bell 313, Theo Blum 205, Walt Hobbs 301, Yusuf Demir 309, Otis Grady 303, Vivian Moreau 202, Per Lindqvist 302, Buck Tanner 311', 'Jo Vandermeer 401, leak 402', 'Felix Hart', 'sea, sea, Balmoor, sea, Port Merrit, sea, Cape Thorn, Port Amity']);
});

test('caught before she sails, the postmark and the picture say where she’s tied up', () => {
  const at = t => { const G = newGame({ seed: 3 }); G.S.t = t; end(G, 'caught'); const { port, day, sees } = ending(G); assert.match(endSheet(G), new RegExp(`${port.toUpperCase()}<br>DAY ${day}`)); return [port, day, sees]; };
  assert.deepEqual(at(970), [START_PORT, 1, `The whole ship, tied up at ${START_PORT}, at 16:10`]); assert.equal(at(989)[0], START_PORT); assert.deepEqual(at(991), ['At sea', 1, 'The whole ship, at sea, at 16:31']);
});

test('however it ends, the page says whether you did what you came for and who it was, and the result you copy doesn’t say who', () => {
  const say = { letter: ['Letter not delivered.', 'Letter delivered.'], ring: ['Ring not recovered.', 'Ring recovered.'], log: ['Pages: 1 of 3.', 'Pages: 3 of 3.'] }, though = { letter: 'You’d given Birdie the letter, though.', ring: 'You’d got the ring back, though.', log: 'You’d got all three photographs, though.' };
  for (const [voyage, seed] of [['weekend', 1], ['weekend', 2], ['cruise', 3]]) for (const goal of Object.keys(GOALS)) { const G = newGame({ seed, voyage, goal }), S = G.S; for (const when of ['sea', 'port']) {
    S.over = null; S.goal.done = false; skip(G, when === 'sea' ? 1440 + 1200 : last(G) + 700); const p = G.P[S.goal.who], pal = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid && id !== S.goal.who);
    for (const kind of Object.keys(ENDINGS)) for (const done of [0, 1]) {
      S.goal.done = !!done; if (goal === 'log') S.goal.shots = { control: 1, bridge: done, capt: done }; S.over = null; end(G, kind, { who: kind === 'caught' ? undefined : pal, port: ['caught', 'paid', 'again'].includes(kind) ? undefined : HOME_PORT }); const all = endingText(G), line = all.at(-1), shared = shareText(G), at = `${goal}, ${kind}, ${done}, ${when}: ${line}`;
      if (goal === 'passage') { assert.equal(all.length, 1, at); assert.doesNotMatch(shared, /Letter|Ring|Pages/); continue; }
      assert.equal(all.length, 2, at); assert.doesNotMatch(all.join(' '), /undefined|null|\.\.|  /); assert.ok(shared.includes(`. ${say[goal][done]} `), shared);
      if (done) { assert.equal(line === though[goal], kind === 'caught', at); assert.doesNotMatch(line, /still in your pocket|didn’t get|Without/, at); }
      else { assert.match(line, goal === 'letter' ? /^The letter’s still in your pocket\. Birdie was / : goal === 'ring' ? /^You didn’t get the ring\. / : /^You(’ve|’d) got one of the three pages\. /, at); if (p) assert.ok(line.includes(p.n) && line.includes(`cabin ${p.cabin}`), at); assert.equal(/still time/.test(line), kind === 'paid' && when === 'sea', at); }
      // The words you copy: nobody's name, and no clue to it.
      for (const id in G.P) assert.ok(!shared.includes(G.P[id].n), shared); if (p) for (const w of [...p.n.split(' '), p.home, String(p.cabin)]) assert.ok(!new RegExp(`\\b${w}\\b`).test(shared), `${shared} says ${w}`);
    }
  } }
});

test('the gangway says what you’d be leaving undone, and when there’s nothing else to try', () => {
  const at = (goal, o = {}, day) => { const G = fresh({ voyage: 'cruise', goal }), S = G.S, D = day ?? S.days.findIndex(d => d.port && !d.last); skip(G, D * 1440 + 700); put(G, 'lobby'); S.me.out = 'casual'; Object.assign(S.npc.gil, { room: 'lobby', what: 'gate' }); if (S.npc.dragan.room === 'lobby') S.npc.dragan.room = 'prom'; Object.assign(S.goal, o); return G; }, note = G => gangwayScene(G).opts.filter(o => !o.bye).map(o => o.s), all = (G, s) => { const n = note(G); assert.ok(n.length && n.every(x => x.endsWith(s)), `${n}, not ${s}`); }, home = fresh({ voyage: 'cruise' }).S.days.length - 1;
  all(at('passage'), 'This isn’t where you were going'); all(at('letter'), 'You haven’t given Birdie the letter'); all(at('ring'), 'You haven’t got the ring'); all(at('log', { shots: { control: 1, bridge: 0, capt: 0 } }), 'You’ve 1 of 3 pages'); all(at('log', { shots: { control: 1, bridge: 1, capt: 0 } }), 'You’ve 2 of 3 pages'); all(at('log'), 'You haven’t got any of the pages');
  for (const goal of ['letter', 'ring', 'log']) for (const G of [at(goal, { done: true }), at(goal, {}, home)]) assert.ok(note(G).every(s => !/haven’t|of 3 pages|isn’t where/.test(s)), goal);
  const G = at('letter', { done: true }), only = () => gangwayScene(G).opts.find(o => /only be a minute/.test(o.t)).s; for (const id in G.S.npc) Object.assign(G.S.npc[id], { warm: 0, ally: 0 }); assert.equal(only(), 'It’s all you’ve got, and you get one go a day'); G.S.npc[Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid)].warm = 70; assert.equal(only(), 'He’ll want to see a card, and you get one go a day'); G.S.npc.dragan.room = 'lobby'; assert.equal(only(), 'She’ll want to see a card, and you get one go a day');
});

test('a friend who’s gone ashore says they’ve come back up for you, on the gangway and in the Notebook, until she sails', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, id = pal(G), n = S.npc[id], port = S.days.findIndex(d => d.port && !d.last), small = () => { put(G, 'lobby'); S.me.out = 'casual'; return gangwayScene(G).opts.find(o => /^Walk down with/.test(o.t)); }, arm = () => waysOff(G).find(w => w.t === 'A friend’s arm');
  skip(G, port * 1440 + 480); const p = n.plan; n.room = 'lido'; n.warm = 65; assert.match(small().s, /^They think you’ve got a ticket\./); n.ally = 1; assert.match(small().s, /^They’ve been waiting for you\./); assert.equal(arm().how, `${G.P[id].n} would walk down with you`);
  n.room = 'ashore'; assert.match(small().s, /^They’ve come back up for you\. This isn’t where you were going$/); n.plan = p;
  // On the last day they've all gone by eleven, and it's the same odds as ever.
  for (const min of [660, 780, 955]) { skip(G, last(G) + min); assert.equal(n.room, 'ashore'); n.ally = 1; n.warm = 90; assert.equal(small().s, 'They’ve come back up for you'); assert.equal(small().p, .93); assert.deepEqual([arm().how, arm().have, arm().gone], [`${G.P[id].n} would come back up and walk down with you`, true, false]); n.ally = 0; n.warm = 65; assert.equal(small().s, 'They’ve come back up for you, and think you’ve got a ticket'); assert.equal(small().p, .66); }
});

test('you get one go a day at “I’ll only be a minute”, whoever has the gangway, and after that the box has another way off', () => {
  const minute = /only be a minute/, eye = /^(He|She)’s got (his|her) eye on you now$/, friendless = G => { for (const id in G.S.npc) Object.assign(G.S.npc[id], { warm: 0, ally: 0 }); }, refused = (G, who) => { const n = G.S.npc[who]; n.room = 'lobby'; if (who === 'gil') { n.what = 'gate'; G.S.npc.dragan.room = 'prom'; } put(G, 'lobby'); G.S.me.out = 'casual'; let o; for (let k = 0; k < 60 && !G.S.over; k++) { const was = JSON.stringify(G.S); o = gangwayScene(G).opts.find(o => minute.test(o.t)); assert.ok(o.p < .2); o.f(); if (!G.S.over) return o; G.S = JSON.parse(was); G.S.r += 977; } };
  for (const who of ['gil', 'dragan']) for (const other of ['gil', 'dragan']) {
    const G = fresh({ voyage: 'long', seed: 5 }), ports = G.S.days.flatMap((d, D) => d.port && !d.last ? D : []); skip(G, ports[0] * 1440 + 700); friendless(G); assert.ok(refused(G, who), who);
    const S = G.S; S.chase = null; for (const id in S.npc) S.npc[id].mode = null; S.npc.gil.room = S.npc.dragan.room = 'prom'; Object.assign(S.npc[other], { room: 'lobby', what: 'gate' }); const sc = gangwayScene(G), o = sc.opts.find(o => eye.test(o.t));
    assert.equal(o.t, other === 'gil' ? 'He’s got his eye on you now' : 'She’s got her eye on you now'); assert.equal(o.off, 1); assert.ok(!sc.opts.some(o => minute.test(o.t))); assert.deepEqual(gate(G), { t: '', p: 0, open: false });
    G.scene = sc; assert.match(scenePanel(G), /disabled><span>(He|She)’s got/); G.scene = null; assert.equal(o.s, 'You get one go a day at that. Come back with a card or a friend');
    // What you've got to show still works, and so does tomorrow.
    S.npc[pal(G)].ally = 1; assert.match(gate(G).t, /^Walk down with/); friendless(G); skip(G, ports[0] * 1440 + 1690); friendless(G); S.npc.gil.room = 'lobby'; S.npc.gil.what = 'gate'; assert.ok(gangwayScene(G).opts.some(o => minute.test(o.t)));
  }
  // On the last day, from the morning until she sails, the box never sends you back to say it again, and nor does the last page.
  let waits = 0, bags = 0; for (let seed = 1; seed <= 6; seed++) for (const min of [515, 600, 690, 770, 800, 860, 930]) {
    const G = fresh({ seed }); skip(G, last(G) + min); friendless(G); if (onGate(G) !== 'gil') continue; if (!refused(G, 'gil')) continue; const S = G.S; for (const id in S.npc) Object.assign(S.npc[id], { mode: null, sus: 0, wp: [] }); Object.assign(S.npc.gil, { room: 'lobby', what: 'gate' }); Object.assign(S.me, { food: 80, rest: 80, neat: 80 });
    const s = guide(G), says = `${s.do} ${s.why}`; assert.doesNotMatch(says, minute, `${min}: ${says}`); assert.doesNotMatch(says, /Then “”/);
    if (min < 690) { waits++; assert.match(s.why, /^The bosun’s got his eye on you now, and you’ve no card and no friend to walk off with\. He won’t stand there all day\.$/); } else if (/carry it down the gangway/.test(says)) { bags++; assert.match(says, /press “Take (a steward’s jacket|a boiler suit|the officer’s costume)”/); G.S.me.bag.push({ k: 'outfit', o: 'steward', n: 'Steward’s jacket' }); put(G, 'library'); assert.match(advice(G), /press “Wear Steward’s jacket”|Press “Wear Steward’s jacket”/); S.me.out = 'steward'; assert.match(advice(G), /“Go down the gangway”\. Then “Pick up a case and carry it down”/); }
    end(G, 'caught', { how: 'gate', who: 'gil', port: null }); assert.ok(S.tried.kind === 'bluff'); assert.match(lesson(G), /^Next time, get a key card, make a friend/); assert.doesNotMatch(endSheet(G).replace(/<div class="story">[\s\S]*?<\/div>/, ''), minute);
  }
  assert.ok(waits > 8 && bags > 8, `${waits} ${bags}`);
});

test('carrying a case down is one go a day too, a separate one, and after that the box has something else for you', () => {
  const minute = /only be a minute/, bag = /^Pick up a case and carry it down$/, eye = /^(He|She)’s got (his|her) eye on you now$/, friendless = G => { for (const id in G.S.npc) Object.assign(G.S.npc[id], { warm: 0, ally: 0 }); }, calm = G => { G.S.chase = null; G.scene = null; for (const id in G.S.npc) Object.assign(G.S.npc[id], { mode: null, sus: 0, wp: [] }); };
  const on = (G, who, out) => { const { npc } = G.S; npc.gil.room = npc.dragan.room = 'prom'; Object.assign(npc[who], { room: 'lobby', what: 'gate' }); put(G, 'lobby'); G.S.me.out = out; return gangwayScene(G).opts; }, row = (G, who, out) => { const o = on(G, who, out).filter(o => !o.bye); assert.equal(o.length, 1); return o[0]; };
  // Pressed until it doesn't come off, on a copy each time, so that it's the first go.
  const refused = (G, who, out, re) => { for (let k = 0; k < 90; k++) { const was = JSON.stringify(G.S), o = row(G, who, out); assert.match(o.t, re); o.f(); if (!G.S.over) { calm(G); return; } G.S = JSON.parse(was); G.S.r += 977; } assert.fail('he let you off every time'); };
  for (const who of ['gil', 'dragan']) for (const other of ['gil', 'dragan']) {
    const G = fresh({ voyage: 'long', seed: 5 }), S0 = G.S, port = S0.days.findIndex(d => d.port && !d.last), said = other === 'gil' ? 'He’s got his eye on you now' : 'She’s got her eye on you now'; skip(G, port * 1440 + 700); friendless(G); S0.goal.id = 'letter'; S0.goal.done = true;
    assert.equal(row(G, who, 'steward').s, 'As if it’s your job, and you get one go a day'); const then = JSON.stringify(G.S);
    refused(G, who, 'steward', bag); let o = row(G, other, 'steward'); assert.deepEqual([o.t, o.s, o.off], [said, 'You get one go a day at that. Come back in your own clothes, with a card or a friend', 1]); assert.equal(row(G, other, 'boiler').off, 1, 'another uniform is another go'); assert.deepEqual(gate(G), { t: '', p: 0, open: false });
    // That leaves you the other one, and the other way about, and both of them again tomorrow.
    refused(G, who, 'casual', minute); assert.ok(eye.test(row(G, other, 'casual').t) && eye.test(row(G, other, 'steward').t)); skip(G, port * 1440 + 1690); friendless(G); assert.ok(bag.test(row(G, 'gil', 'steward').t) && minute.test(row(G, 'gil', 'casual').t));
    G.S = JSON.parse(then); refused(G, who, 'casual', minute); assert.ok(bag.test(row(G, other, 'steward').t));
  }
  // However often you press it, it comes off about six times in ten, and not every time.
  let off = 0; { const G = fresh(); skip(G, last(G) + 860); friendless(G); const then = JSON.stringify(G.S); for (let i = 1; i <= 60; i++) { G.S = JSON.parse(then); G.S.r = i * 7919; for (let k = 0; k < 9 && !G.S.over; k++) { row(G, 'gil', 'steward').f(); if (!G.S.over) calm(G); } off += !!G.S.over; } assert.ok(off > 24 && off < 48, `${off} of 60 got off`); }
  // The box doesn't spend it while there's still the bosun's lunch to come, says it's one go when it does, and never sends you back.
  let sent = 0; for (let seed = 1; seed <= 3; seed++) for (const min of [540, 620, 800, 860, 930]) {
    const G = fresh({ seed }), own = { k: 'outfit', o: 'casual', n: 'Your own clothes' }, says = (room = 'library') => { put(G, room); Object.assign(G.S.me, { food: 80, rest: 80, neat: 80, hidden: false }); Object.assign(G.S.npc.gil, { room: 'lobby', what: 'gate' }); G.hint = null; return advice(G); }; skip(G, last(G) + min); friendless(G); calm(G); Object.assign(G.S.me, { out: 'steward', bag: [own] });
    if (min < 690) { assert.match(says(), /The bosun won’t stand there all day/); assert.doesNotMatch(says(), /case/); } else { assert.match(says(), /Then “Pick up a case and carry it down”\. It’s better than even, and you get one go\. She sails at 16:00\./); sent++; }
    refused(G, 'gil', 'steward', bag); if (min < 690) { assert.match(says(), /The bosun’s got his eye on you now, and you’ve no card and no friend to walk off with/); assert.doesNotMatch(says(), /own clothes|case/); continue; }
    assert.match(says(), /Wear Your own clothes”, from your bag\. Out of a uniform you could still try “I’ll only be a minute”\. It’s a long shot, and you get one go\./); Object.assign(G.S.me, { out: 'casual', bag: [{ k: 'outfit', o: 'steward', n: 'Steward’s jacket' }] }); assert.match(says(), /Then “I’ll only be a minute”\. It’s a long shot, and you get one go\./);
    refused(G, 'gil', 'casual', minute); assert.match(says(), /You’ve nothing that will get you past the bosun/); assert.doesNotMatch(says(), /gangway|case|minute/);
    end(G, 'caught', { how: 'gate', who: 'gil', port: null }); assert.match(lesson(G), /^Next time, get a key card, make a friend/);
  }
  assert.equal(sent, 9); assert.match(notebook(fresh(), 'why'), /one go a day at “I’ll only be a minute”, and one at carrying a case down in a uniform\./);
});

test('in a uniform on the last day, the box finds you day clothes to show a card in, and keeps you off the gangway when there’s nothing to show', () => {
  const at = (seed, min, out, bag = [], o = {}) => { const G = fresh({ seed }), S = G.S; skip(G, last(G) + min); for (const id in S.npc) Object.assign(S.npc[id], { warm: 0, ally: 0, mode: null, sus: 0, wp: [] }); S.chase = null; put(G, 'library'); Object.assign(S.me, { food: 80, rest: 80, neat: 80, hidden: false, out, bag }); Object.assign(S.npc.gil, { room: 'lobby', what: 'gate' }); Object.assign(S.stats, o); G.hint = null; return G; }, says = G => { G.hint = null; return advice(G); };
  // With nothing else to wear, there's the Laundry, whether or not you've had your go with the case, and however many people you've met.
  for (const seed of [1, 3]) for (const min of [800, 900]) for (const met of [3, 14]) for (const gone of [0, 1]) for (const how of ['card', 'friend']) {
    const G = at(seed, min, 'steward', [], { met }), S = G.S, who = pal(G); if (how === 'card') S.me.bag.push({ k: 'card', n: G.P[who].n, who }); else Object.assign(S.npc[who], { ally: 1, warm: 90 }); if (gone) S.used.suitcase = S.t;
    assert.match(says(G), /^Go to the Laundry and press “Take clean day clothes”\. You’ve something to show the bosun, but not in a uniform\.$/); S.me.bag.push({ k: 'outfit', o: 'casual', n: 'Day clothes' }); assert.match(says(G), /press “Wear Day clothes”, from your bag\. You’ve something to show the bosun/i);
    S.me.out = 'casual'; S.me.bag.pop(); assert.match(says(G), how === 'card' ? /Then “Hand over the card you borrowed”/ : /Then “Walk down with /);
  }
  // Early on the last morning a uniform is one go at the gangway and no more, so it isn't what you wait in the Lobby for. A friend is.
  for (const seed of [1, 3]) for (const min of [425, 480, 495]) { const G = at(seed, min, 'officer', [{ k: 'outfit', o: 'casual', n: 'Day clothes' }]); assert.doesNotMatch(says(G), /Lobby|case/); assert.match(says(G), /You’ve no card and no friend to walk off with\. The bosun won’t stand there all day\.$/); Object.assign(G.S.npc[pal(G)], { ally: 1, warm: 90 }); assert.match(says(G), /^Go to the Lobby\. The gangway opens at 8:30\./); }
});

test('being caught is one of the twelve postcards, and not a way of leaving', () => {
  const says = n => albumSheet(Object.fromEntries(Object.keys(ENDINGS).reverse().slice(0, n).map(k => [k, 1]))).match(/<p>([^<]*)/)[1];
  assert.equal(says(0), 'There are 12 ways a voyage can end. You get a postcard for each.'); assert.equal(says(1), 'You’ve 1 of the 12 postcards. There’s one for every way a voyage can end.'); assert.equal(says(3), 'You’ve 3 of the 12 postcards. There’s one for every way a voyage can end.'); assert.equal(says(12), 'You’ve all 12 postcards. There’s one for every way a voyage can end.');
});

test('chased, the box sends you somewhere to hide that isn’t past whoever’s after you, and the list of rooms says where you can', () => {
  for (const side of [-120, 120]) {
    const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 768); put(G, 'prom'); for (const id in S.npc) if (S.npc[id].room === 'boat') S.npc[id].room = null;
    Object.assign(S.npc.dragan, { room: 'prom', d: S.me.d, x: S.me.x + side, wp: [], mode: 'chase', since: S.t, hold: S.t + 3 }); S.chase = 'dragan'; const s = guide(G);
    assert.ok(s.hot && s.act === 'hide' && ROOMS[s.room].hide, s.do); assert.match(s.why, /chief of security is after you/); if (side < 0) assert.notEqual(s.room, 'boat', 'the lifeboat is on the far side of him');
    assert.match(placesSheet(G), /You can hide here/); S.chase = null; assert.doesNotMatch(placesSheet(G), /You can hide here/);
  }
});

test('somebody going to report you is named, and the box gives up once they’ve stopped listening', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 768); put(G, 'library'); const id = Object.keys(S.npc).find(id => !G.P[id].crew && !G.P[id].kid && S.npc[id].room !== 'ashore'), n = S.npc[id];
  Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 60, mode: 'report', dest: 'lobby', wp: [['x', S.me.x + 400], ['d', 3], ['x', 900]], talkedDown: 0 });
  const s = guide(G); assert.equal(s.id, 'report'); assert.equal(s.who, id); assert.match(s.do, /before s?he reaches the Lobby/); assert.match(s.why, /purser’s ledger/);
  n.talkedDown = 2; G.hint = null; assert.notEqual(guide(G).id, 'report');
});

test('on the last day the box waits for a way off that works', () => {
  // Nothing to show and nobody to walk off with: out of sight until the bosun's lunch, and named only if you've heard about it.
  const G = fresh(), S = G.S; skip(G, last(G) + 530); put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); const says = () => { G.hint = null; return advice(G); };
  assert.match(says(), /You’ve no card and no friend to walk off with\. The bosun won’t stand there all day/); assert.doesNotMatch(says(), /gangway/i); S.tips.push('gil'); assert.match(says(), /At 11:40 the bosun goes for his lunch/);
  // With a card, straight down, and it says what to press when you get there.
  S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; assert.match(says(), /Go to the Lobby and press “Go down the gangway”\. Then “[^”]+”\./);
  // The night before: a trunk from nine, unless they're looking for you.
  const N = fresh(), Q = N.S; skip(N, last(N) - 150); put(N, 'library'); Object.assign(Q.me, { food: 90, rest: 90, neat: 90, bag: [] }); const now = () => { N.hint = null; return advice(N); };
  assert.match(now(), /Baggage Hold and press “Empty a trunk and climb in”\. It ends the voyage/); Q.count = 60; assert.doesNotMatch(now(), /trunk/);
});

test('in port there’s somebody on the gangway from the moment she ties up until she sails, and the bosun still looks in the lifeboat', () => {
  let looked = 0; for (const voyage of Object.keys(VOYAGES)) for (let seed = 1; seed <= (voyage === 'long' ? 3 : 5); seed++) {
    const G = fresh({ seed, voyage }), S = G.S;
    for (const [D, day] of S.days.entries()) if (day.port && !day.last) { skip(G, D * 1440 + 464); let boat = 0; for (; S.t < D * 1440 + 1019; skip(G, S.t + 1)) { assert.ok(!docked(S) || onGate(G), `${voyage}, seed ${seed}, day ${D + 1}: nobody on it at ${clock(S.t)}`); boat ||= S.npc.gil.room === 'boat'; } assert.equal(!!boat, !!day.boats); looked += boat; }
    // On the last day his lunch is the one time there's nobody there.
    skip(G, last(G) + 510); const open = []; for (; S.t < last(G) + 955; skip(G, S.t + 5)) if (!onGate(G)) open.push(S.t - last(G)); assert.ok(open[0] >= 690 && open.at(-1) <= 790 && open.length > 10, `${voyage}, seed ${seed}: ${open.map(clock)}`);
  }
  assert.ok(looked > 10);
});

test('a full muster in port, or on the last morning, doesn’t take the bosun off the gangway, and his rooms are still searched', () => {
  for (const seed of [1, 2]) for (const [day, min] of [['port', 100], ['port', 700], ['port', 950], ['eve', 1330]]) {
    const G = fresh({ seed, voyage: 'cruise' }), S = G.S, D = day === 'port' ? S.days.findIndex(d => d.port && !d.last) : S.days.length - 2; skip(G, D * 1440 + min); S.count = 99; evidence(G, 5, 'x'); const m = { ...S.muster }, seen = new Set(); assert.ok(m.from);
    while (S.t < m.to + 20) { skip(G, S.t + 1); S.me.hidden = true; if (docked(S) && (!S.days[Math.floor(S.t / 1440)].last || hour(S) >= 8.5)) assert.ok(onGate(G), `seed ${seed}, ${day}, ${min}: nobody on it at ${clock(S.t)}`); if (S.muster) for (const id in S.npc) if (S.npc[id].what === 'search') seen.add(id); }
    assert.deepEqual([...seen].sort(), ['dragan', 'keith', 'santos', 'tomasz']);
  }
  // At sea he goes round with the rest of them.
  const G = fresh({ voyage: 'cruise' }); skip(G, 1440 + 700); G.S.count = 99; evidence(G, 5, 'x'); skip(G, G.S.muster.from + 10); assert.equal(G.S.npc.gil.what, 'search');
});

test('sent down an empty gangway on the last day, you’re there before the bosun is', () => {
  let sent = 0, held = 0; for (let seed = 1; seed <= 14; seed++) {
    const G = fresh({ seed }); skip(G, last(G) + 740); const then = JSON.stringify(G.S);
    for (const later of [0, 10, 20, 30]) for (const room of ['casino', 'library', 'lido', 'sun', 'bag']) {
      const B = restore(JSON.parse(then)), S = B.S, run = ok => { while (ok()) { for (const id in S.npc) S.npc[id].sus = 0; tick(B, .5); B.scene = null; } }; const at = S.t + later; put(B, room); run(() => S.t < at); if (!gate(B).open) continue; Object.assign(S.me, { food: 90, rest: 90, neat: 90 });
      const s = guide(B); if (s.open) { sent++; assert.match(s.do, /“Go down the gangway”\. Then “Walk off”/); } else held++;
      goTo(B, 'lobby'); run(() => S.me.room !== 'lobby' || S.me.wp.length); if (s.open) { run(() => S.t < at + 1); assert.ok(gate(B).open, `seed ${seed}, from the ${room} at ${at % 1440}: he was there first`); } else { const by = S.t + 4; run(() => S.t < by); assert.ok(!gate(B).open, `seed ${seed}, from the ${room} at ${at % 1440}: there was time`); }
    }
  }
  assert.ok(sent > 20 && held > 20, `${sent} sent, ${held} not`);
});

test('“Wait until” names what’s next on the ship’s clock, the box names the same button, and the first voyage’s tour hasn’t got it', () => {
  const at = (t, how = {}, o = {}) => { const G = fresh({ seed: 3, voyage: 'cruise', ...how }); skip(G, t); G.scene = null; Object.assign(G.S.me, { food: 90, rest: 90, neat: 90, ...o }); return G; }, D = 1440, on = (t, how, o) => { const u = nextUp(at(t, how, o)); return u && untilLabel(u); }, end = last(fresh({ voyage: 'cruise' }));
  for (const [t, how, says] of [[970, {}, 'the drill, 17:00'], [1030, {}, 'supper, 22:00'], [D + 420, {}, 'lunch, 12:00'], [D + 1000, {}, 'supper, 22:00'], [D + 1330, {}, 'breakfast, 7:00'], [D + 1330, { goal: 'log' }, '4:45'], [2 * D + 290, { goal: 'log' }, 'Old Pell nods off, 5:05'], [end + 430, {}, 'the gangway opens, 8:30'], [end + 520, {}, 'lunch, 12:00'], [end + 730, {}, null]]) assert.equal(on(t, how), says ? `Wait until ${says}` : undefined, clock(t));
  // Dinner, if you're invited. The bosun's lunch, once somebody's told you about it. And never “until she sails”.
  let G = at(D + 1000); G.S.table = 1; assert.equal(untilLabel(nextUp(G)), 'Wait until dinner, 19:00'); G = at(end + 520); G.S.tips.push('gil'); assert.equal(untilLabel(nextUp(G)), 'Wait until the bosun’s lunch, 11:40');
  // The same times and words as “Wake me at”.
  for (const goal of ['passage', 'log']) { G = at(D + 1350, { goal }); const u = nextUp(G); put(G, 'bag'); Object.assign(G.S.me, { rest: 5, asleep: { q: 8.5, dirt: 0, from: G.S.t, until: G.S.t + 600 } }); assert.equal(wakeCall(G), u.t); assert.equal(callFor(u.t), u.now); }
  // Up for the Bridge, it's still the Bridge you're told about, and not breakfast.
  G = at(2 * D + 290, { goal: 'log' }); for (const id in G.S.npc) if (id !== 'pell') Object.assign(G.S.npc[id], { room: 'ashore', mode: null }); put(G, 'bag'); G.S.me.hidden = true; G.S.goal.shots.control = 1; G.hint = null; assert.equal(advice(G), 'Stay hidden. Press “Wait until Old Pell nods off, 5:05”. Old Pell shuts his eyes on the Bridge just after five.');
  // On a first voyage's tour there's the one button for waiting, and it's what the box names.
  for (const tour of [undefined, []]) { G = at(1015, {}); if (tour) G.S.tour = tour; G.S.flags.trunk = 4; const s = guide(G); assert.equal(s.do, tour ? 'Press “Wait an hour”, and go at 17:00.' : 'Press “Wait until the drill, 17:00”.'); assert.equal(!!s.until, !tour); assert.equal(!!nextUp(G), !tour); }
});

test('with fewer hints the yellow box speaks up for danger, for food and sleep, and on the last day, and otherwise there’s none', () => {
  const at = (t, o = {}, room = 'library') => { const G = fresh({ seed: 3, voyage: 'cruise' }); skip(G, t); G.scene = null; delete G.S.muster; G.S.count = 0; G.S.flags = { burnt: 2, trunk: 4 }; for (const id in G.S.npc) Object.assign(G.S.npc[id], { room: 'ashore', mode: null, sus: 0, wp: [] }); put(G, room); Object.assign(G.S.me, { food: 90, rest: 90, neat: 90, bag: [], ...o }); return G; }, D = 1440;
  const shows = G => { G.hint = null; const s = hint(G), h = herePanel(G, {}); assert.equal(/class="step/.test(h), !!s.do); assert.equal(/class="[^"]*\bnext\b/.test(placesSheet(G)), !!s.room && !!ROOMS[s.room]); assert.equal(/class="lesson/.test(backPanel(G)), !!s.do); if (!s.do) assert.doesNotMatch(h, / next"/); return s.id || ''; };
  // Nothing to do, something to eat, somebody to see: it's up to you. The line at the top about what you came for stays as it is.
  for (const [t, o] of [[D + 700, {}], [D + 740, { food: 50 }], [D + 1110, {}], [D + 1400, { rest: 60 }], [D + 700, { neat: 20 }]]) { const G = at(t, o), all = shows(G), line = aimLine(G); assert.ok(all, clock(t)); G.few = true; assert.equal(shows(G), '', clock(t)); assert.equal(aimLine(G), line); G.S.tour = []; assert.ok(shows(G), 'the tour’s the same either way'); }
  const urgent = (G, id) => { const was = JSON.stringify(guide(G)); G.few = true; assert.equal(shows(G), id); G.hint = null; assert.equal(JSON.stringify(hint(G)), was); };
  urgent(at(D + 740, { food: 15 }), 'food'); urgent(at(D + 740, { rest: 15 }), 'sleep'); urgent(at(last(fresh({ voyage: 'cruise' })) + 430), 'off');
  let G = at(D + 740, { food: 50 }); G.S.flags.fell = 'food'; G.S.flags.collapsed = 1; urgent(G, 'eat');
  G = at(D + 740); beside(G, 'dragan', { mode: 'approach', since: G.S.t, sus: 100 }); urgent(G, 'coming'); G = at(D + 740); beside(G, 'dragan', { mode: 'chase', since: G.S.t }); G.S.chase = 'dragan'; urgent(G, 'chase');
  G = at(D + 740); G.S.muster = { from: G.S.t + 20, to: G.S.t + 90 }; urgent(G, 'muster');
  // The menu says which it is, in the words the question was put in.
  for (const [few, says] of [[false, 'Hints: all'], [true, 'Hints: only when it’s urgent']]) assert.match(menuSheet(true, true, true, few), new RegExp(`data-do="sound"[^>]*>Sound is on</button><button[^>]* data-do="hints"[^>]*>${says}</button>`));
});

test('on the last morning, with a card, it’s the gangway from seven until it opens; without one, a friend is for walking you down it', () => {
  const mins = { off: 0, friend: 0, meet: 0 };
  for (let seed = 1; seed <= 12; seed++) for (const goal of ['passage', 'ring']) for (const card of [true, false]) for (const room of ['lobby', 'library']) {
    const G = fresh({ seed, goal, voyage: seed % 2 ? 'cruise' : 'weekend' }), S = G.S; S.goal.done = true; skip(G, last(G) + 420); if (card) S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; for (const id in S.npc) { S.npc[id].warm = 0; if (!card && seed % 3) S.npc[id].know.t0 = 1; } S.stats.met = 0;
    for (; S.t < last(G) + 510; tick(G, 1)) {
      G.scene = null; Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); for (const id in S.npc) if (S.npc[id].mode || !card) Object.assign(S.npc[id], { mode: null, sus: 0 }); put(G, room); G.hint = null; const s = guide(G), says = `${s.do} ${s.why}`, at = `seed ${seed}, ${goal}, ${S.t % 1440 / 60}: ${says}`; if (s.hot) continue; mins[s.id]++;
      if (card) { assert.equal(s.id, 'off', at); assert.match(says, room === 'lobby' ? /^Press “Wait until the gangway opens, 8:30”\. She sails at 16:00|“Go down the gangway”/ : /^Go to the Lobby\. The gangway opens at 8:30\.|^Go to the Lobby and press “Go down the gangway”/, at); }
      else if (s.id === 'friend' || s.id === 'meet') assert.match(s.why, /^A friend can walk you down the gangway\. It opens at 8:30\.$/, at);
    }
  }
  assert.ok(mins.off > 1000 && mins.friend > 100 && mins.meet > 0, JSON.stringify(mins));
  // One who's nearly a friend is worth hearing about, even now.
  const G = fresh({ voyage: 'cruise' }), id = pal(G); skip(G, last(G) + 425); for (const k in G.S.npc) Object.assign(G.S.npc[k], { sus: 0, mode: null, room: 'dining', d: 4 }); beside(G, id, { warm: 48, met: 1, spoke: 0, used: [], know: { name: 1, home: 1, t0: 1 } }); Object.assign(G.S.me, { food: 90, rest: 90, neat: 90 }); assert.match(guide(G).why, / likes you\. One more talk about .+ and (she|he)’s a friend\. A friend can walk you down the gangway\. It opens at 8:30\.$/);
});

test('when a room turns on you the box says so before anything else: where to leave, where to go, and why', () => {
  const near = (G, ids, sus) => { for (const id in G.S.npc) Object.assign(G.S.npc[id], ids.includes(id) ? { room: G.S.me.room, d: G.S.me.d, x: G.S.me.x + 20, sus, cool: 0, mode: null, what: 'x', pose: 'stand', wp: [], saw: null } : { room: 'ashore', sus: 0 }); G.hint = null; };
  const at = (t, room, ids, sus, o = {}) => { const G = fresh({ seed: 3, voyage: 'cruise', ...o }), S = G.S; skip(G, t); G.scene = null; delete S.muster; delete S.table; S.flags.nohome = 1; Object.assign(S.me, { food: 50, rest: 50, neat: 90, busy: null, asleep: null, hidden: false }); put(G, room); near(G, ids, sus); return G; };
  // Crew, somewhere passengers aren't allowed, before they've begun to wonder.
  let G = at(1006, 'bridge', ['captain'], 0), s = guide(G); assert.match(s.do, /^Leave the Bridge\. Go to .+ and press “Hide /); assert.equal(s.why, 'Passengers aren’t allowed on the Bridge.'); assert.ok(s.hot);
  G.S.id = { n: 'x', cabin: 301 }; G.hint = null; s = guide(G); assert.match(s.do, /^Leave the Bridge\. Go to the [A-Z][^.]+\.$/); assert.equal(ROOMS[s.room].zone, 'pax');      // with a card there's nothing to hide from
  goTo(G, 'gym'); G.hint = null; assert.notEqual(guide(G).id, 'stared', 'on your way out already');
  G = at(1006, 'bridge', [Object.keys(G.P).find(id => !G.P[id].crew)], 0); assert.notEqual(guide(G).id, 'stared', 'another passenger doesn’t mind where you go');
  G = at(1006, 'laundry', ['odette'], 0); G.S.me.hidden = true; assert.notEqual(guide(G).id, 'stared', 'she can’t see you');
  // A trunk's no use with somebody from the crew standing by it.
  G = at(980, 'library', [], 0); assert.equal(guide(G).act, 'trunk'); Object.assign(G.S.npc.gil, { room: 'bag', d: 1, what: 'x', wp: [] }); G.hint = null; assert.notEqual(guide(G).act, 'trunk');
  // A roomful, all thinking the same.
  const pax = Object.keys(G.P).filter(id => !G.P[id].crew && !G.P[id].kid); G = at(1200, 'dining', pax.slice(0, 9), 15); G.S.days[0].formal = 0; s = guide(G); assert.match(s.do, /^Leave the Dining Room\. Go to /); assert.equal(s.why, '9 people are wondering about you. Everyone else is in evening clothes.');
  near(G, pax.slice(0, 2), 15); assert.notEqual(guide(G).id, 'stared', 'two isn’t a roomful'); near(G, pax.slice(0, 9), 13); assert.notEqual(guide(G).id, 'stared', 'nobody has a question mark up');
  G = at(1200, 'casino', pax.slice(0, 9), 15); G.S.days[0].formal = 1; G.S.me.bag = [{ k: 'outfit', o: 'formal', n: OUTFITS.formal.n }]; s = guide(G); assert.match(s.do, /^Leave the Casino\. Go to .+, where nobody can see you, and press “Wear /); assert.match(s.why, /^9 people are wondering about you\. It’s formal night/);
  const to = s.room; near(G, [], 0); put(G, to); G.hint = null; s = guide(G); assert.match(s.do, /^Press “Wear /); assert.equal(s.id, 'formal');
  // One person who's made up their mind, though you've only just answered them.
  G = at(1200, 'casino', [pax[0]], 80); G.S.npc[pax[0]].cool = G.S.t + 60; s = guide(G); assert.equal(s.id, 'stared'); assert.match(s.do, /is wondering about you\.$/); G.S.npc[pax[0]].sus = 60; G.hint = null; assert.notEqual(guide(G).id, 'stared');
  // And it doesn't send you straight back to the room you've just been told to leave.
  G = at(1440 + 780, 'lido', [pax[0]], 60); s = guide(G); assert.equal(s.id, 'stared'); near(G, [], 0); put(G, s.room); for (const [mins, there] of [[20, false], [55, false], [61, true]]) { const B = restore(JSON.parse(JSON.stringify(G.S))); B.left = G.left; B.S.t = G.left.t + mins; assert.equal(guide(B).act === 'buffet', there, `${mins} minutes on: ${guide(B).do}`); }
  // About to collapse, with food in front of you: take some of it with you.
  G = at(1440 + 780, 'lido', [pax[0]], 60); G.S.me.food = 20; G.S.me.bag = []; s = guide(G); assert.equal(s.act, 'pocket'); G.S.me.bag = [{ k: 'food', n: 'Two rolls', v: 20 }]; G.S.used = Object.fromEntries(['breakfast', 'lunch', 'tea', 'supper'].flatMap(m => [['pocket' + m, 1e9], ['buffet' + m, 1e9]])); G.hint = null; assert.equal(guide(G).act, 'eatitem');
});

test('hidden below, you’re not sent out into a passage with the crew in it, unless it can’t wait', () => {
  const at = (t, o = {}, who = 'joon') => { const G = fresh({ seed: 3, voyage: 'cruise' }), S = G.S; skip(G, 1440 + t); G.scene = null; delete S.muster; Object.assign(S, { count: 0 }); put(G, 'stores'); for (const id in S.npc) Object.assign(S.npc[id], { room: 'ashore', mode: null, sus: 0, hold: 0 }); Object.assign(S.npc[who], { room: null, d: 1, x: ROOMS.stores.cx + 90, what: 'x', pose: 'stand' }); Object.assign(S.me, { food: 45, rest: 90, neat: 90, hidden: true, bag: [], ...o }); return G; };
  const held = G => { const s = guide(G); if (s.id !== 'still') return !s.room && assert.fail(s.do); assert.equal(`${s.do} ${s.why}`, 'Stay hidden. Press “Wait an hour”. There’s somebody from the crew in the passage outside, and passengers aren’t allowed in it.'); return true; };
  assert.ok(held(at(535)), 'breakfast, with a cook outside'); for (const [why, G] of [['a passenger', at(535, {}, pal(fresh()))], ['nearly out of food', at(535, { food: 20 })], ['breakfast’s nearly over', at(560)], ['a uniform', at(535, { out: 'steward' })]]) assert.ok(!held(G), why);
  let G = at(535); G.S.npc.joon.d = 2; assert.ok(!held(G), 'a deck up'); G = at(535); G.S.npc.joon.ally = 1; assert.ok(!held(G), 'a friend'); G = at(535); G.S.npc.joon.room = 'mess'; assert.ok(!held(G), 'behind a door'); G = at(535); G.S.id = { n: 'x', cabin: 301 }; assert.ok(!held(G), 'you’ve a card'); G = at(535); G.S.me.hidden = false; assert.ok(!held(G), 'not hidden');
});

test('with nothing to do, the box says what you’re waiting for and where you stand, and has you wait somewhere it does no harm', () => {
  const at = (room, o = {}, t = 1440 + 1110, how = {}) => { const G = fresh({ seed: 3, voyage: 'cruise', ...how }), S = G.S; skip(G, t); G.scene = null; delete S.muster; delete S.wanted; delete S.table; S.count = 0; S.days[Math.floor(t / 1440)].formal = 0; S.stats.met = 20; S.flags.burnt = 2; S.flags.passkey = 1; for (const id in S.npc) Object.assign(S.npc[id], { room: 'ashore', mode: null, sus: 0, warm: 0, ally: 0, wp: [] }); put(G, room); Object.assign(S.me, { food: 90, rest: 90, neat: 90, bag: [], ...o }); return G; };
  const sees = G => { Object.assign(G.S.npc[pal(G)], { room: G.S.me.room, d: G.S.me.d, x: G.S.me.x + 20, what: 'sit', pose: 'sit' }); return G; }, says = (G, re, why) => { G.hint = null; const s = guide(G); assert.equal(s.id, 'idle'); assert.match(`${s.do} ${s.why}`, re, why); return s; };
  // What you're waiting for, and what you still lack.
  const set = 'You’re set\\. Press “Wait until supper, 22:00”\\. ', card = { n: 'x', cabin: 301 }, none = 'You’ve no way past the bosun yet: a card or a friend\\.$';
  says(at('library'), new RegExp(`^${set}${none}`)); says(at('laundry', { hidden: true }), new RegExp(`^Stay hidden\\. Press “Wait until supper, 22:00”\\. You’re set until then\\. ${none}`));
  let G = at('library'); G.S.id = card; says(G, new RegExp(`^${set}You have a card and a cabin\\. All that’s left is staying unnoticed until day 5, when you can get off\\.$`));
  G = at('library'); G.S.npc[pal(G)].ally = 1; says(G, /You have a friend to walk you off\. All that’s left/); G = at('library'); give(G, { k: 'card', n: 'Mr. X’s card', who: pal(G) }); says(G, /You have a card to show the bosun\. All that’s left/); G.S.count = 90; says(G, /What you have may not get you past the bosun\.$/);
  G = at('library', {}, 3 * 1440 + 1110); G.S.id = card; says(G, /Tomorrow from 8:30, go down the gangway in the Lobby and press “Hand over your key card”\.$/); G = at('library', {}, 1440 + 1110, { goal: 'ring' }); G.S.goal.done = 1; G.S.id = card; says(G, /until day 3, when you can get off/);
  // With lunch on, and you not hungry yet, it's when you will be, and then that's where you're sent. If that's after they've cleared it away, it's tea.
  for (const food of [61, 63, 66]) { G = at('library', { food }, 1440 + 730); G.S.id = card; const [, h, m] = says(G, /^You’re set\. Press “Wait until you want lunch, \d+:\d\d”\. /).do.match(/(\d+):(\d+)/), t = 1440 + h * 60 + +m; while (G.S.t < t - 6) { tick(G, 1); G.scene = null; assert.equal(guide(G).id, 'idle'); } tick(G, 6); G.scene = null; G.hint = null; assert.equal(guide(G).act, 'buffet', `${food}: ${h}:${m}`); }
  G = at('library', { food: 80 }, 1440 + 730); G.S.id = card; says(G, /^You’re set\. Press “Wait until tea, 16:00”\./);
  // It never says you'll want it at a time when there's not enough of it left to get there for.
  let wants = 0; for (const [from, food] of [[1440 + 830, 60], [2 * 1440 + 960, 60]]) for (let f = food; f < food + 5; f += .1) { G = at('library', { food: f }, from); G.S.id = card; G.hint = null; const u = guide(G).until; if (!/^you want/.test(u?.n)) continue; wants++; while (G.S.t < u.t) { tick(G, Math.min(1, u.t - G.S.t + .01)); G.scene = null; } G.hint = null; assert.equal(guide(G).act, 'buffet', `${f.toFixed(1)}: ${untilLabel(u)}`); } assert.ok(wants > 40, wants);
  // With no card, and somebody to see you, it's out of sight. With one, or in an empty room, it's where you are.
  let s = says(sees(at('library')), /^Go to .+ and press “Hide .+”\. You’re set until supper at 22:00\. The more people see you about with no card, the more it adds to the purser’s count tonight\.$/); assert.equal(stopped(G, s), 'You stop waiting: somebody can see you.');
  G = at(s.room); says(G, /^Press “Hide /, 'you’ve got there, and it’s changed its mind'); G.S.me.hidden = true; says(G, /^Stay hidden\./); G = sees(at('library')); G.S.id = card; says(G, new RegExp(`^${set}`));
  // Nobody waits about where only the crew go.
  for (const id of [null, card]) { G = at('wardrobe'); G.S.id = id; s = says(G, /^Leave Backstage\. Go to .+ Passengers aren’t allowed backstage\.$/); assert.equal(!!id, ROOMS[s.room].zone === 'pax' && !s.act); }
  // Sleep getting low, with a bed of your own: that comes before standing about.
  G = at('library', { rest: 40 }); G.S.id = card; says(G, /^Go to cabin 301 and press “Sleep”\. Sleep is getting low/); G = at('library', { rest: 40 }); says(G, new RegExp(`^${set}`), 'no bed of your own'); G = at('library', { rest: 40 }, undefined, { goal: 'letter' }); G.S.id = card; s = guide(G); assert.deepEqual([s.id, s.act], ['idle', undefined], 'Birdie’s still about somewhere, and you’d sleep through it'); G.S.goal.done = true; assert.equal(guide(G).act, 'sleep'); assert.equal(guide(sees(at('obs'))).room, 'bag'); assert.notEqual(guide(sees(at('obs', {}, undefined, { goal: 'letter' }))).room, 'bag', 'the bottom of the ship’s no place to wait for people to turn up'); G = at('library', { rest: 40 }, 1440 + 960, { goal: 'log' }); G.S.id = card; G.S.goal.shots.control = 1; for (const id in G.S.npc) G.S.npc[id].plan = G.S.npc[id].plan.filter(p => p.room !== 'control'); s = guide(G); assert.notEqual(s.act, 'sleep', 'the Staff Captain’s in the sauna at a quarter past five');
  // In port with what you came for there's always somebody checking cards, so you wait wherever's nearest.
  G = at('laundry', { hidden: true }, 2 * 1440 + 600, { goal: 'ring' }); G.S.goal.done = 1; Object.assign(G.S.npc.gil, { room: 'lobby', what: 'gate', d: 4 }); s = says(G, /^Stay hidden\. Press “Wait until [^”]+, \d+:\d\d”\. You’re set until then\. /); assert.doesNotMatch(s.why, /Lobby|gangway/);
  // Why it's stopped you waiting. Whatever's been announced already isn't said twice.
  for (const [s, re] of [[{ id: 'stared', stop: 'the man with a cane is wondering about you' }, /the man with a cane is wondering about you/], [{ id: 'stared', stop: 'Passengers aren’t allowed on the Bridge.' }, /passengers aren’t allowed on the Bridge/], [{ id: 'eat', act: 'eatitem' }, /you’re getting hungry/], [{ id: 'goal' }, /there’s something for you to do/]]) assert.match(stopped(G, s), new RegExp(`^You stop waiting: ${re.source}\\.$`)); assert.equal(stopped(G, { id: 'coming' }), '');
});

test('the Staff Captain’s locker says what the odds are, they’re the odds, and the box has you wait until you’re alone', () => {
  const at = with_ => { const G = fresh({ seed: 3, voyage: 'cruise', goal: 'log' }), S = G.S; skip(G, 1440 + 1050); G.scene = null; delete S.muster; S.goal.shots.control = 1; S.count = 0; for (const id in S.npc) if (id !== 'vane') Object.assign(S.npc[id], { room: 'ashore', mode: null, sus: 0, plan: S.npc[id].plan.filter(p => p.room !== 'spa') }); put(G, 'spa'); assert.equal(S.npc.vane.room, 'spa'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, bag: [] }); if (with_) Object.assign(S.npc[pal(G)], { room: 'spa', d: S.me.d, x: S.me.x + 20, what: 'sit', pose: 'sit' }); return G; };
  for (const [seen, sub, word] of [[false, 'He’s in the sauna', 'Good odds'], [true, 'He’s in the sauna, but you’re being watched', 'Risky']]) {
    const kept = JSON.stringify(at(seen).S), a = actsHere(at(seen)).find(a => a.id === 'sauna'); assert.equal(a.sub, sub); assert.ok(herePanel(at(seen), {}).includes(`>${word}</em>`)); let got = 0; const N = 1500;
    for (let i = 0; i < N; i++) { const G = restore(JSON.parse(kept)); G.S.r = i * 7919 + 1; ACTS.sauna.done(G); got += G.S.me.bag.some(b => b.k === 'keys'); } assert.ok(Math.abs(got / N - a.p) < .04, `said ${a.p}, and it was ${got / N}`);
  }
  let G = at(false), s = guide(G); assert.equal(s.act, 'sauna'); assert.match(s.why, /Have a story ready: now and then he comes out early\.$/);
  G = at(true); s = guide(G); assert.equal(`${s.do} ${s.why}`, 'Stay in the Spa until there’s nobody else here. Press “Wait an hour”. The Staff Captain’s in the sauna, and the key ring in his locker opens the Captain’s Cabin. With somebody watching, it’s worse than even.');
  G.S.npc[pal(G)].room = 'ashore'; assert.equal(guide(G).act, 'sauna'); G = at(false); put(G, 'pool'); assert.equal(guide(G).act, 'sauna'); G = at(false); put(G, 'pool'); G.S.npc[pal(G)].plan = [{ t: 0, room: 'spa', what: 'sit' }]; assert.notEqual(guide(G).act, 'sauna', 'somebody’s in there till he goes');
  // On the last night there's no other time for it. You go and wait for them to leave, and if they don't, you try it anyway, and it says what that's worth.
  const late = (room, t) => { const G = at(true); skip(G, 4 * 1440 - 1440 + t); G.scene = null; const S = G.S; S.count = 0; for (const id in S.npc) if (id !== 'vane') Object.assign(S.npc[id], { room: 'ashore', mode: null, sus: 0 }); Object.assign(S.npc[pal(G)], { room: 'spa', plan: [{ t: 0, room: 'spa', what: 'sit' }] }); delete S.muster; Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: false }); put(G, room); assert.equal(S.npc.vane.room, 'spa'); return guide(G); };
  s = late('pool', 1036); assert.equal(s.do, 'Go to the Spa.'); assert.match(s.why, /There’s somebody else in there: wait until they’ve gone\.$/); assert.match(late('spa', 1036).do, /^Stay in the Spa until/); s = late('spa', 1072); assert.equal(s.act, 'sauna', s.do); assert.match(s.why, /worse than even\. It’s also your last chance/);
});

test('short answers go two to a row, in the same order, and never when it’s a question about you', () => {
  const G = fresh(), rows = (o, more) => { G.scene = { who: 'sal', text: '“Hello.”', opts: o.map(([t, s, p]) => ({ t, s, p })), ...more }; const h = scenePanel(G), b = [...h.matchAll(/class="opt( half)?" data-do="say" data-arg="(\d+)"/g)]; assert.deepEqual(b.map(m => +m[2]), o.map((_, i) => i)); return b.map(m => m[1] ? 2 : 1).join(''); };
  const a = ['Talk about cards'], long = ['“Could you bring me something from the buffet?”'], two = ['“Heard anything?”', 'Gossip'], odds = ['Smile', '', .5];
  assert.equal(rows([a, a, a, a, two, a]), '222211'); assert.equal(rows([a, a, a, two, a, a]), '221122'); assert.equal(rows([a, long, a, odds, a]), '11111'); assert.equal(rows([a]), '1'); assert.equal(rows([a, a, a], { tense: 1 }), '111');
});

test('what you’re told about the drill, the weather and a locked door is so', () => {
  const G = fresh({ seed: 9, voyage: 'long' }), S = G.S, said = []; while (S.t < 1030) { tick(G, 1); said.push(...G.out.splice(0).filter(e => e.type === 'say').map(e => e.text)); G.scene = null; }
  assert.ok(said.includes('Lifeboat drill. Every passenger is out on deck until 17:45. The crew are still about below.')); assert.ok(Object.keys(S.npc).some(id => G.P[id].crew && ROOMS[S.npc[id].room] && ROOMS[S.npc[id].room].d < 3), 'nobody below after all');
  // On a rough day nobody's plan has them outside. The rope across the doors is only a rope, and you can go out there.
  const R = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => fresh({ seed, voyage: 'long' })).find(G => G.S.days.some(d => d.rough)), D = R.S.days.findIndex(d => d.rough); skip(R, D * 1440 + 660);
  assert.match(notebook(R, 'today'), /Rough weather\. The open decks are empty, and walking is slower\./); assert.ok(canEnter(R, 'sun')); for (const r of ['sun', 'prom', 'pool']) assert.deepEqual(inside(R, r).filter(id => !G.P[id].crew), [], `somebody’s out on the ${r}`);
  const panel = () => { Object.assign(R.S.me, { room: null, at: 'capt', d: 7, x: 860, wp: [] }); return herePanel(R, {}); }; assert.match(panel(), /An officer’s key ring opens it\. Officers carry them\./); R.S.tips.push('sauna'); assert.match(panel(), /key ring opens it\. Staff Captain Vane leaves his in the Spa/);
  // Why you've stopped is the first thing under the name of the place, and it's only said once.
  for (const at of ['office', 'capt', 'c301']) { Object.assign(R.S.me, { at, d: ROOMS[at].d, x: ROOMS[at].cx }); const h = herePanel(R, {}); assert.match(h, /^<h2>Outside [^<]+<\/h2><p class="state locked">It’s locked\. [^<]+<\/p><p class="state[^"]*" data-live="seen">/, at); assert.equal(h.split('It’s locked').length, 2); }
});

test('you hear that the missing passenger is coming in time to do something about it', () => {
  const G = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(seed => fresh({ seed, voyage: 'cruise' })).find(G => G.S.noshow.joins > 1), S = G.S, J = S.noshow.joins, { n, cabin } = S.noshow, port = S.days[J].port;
  const run = t => { const said = []; while (S.t < t) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true }); S.count = 0; tick(G, 1); said.push(...G.out.splice(0).filter(e => e.text?.includes(n)).map(e => e.text)); G.scene = null; } return said; };
  assert.deepEqual(run((J - 1) * 1440 + 500), []); S.id = { n, cabin }; assert.deepEqual(run((J - 1) * 1440 + 700), [`A telegram for the front desk: ${n} is joining at ${port} tomorrow afternoon. Your card is no good after that.`]);
  assert.deepEqual(run(J * 1440 + 500), [`A telegram for the front desk: ${n} is joining here this afternoon. Your card is no good after that.`]);
  // Without the card, it only means something if you've heard the name; and then nobody tells you to use it.
  for (const known of [0, 1]) { const G = fresh({ seed: S.seed, voyage: 'cruise' }), Q = G.S, said = []; skip(G, (J - 1) * 1440 + 500); Q.flags.noshow = known; while (Q.t < (J - 1) * 1440 + 640) { Object.assign(Q.me, { food: 90, rest: 90, hidden: true }); tick(G, 1); said.push(...G.out.splice(0).filter(e => e.text?.includes(n)).map(e => e.text)); G.scene = null; } assert.deepEqual(said, known ? [`${n} is joining the ship at ${port} tomorrow afternoon, so don’t use that name.`] : []); assert.equal(!!Q.flags.wire, !!known); }
});

test('whichever telegram it is, it’s followed by what it means for you', () => {
  for (const joins of [null, 2]) for (const card of [false, true]) {
    const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 600); S.noshow.joins = joins; delete S.flags.joined; delete S.flags.wire; put(G, 'radio'); if (card) S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; G.out.length = 0; ACTS.wire.done(G);
    const said = G.out.find(e => /STOP/.test(e.text)).text, [wire, means] = said.split('” '); assert.ok(wire.endsWith(` ${S.noshow.n.toUpperCase()}.`), said); assert.match(means, joins ? card ? /^They come aboard at .*, and your card is no good after that\.$/ : /^So don’t use .*’s name\. They come aboard at .*\.$/ : card ? /^So nobody’s coming for your cabin\.$/ : /^So nobody’s using that name, or that cabin\.$/);
  }
});

test('the box promises a name for a card only if they aren’t on their way, and says so once when they are', () => {
  const G0 = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(seed => fresh({ seed, voyage: 'cruise' })).find(G => G.S.noshow.joins > 1), J = G0.S.noshow.joins, { n } = G0.S.noshow, port = G0.S.days[J].port, NO = new RegExp(`${n}’s name is no good now`); skip(G0, (J - 1) * 1440 + 560); const kept = JSON.stringify(G0.S);
  const at = (o = {}, f) => { const G = restore(JSON.parse(kept)), S = G.S; Object.assign(S.flags, { passkey: 1, trunk: 4 }); Object.assign(S.me, { food: 90, rest: 90, neat: 90, bag: [], ...o }); f?.(G); return G; }, tell = (t, G = at()) => { put(G, 'radio'); G.S.t = t; for (const n of Object.values(G.S.npc)) if (n.room === 'radio') n.room = 'sun'; G.out.length = 0; ACTS.wire.done(G); return G; }, said = G => G.out.find(e => /MISSED BOAT/.test(e.text)).text;
  // The promise has an if in it.
  { const G = at(); G.S.t = 1440 + 660; for (const n of Object.values(G.S.npc)) { if (n.room === 'radio') n.room = 'sun'; if (!n.warm) n.know.home = 1; } put(G, 'library'); let s; for (let i = 0; i < 40 && !(s?.act === 'wire'); i++) { G.S.t += 15; G.hint = null; s = guide(G); } assert.equal(s.act, 'wire', s.do); assert.equal(s.why, 'Somebody booked a cabin and never came. If they aren’t on their way, their name could get you a card and a bed.'); }
  // The telegram says what it means for you, and when.
  for (const [t, when] of [[(J - 1) * 1440 + 700, 'tomorrow'], [J * 1440 + 500, 'today'], [(J - 2) * 1440 + 700, `on day ${J + 1}`]]) assert.ok(said(tell(t)).endsWith(` So don’t use ${n}’s name. They come aboard at ${port} ${when}.`), said(tell(t)));
  { const G = at(); G.S.id = { n, cabin: G.S.noshow.cabin }; assert.ok(said(tell((J - 1) * 1440 + 700, G)).endsWith(` They come aboard at ${port} tomorrow, and your card is no good after that.`)); }
  // Then the next thing the box says to do carries it, for as long as that's the next thing, and nothing after that does.
  for (const [o, id] of [[{}, 'meet'], [{ food: 50 }, 'eat'], [{ neat: 40 }, 'neat']]) {
    const G = tell((J - 1) * 1440 + 740, at(o)), S = G.S, first = guide(G); assert.equal(first.id, id, first.do); assert.match(first.why, NO); assert.match(first.why, /friend/); assert.match(first.why, /walk you off/); assert.equal(first.why.match(/A friend can walk you off/g)?.length ?? 1, 1);
    for (let i = 0; i < 5; i++) { S.t += 1; assert.match(guide(G).why, NO, 'gone before you could read it'); }
    if (first.room) { put(G, first.room); const s = guide(G); assert.equal(s.id, id); assert.match(s.why, NO, 'gone when you got there'); }
    const n = S.npc[guide(G).who]; if (n) { n.spoke = S.t; n.know.home = 1; } Object.assign(S.me, { food: 90, neat: 90 }); G.hint = null; let seen = 0; for (let i = 0; i < 30; i++) { S.t += 3; if (i % 4 === 3) G.hint = null; if (NO.test(guide(G).why)) seen++; } assert.equal(seen, 0, 'it said it again');
  }
  // Something that can't wait goes first. And it's no news to somebody with a card or a friend.
  { const G = tell((J - 1) * 1440 + 740, at({ food: 5 })); assert.ok(guide(G).hot); assert.doesNotMatch(guide(G).why, NO); G.S.me.food = 90; G.hint = null; assert.match(guide(G).why, NO); }
  for (const f of [G => { G.S.id = { n, cabin: G.S.noshow.cabin }; }, G => { G.S.npc[pal(G)].ally = 1; }, G => give(G, { k: 'card', n: 'Somebody’s key card', cabin: 301 })]) { const G = tell((J - 1) * 1440 + 740, at({}, f)); assert.doesNotMatch(guide(G).why, NO); }
});

test('starving, with nothing on, the box finds the nearest tray and names a button that’s there', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 1330); put(G, 'library'); Object.assign(S.me, { food: 12, rest: 90, neat: 90, bag: [] }); S.trays = { 303: 'Chips under a silver lid', 309: 'Most of a cheeseboard' }; S.used.supper = S.t + 900;
  for (const k of ['buffet', 'pocket']) S.used[k] = S.t + 900; const lido = Object.keys(S.npc).filter(id => S.npc[id].room === 'lido' && G.P[id].crew); for (const id of lido) S.npc[id].sus = 0;
  S.t = 1440 + 1425; const s = guide(G); assert.equal(s.act, 'tray', s.do); assert.match(s.do, /Go to cabin 309 and press “Take what’s left on the tray”\. It’s outside the door/);
  Object.assign(S.me, { room: null, at: 'c309', d: ROOMS.c309.d, x: ROOMS.c309.cx, wp: [] }); const now = guide(G); assert.ok(actsHere(G).some(a => a.id === now.act && a.arg === now.arg), now.do); assert.match(herePanel(G, {}), /class="act next"[^>]*><span>Take what’s left/);
});

// Everything you could ask somebody for in this conversation, opening “Ask a favour” if the comforts are in there.
const asks = c => { const b = c.opts.find(o => o.t === 'Ask a favour'); return b ? [...c.opts, ...b.f().opts] : c.opts; };
const beside = (G, id, o = {}) => { put(G, 'library'); Object.assign(G.S.me, { hidden: false }); Object.assign(G.S.npc[id], { room: 'library', d: G.S.me.d, x: G.S.me.x + 20, wp: [], mode: null, sus: 0, told: 'vague', what: 'sit', pose: 'sit', ...o }); return G.S.npc[id]; };
const pal = G => Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid && id !== G.S.goal.who);
const FAVOURS = { ring: /bought a ring from my/, truth: /^Tell them the truth/, card: /borrow your key card/, passkey: /I need a key/, plate: /something from the buffet/, table: /at your table tonight/, shower: /use your shower/, sofa: /slept on your sofa/, spare: /going spare/ };

test('what ends the voyage says so before you press it, and what comes after you if you run', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, f = pal(G), F = G.P[f], line = (c, re) => c.opts.find(o => re.test(o.t))?.s; skip(G, 1440 + 760); put(G, 'library');
  for (const why of ['card', 'gate', 'found', 'chase']) assert.equal(line(caughtScene(G, 'dragan', why), /^Go quietly$/), 'This ends the voyage'); S.flags.collapsed = 1; assert.equal(collapseScene(G, 'food').opts[0].s, 'This ends the voyage'); S.flags.collapsed = 0;
  // They know what you are only if you told them.
  S.npc[f].warm = 80; assert.equal(line(caughtScene(G, 'dragan', 'card'), /^Ask for/), 'They’d pay your fare. That ends the voyage'); S.npc[f].ally = 1; assert.equal(line(caughtScene(G, 'dragan', 'card'), /^Ask for/), 'They know what you are. They’d pay your fare. That ends the voyage');
  // Whoever it is, what the button says is what they do.
  let c = caughtScene(G, 'dragan', 'card'); assert.equal(line(c, /^Run$/), 'Security will chase you. Get out of sight, then hide'); c.opts.find(o => o.t === 'Run').f(); assert.equal(S.chase, 'dragan'); S.chase = null; S.npc.dragan.mode = null;
  c = caughtScene(G, 'odette', 'card'); assert.equal(line(c, /^Run$/), 'They’ll go and report you'); c.opts.find(o => o.t === 'Run').f(); assert.equal(S.chase, null); assert.equal(S.npc.odette.mode, 'report'); assert.ok(F);
});

test('stopped at the gangway, the last page names the way past that you had and didn’t use, and never one you hadn’t', () => {
  // At a port of call Ms. Dragan has the gangway. Tries a thing until it doesn't come off, and goes quietly.
  const kept = {}; for (const goal of ['passage', 'letter']) { const G = fresh({ voyage: 'cruise', goal }); skip(G, G.S.days.findIndex(d => d.port && !d.last) * 1440 + 700); kept[goal] = JSON.stringify(G.S); } const { days } = JSON.parse(kept.letter), LAST = `wait for ${days.at(-1).port} on day ${days.length}`;
  const at = (f, goal = 'letter') => { const G = restore(JSON.parse(kept[goal])), S = G.S; S.goal.done = goal === 'letter'; put(G, 'lobby'); S.me.out = 'casual'; Object.assign(S.npc.dragan, { room: 'lobby', d: S.me.d }); f?.(G, pal(G)); return G; };
  const stopped = (re, f, goal) => { for (let i = 1; i < 3000; i++) { const G = at(f, goal); G.S.r = i * 7919; const s = gangwayScene(G); assert.equal(s.who, 'dragan'); const o = s.opts.find(o => re.test(o.t)); assert.ok(o, `${s.opts.map(o => o.t)}`); const c = o.f(); if (G.S.over) continue; c.opts.find(o => o.t === 'Go quietly').f(); assert.equal(G.S.over.how, 'gate'); return [G, lesson(G), endSheet(G, true)]; } assert.fail('she let you off every time'); };
  const minute = /only be a minute/, friend = /^Walk down with/, know = (G, id) => { G.S.npc[id].ally = 1; G.S.npc[id].warm = 90; }, like = (G, id) => { G.S.npc[id].warm = 65; }, mine = G => { G.S.id = { n: G.S.noshow.n, cabin: G.S.noshow.cabin }; }, theirs = (G, id) => give(G, { k: 'card', n: 'Somebody’s key card', cabin: 301, who: id }), WAYS = /^Next time, get a key card, make a friend/;
  let [G, l, h] = stopped(minute, know); const n = G.P[pal(G)].n; assert.equal(l, `Next time, walk down with ${n}. That nearly always works.`); assert.ok(h.includes(l)); assert.doesNotMatch(h, /make a friend/);
  assert.equal(stopped(minute, like)[1], `Next time, walk down with ${n}. That works more often than not.`); assert.equal(stopped(minute, mine)[1], 'Next time, hand over your key card. That nearly always works.'); assert.equal(stopped(minute, theirs)[1], 'Next time, hand over the card you borrowed. That mostly works.');
  assert.equal(stopped(/^Pick up a case/, (G, id) => { know(G, id); G.S.me.out = 'steward'; })[1], `Next time, get out of that uniform, and walk down with ${n}. That nearly always works.`);
  // With nothing done yet, it wasn't the port to do it at either.
  assert.equal(stopped(minute, know, 'passage')[1], `Next time, ${LAST}, and walk down with ${n}. That nearly always works.`); assert.equal(stopped(/^Pick up a case/, (G, id) => { mine(G); G.S.me.out = 'steward'; }, 'passage')[1], `Next time, ${LAST}, get out of that uniform, and hand over your key card. That nearly always works.`);
  // What you tried was the best you had. It mostly works, or there's a surer way to do it.
  assert.equal(stopped(friend, know)[1], 'Walking down with a friend who knows nearly always works. This time it didn’t.'); assert.equal(stopped(friend, like)[1], `Next time, tell ${n} the truth before you walk down together. With somebody who knows, it nearly always works.`); assert.equal(stopped(/your key card/, mine)[1], 'A key card of your own nearly always works. This time it didn’t.');
  assert.match(stopped(/you borrowed/, theirs)[1], /^Next time, get a key card of your own, or make a friend/); assert.match(stopped(minute)[1], WAYS); assert.match(stopped(/^Pick up a case/, G => { G.S.me.out = 'steward'; })[1], WAYS);
  // A friend who'd make it worse than even isn't worth naming.
  assert.match(stopped(minute, (G, id) => { like(G, id); G.S.count = 60; G.S.me.neat = 30; })[1], WAYS);
});

test('a friend never offers you less for liking you more: every favour you’ve earned can be asked for, all day, tidy or not', () => {
  let most = 0, folded = 0;
  for (const goal of ['ring', 'passage']) for (const who of ['owner', 'pal', 'winston', 'joon']) {
    if (who === 'owner' && goal !== 'ring') continue;
    const G0 = fresh({ goal, voyage: 'cruise' }); skip(G0, 1440 + 480); const kept = JSON.stringify(G0.S);
    for (let h = 8; h <= 22; h += .5) for (const neat of [95, 40]) for (const [warm, ally] of [[20, 0], [36, 0], [42, 0], [50, 0], [60, 0], [72, 0], [100, 1]]) {
      const G = restore(JSON.parse(kept)), S = G.S, id = who === 'owner' ? S.goal.who : who === 'pal' ? pal(G) : who; S.t = 1440 + h * 60; S.me.neat = neat; S.me.bag = []; beside(G, id, { warm, ally });
      const pax = ['owner', 'pal'].includes(who), want = { ring: pax && goal === 'ring' && warm >= 40, truth: !ally && warm >= 66, card: pax && ally, passkey: who === 'joon' && ally, plate: pax && warm >= 34 && MEALS.some(([, a, b]) => h >= a && h < b), table: pax && warm >= 40 && h > 9 && h < 19, shower: pax && warm >= 46 && neat < 72, sofa: pax && warm >= 58 && h > 15, spare: who === 'winston' && warm >= 40 };
      const c = talk(G, id), was = JSON.stringify(S), can = asks(c).map(o => o.t), at = `${who} at ${h}, ${warm}${ally ? ', on your side' : ''}, neat ${neat}`;
      for (const [k, re] of Object.entries(FAVOURS)) assert.equal(can.some(t => re.test(t)), !!want[k], `${k}: ${at}`);
      // What gets you off the ship, or what you came for, is on the first page and ahead of the comforts. More than two of those are behind one button.
      const top = c.opts.map(o => o.t), n = ['plate', 'table', 'shower', 'sofa', 'spare'].filter(k => want[k]).length, at1 = k => top.findIndex(t => FAVOURS[k].test(t)), soft = top.findIndex(t => t === 'Ask a favour' || /buffet|your table|shower|sofa|going spare/.test(t));
      for (const k of ['ring', 'truth', 'card', 'passkey']) if (want[k]) assert.ok(at1(k) >= 0 && (soft < 0 || at1(k) < soft), `${k} is out of sight: ${at}`);
      assert.equal(top.includes('Ask a favour'), n > 2, at); most = Math.max(most, n); if (n <= 2) continue; folded++;
      // Looking, and thinking better of it, costs nothing and leaves you where you were.
      const list = c.opts.find(o => o.t === 'Ask a favour').f(); assert.equal(list.opts.length, n + 1); const back = list.opts.at(-1); assert.equal(back.t, 'Never mind'); assert.deepEqual(back.f().opts.map(o => o.t), top); assert.equal(JSON.stringify(S), was, 'it cost you something');
    }
  }
  assert.ok(most === 4 && folded > 50, `${most}, ${folded}`);
});

test('anybody who likes you well enough can be asked about the ring, and being offered the line tells you nothing', () => {
  const RING = /^“You bought a ring from my grandmother\.”$/, heads = html => html.split('<h3>').find(h => h.startsWith('Haven’t got the ring'))?.split('<div class="known">') ?? []; let right = 0, wrong = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const G0 = fresh({ seed, goal: 'ring', voyage: 'cruise' }); skip(G0, 1440 + 700); const kept = JSON.stringify(G0.S), w = G0.S.goal.who, says = {};
    for (const id of Object.keys(G0.P)) for (const warm of [39, 40, 58, 80]) {
      const G = restore(JSON.parse(kept)), S = G.S, p = G.P[id], n = beside(G, id, { warm, met: 1 }); n.know.name = 1; const o = talk(G, id).opts.find(o => RING.test(o.t));
      assert.equal(!!o, !p.crew && !p.kid && warm >= 40, `${p.n} at ${warm}`); if (!o) continue;
      // The same button, word for word and odds for odds, whoever it is.
      assert.deepEqual([o.s, o.p, !!o.off], says[warm] ||= [o.s, o.p, false], p.n); assert.match(o.s, /like you less/); if (id === w) continue;
      G.out.length = 0; const c = o.f(); wrong++; assert.match(c.text, /^“I’ve never bought a ring in my life,”[^]*\nNot the one, then\.$/); assert.equal(n.warm, warm - 12); assert.ok(!n.mode && !n.sus && !S.goal.done && !G.out.some(e => ['count', 'report', 'goal'].includes(e.type)));
      assert.ok(heads(notebook(G, 'people')).some(r => r.includes(`<strong>${p.n}<`) && r.includes('Not the one. You’ve asked')), p.n); assert.ok(!c.opts.some(o => RING.test(o.t))); n.warm = 90; beside(G, id); assert.ok(!talk(G, id).opts.some(o => RING.test(o.t)), 'asked twice');
    }
    // Whoever has it does as they always did: gives it back, or goes for the purser.
    for (let i = 1; i <= 8; i++) { const G = restore(JSON.parse(kept)), S = G.S, n = beside(G, w, { warm: 60, met: 1 }); S.r = i * 7919; talk(G, w).opts.find(o => RING.test(o.t)).f(); right += !!S.goal.done; assert.equal(!S.goal.done, n.mode === 'report'); assert.equal(n.wrong, undefined); }
    // Once you've found the box, or it's gone ashore, there's nobody else to ask.
    for (const f of [S => { S.goal.found = 1; }, S => { S.t = last(G0) + 700; S.npc[w].room = 'ashore'; }]) { const G = restore(JSON.parse(kept)), id = pal(G); f(G.S); beside(G, id, { warm: 80, met: 1 }); assert.ok(!talk(G, id).opts.some(o => RING.test(o.t))); }
    { const G = restore(JSON.parse(kept)); G.S.goal.found = 1; beside(G, w, { warm: 80, met: 1 }); assert.ok(talk(G, w).opts.some(o => RING.test(o.t))); }
  }
  assert.ok(right > 10 && right < 86 && wrong > 200, `${right}, ${wrong}`); const G = fresh({ goal: 'letter', voyage: 'cruise' }); skip(G, 1440 + 700); beside(G, pal(G), { warm: 80, met: 1 }); assert.ok(!talk(G, pal(G)).opts.some(o => RING.test(o.t)));
});

test('somebody who likes you will tell you which cabin they’re in, and it goes in the Notebook', () => {
  const ASKS = /^“Which cabin are you in\?”$/; let fitted = 0, ruled = 0;
  for (const goal of Object.keys(GOALS)) for (const seed of [2, 5, 9]) {
    const G0 = fresh({ seed, goal, voyage: 'cruise' }); skip(G0, 1440 + 700); for (const l of G0.S.lost) l.asked = 1; const kept = JSON.stringify(G0.S);
    for (const id of Object.keys(G0.P)) for (const warm of [33, 34, 70]) {
      const G = restore(JSON.parse(kept)), S = G.S, p = G.P[id], n = beside(G, id, { warm, met: 1, step: 100 }); n.know.name = 1; let c = talk(G, id); const o = c.opts.find(o => ASKS.test(o.t));
      assert.equal(!!o, !p.crew && !p.kid && warm >= 34, `${p.n} at ${warm}`); if (!o) continue;
      const left = c => +(c.hint.match(/They’ve time for (\d) more\./)?.[1] ?? 0), had = left(c); assert.ok(!notebook(G, 'people').includes(`Cabin ${p.cabin}`)); c = o.f(); if (/where have they put you/.test(c.text)) c = c.opts.at(-1).f();
      assert.match(c.text, new RegExp(`^“${p.cabin}\\. |^“(Which end|They all look)`)); assert.equal(left(c), had - 1); assert.equal(n.warm, warm); assert.ok(notebook(G, 'people').includes(`Cabin ${p.cabin}`)); assert.ok(!c.opts.some(o => ASKS.test(o.t)), 'asked twice'); beside(G, id); assert.ok(!talk(G, id).opts.some(o => ASKS.test(o.t)));
      // It checks the receipt, one way or the other.
      if (goal === 'ring') { const w = G.P[S.goal.who], on = notebook(G, 'why').match(/<small>That[^<]*/)[0].includes(p.cabin); Object.assign(n.know, { home: 1, t0: 1, t1: 1, cabin: 0 }); const could = fits(G).includes(id); n.know.cabin = 1; if (could && on) { fitted++; assert.ok(fits(G).includes(id)); } if (could && !on) { ruled++; assert.ok(!fits(G).includes(id)); } if (id === w.id) assert.ok(on); }
      // And somebody travelling alone could have lost their key card.
      if (warm === 70) { S.t = 1440 + 1140; put(G, 'lobby'); assert.equal(deskScene(G, 'bea').opts.some(o => o.t === `“${p.n}, ${p.cabin}.”`), S.parties[p.party].ids.length === 1); }
      S.me.out = 'steward'; n.know.cabin = 0; beside(G, id); assert.ok(!talk(G, id).opts.some(o => ASKS.test(o.t)), 'told a steward');
    }
  }
  assert.ok(fitted > 5 && ruled > 0, `${fitted}, ${ruled}`);
});

test('the Notebook says where you last saw somebody, and only what you saw yourself', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 600); for (const id in S.npc) { delete S.npc[id].where; delete S.npc[id].when; } const id = pal(G), n = S.npc[id], p = G.P[id];
  const row = () => notebook(G, 'people').split('<div class="known">').find(r => r.includes(`<strong>${p.n}<`)) || '', says = () => row().match(/Last seen: [^<]*/)?.[0], button = () => row().match(/<button[^>]*data-do="go" data-arg="([^"]*)">Last seen/)?.[1];
  const stay = (room, me = 'casino') => { put(G, me); Object.assign(n, { room, d: ROOMS[room].d, x: ROOMS[room].cx, wp: [], mode: null, sus: 0, hold: S.t + 600 }); }, on = (m = 1) => { Object.assign(S.me, { food: 90, rest: 90, neat: 90 }); tick(G, m); G.scene = null; };
  stay('casino'); n.know.name = 1; on(); assert.equal(says(), undefined, 'you haven’t met them'); n.met = 1; const seen = clock(S.t); assert.equal(says(), `Last seen: the Casino, ${seen}`); assert.equal(button(), undefined, 'a button to where you are');
  // They leave, and you're none the wiser. Nor are you asleep, out of sight, in the dark, or two decks away.
  stay('library', 'galley'); on(5); assert.equal(says(), `Last seen: the Casino, ${seen}`); assert.equal(button(), 'casino');
  for (const not of ['hidden', 'asleep', 'dark']) { stay('library', 'library'); if (not === 'hidden') S.me.hidden = true; if (not === 'asleep') S.me.asleep = { q: 1, dirt: 0, from: S.t, until: S.t + 500 }; if (not === 'dark') S.dark = S.t + 30; on(); Object.assign(S.me, { hidden: false, asleep: null }); S.dark = 0; put(G, 'galley'); assert.equal(says(), `Last seen: the Casino, ${seen}`, not); }
  stay('c' + p.cabin, 'c' + p.cabin); on(); put(G, 'galley'); assert.match(says(), new RegExp(`^Last seen: cabin ${p.cabin}, \\d+:\\d\\d$`)); assert.equal(button(), 'c' + p.cabin); const then = clock(n.when);
  // The next day it says so, and after that which day.
  S.t = 2 * 1440 + 200; assert.equal(says(), `Last seen: cabin ${p.cabin}, ${then}`); S.t = 2 * 1440 + 300; assert.equal(says(), `Last seen: cabin ${p.cabin}, ${then} yesterday`); S.t = 3 * 1440 + 300; assert.equal(says(), `Last seen: cabin ${p.cabin}, ${then} on day 2`);
  // Not a button while somebody's talking to you, and nothing at all in a voyage kept from before.
  G.scene = { opts: [] }; assert.equal(button(), undefined); assert.ok(says()); G.scene = null; delete n.where; delete n.when; assert.equal(says(), undefined); assert.ok(row());
});

test('whatever’s on for the passengers can be joined while it’s on, and it’s a third as good as talking to somebody', () => {
  const acts = (G, id) => actsHere(G).filter(a => a.id === id), pax = (G, r) => inside(G, r).filter(id => !G.P[id].crew && !G.P[id].kid), said = G => G.out.filter(e => e.type === 'say').at(-1)?.text, kinds = new Set(), others = ['library', 'obs', 'casino', 'theatre', 'sun', 'gym', 'prom', 'lido', 'pool'];
  // On an hour, in the one room, with one button that says until when, and in your own clothes. The day's list and the list of rooms agree.
  for (let seed = 1; seed <= 14; seed++) {
    const G = newGame({ seed, voyage: ['long', 'cruise'][seed % 2], goal: 'passage' }), S = G.S;
    for (const [D, day] of S.days.entries()) for (const e of day.events) {
      kinds.add(e.n); const T = D * 1440 + e.h * 60; if (S.t > T - 2) continue; skip(G, T - 2); put(G, e.room); assert.equal(acts(G, 'join').length, 0, `${e.n}, early`); skip(G, T + 25); put(G, e.room); S.me.out = 'casual';
      const a = acts(G, 'join')[0], till = clock(T + 60), ids = actsHere(G).map(a => a.id); for (const any of ['nap', 'look', 'cat']) assert.ok(!ids.includes(any) || ids.indexOf('join') < ids.indexOf(any), `${any} comes before ${e.n}`); assert.equal(acts(G, 'join').length, 1, e.n); assert.equal(a.mins, 35); assert.match(a.label, /^(Join|Sit) in/); assert.equal(!!a.off, !pax(G, e.room).some(id => awake(S, S.npc[id])), e.n); assert.match(a.sub, a.off ? /^Nobody’s turned up$/ : /^Learn a name or two\. The passengers here stop wondering about you/);
      put(G, 'bag'); assert.ok(placesSheet(G).match(new RegExp(`data-arg="${e.room}">[^]*?</button>`))[0].includes(` until ${till}`), e.n); assert.match(notebook(G, 'today'), new RegExp(`<li class=""><time>${clock(T)}</time><span>${e.n.replace(/[:.]/g, '.')}, `));
      for (const r of others) { put(G, r); if (!day.events.some(o => o.room === r && Math.abs(o.h - S.t % 1440 / 60 + .5) <= .5)) assert.equal(acts(G, 'join').length, 0, `${r} during ${e.n}`); }
      put(G, e.room); S.me.out = 'steward'; assert.equal(acts(G, 'join').length, 0, 'in uniform'); S.me.out = 'casual';
      skip(G, T + 61); put(G, e.room); assert.equal(acts(G, 'join').length, 0, `${e.n}, late`); assert.match(notebook(G, 'today'), new RegExp(`<li class="past"><time>${clock(T)}</time><span>${e.n.replace(/[:.]/g, '.')}, `));
    }
  }
  assert.equal(kinds.size, 10);
  // What you get for it, and what it does to the people there: the passengers stop wondering, the crew don't, and nobody at it brings you up at the end of the day.
  let both = 0; for (let seed = 1; seed <= 8; seed++) {
    const G = fresh({ seed, voyage: 'cruise' }), S = G.S, D = S.days.findIndex(d => d.events.length), ids = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid).slice(0, 5), crew = 'winston'; skip(G, D * 1440 + 860); S.days[D].events = [{ n: 'Bingo', room: 'theatre', h: 14.5 }]; S.t = D * 1440 + 880;
    const seat = G => { for (const id in G.S.npc) Object.assign(G.S.npc[id], ids.includes(id) || id === crew ? { room: 'theatre', d: ROOMS.theatre.d, x: ROOMS.theatre.cx + 10, wp: [], hold: G.S.t + 300, mode: null, sus: 20, seenToday: 0, seen: [0, 0], cool: 0, warm: 0, what: 'event', pose: 'sit', know: {} } : { room: 'galley', d: 1, wp: [], hold: G.S.t + 300, mode: null }); }; seat(G);
    put(G, 'theatre'); const idle = restore(JSON.parse(JSON.stringify(S))), run = G => { for (let i = 0; i < 35; i++) { Object.assign(G.S.me, { food: 90, rest: 90, neat: 40 }); tick(G, 1); } return G.S.npc; };
    start(G, 'join'); assert.equal(S.me.busy.label, 'Join in the bingo'); const a = run(G), b = run(idle); assert.equal(S.me.busy, null); assert.equal(a[crew].sus, b[crew].sus, 'the crew looked away'); assert.ok(a[crew].sus > 20);
    for (const id of ids) { assert.ok(a[id].sus < 20 && a[id].sus < b[id].sus, 'still wondering'); assert.ok(a[id].seenToday < 1 && b[id].seenToday > 30); }
    const got = ids.filter(id => a[id].know.name); assert.equal(got.length, 2); for (const id of got) { const p = G.P[id]; assert.equal(a[id].warm, 8); assert.equal(p.t.filter((_, i) => a[id].know['t' + i]).length, 1); assert.ok(said(G).includes(`${p.n} likes ${TOPICS[p.t.find((_, i) => a[id].know['t' + i])].toLowerCase()}`), said(G)); assert.ok(notebook(G, 'people').includes(p.n)); assert.equal(feeling(a[id]), 'Barely knows you'); }
    assert.ok(ids.filter(id => !got.includes(id)).every(id => a[id].warm === 0 && !a[id].know.name)); assert.equal(acts(G, 'join').length, 0, 'twice');
    // A good conversation with one of them is worth three of those, and they still say hello.
    const id = got[0], n = beside(G, id, { warm: 0 }); let c = talk(G, id); assert.ok(c.text.includes(G.P[id].hi)); for (let i = 0; i < 3; i++) { const o = c.opts.find(o => o.topic && G.P[id].t.some(t => o.t === `Talk about ${TOPICS[t].toLowerCase()}`)) || c.opts.find(o => /Where’s home|What do you do/.test(o.t)); if (!o) break; c = o.f(); if (/where have they put you/.test(c.text)) c = c.opts.at(-1).f(); } if (n.warm >= 22) both++;
    // Stop half way and there's nothing in it.
    { const H = restore(JSON.parse(JSON.stringify(idle.S))); H.S.t = D * 1440 + 880; seat(H); put(H, 'theatre'); start(H, 'join'); tick(H, 20); stopBusy(H); assert.ok(ids.every(id => !H.S.npc[id].know.name && !H.S.npc[id].warm)); assert.equal(acts(H, 'join').length, 1);
      // Everybody's left before the end, and pressing it once it's over does nothing.
      start(H, 'join'); tick(H, 34); for (const id of ids) Object.assign(H.S.npc[id], { room: 'galley', d: 1 }); tick(H, 2); assert.match(said(H), /Everybody else had gone by the end\.$/); H.S.used = {}; H.S.t = D * 1440 + 960; start(H, 'join'); assert.equal(H.S.me.busy, null); }
  }
  assert.ok(both > 4, `${both}`);
  // The show: in the dark till ten, whenever you sit down, and nobody sees you.
  for (const t of [1262, 1290, 1312]) { const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + t); put(G, 'theatre'); const [a] = acts(G, 'watch'); assert.equal(a.label, 'Watch the show'); assert.equal(a.mins, 1320 - t); assert.match(a.sub, /^In the dark until 22:00/); for (const id in S.npc) S.npc[id].sus = 0; start(G, 'watch'); while (S.me.busy) { assert.deepEqual(watchers(G), []); tick(G, 1); } assert.ok(Math.abs(S.t % 1440 - 1320) <= 1); assert.equal(acts(G, 'watch').length, 0); }
  { const G = fresh({ voyage: 'cruise' }); skip(G, last(G) + 1270 - 1440); assert.ok(G.S.days.at(-1).show === null); put(G, 'library'); assert.equal(acts(G, 'watch').length, 0); }
});

test('with nothing better to do, the box sends you to whatever’s on, and not when you’d learn nothing by it', () => {
  let sent = 0; for (let seed = 1; seed <= 10; seed++) {
    const G = fresh({ seed, voyage: 'cruise' }), S = G.S, D = S.days.findIndex(d => d.events.length), e = S.days[D].events.at(-1), T = D * 1440 + e.h * 60 + 20; skip(G, T); put(G, 'library'); Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: false }); Object.assign(S.flags, { passkey: 1, wire: 1, wired: 1, noshow: 1, nohome: 1 }); S.stats.met = 12; for (const id in S.npc) { S.npc[id].sus = 0; S.npc[id].know = { name: 1, home: 1 }; }
    G.hint = null; const s = guide(G); if (s.act !== 'join') continue; sent++; assert.match(s.do, /[Pp]ress “(Join|Sit) in/); assert.match(s.why, /You’ll learn a name or two, and something they like\.$/); assert.ok(S.days[D].events.some(e => e.room === s.room));
    put(G, s.room); G.hint = null; const there = guide(G); if (there.act === 'join') assert.ok(actsHere(G).some(a => a.id === 'join' && !a.off));
    // If that's what stops you waiting, it says so.
    assert.equal(stopped(G, s), 'You stop waiting: there’s something on you can join in.');
    // Nothing left to find out about anybody, or three friends and nobody to look for, or in a uniform, and it leaves you be.
    const known = restore(JSON.parse(JSON.stringify(S))); for (const id in known.S.npc) known.S.npc[id].know = { name: 1, home: 1, job: 1, t0: 1, t1: 1 }; put(known, 'library'); assert.notEqual(guide(known).act, 'join'); put(G, 'library'); S.me.out = 'steward'; G.hint = null; assert.notEqual(guide(G).act, 'join'); S.me.out = 'casual';
    const f = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid).slice(0, 3); for (const id of f) S.npc[id].warm = 70; G.hint = null; assert.notEqual(guide(G).act, 'join');
  }
  assert.ok(sent > 4, `${sent}`);
});

test('hearing about somebody isn’t meeting them: they still introduce themselves, and it’s only then that you’ve met', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 700); const kept = JSON.stringify(G0.S), told = new Set();
  // However you came by the name: gossip, serving their table, going through their cabin, or an afternoon folding sheets beside them.
  const heard = {
    gossip: (G, i) => { G.S.r = i * 7919; const id = pal(G); beside(G, id); G.S.npc[id].met = G.S.npc[id].know.name = 1; const c = talk(G, id), was = Object.keys(G.S.npc).filter(o => G.S.npc[o].know.name); G.S.tips = Object.keys(TIPS); c.opts.find(o => /Heard anything/.test(o.t)).f(); return Object.keys(G.S.npc).find(o => G.S.npc[o].know.name && !was.includes(o)); },
    uniform: G => { const id = pal(G); beside(G, id); G.S.me.out = 'steward'; for (let i = 0; i < 2; i++) { G.S.npc[id].know = {}; talk(G, id).opts[0].f(); } G.S.me.out = 'casual'; delete G.S.npc[id].met; G.S.stats.met = 0; return id; },
    search: G => { const id = pal(G); put(G, 'c' + G.P[id].cabin); ACTS.ransack.done(G); return id; },
    work: G => { put(G, 'galley'); G.S.me.out = 'cook'; const id = inside(G, 'galley').find(id => G.P[id].crew); ACTS.work.done(G); G.S.me.out = 'casual'; return id; },
  };
  for (const [how, f] of Object.entries(heard)) for (let i = 1; i <= (how === 'gossip' ? 60 : 1); i++) {
    const G = restore(JSON.parse(kept)), S = G.S, id = f(G, i); assert.ok(id, how); const p = G.P[id], n = S.npc[id], met = S.stats.met; told.add(id); assert.ok(n.know.name, how);
    assert.equal(feeling({ ...n, warm: 0 }), how === 'work' ? 'Barely knows you' : 'Heard about, not met', how); S.t = 1440 + 700; beside(G, id, { warm: 0, hold: 0 });
    // The Notebook has them, after everybody you've met.
    const other = Object.keys(S.npc).find(o => o !== id && !S.npc[o].know.name && !G.P[o].crew), html = () => notebook(G, 'people'); S.npc[other].know.name = S.npc[other].met = 1; n.sus = how === 'work' ? 0 : 20; if (how !== 'work') { assert.ok(html().indexOf(G.P[other].n) < html().indexOf(p.n), 'above somebody you’ve met'); assert.match(html(), /Heard about, not met/); } n.sus = 0;
    const c = talk(G, id); assert.equal(c.text.split('\n')[0], `“${p.hi}”`, `${how}: ${p.n} didn’t say hello`); assert.equal(S.stats.met, met + 1); assert.equal(feeling(n), 'Barely knows you');
    talk(G, id); assert.equal(S.stats.met, met + 1, 'met twice'); assert.notEqual(talk(G, id).text, `“${p.hi}”`);
  }
  assert.ok(told.size > 15, `${told.size}`);
  // The yellow box counts the people you haven't met, and not the ones you have.
  const G = restore(JSON.parse(kept)), S = G.S; Object.assign(S.me, { food: 90, rest: 90, neat: 90, out: 'casual' }); S.flags.passkey = 1; S.id = { n: 'x', cabin: 301 }; put(G, 'bag'); let s = guide(G); assert.equal(s.id, 'meet'); const k = +s.do.match(/There are (\d+) people there you haven’t met\.$/)[1], ids = inside(G, s.room);
  for (const id of ids.slice(0, 3)) S.npc[id].met = 1; G.hint = null; assert.ok(guide(G).do.includes(`There are ${k - 3} people`), guide(G).do); for (const id in S.npc) S.npc[id].met = 1; G.hint = null; assert.match(guide(G).do, /There’s somebody there you don’t know much about\.$/);
});

test('what a friend will do for you is in the Notebook, you’re told as they get there, once, and it’s always what you can ask them for', () => {
  const SAYS = [[/bring you a plate/, 'plate'], [/chair at dinner/, 'table'], [/shower/, 'shower'], [/sofa/, 'sofa'], [/tell .* the truth/, 'truth'], [/something to eat/, 'spare']], named = s => SAYS.filter(([re]) => re.test(s)).map(([, k]) => k);
  const line = (G, id) => notebook(G, 'people').split('<div class="known">').find(r => r.includes(`<strong>${G.P[id].n}<`)), seen = new Set();
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 480); const kept = JSON.stringify(G0.S), ids = Object.keys(G0.P).filter(id => G0.S.npc[id].room !== 'ashore'), pax = id => !G0.P[id].crew && !G0.P[id].kid;
  // While there's food out, before dinner, scruffy: everything they'd do, they can be asked for.
  for (const t of [1440 + 990, last(G0) + 500]) for (const id of ids) for (const warm of [0, 20, 33, 34, 39, 40, 45, 46, 57, 58, 65, 66, 100]) {
    const G = restore(JSON.parse(kept)), S = G.S; S.t = t; S.me.neat = 40; S.me.bag = []; beside(G, id, { warm }); S.npc[id].know.name = S.npc[id].met = 1; const says = line(G, id), k = named(says), can = asks(talk(G, id)).map(o => o.t), at = `${G.P[id].n} at ${warm}`;
    assert.ok(k.length <= 1, says); for (const x of k) { seen.add(x); assert.ok(can.some(t => FAVOURS[x].test(t)), `${x}: ${at}`); } if (pax(id)) assert.equal(k.length, +(warm >= 34), at); assert.equal(/Likes you|A friend/.test(says), warm >= 34, at);
    assert.doesNotMatch(says.replace(/<img[^>]*>/, ''), /\d+%|\d+ (of|out of)/);
  }
  // Somebody on your side covers for you, and only a passenger can walk you off.
  const G1 = restore(JSON.parse(kept)); skip(G1, last(G1) + 520); const end = JSON.stringify(G1.S);
  for (const id of ids) { const G = restore(JSON.parse(end)), S = G.S; Object.assign(S.npc[id], { ally: 1, warm: 100, met: 1 }); S.npc[id].know.name = 1; put(G, 'lobby'); assert.match(line(G, id), /Will cover for you/); assert.equal(/walk you off/.test(line(G, id)), pax(id)); assert.equal(gangwayScene(G).opts.some(o => o.t === `Walk down with ${G.P[id].n}`), pax(id), G.P[id].n); }
  // Getting there a step at a time, and back, and there again: one line for each, the first time.
  for (const id of ids) {
    const G = restore(JSON.parse(kept)), S = G.S, n = S.npc[id], p = G.P[id], got = []; S.t = 1440 + 990; S.me.neat = 40; beside(G, id);
    const dull = p => t => !p.t.some(x => t === `Talk about ${/^(The sea)$/.test(TOPICS[x]) ? 'the sea' : TOPICS[x].toLowerCase()}`);
    for (const at of [20, 34, 40, 46, 58, 66, 20, 40, 60, 66]) {
      n.warm = at - 1; n.used = []; S.me.bag = []; const c = talk(G, id).opts.find(o => o.topic && dull(p)(o.t)).f(); assert.equal(n.warm, at + 2); if (!c.good) continue;
      got.push(c.good); const can = asks(c).map(o => o.t); for (const x of named(c.good)) assert.ok(can.some(t => FAVOURS[x].test(t)), `${p.n}: ${c.good}`); assert.ok(scenePanel({ ...G, scene: c }).includes(`<p class="good">${c.good}</p>`));
    }
    assert.equal(new Set(got).size, got.length, `twice: ${got}`); assert.ok(got.every(s => s.includes(p.n.split(' ')[0]) || s.includes(p.n)), got.join()); assert.match(got[0], /likes you now\./); assert.equal(got.filter(s => /is a friend now/.test(s)).length, 1);
    if (pax(id)) assert.deepEqual(got.flatMap(named), ['plate', 'table', 'shower', 'sofa', 'truth'], p.n);
  }
  assert.deepEqual([...seen].sort(), ['plate', 'shower', 'sofa', 'spare', 'table', 'truth']);
  // All of it at once, when you give somebody back what they'd lost: the best of it, and nothing twice.
  { const G = restore(JSON.parse(kept)), S = G.S, l = S.lost.find(l => pax(l.who)), n = beside(G, l.who, { warm: 21 }); S.t = 1440 + 990; S.me.bag = [{ k: 'lost', id: l.id, n: 'It' }]; l.got = 1; const c = talk(G, l.who).opts[0].f(); assert.match(c.good, /is a friend now\. You could tell (him|her) the truth\. (He|She) might cover for you\.$/); assert.equal(n.warm, 67); }
});

test('a conversation says what you’re after, how long they’ll stay, and whether you got it right', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 700); for (const l of G0.S.lost) l.asked = 1; const kept = JSON.stringify(G0.S), left = c => +(c.hint.match(/They’ve time for (\d) more\./)?.[1] ?? 0), topics = c => c.opts.filter(o => o.topic), page = (G, c) => scenePanel({ ...G, scene: c });
  let right = 0, wrong = 0; for (const id of Object.keys(G0.P)) for (const warm of [0, 45]) for (let seed = 1; seed < 9; seed++) {
    const G = restore(JSON.parse(kept)), S = G.S, p = G.P[id], n = beside(G, id, { warm }); S.r = seed * 7919; let c = talk(G, id); assert.match(c.hint, /^Find something they like to talk about\. They’ve time for [34] more\.$/, p.n); assert.equal(left(c), warm ? 4 : 3);
    // Any question takes one of them, and there are exactly as many as it says.
    for (let i = left(c); i > 0; i--) {
      assert.equal(left(c), i, c.hint); const o = i % 2 && c.opts.find(o => /Where’s home|What do you do|Heard anything/.test(o.t)) || topics(c)[seed % 3], likes = o.topic && p.t.findIndex(t => o.t === `Talk about ${TOPICS[t].toLowerCase()}`), knew = likes >= 0 && n.know['t' + likes]; G.out.length = 0; c = o.f(); const html = page(G, c), heard = G.out.some(e => e.type === 'liked');
      if (!o.topic) { assert.ok(!c.heart && !heard && !/subject|likes/.test(c.hint)); }
      else if (likes >= 0) { right++; assert.ok(c.heart && heard && /<svg/.test(html), 'no heart'); if (!knew) { assert.ok(c.good.startsWith(`${p.n.split(' ')[0]} `) || c.good.includes(' likes '), c.good); assert.ok(c.good.includes(` likes ${TOPICS[p.t[likes]].toLowerCase()}. That’s in your Notebook.`), c.good); assert.ok(notebook(G, 'people').includes(TOPICS[p.t[likes]].toLowerCase())); } assert.doesNotMatch(c.hint, /subject/); }
      else { wrong++; assert.match(c.hint, /^Not their subject\./); assert.ok(!c.heart && !heard && !/<svg/.test(html)); }
      if (/where have they put you/.test(c.text)) { assert.doesNotMatch(c.hint, /time for/); c = c.opts.at(-1).f(); }
    }
    assert.match(c.hint, /That’s enough for now\.$/); assert.equal(topics(c).length, 0); assert.doesNotMatch(c.hint, /hour|later|tomorrow/); c.opts.at(-1).f(); S.me.busy = null; n.sus = 0; assert.ok(left(talk(G, id)) >= 3, 'they’d go on talking if you asked them again');
  }
  assert.ok(right > 100 && wrong > 100, `${right}, ${wrong}`);
  // Nobody stops to talk to a uniform. And when both their subjects are used up, it doesn't send you looking for another.
  const G = restore(JSON.parse(kept)), S = G.S, id = pal(G), n = beside(G, id); S.me.out = 'steward'; assert.equal(talk(G, id).hint, ''); S.me.out = 'casual'; n.used = [...G.P[id].t]; assert.equal(talk(G, id).hint, 'They’ve time for 3 more.');
  // Giving back what they'd lost is the rightest thing of all. Going into the favours and out again isn't.
  const l = S.lost.find(l => !G.P[l.who].kid); S.t = 1440 + 990; S.me.neat = 40; beside(G, l.who, { warm: 40 }); S.me.bag = [{ k: 'lost', id: l.id, n: 'It' }]; l.got = 1; const c = talk(G, l.who).opts[0].f(); assert.ok(c.heart); assert.ok(!c.opts.find(o => o.t === 'Ask a favour').f().opts.at(-1).f().heart);
});

test('the box says how a friend is made, and a player who does only that makes one', () => {
  // The words are the ones on the buttons. With the letter still to deliver, what somebody does is a clue, so it asks that.
  for (const goal of ['passage', 'letter', 'ring', 'log']) for (const done of [false, true]) {
    const G = fresh({ goal, voyage: 'cruise' }), S = G.S; skip(G, 1440 + 700); Object.assign(S.goal, { done, shots: { control: 1, bridge: 1, capt: 1 } }); S.id = { n: 'x', cabin: 301 }; for (const id in S.npc) Object.assign(S.npc[id], { room: 'dining', d: 4, sus: 0, mode: null, know: {} }); S.me.bag.push({ k: 'passkey', n: 'Pass key' }); const id = pal(G); beside(G, id); G.hint = null; const s = guide(G), c = talk(G, id), can = c.opts.map(o => o.t).join();
    assert.equal(s.who, id, s.do); if (goal === 'letter' && !done) assert.match(s.do, /and talk\. Ask “Where’s home\?” and “What do you do\?”$/); else { assert.match(s.do, /and talk\. Ask “Where’s home\?”, then “Talk about…” until you find what they like\.$/); assert.match(can, /Talk about /); assert.match(c.hint, /^Find something they like to talk about\./); } assert.match(can, /“Where’s home\?”/);
  }
  for (const [voyage, few] of [['weekend', 1], ['cruise', 5]]) { let n = 0; for (let i = 1; i <= 6; i++) { const { G } = play({ seed: i * 13 + 7, voyage, goal: 'passage', style: 'box' }); n += Object.keys(G.S.npc).some(id => !G.P[id].crew && G.S.npc[id].warm >= 60); } assert.ok(n >= few, `${voyage}: a friend in ${n} of 6`); }
});

test('something somebody’s lost is written down when they tell you, and nobody’s named who hasn’t', () => {
  const G0 = fresh({ voyage: 'cruise', goal: 'ring' }); skip(G0, 1440 + 700); const kept = JSON.stringify(G0.S), kinds = new Set();
  const row = (G, id) => notebook(G, 'people').split('<div class="known">').find(r => r.includes(`<strong>${G.P[id].n}<`)) || '', chip = G => herePanel(G, {}).match(/<ul class="bag">([^]*?)<\/ul>/)[1];
  for (const d of LOST) for (const told of [0, 1]) {
    const G = restore(JSON.parse(kept)), S = G.S, l = S.lost[0], id = l.who, p = G.P[id], n = beside(G, id, { warm: told ? 20 : 0 }); l.id = d.id; S.lost.length = 1; S.me.bag = []; const it = d.n.split(',')[0].toLowerCase(), many = d.id === 'specs';
    // They have to like you a little before they'll say. Then it's plain what's missing and what to do, and it's in the Notebook.
    let c = talk(G, id); assert.equal(c.text.includes(d.ask), !!told); assert.equal(row(G, id).includes(`Lost: ${it}<`), !!told, row(G, id)); if (told) { kinds.add(d.id); assert.ok(c.hint.startsWith(`${p.p === 'she' ? 'She' : 'He'}’s lost ${many ? 'some ' : ''}${it}. “Look around” might turn ${many ? 'them' : 'it'} up. They’ve time`), c.hint); assert.doesNotMatch(talk(G, id).hint, /lost/, 'told you twice'); assert.ok(!Object.values(ROOMS).some(r => !r.num && c.hint.includes(r.name))); }
    // Finding it says whose it is, or that it's somebody's, and never more than you know.
    put(G, 'casino'); l.room = 'casino'; G.out.length = 0; ACTS.look.done(G); const says = G.out.find(e => e.type === 'say').text; assert.ok(says.startsWith(d.n)); assert.equal(says.includes(p.n), !!told, says); assert.equal(/missing (that|those)\./.test(says), !told); assert.equal(/Not your grandmother’s\./.test(says), d.id === 'ring'); assert.match(says, told ? /and you’ve a friend\.$/ : /and they’ll like you for it\.$/); assert.equal(chip(G).includes(p.n), !!told); assert.equal(row(G, id).includes(' in your bag'), !!told);
    // And it's true: they do.
    beside(G, id); c = talk(G, id); assert.doesNotMatch(c.text, /They’ve lost/); c.opts.find(o => /Is this yours/.test(o.t)).f(); assert.equal(feeling(n), told ? 'A friend' : 'Likes you'); assert.doesNotMatch(row(G, id), /Lost:/); assert.equal(S.me.bag.length, 0);
  }
  assert.equal(kinds.size, LOST.length);
  // It's in your bag already when they get round to mentioning it. And on the last day, once they've gone, there's nobody to give it back to.
  let G = restore(JSON.parse(kept)), S = G.S, l = S.lost[0]; l.got = 1; S.me.bag = [{ k: 'lost', id: l.id, n: 'It' }]; beside(G, l.who, { warm: 20 }); assert.match(talk(G, l.who).hint, /’s lost .*, and you’ve got (it|them)\. They’ve time/);
  G = restore(JSON.parse(kept)); S = G.S; l = S.lost[0]; skip(G, last(G) + 700); S.me.bag = []; put(G, 'casino'); l.room = 'casino'; G.out.length = 0; ACTS.look.done(G); assert.doesNotMatch(G.out.find(e => e.type === 'say').text, /Give/);
});

test('the front desk says what it’ll ask, how likely you are to be believed, how to get out of it, and what it cost you', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 1130); G0.S.flags.noshow = 1; G0.S.q = G0.S.q.filter(e => !/joins|telegram/.test(e.id)); const kept = JSON.stringify(G0.S);
  const at = (who, known, seed = 1) => { const G = restore(JSON.parse(kept)), S = G.S; if (known) S.flags.nohome = 1; S.r = seed * 7919; put(G, 'lobby'); for (const id of ['bea', 'finch']) Object.assign(S.npc[id], { room: id === who ? 'lobby' : 'office', what: id === who ? 'desk' : 'work', mode: null, sus: 0 }); return G; };
  const say = G => { const N = G.S.noshow; return G.scene.opts.find(o => o.t === `“${N.n}. ${N.cabin}.”`); }, ask = G => { ACTS.desk.done(G); return G.scene = say(G).f(); }, button = G => actsHere(G).find(a => a.id === 'desk');
  for (const [who, base] of [['bea', .96], ['finch', .7]]) {
    // What you know, before you give the name.
    for (const known of [0, 1]) { const G = at(who, known); ACTS.desk.done(G); assert.equal(say(G).s, known ? `From ${G.S.noshow.home}. You know this one` : 'They’ll ask your home town, and you don’t know it'); assert.ok(!G.scene.tense); }
    // Three towns, all with the same odds, unless you know better. And the odds are what they say.
    let guess = 0, sure = 0; const N = 900; for (let i = 1; i <= N; i++) {
      let G = at(who, 0, i); let c = ask(G), towns = c.opts.filter(o => !o.bye); assert.equal(towns.length, 3); assert.equal(new Set(towns.map(o => `${o.p}${o.s}`)).size, 1, 'one of them stands out'); assert.ok(Math.abs(towns[0].p - base / 3) < 1e-9); towns[i % 3].f(); if (G.S.id) guess++;
      G = at(who, 1, i); c = ask(G); towns = c.opts.filter(o => !o.bye); const right = towns.find(o => o.s === 'You know this one'); assert.equal(right.t, `“${G.S.noshow.home}.”`); assert.equal(right.p, base); assert.ok(towns.every(o => o === right || o.p < .05)); right.f(); if (G.S.id) sure++;
    }
    assert.ok(Math.abs(guess / N - base / 3) < .05, `${who}: ${guess / N}`); assert.ok(Math.abs(sure / N - base) < .05, `${who}: ${sure / N}`);
    // Thinking better of it is a last button, and costs what “Never mind” does. Nobody's told, and the name's as good as it was.
    const G = at(who, 0), S = G.S, c = ask(G), out = c.opts.at(-1); assert.deepEqual([out.t, out.s, out.p], ['“I’ll come back when I’ve found my booking.”', 'They’ll wonder a bit', undefined]); assert.equal(out.f(), undefined); G.scene = null; assert.ok(!S.flags.burnt && S.npc[who].sus === 5 && !S.npc[who].mode); for (let i = 0; i < 45; i++) { Object.assign(S.me, { food: 90, rest: 90 }); for (const id in S.npc) S.npc[id].sus = 0; tick(G, 1); G.scene = null; assert.ok(!Object.values(S.npc).some(n => n.mode === 'report')); } put(G, 'lobby'); Object.assign(S.npc[who], { room: 'lobby', what: 'desk' }); assert.ok(button(G) && !button(G).off, 'you can’t try again');
  }
  // Get it wrong, and it says what that cost. The button stays, and says when. The second time the name's finished.
  const G = at('bea', 1), S = G.S, wrong = (B = G) => { const c = ask(B), o = c.opts.find(o => !o.bye && !o.s).f(); B.scene = null; return o; }, back = () => { put(G, 'lobby'); Object.assign(S.npc.bea, { room: 'lobby', what: 'desk', mode: null, sus: 0 }); };
  assert.equal(wrong().hint, 'They’ll be watching for that name. Try once more tomorrow, with the right town.'); assert.equal(S.flags.burnt, 1); let b = button(G); assert.ok(b.off); assert.equal(b.sub, 'Not again today'); S.npc.bea.room = 'office'; assert.ok(button(G).off, 'it went when she did');
  skip(G, 2 * 1440 + 1130); back(); b = button(G); assert.ok(!b.off); assert.equal(b.sub, `${G.P.bea.n} is on`); assert.equal(wrong().hint, 'That name’s no use now.'); assert.equal(button(G).sub, 'Not again today'); skip(G, 3 * 1440 + 1130); back(); ACTS.desk.done(G); assert.equal(say(G), undefined);
  // On the last day there's no tomorrow. And if the town was right, and they didn't believe the rest of it, you know it now.
  { const G = at('bea', 1), S = G.S; skip(G, last(G) + 600); put(G, 'lobby'); Object.assign(S.npc.bea, { room: 'lobby', what: 'desk' }); assert.equal(wrong(G).hint, 'That name’s no use now.'); }
  { let hint; for (let i = 1; i < 200 && !hint; i++) { const G = at('finch', 0, i), S = G.S, c = ask(G), o = c.opts.find(o => o.t === `“${S.noshow.home}.”`).f(); if (!S.id) { hint = o.hint; assert.match(o.text, /That’s right/); assert.equal(S.flags.nohome, 1); } } assert.equal(hint, 'They’ll be watching for that name. Try once more tomorrow.'); }
});

test('if the waiter believes you, you eat; if he doesn’t, you don’t; and get up early and you’ve had what you’d time for', () => {
  const kept = {}; for (const [id, t] of [['dinner', 1440 + 1140], ['buffet', 1440 + 780]]) { const G = fresh({ voyage: 'cruise' }); skip(G, t); kept[id] = JSON.stringify(G.S); }
  const MEAL = { dinner: { room: 'dining', mins: 50, fill: 88, book: /55 covers/ }, buffet: { room: 'lido', mins: 20, fill: 48, book: /one more lunch served/ } };
  const calm = G => { for (const n of Object.values(G.S.npc)) { n.sus = 0; if (n.mode === 'approach') n.mode = null; } Object.assign(G.S.me, { rest: 90, neat: 90 }); };
  const sit = (id, seed = 1, o = {}) => { const G = restore(JSON.parse(kept[id])), S = G.S, m = MEAL[id]; S.r = seed * 7919; S.count = 30; put(G, m.room); Object.assign(S.me, { food: 10, bag: [] }); for (const n of ['santos', 'gil', 'dragan']) S.npc[n].room = 'office'; Object.assign(S.npc.ivo, { room: m.room, d: S.me.d, x: S.me.x + 40, wp: [], hold: 0, warm: 0 }); Object.assign(S, o); start(G, id); assert.equal(S.me.busy.id, id); return G; };
  const run = (G, mins) => { const to = G.S.t + mins; while (G.S.t < to && G.S.me.busy && !G.scene) { calm(G); tick(G, .25); } return G; }, asked = id => { for (let seed = 1; seed < 60; seed++) { const G = run(sit(id, seed), 99); if (G.scene) return G; } }, book = (G, id) => G.S.ledger.filter(l => MEAL[id].book.test(l.text)).length;
  for (const id of ['dinner', 'buffet']) {
    const { mins, fill } = MEAL[id], key = S => Object.keys(S.used).filter(k => k.startsWith(id)).length, tally = { yes: 0, no: 0, never: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      // He asks once, a few minutes in, while you're still sitting there.
      const G = run(sit(id, seed), 99), S = G.S, meals = S.stats.meals, books = book(G, id); if (!G.scene) { tally.never++; assert.ok(S.me.food > fill && meals === 1 && books === 1 && key(S) === 1); continue; }
      assert.equal(G.scene.who, 'ivo'); assert.equal(G.scene.ask, 1); assert.ok(S.me.busy && S.me.busy.total - S.me.busy.left < 3.3, 'he waited until you’d finished'); assert.ok(!key(S) && !meals && !books); const t = S.t - (mins - S.me.busy.left);
      const next = G.scene.opts.filter(o => o.p)[0].f();
      if (S.npc.ivo.mode === 'report') { tally.no++; assert.equal(S.me.busy, null); assert.match(next.hint, /^You haven’t eaten/); G.scene = null; assert.ok(S.me.food < 11 && !S.stats.meals && !book(G, id)); const b = actsHere(G).find(a => a.id === id); if (id === 'dinner') { assert.ok(!b && key(S)); assert.match(next.hint, /tonight’s dinner/); } else { assert.ok(b && !b.off); assert.match(next.hint, /until 14:30\.$/); } continue; }
      tally.yes++; assert.equal(next.opts[0].t, 'Carry on eating'); assert.ok(!next.hint); G.scene = next.opts[0].f() || null; run(G, 99); assert.equal(G.scene, null, 'he asked twice'); assert.equal(S.me.busy, null); assert.ok(Math.abs(S.t - t - mins) < .6, `${S.t - t} minutes`); assert.ok(S.me.food > fill, `sat through it and left with ${S.me.food}`); assert.equal(S.stats.meals, 1); assert.equal(book(G, id), 1); assert.equal(key(S), 1);
    }
    assert.ok(tally.yes > 5 && tally.no > 5 && tally.never > 5, JSON.stringify(tally));
    // Get up, one way or another. Before he's been round, nothing's come and nothing's used up. After, you've had a share.
    for (const [how, up] of [['Stop', G => stopBusy(G)], ['walking off', G => goTo(G, 'prom')], ['somebody comes over', G => { const S = G.S; Object.assign(S.npc.dragan, { room: S.me.room, d: S.me.d, x: S.me.x + 10, wp: [], mode: 'approach', since: S.t, follow: 0, hold: 0, sees: true, sus: 90 }); while (!G.scene) tick(G, .25); assert.equal(G.scene.who, 'dragan'); }], ['caught', G => { const S = G.S; S.chase = 'dragan'; Object.assign(S.npc.dragan, { room: S.me.room, d: S.me.d, x: S.me.x + 10, wp: [], mode: 'chase', since: S.t, follow: 0, hold: 0, sees: true, sus: 90 }); while (!G.scene) tick(G, .25); assert.equal(G.scene.ask, 'chase'); }]]) for (const after of [1, mins * .3, mins * .5, mins * .9]) {
      const G = run(sit(id, 1, { id: { n: 'x', cabin: 1 } }), after), S = G.S, food = S.me.food; S.id = null; G.out.length = 0; up(G); const got = S.me.food - food, said = G.out.filter(e => e.type === 'say').map(e => e.text).join(' '); assert.equal(S.me.busy, null, how);
      if (after === 1) { assert.ok(got <= 0 && !key(S) && !S.stats.meals && !book(G, id), how); assert.doesNotMatch(said, /got through/); continue; }
      assert.ok(Math.abs(got - fill * after / mins) < 4, `${how}: ${got} for ${after} minutes of ${mins}`); assert.equal(S.stats.meals, 1); assert.equal(book(G, id), 1); assert.equal(key(S), 1); assert.match(said, id === 'dinner' ? /You got through (the soup|the soup and the fish|everything but the pudding)\./ : /You got through (a little|about half|most) of your lunch\./);
    }
    // Run for it and you've had nothing. Lock the phone while he waits, and he's still waiting, and so is your dinner.
    let G = asked(id), S = G.S; G.out.length = 0; assert.equal(G.scene.opts.find(o => o.t === 'Run').f(), undefined); G.scene = null; assert.ok(!S.me.busy && S.me.food < 11 && !S.stats.meals && S.npc.ivo.mode === 'report'); assert.match(G.out.map(e => e.text).join(' '), /You haven’t eaten/);
    G = asked(id); const n = G.S.npc.ivo.challenged, close = G.S.stats.close, left = G.S.me.busy.left; for (let i = 0; i < 3; i++) { G = restore(JSON.parse(JSON.stringify(keepsake(G)))); S = G.S; assert.equal(G.scene?.who, 'ivo'); assert.equal(G.scene.ask, 1); assert.deepEqual([S.npc.ivo.challenged, S.stats.close, S.me.busy.left, S.me.busy.id, S.npc.ivo.mode], [n, close, left, id, null]); }
    for (let i = 0; i < 40; i++) { const Q = restore(JSON.parse(JSON.stringify({ ...keepsake(G), r: i * 7919 }))); Q.scene = Q.scene.opts.find(o => o.p > .3).f(); if (Q.S.npc.ivo.mode === 'report') continue; const B = restore(JSON.parse(JSON.stringify(keepsake(Q)))); assert.equal(B.scene, null); run(B, 99); assert.ok(B.S.me.food > fill && B.S.stats.meals === 1); G = null; break; } assert.equal(G, null, 'never believed');
  }
  // Sit down starving, and once it's in front of you, you don't faint for want of it.
  for (const id of ['dinner', 'buffet']) { const G = sit(id); G.S.id = { n: G.S.noshow.n, cabin: G.S.noshow.cabin }; G.S.me.food = .6; run(G, 99); assert.equal(G.scene, null, `fainted ${id === 'dinner' ? 'into the soup' : 'at the buffet'}`); assert.ok(G.S.me.food > MEAL[id].fill - 1 && !G.S.flags.collapsed); }
  // Friends at the table, or a card in your pocket, and nobody asks.
  for (let seed = 1; seed < 12; seed++) for (const how of ['friends', 'card']) { const G = sit('dinner', seed), S = G.S, pal = Object.keys(G.P).find(k => !G.P[k].crew && !G.P[k].kid); if (how === 'card') S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; else { S.table = 1; S.tableWith = [pal]; S.npc[pal].warm = 40; } run(G, 99); assert.equal(G.scene, null); assert.ok(S.me.food > 80 && !book(G, 'dinner')); if (how === 'friends') assert.equal(S.npc[pal].warm, 48); }
});

test('going under reads right, puts you in the Sick Bay while they ask, and says what a second time would mean', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 700); const kept = JSON.stringify(G0.S);
  for (const why of ['food', 'rest']) for (const doctor of [1, 0]) for (const chased of [0, 1]) {
    const G = restore(JSON.parse(kept)), S = G.S, me = S.me, bar = why === 'food' ? 'Food' : 'Sleep', faint = () => { put(G, 'gym'); G.scene = null; Object.assign(me, { food: 60, rest: 60, neat: 60, [why]: .001 }); if (!doctor) S.npc.weiss.room = 'ashore'; for (const n of Object.values(S.npc)) n.sus = 0; tick(G, .5); assert.ok(G.scene, 'still standing'); };
    if (chased) { S.chase = 'dragan'; Object.assign(S.npc.dragan, { room: null, mode: 'chase', since: S.t, hold: S.t + 20 }); startReport(G, doctor ? 'weiss' : 'marisol'); }
    faint(); let c = G.scene; const who = c.who, p = G.P[who], n0 = S.ledger.length; assert.equal(who === 'weiss', !!doctor);
    // The words, and the picture they go with: you, and whoever's looking after you, in the Sick Bay before you've said anything.
    assert.match(c.text, why === 'food' ? /^The floor comes up\. When you open your eyes you’re in the Sick Bay / : /^You shut your eyes for a second, standing up\. When you open them you’re in the Sick Bay /); assert.equal(/The doctor’s ashore/.test(c.text), !doctor); assert.equal(me.room, 'medical'); assert.ok(me.x > ROOMS.medical.x0 && me.x < ROOMS.medical.x1 && me.d === ROOMS.medical.d && !me.hidden && !me.busy && !me.wp.length); assert.equal(S.npc[who].room, 'medical'); assert.equal(S.chase, null); assert.ok(!Object.values(S.npc).some(n => n.mode === 'chase' || n.mode === 'approach'));
    // Leaving the page doesn't get you out of it, or do it to you twice.
    { const B = restore(JSON.parse(JSON.stringify(keepsake(G)))); tick(B, .5); assert.equal(B.scene?.who, who); assert.equal(B.scene.opts[0].t, c.opts[0].t); assert.ok(!B.S.flags.collapsed && B.S.ledger.length === n0); }
    assert.equal(c.opts.length, 1); assert.equal(c.opts[0].s, `${p.p === 'he' ? 'He' : 'She'} writes it down for the purser`); c = c.opts[0].f(); assert.equal(S.ledger.length, n0 + 1); assert.match(S.ledger.at(-1).text, /Sick Bay/); assert.ok(me.food > 40 && me.rest > 40 && me.room === 'medical');
    assert.equal(c.who, who); assert.ok(c.text.includes(`“I’ll let you go this once,” ${p.p} says. “If you’re carried in here again, I have to call Ms. Dragan.”`), c.text); assert.equal(c.opts[0].f(), undefined); G.scene = null; assert.ok(!S.over);
    // They've let you go, so if they were on their way to tell on you when you fell, they aren't now.
    for (let i = 0; i < 8; i++) { for (const n of Object.values(S.npc)) n.sus = 0; tick(G, .25); } assert.equal(S.ledger.length, n0 + 1, S.ledger.at(-1).text); assert.notEqual(S.npc[who].mode, 'report');
    // From then on the box says so, whenever one of them's in the red, and not before.
    const box = v => { put(G, 'prom'); Object.assign(me, { food: 80, rest: 80, neat: 80, bag: [], [why]: v }); G.hint = null; for (const n of Object.values(S.npc)) { n.sus = 0; n.mode = null; } return advice(G); };
    for (const t of [1440 + 720, 1440 + 900, 1440 + 1100]) { S.t = t; for (const v of [24, 5]) { const s = box(v); assert.match(s, /Collapse again and they’ll hand you over\./); assert.match(s, new RegExp(`${bar} runs out`)); S.flags.collapsed = 0; assert.doesNotMatch(box(v), /Collapse again/); S.flags.collapsed = 1; } assert.doesNotMatch(box(60), /Collapse again/); }
    // And they mean it.
    faint(); assert.match(G.scene.text, /in the Sick Bay again/); assert.equal(me.room, 'medical'); assert.equal(S.npc.dragan.room, 'medical'); G.scene.opts[0].f(); assert.equal(S.over.kind, 'caught');
  }
  assert.match(howSheet(), /Collapse a second time and they’ll hand you over\./);
});

test('after you’ve collapsed, whatever ran out comes before a wash until there’s enough of it, and the box says why', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 730); const kept = JSON.stringify(G0.S);
  for (const why of ['food', 'rest']) {
    const G = restore(JSON.parse(kept)), S = G.S, me = S.me, bar = why === 'food' ? 'Food' : 'Sleep', says = `You collapsed because ${bar} ran out. If it happens again they’ll hand you over.`, calm = () => { for (const n of Object.values(S.npc)) Object.assign(n, { sus: 0, mode: null }); }, box = o => { put(G, 'medical'); Object.assign(me, o); calm(); G.hint = null; return guide(G); };
    put(G, 'gym'); Object.assign(me, { food: 60, rest: 70, neat: 30, [why]: .001 }); calm(); tick(G, .5); let c = G.scene; while (c) c = c.opts[0].f(); G.scene = null; Object.assign(me, { neat: 30, bag: [] });
    let s = box({}); assert.equal(s.id, why === 'food' ? 'eat' : 'sleep', s.do); assert.ok(s.why.startsWith(says), s.why); assert.equal(s.act, why === 'food' ? 'buffet' : 'sleep');
    // Lunch over, with something in the bag, it's that. With the waiters checking cards, it still says why first.
    if (why === 'food') { const t = S.t; S.t = 1440 + 900; give(G, { k: 'food', n: 'Roll', v: 9 }); s = box({}); assert.deepEqual([s.act, s.why], ['eatitem', says]); me.bag = []; assert.equal(box({}).id, 'neat'); S.t = t; S.count = 40; s = box({}); assert.equal(s.act, 'pocket'); assert.equal(s.why, `${says} The waiters are checking the cards of anyone who sits down to eat.`); S.count = 0; }
    // Once it's over 60 that's done with, and it doesn't come back.
    assert.ok(box({ [why]: 59 }).why.startsWith(says)); box({ [why]: 61 }); tick(G, .5); s = box({}); assert.equal(s.id, 'neat', s.do); s = box({ [why]: 50 }); assert.ok(!s.why.includes('You collapsed'), s.why); assert.equal(s.id, 'neat');
  }
});

test('one night in a hiding place never gives you away, a second can, and two nights away and it’s forgotten', () => {
  // Lie down at eleven for eight hours, and in the morning have somebody from the crew walk in thirty times.
  const night = (G, D, r, at = 1380) => { const S = G.S; skip(G, D * 1440 + at); put(G, r); Object.assign(S.me, { food: 90, rest: 30, neat: 90, hidden: true }); for (const id in S.npc) if (S.npc[id].room === r) S.npc[id].room = 'ashore'; ACTS.sleep.done(G); assert.ok(S.me.asleep); S.nest[r] ||= 0; for (let i = 0; i < 480 && S.me.asleep; i++) { S.me.rest = 40; S.me.food = 90; for (const id in S.npc) Object.assign(S.npc[id], { hold: S.t + 30, mode: null, sus: 0 }); tick(G, 1); } S.me.asleep = null; put(G, 'gym'); };
  const print = (G, r) => { put(G, r); for (const id in G.S.npc) if (G.S.npc[id].room === r) G.S.npc[id].room = 'ashore'; Object.assign(G.S.me, { food: 90, rest: 40 }); return ACTS.sleep.sub(G); };
  const visits = (G, r) => { const S = G.S, n = S.npc.keith, was = S.ledger.length; G.out.length = 0; for (let i = 0; i < 30 && S.ledger.length === was; i++) { for (const id in S.npc) S.npc[id].hold = S.t + 9; Object.assign(n, { room: r, d: ROOMS[r].d, x: ROOMS[r].cx, wp: [], mode: null, sus: 0, hold: 0, go: false, arrived: false, what: 'work', plan: [{ t: 0, room: r, what: 'work' }] }); tick(G, 1); } return S.ledger.slice(was).map(e => e.text); };
  for (const r of ['bag', 'linen3', 'stores']) for (let seed = 1; seed <= 4; seed++) {
    let G = fresh({ seed, voyage: 'long' }); night(G, 1, r); assert.ok(G.S.nest[r] > 7); assert.equal(again(G.S, r), false, 'the same night'); assert.deepEqual(visits(G, r), [], `${r}: found after a night`);
    skip(G, 2 * 1440 + 1300); assert.equal(again(G.S, r), true); assert.match(print(G, r), /A second night here can give you away$/); night(G, 2, r); const got = visits(G, r); assert.equal(got.length, 1, `${r}: not found after two`); assert.match(G.out.find(e => e.type === 'count').text, /Two nights in one place shows\. Sleep somewhere else\.$/); assert.ok(G.S.hot[r] > G.S.t);
    // An afternoon and the night after it are one night. Two nights somewhere else and it's as if you'd never been.
    G = fresh({ seed, voyage: 'long' }); night(G, 1, r, 850); night(G, 1, r); assert.deepEqual(visits(G, r), [], 'an afternoon and a night'); skip(G, 3 * 1440 + 1300); assert.equal(again(G.S, r), true, 'one night away'); skip(G, 4 * 1440 + 1300); assert.equal(again(G.S, r), false); assert.doesNotMatch(print(G, r), /second night/); night(G, 4, r); assert.deepEqual(visits(G, r), [], 'two nights away');
  }
  // Lie down at five in the morning and get up after noon, and that's one night too.
  { const G = fresh({ voyage: 'long' }); night(G, 2, 'linen3', 300); assert.ok(G.S.t > 2 * 1440 + 760); assert.deepEqual(G.S.beds.linen3, { n: 1, last: 1 }); assert.deepEqual(visits(G, 'linen3'), [], 'a late night'); }
  // A voyage kept from before the nights were counted still loads and sleeps.
  { const G = fresh({ voyage: 'cruise' }); delete G.S.beds; G.S.nest = { bag: 7 }; const B = restore(JSON.parse(JSON.stringify(G.S))); assert.equal(again(B.S, 'bag'), false); night(B, 1, 'bag'); assert.deepEqual(B.S.beds.bag, { n: 1, last: 1 }); }
});

test('the yellow box sends you to a hiding place you haven’t slept in lately, and says why', () => {
  const G = fresh({ voyage: 'long' }), S = G.S; skip(G, 2 * 1440 + 1380); put(G, 'prom'); const box = () => { Object.assign(S.me, { food: 90, rest: 40, neat: 90 }); G.hint = null; const s = guide(G); assert.equal(s.act, 'sleep'); return s; };
  const first = box(); assert.equal(first.why, 'After 22:00 the night guard questions anyone still up.'); S.beds[first.room] = { n: 1, last: 1 }; S.nest[first.room] = 8;
  const next = box(); assert.notEqual(next.room, first.room); assert.equal(next.why, 'One night in a hiding place doesn’t show. A second in the same one can give you away, until you’ve left it alone for two.'); S.beds[first.room].last = -1; assert.equal(box().room, first.room, 'it’s been left alone for two nights');
  for (const r of ['bag', 'linen3', 'linen2', 'stores', 'laundry', 'boat', 'engine']) { S.beds[r] = { n: 2, last: 1 }; S.nest[r] = 15; } S.beds.linen3.n = 1; S.hot.linen2 = S.t + 999; delete S.beds.linen2; const last = box(); assert.equal(last.room, 'linen3'); assert.match(last.why, /^There’s nowhere free that you haven’t slept in lately/);
  // Under the cover is the first place a search looks, so once they're searching it's anywhere else, even somewhere you've slept.
  S.beds = {}; S.nest = {}; S.hot = {}; const near = () => { put(G, 'prom'); return box().room; }; S.days[2].boats = 0; S.days[3].boats = 0; S.days[2].rough = false; S.count = 0; assert.equal(near(), 'boat'); S.count = 60; assert.notEqual(near(), 'boat'); for (const r of ['bag', 'linen3', 'linen2', 'stores', 'laundry', 'engine']) S.beds[r] = { n: 1, last: 1 }; assert.notEqual(near(), 'boat');
  // Whichever bed gave you away, the last page says what would have saved you.
  for (const text of ['Baggage Hold: one pillow, still warm.', 'Linen Locker, A Deck: towels slept on.', 'Lifeboat 4: a person-shaped dent.']) { const G = fresh({ voyage: 'cruise' }), S = G.S; S.t = 1440 + 760; put(G, 'laundry'); evidence(G, 40, text); S.count = 80; caughtScene(G, 'dragan', 'card').opts.find(o => o.t === 'Go quietly').f(); assert.equal(lesson(G), 'Next time, sleep somewhere different each night, or borrow a sofa: a second night in the same hiding place can give you away.'); }
});

test('a room says when it’s crew only, shut, or has a tray outside, before you get there and once you have, and only when it’s so', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 720); const kept = JSON.stringify(G0.S), KIND = { zone: 'Crew only', misfit: 'Wrong uniform' };
  const tile = (G, id) => placesSheet(G).split('<button').find(b => b.includes(`data-arg="${id}"`)).match(/<small>(.*?)<\/small>/)[1], lines = G => [...herePanel(G, {}).matchAll(/<p class="state[^>]*>(.*?)<\/p>/g)].map(m => `|${m[1]}`).join('');
  // What the list and the room say is what makes the crew look twice, room by room and in everything you can put on.
  let marked = 0; for (const out of Object.keys(OUTFITS)) for (const r of Object.values(ROOMS)) {
    if (r.num) continue; const G = restore(JSON.parse(kept)), S = G.S; Object.assign(S.me, { out, neat: 95 }); S.id = { n: 'x', cabin: S.noshow.cabin }; S.flags.passkey = 1; give(G, { k: 'keys', n: 'Keys' }); put(G, 'library'); for (const n of Object.values(S.npc)) if (n.room === r.id) n.room = 'sun'; S.npc.bea.room = r.id;
    const far = tile(G, r.id); put(G, r.id); const dept = OUTFITS[out].dept, id = ['marisol', 'bea', 'sal', 'weiss', 'gil'].find(id => G.P[id].dept !== dept && G.P[id].bed !== r.id), why = oddness(G, id)[2], says = KIND[why] || '', panel = lines(G);
    if (r.id !== 'library') assert.equal(/Crew only|Wrong uniform/.exec(far)?.[0] || '', says, `${out}, ${r.id}: ${why}, and the list says ${far}`); if (r.id !== 'library') assert.ok(far.length < 32 && /^[A-Z0-9][^A-Z]*$/.test(far), far); assert.equal(/Crew only|Wrong uniform/.exec(panel)?.[0] || '', says, `${out}, ${r.id}: ${panel}`); if (says) { marked++; assert.match(panel, new RegExp(`^\\|${says}\\. (\\d+ (person|people)|Nobody) can see you`)); }
    if (r.linen) assert.ok(!['casual', 'swim', 'formal', 'steward'].includes(out) || !says); S.me.hidden = true; assert.doesNotMatch(lines(G), /Crew only|Wrong uniform/);
  }
  assert.ok(marked > 40, `${marked}`);
  // Shut, and when it opens. When it's open there's a button instead.
  const at = (room, h, o = {}, tips = []) => { const G = restore(JSON.parse(kept)), S = G.S; S.t = 1440 + h * 60; S.tips = tips; Object.assign(S, o); put(G, room); S.me.neat = 40; for (const id of ['bea', 'finch']) if (S.npc[id].room === 'lobby') S.npc[id].room = 'office'; return G; }, shutLine = G => lines(G).split('|').filter(Boolean).slice(1).join(' ');
  for (const [room, h, says, act] of [['lido', 11, 'Nothing’s being served. Lunch is at 12:00.', 'buffet'], ['lido', 15, 'Nothing’s being served. Tea is at 16:00.', 'buffet'], ['lido', 18, 'Nothing’s being served. Supper is at 22:00.', 'buffet'], ['lido', 23.8, 'Nothing’s being served. Breakfast is at 7:00.', 'buffet'], ['lido', 5, 'Nothing’s being served. Breakfast is at 7:00.', 'buffet'], ['lido', 13, '', 'buffet'], ['spa', 5.5, 'The showers are off until 6:30.', 'shower'], ['spa', 22, 'The showers are off until 6:30.', 'shower'], ['spa', 12, '', 'shower'], ['dining', 15, 'Nothing’s being served. Dinner is at 19:00.', 'dinner'], ['dining', 21, 'Dinner’s over for tonight.', 'dinner'], ['dining', 19, '', 'dinner'], ['lobby', 15, 'Nobody’s on the desk.', 'desk'], ['library', 15, '', 'none']]) {
    const G = at(room, h); assert.equal(shutLine(G), says, `${room} at ${h}`); assert.equal(actsHere(G).some(a => a.id === act), !says && act !== 'none', `${room} at ${h}, and the button`); }
  assert.equal(shutLine(at('lido', 13, { used: { buffetlunch: 1 } })), 'You’ve had your lunch. Tea is at 16:00.');
  { let G = at('lobby', 15, {}, ['bea']); assert.equal(shutLine(G), 'Nobody’s on the desk. Bea’s on it from 18:15 until 22:00.'); G = at('lobby', 15, { id: { n: 'x', cabin: G0.S.noshow.cabin } }); assert.equal(shutLine(G), ''); G = at('lobby', 19); Object.assign(G.S.npc.bea, { room: 'lobby', what: 'desk' }); assert.equal(shutLine(G), ''); for (const [d, h] of [[3, 23], [4, 7]]) { G = at('lobby', 0, {}, ['bea']); G.S.t = d * 1440 + h * 60; assert.equal(shutLine(G), 'Nobody’s on the desk.'); } }
  // The list again: what's on, until when, unless you've had it; and trays.
  { const G = at('library', 13), S = G.S; assert.match(tile(G, 'lido'), /^Lunch until 14:30/); S.used.buffetlunch = 1; assert.doesNotMatch(tile(G, 'lido'), /Lunch/); S.t = 1440 + 11 * 60; delete S.used.buffetlunch; assert.doesNotMatch(tile(G, 'lido'), /until/); S.trays = { 303: 'Half a sandwich' }; assert.match(tile(G, 'c303'), /[Tt]ray outside/); assert.doesNotMatch(tile(G, 'c304'), /tray/i); }
});

test('advice that turns on how sure the purser is says it in the words under the clock', () => {
  const calm = LEVELS[0].n[0].toLowerCase() + LEVELS[0].n.slice(1); for (const k of ['cart', 'porter']) assert.ok(next({ k }).endsWith(` while ${calm}`), next({ k }));
});

test('small lines agree with what’s on the screen: Keith, sleeping where you can be seen or in a wardrobe, and grime', () => {
  const G0 = fresh({ voyage: 'cruise' }); skip(G0, 1440 + 840); const kept = JSON.stringify(G0.S), again = () => restore(JSON.parse(kept));
  // “Keith’s right there”, only if he is.
  const said = where => { const all = new Set(); for (let i = 1; i < 120; i++) { const G = again(), S = G.S; S.r = i * 7919; S.me.out = 'steward'; put(G, 'laundry'); Object.assign(S.npc.keith, { room: where === 'here' ? 'laundry' : where === 'asleep' ? 'k12' : where, arrived: true, what: where === 'asleep' ? 'asleep' : 'work', pose: where === 'asleep' ? 'lie' : 'stand', wp: [] }); const c = challenge(G, 'odette').opts.find(o => /covering for Keith/.test(o.t)).f(); if (/Keith/.test(c.text) && S.npc.odette.mode === 'report') all.add(c.text); } return [...all]; };
  assert.deepEqual(said('here'), ['“Keith’s right there.”']); assert.deepEqual(said('mess'), ['“Keith’s on shift. I just saw him.”']); for (const w of ['asleep', 'ashore']) assert.deepEqual(said(w), ['“Nobody told me Keith was off.”']);
  // Sleep's no more use than Hide with somebody looking, except in a cabin, where it's your bed or theirs.
  const sleepIn = (room, o = {}) => { const G = again(), S = G.S; for (const n of Object.values(S.npc)) if (n.room === room) n.room = 'sun'; put(G, room); Object.assign(S.me, { rest: 40, food: 90, neat: 90, ...o }); if (o.who) Object.assign(S.npc[o.who], { room, d: S.me.d, x: S.me.x + 20, wp: [], what: 'work', pose: 'stand' }); return [G, actsHere(G).find(a => a.id === 'sleep')]; };
  for (const room of ['bag', 'linen3', 'stores', 'laundry', 'engine', 'k10']) { let [G, a] = sleepIn(room); assert.ok(!a.off, room); [G, a] = sleepIn(room, { who: 'santos' }); assert.ok(a.off, room); assert.equal(a.sub, 'Someone’s watching'); if (room !== 'k10') assert.equal(actsHere(G).find(a => a.id === 'hide').sub, 'Someone’s watching'); }
  { const [, a] = sleepIn('c303', { who: 'santos' }); assert.ok(!a.off); }
  // Out of the wardrobe, and then to bed. Not with somebody in the room.
  { const [G, a] = sleepIn('c303', { hidden: true }); assert.ok(!a.off); start(G, 'sleep'); assert.ok(G.S.me.asleep && !G.S.me.hidden, 'in the wardrobe and in the bed'); }
  { const [G, a] = sleepIn('c303', { hidden: true, who: 'santos' }); assert.ok(a.off); assert.equal(a.sub, 'Someone’s in here'); const [B, b] = sleepIn('bag', { hidden: true, who: 'santos' }); assert.ok(!b.off); start(B, 'sleep'); assert.ok(B.S.me.asleep && B.S.me.hidden); }
  // Where it's dirty, it says so before you lie down, and the first time it's got to you.
  for (const [room, dirty] of [['bag', 1], ['boat', 1], ['engine', 1], ['linen3', 0], ['laundry', 0], ['c303', 0]]) {
    const [G, a] = sleepIn(room), S = G.S; assert.equal(/\. You’ll wake up grubbier$/.test(a.sub), !!dirty, a.sub); start(G, 'sleep'); const was = S.me.neat; for (let i = 0; i < 40 && S.me.asleep; i++) { for (const n of Object.values(S.npc)) { n.sus = 0; if (n.mode) n.mode = null; if (n.room === room) n.room = 'sun'; } tick(G, 10); G.scene = null; } assert.equal(S.me.neat < was - 5, !!dirty, `${room}: ${was - S.me.neat}`);
    const [B] = sleepIn(room, { neat: 45.1, hidden: room !== 'c303' }), lines = () => B.out.splice(0).filter(e => /It’s grimy/.test(e.text || '')).map(e => e.text); lines(); const speed = () => { const n = B.S.me.neat; tick(B, 5); B.scene = null; return n - B.S.me.neat; }; const got = speed(); assert.deepEqual(lines(), dirty ? ['It’s grimy in here. You get scruffy three times as fast.'] : []); if (dirty) { B.S.me.neat = 46; tick(B, 30); assert.deepEqual(lines(), [], 'said it twice'); put(B, 'library'); assert.ok(Math.abs(got / speed() - 3) < .1); }
  }
});

test('meals finish on a five, wherever it says so', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, off = /\b\d+:\d[1-46-9]\b/, seen = new Set(); skip(G, 1440 + 400);
  for (let h = 6.5; h < 24; h += .25) { S.t = 1440 + h * 60; S.used = {}; put(G, 'library'); Object.assign(S.me, { food: 40, rest: 90, neat: 90, hidden: false, bag: [] }); for (const n of Object.values(S.npc)) Object.assign(n, { sus: 0, mode: null, room: n.room === 'lido' ? 'sun' : n.room }); G.hint = null; const lido = placesSheet(G).split('<button').find(b => b.includes('data-arg="lido"')), step = guide(G).do, refused = ACTS.buffet.refused(G); for (const t of [lido, step, refused]) { assert.doesNotMatch(t, off, `at ${h}`); for (const [x] of t.matchAll(/until \d+:\d\d/g)) seen.add(x); } }
  assert.deepEqual([...seen].sort(), ['until 10:00', 'until 14:30', 'until 17:10', 'until 23:35']);
});

test('the list of rooms marks the one the box means, and says which bed is yours', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 700);
  const small = n => placesSheet(G).split('<button').find(b => b.includes(`data-arg="c${n}"`)).match(/<small>(.*?)<\/small>/)[1], clear = n => { for (const p of Object.values(S.npc)) if (p.room === 'c' + n) p.room = 'sun'; }, own = S.noshow.cabin, lent = [301, 302, 303].find(n => n !== own); S.t = 1440 + 700; S.trays = {}; clear(own); clear(lent); assert.equal(small(own), 'Locked');
  S.id = { n: S.noshow.n, cabin: own }; assert.equal(small(own), 'Your cabin'); S.npc.odette.room = 'c' + own; assert.equal(small(own), 'Your cabin, 1\u00a0there');
  S.sofa = { cabin: lent, until: 2 * 1440 + 540 }; assert.equal(small(lent), 'Your sofa until 9:00'); S.trays[lent] = 'Toast'; assert.equal(small(lent), 'Your sofa until 9:00, tray outside'); S.sofa = null; assert.equal(small(lent), 'Tray outside'); put(G, 'c' + own); assert.equal(small(own), 'You’re here');
  // One room marked, and it's the box's. None if you're in it, or it hasn't got one, or somebody's asking you something.
  const marked = () => placesSheet(G).split('<button').filter(b => /class="next"/.test(b)).map(b => [b.match(/data-arg="(\w+)"/)[1], /<small class="means">The yellow box means here<\/small>/.test(b)]), box = (room, o) => { put(G, room); Object.assign(S.me, { food: 90, rest: 90, neat: 90, bag: [], ...o }); for (const n of Object.values(S.npc)) Object.assign(n, { sus: 0, mode: null }); G.hint = null; return guide(G).room; };
  S.t = 1440 + 760; for (const [room, o, to] of [['library', { food: 40 }, 'lido'], ['prom', { neat: 30 }, 'c' + own]]) { assert.equal(box(room, o), to); assert.deepEqual(marked(), [[to, true]]); assert.equal(placesSheet(G).split('The yellow box means here').length, 2); }
  box('lido', { food: 40 }); assert.deepEqual(marked(), []); box('library', { food: 40 }); G.scene = challenge(G, 'odette'); assert.deepEqual(marked(), []); G.scene = null; assert.equal(marked().length, 1);
});

test('nobody describes home the way somebody else has, till it’s all been said, and hello is never the wrong time of day', () => {
  const G = fresh({ voyage: 'cruise' }), S = G.S, said = []; skip(G, 1440 + 700);
  for (const id of Object.keys(S.npc).filter(id => !G.P[id].crew)) { put(G, 'library'); Object.assign(S.npc[id], { room: 'library', d: S.me.d, x: S.me.x + 20, wp: [], mode: null, sus: 0, warm: 10, told: 'vague', what: 'sit', pose: 'sit' }); let c = talk(G, id); const o = c.opts.find(o => o.t === '“Where’s home?”') || c.opts[0].f()?.opts.find(o => o.t === '“Where’s home?”'); if (!o) continue; c = o.f(); const a = c.text.split('\n').find(t => t.includes(G.P[id].home)); said.push(a.slice(a.indexOf(G.P[id].home) + G.P[id].home.length + 2)); }
  assert.ok(said.length >= 24, `${said.length}`); assert.equal(new Set(said.slice(0, 10)).size, 10, said.slice(0, 10).join('\n')); said.forEach((x, i) => assert.notEqual(x, said[i - 1]));
  for (const p of Object.values(G.P)) if (p.hi) assert.doesNotMatch(p.hi, /^(Good )?(Morning|Afternoon|Evening)[.,!](?! Morning)/, p.n);
});

test('whatever you press, something answers: a line, a sound or somebody talking', () => {
  const seen = new Set(), did = new Set(), saves = []; for (const [goal, ...at] of [['log', 100, 480, 1040, 1275], ['ring', 740, 1170]]) for (const t of at) { const G = fresh({ voyage: 'cruise', goal }); skip(G, 1440 + t); if (t === 740) G.S.days[1].events = [{ n: 'Napkin folding', room: 'lido', h: 12.2 }]; saves.push(JSON.stringify(G.S)); }
  for (const t of [-120, 515]) { const G = fresh({ goal: 'log' }); skip(G, last(G) + t); saves.push(JSON.stringify(G.S)); }
  const answered = G => !!G.scene || !!G.S.over || G.out.some(e => e.type === 'say' || e.type === 'count' && e.text || HEAR[e.type]);
  for (const then of saves) for (const r of ROOM_LIST) for (const out of ['casual', 'steward', 'swim', 'boiler']) for (const alone of [0, 1]) for (const hidden of [false, true]) {
    if (hidden && (out !== 'casual' || !r.hide && !r.num) || r.num % 100 > 3 || out === 'swim' && r.id !== 'pool') continue; const G = restore(JSON.parse(then)), S = G.S; Object.assign(S.me, { bag: [{ k: 'food', n: 'A pie', v: 9 }], out, neat: 40, rest: 40, food: 40, hidden }); S.flags.job = 1; S.count = 30; put(G, r.id); S.me.hidden = hidden; if (r.num) { S.trays[r.num] = 'Toast, with one bite gone'; if (alone) S.cabins[r.num].slept = 1; } if (r.id === 'bag' && alone) S.flags.trunk = 2;
    if (alone) for (const id in S.npc) if (S.npc[id].room === r.id) S.npc[id].room = null;
    const now = JSON.stringify(S); for (const a of actsHere(G)) { const key = [a.id, a.arg, r.num ? '' : r.id, alone, hidden, then.length].join(); if (a.off || did.has(key)) continue; did.add(key); for (let k = 0; k < 2; k++) { const H = restore(JSON.parse(now)); H.S.r = 11 + k * 977; H.out.length = 0; ACTS[a.id].done(H, a.arg, H.S.t); seen.add(a.id); assert.ok(answered(H), `${a.label}, in ${r.name}, and nothing happened`); } }
  }
  assert.deepEqual(Object.keys(ACTS).filter(id => !seen.has(id) && !['talked', 'knockdown'].includes(id)), []);
  // It says what you've got, and what stops you isn't a danger.
  const G = fresh(), S = G.S; skip(G, 1440 + 480); put(G, 'c301'); S.me.bag = []; S.trays[301] = 'Chips under a silver lid'; G.out.length = 0; ACTS.tray.done(G, 301); assert.equal(G.out.find(e => e.type === 'say').text, 'Chips under a silver lid. They’re in your bag.'); assert.equal(G.out.find(e => e.type === 'bag').item, S.me.bag[0]);
  S.trays[301] = 'Half a club sandwich'; G.out.length = 0; ACTS.tray.done(G, 301); assert.equal(G.out.find(e => e.type === 'say').text, 'Half a club sandwich. It’s in your bag.'); while (S.me.bag.length < 6) S.me.bag.push({ k: 'food', n: 'A pie', v: 9 }); S.trays[301] = 'Toast'; G.out.length = 0; ACTS.tray.done(G, 301); assert.deepEqual(G.out.map(e => [e.type, e.no]), [['say', 1]]);
});

test('nobody says the same thing twice until they’ve said everything, and every room has something to say for itself', () => {
  const a = ['a', 'b', 'c', 'd', 'e'];
  for (let r = 1; r < 200; r++) { const S = { r: r * 7919 }, all = Array.from({ length: 26 }, () => deal(S, 'x', a)); assert.equal(new Set(all.slice(0, 5)).size, 5); all.forEach((x, i) => assert.notEqual(x, all[i - 1])); for (let i = 5; i + 4 <= 26; i += 4) assert.equal(new Set(all.slice(i, i + 4)).size, 4); assert.ok(a.every(x => all.filter(y => y === x).length >= 3)); }
  { const S = { r: 5 }; assert.deepEqual([deal(S, 'one', ['only']), deal(S, 'one', ['only'])], ['only', 'only']); assert.deepEqual(Object.keys(JSON.parse(JSON.stringify(S)).had), ['one']); }
  // Sixteen dull replies in a row, all different.
  const G = fresh({ voyage: 'cruise' }), S = G.S; skip(G, 1440 + 700); const heard = [];
  for (const id of Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid && S.npc[id].room !== 'ashore')) { if (heard.length >= 16) break; put(G, S.npc[id].room || 'library'); Object.assign(S.me, { x: S.npc[id].x, d: S.npc[id].d }); S.npc[id].told = 'vague'; Object.assign(S.npc[id].know, { t0: 1, t1: 1 }); const s = talk(G, id); for (const o of s?.opts.filter(o => o.topic) || []) { const next = o.f(); if (next?.hint?.startsWith('Not their subject')) { heard.push(next.text); break; } } }
  assert.ok(heard.length >= 8, `only ${heard.length}`); assert.equal(new Set(heard).size, heard.length, heard.join('\n'));
  // Every room but the crew's cabins has a line of its own.
  const lines = new Set(); for (const r of ROOM_LIST.filter(r => !r.num && !r.bunk)) { const G = fresh(), S = G.S; S.lost = []; S.tips = Object.keys(TIPS); put(G, r.id); G.out.length = 0; ACTS.look.done(G); const t = G.out.find(e => e.type === 'say').text; assert.doesNotMatch(t, /^(Nothing you can use|A pen that works|A list of names)/, r.name); assert.ok(!lines.has(t), t); lines.add(t); }
});
