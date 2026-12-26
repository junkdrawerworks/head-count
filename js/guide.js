// The yellow box: the one thing worth doing next, where, with which button, and why.
// guide(G) gives { id, do, why, room, act, arg, who, use, tab, wait, hot }. room and who are where to go and whom to see,
// act and arg the button to press there, use something in your bag, tab a page of the Notebook, wait that there's nothing
// to do but let time pass, hot that it can't wait. It changes nothing in S. What it says has to be true, so whether a
// button will be there comes from the act's own when(), and whether a room is empty from who's in it, never from a list
// of hours. And it only knows what you do: it never names Birdie, whoever has the ring or the missing passenger first.
import { ROOMS, cabinId, route, lengthOf, zoneAt, the, inThe } from './ship.js';
import { OUTFITS, hour, dayOf, today, docked, level, clock, at5, inside, watchers, awake, canEnter, nameOf, lower, odd, oddness, outOfPlace, nightsIn, again, lookingUntil, HUNGER } from './world.js';
import { ACTS, full, MEALS, meal, trunkOdds, porterOdds, wakesAt, horn, callFor, BRIDGE_CALL } from './acts.js';
import { goalDone, tooLate, onReceipt, pastBosun, waysOff, OFF, PORTER } from './goals.js';
import { gangwayScene, canTalk, met, pleased, truthOdds, OPENS, LIKES, FRIEND } from './talk.js';
import { TOPICS, TOPIC_CLUE } from './cast.js';
import { reason } from './noticed.js';

const DAY = 1440;
const has = (S, k) => S.me.bag.some(b => b.k === k);
const pax = S => OUTFITS[S.me.out].k === 'pax';
const low = s => s[0].toLowerCase() + s.slice(1);
const cap = s => s[0].toUpperCase() + s.slice(1);

// A person in the middle of a sentence.
export const whom = (G, id) => lower(nameOf(G, id));

// ---------- who's where, and how long it takes to get there ----------
const mins = ({ x, d }, wp, speed) => { let n = 0; for (const [k, v] of wp) { if (k === 'x') { n += Math.abs(v - x) / speed; x = v; } else if (k === 'd') { n += Math.abs(v - d) * 2; d = v; } } return n; };
export function walk(G, id) {
  const S = G.S, me = S.me, r = ROOMS[id];
  if (me.room === id || me.at === id) return 0;
  return (1.5 + mins(me, route(me, r, { x: r.cx }, pax(S) ? -1 : 1), 60)) / ((me.food < 15 || me.rest < 15 ? .72 : 1) * (today(S).rough ? .88 : 1));
}
// Whether the way to a room goes past somebody.
function past(G, id, who) {
  const { me, npc } = G.S, n = npc[who], r = ROOMS[id]; let x = me.x, d = me.d;
  for (const [k, v] of route(me, r, { x: r.cx }, pax(G.S) ? -1 : 1)) { if (k === 'x') { if (Math.abs(n.d - d) < .5 && n.x > Math.min(x, v) - 14 && n.x < Math.max(x, v) + 14) return true; x = v; } else if (k === 'd') { if (Math.abs(n.x - x) < 30 && n.d > Math.min(d, v) - .5 && n.d < Math.max(d, v) + .5) return true; d = v; } }
  return false;
}
const near = (G, rooms) => rooms.slice().sort((a, b) => walk(G, a) - walk(G, b))[0];
const up = (G, id) => { const n = G.S.npc[id]; return n.room !== 'ashore' && awake(G.S, n); };
const upIn = (G, room) => inside(G, room).filter(id => up(G, id));
// Somebody in there has been looking at you, or it's a room you've just been told to leave, so it's a poor place to walk back into.
const wondering = (G, id) => { const n = G.S.npc[id]; return !n.ally && (n.sus > 42 && G.S.t > n.cool || n.sus >= 70); };
const CROWD = 14, thronged = (G, ids) => ids.filter(id => !G.S.npc[id].ally && G.S.npc[id].sus > CROWD).length > 2;      // where the question marks come up, over three heads or more
const wary = (G, room) => { const ids = upIn(G, room), { left, S } = G; if (left?.room === room && S.t >= left.t && S.t < left.t + 60) return true; return ids.some(id => wondering(G, id)) || !!misdressed(G) && thronged(G, ids); };
// Crew in a room passengers aren't allowed in: they'd have a question for you as you came through the door.
const barred = (G, room) => pax(G.S) && !!outOfPlace(G.S, room) && upIn(G, room).some(id => G.P[id].crew && !G.S.npc[id].ally);
// Whose timetable has them awake in a room at some minute, and when the next of them is due there.
const planned = (n, t) => { let s = n.plan[0]; for (const p of n.plan) if (p.t <= t) s = p; return s; };
const isUp = s => s && s.what !== 'asleep' && s.what !== 'doze';
const plannedIn = (G, room, t) => Object.values(G.S.npc).some(n => { const s = planned(n, t); return isUp(s) && s.room === room; });
const nextIn = (G, room) => Math.min(...Object.values(G.S.npc).flatMap(n => n.plan.filter(s => s.t > G.S.t && s.room === room && isUp(s)).map(s => s.t)));
// Nobody in there now, nobody on the way, and nobody due for a few minutes after you'd arrive.
const empty = (G, room, stay = 4) => { const S = G.S, t = S.t + walk(G, room); return !upIn(G, room).length && !plannedIn(G, room, S.t) && !plannedIn(G, room, t) && nextIn(G, room) > t + stay; };
// When a room next empties, as far as today's timetables go.
const opens = (G, room) => { const S = G.S, end = (dayOf(S) + 1) * DAY + 240; for (let t = Math.ceil(S.t / 5) * 5; t < end; t += 5) if (!plannedIn(G, room, t) && !plannedIn(G, room, t + 25)) return t; return null; };

// ---------- a step ----------
// What a button would say if you walked into the room now, or nothing if it wouldn't be there.
export function offer(G, room, act, arg) {
  const S = G.S, me = S.me, t = S.t, r = ROOMS[room], a = ACTS[act], here = me.room === room || me.at === room, more = walk(G, room);
  const inn = canEnter(G, room); if (!a.door && !inn) return null;            // with a key you walk straight in, and a tray's still just outside
  try {
    S.me = { ...me, room: inn ? room : null, at: inn ? null : room, wp: [], hidden: false, busy: null, asleep: null, ...(here ? {} : { d: r.d, x: r.cx, lane: .55 }) };
    S.t = t + more;
    return a.when(G, r, r.num) && (!a.args || a.args(G).includes(arg)) && !(a.adds && full(S)) && !a.off?.(G) ? a.label(G, arg) : null;
  } finally { S.me = me; S.t = t; }
}
const WHILE_HIDDEN = ['sleep', 'unhide', 'eatitem', 'intrunk'];
// Go somewhere and press something. Where you already are it only names the button. Nothing, if that can't be done.
function at(G, room, act, o = {}) {
  const S = G.S, me = S.me, label = act && offer(G, room, act, o.arg);
  if (act ? !label : !canEnter(G, room)) return null;
  const here = me.room === room || !!ACTS[act]?.door && me.at === room, out = here && me.hidden && act && !WHILE_HIDDEN.includes(act), press = out ? `Press “${ACTS.unhide.label(G)}”, then “${label}”.` : `Press “${label}”.`;
  return { room, act: out ? 'unhide' : act, arg: out ? undefined : o.arg, do: [here ? act ? press : '' : act ? `Go to ${the(room)} and press “${label}”.` : `Go to ${the(room)}.`, o.then].filter(Boolean).join(' '), why: o.why || '' };
}
const wait = (then, why, till) => ({ wait: 1, do: `${then ? then + ' ' : ''}Press “${till ? untilLabel(till) : 'Wait an hour'}”.`, why, ...(till ? { until: till } : {}) });
const roomy = S => !full(S);

// ---------- waiting for something ----------
// What “Wait until” waits for: when, what it's called on the button, and what you're told when it comes. The same words and times
// as “Wake me at”. It isn't offered on a first voyage's tour, which has the one button for waiting.
export const untilLabel = u => `Wait until ${u.n ? `${u.n}, ` : ''}${clock(u.t)}`;
const five = t => Math.round(t / 5) * 5, ahead = (G, t, n, now) => t > G.S.t && !G.S.tour ? { t, n, now } : undefined;
const soonest = l => l.filter(Boolean).sort((a, b) => a.t - b.t)[0];
const lastDay = S => (S.days.length - 1) * DAY;
const forMeal = (G, [name, t] = nextMeal(G.S)) => ahead(G, t, name, `${cap(name)} is on in the Lido Buffet.`);
const forGangway = G => ahead(G, lastDay(G.S) + 510, 'the gangway opens', 'The gangway’s open.');
const forBags = G => ahead(G, horn(G.S), 'the bags go ashore', 'The porters are carrying the bags ashore.');
const forLunch = G => ahead(G, lastDay(G.S) + 700, 'the bosun’s lunch', 'The bosun’s due at his lunch.');
const forBridge = G => { const S = G.S, t = Math.floor(S.t / DAY) * DAY + BRIDGE_CALL; return S.t < t + 20 ? ahead(G, t, '', callFor(t)) || ahead(G, t + 20, 'Old Pell nods off', 'Old Pell should be asleep on the Bridge.') : ahead(G, t + DAY, '', callFor(t + DAY)); };
// The next thing worth being up for, whatever the box says. Nothing, if there's nothing left before she sails.
export function nextUp(G) {
  const S = G.S, h = hour(S), end = lastDay(S);
  return soonest([S.t < 1020 && ahead(G, 1020, 'the drill'), S.table === dayOf(S) && h < 19 && ahead(G, Math.floor(S.t / DAY) * DAY + 1140, 'dinner', 'Dinner is on in the Dining Room.'), forMeal(G), S.goal.id === 'log' && !S.goal.shots.bridge && forBridge(G), S.t > end - 510 && forGangway(G), S.t > end && S.tips.includes('gil') && forLunch(G)].filter(u => u && u.t < end + 960));
}

// ---------- places ----------
const HIDES = ['laundry', 'stores', 'bag', 'linen3', 'linen2', 'engine', 'boat'];
// Whether the bosun looks in the lifeboat in the next so many minutes. He's there from half past eight to quarter to nine.
const bosunDue = (S, mins) => S.days.some((d, D) => d.boats && S.t < D * DAY + 527 && S.t + mins > D * DAY + 505);
const hideAt = (G, room, o) => at(G, room, 'hide', o);
const apart = (a, b) => { const from = { room: a, d: ROOMS[a].d, x: ROOMS[a].cx }, r = ROOMS[b]; return mins(from, route(from, r, { x: r.cx }, -1), 60); };      // minutes between two rooms, for a passenger
const NEAR = 15;
function hideSpot(G, o) {
  const S = G.S, me = S.me, all = HIDES.filter(r => r !== me.room && empty(G, r, 2) && !(S.hot[r] > S.t) && !(r === 'boat' && bosunDue(S, 30))), clear = S.chase ? all.filter(r => !past(G, r, S.chase)) : all, ok = clear.length ? clear : all;
  return me.room && ROOMS[me.room].hide && !watchers(G).length && !(o.by && apart(me.room, o.by) > NEAR) && hideAt(G, me.room, o) || ok.length && hideAt(G, o.by ? ok.sort((a, b) => apart(a, o.by) - apart(b, o.by))[0] : near(G, ok), o) || null;
}
// Where fewest people would see you, crew least of all.
const PUBLIC = ['library', 'theatre', 'gym', 'shop', 'casino', 'obs', 'prom', 'sun', 'spa', 'pool'];
const quiet = G => { const S = G.S, n = r => upIn(G, r).reduce((k, id) => k + (G.P[id].crew ? 4 : 1), 0); return PUBLIC.filter(r => r !== S.me.room && !(today(S).rough && ROOMS[r].out)).sort((a, b) => n(a) - n(b) || walk(G, a) - walk(G, b))[0]; };
// Changing clothes wants nobody looking.
const PRIVATE = ['library', 'theatre', 'spa', 'gym', 'linen3', 'linen2', 'bag', 'stores', 'laundry'];
function wear(G, ok, why) {
  const S = G.S, i = S.me.bag.findIndex(b => b.k === 'outfit' && ok(b.o)); if (i < 0) return null;
  const press = `press “Wear ${S.me.bag[i].n}”, from your bag.`, seen = watchers(G).length;
  if (!seen) return { use: i, do: cap(press), why };
  const rooms = PRIVATE.filter(r => r !== S.me.room && empty(G, r)); if (!rooms.length) return null;
  const room = near(G, rooms); return { room, do: `Go to ${the(room)}, where nobody can see you, and ${press}`, why };
}

// What you've got on that's wrong wherever you go, and what to wear in its place: [what, why].
function misdressed(G) {
  const S = G.S, me = S.me, h = hour(S), wrong = me.out === 'formal' ? h > 6 && h < 16 && ['casual', 'You’re in evening clothes in the daytime.'] : pax(S) && h > 17.6 && (today(S).formal && h < 22.3 && ['formal', 'It’s formal night. In day clothes you stand out.'] || S.table === dayOf(S) && h < 20.2 && ['formal', 'You’re invited to dinner, and everyone else there will be in evening clothes.']);
  return wrong && !(level(S) >= 2 && S.wanted?.out === wrong[0] && !me.hat) ? wrong : null;
}
const dress = G => { const w = misdressed(G); return w && wear(G, o => o === w[0], w[1]); };

// ---------- the room turning on you ----------
// When it's time to leave: crew who don't let passengers in where you are, a roomful wondering about the same thing, or
// one person who's made up their mind to ask. It names the place, then where to go, then why. Out of sight is best if you've no card,
// since anywhere else you'd only be looked at again. It doesn't fire while you're on your way through.
function leave(G) {
  const S = G.S, me = S.me; if (!me.room || me.wp.length || me.busy || me.asleep) return null;
  const all = watchers(G), looks = Object.fromEntries(all.map(id => [id, oddness(G, id)])), go = o => !S.id && hideSpot(G, o) || at(G, quiet(G), null, o), from = `Leave ${the(me.room)}. `;
  const shut = all.find(id => ['zone', 'theirs', 'cabin'].includes(looks[id][2]));
  if (shut) { const s = go({ why: reason(odd(G, shut, looks[shut][2])) }); return s && { ...s, do: from + s.do, shut: 1, stop: s.why }; }
  const crowd = all.filter(id => { const [r, cap, k] = looks[id], n = S.npc[id]; return r > 0 && k !== 'placed' && n.sus > CROWD && n.sus < cap && S.t > n.cool - 200; });
  if (crowd.length > 2) {
    const n = k => crowd.filter(id => looks[id][2] === k).length, k = [...new Set(crowd.map(id => looks[id][2]))].sort((a, b) => n(b) - n(a))[0], why = `${crowd.length} people are wondering about you. ${reason({ k, at: me.room, out: me.out })}`, s = ['formal', 'dress', 'early'].includes(k) && dress(G) || go({ why });
    return s && { ...s, do: from + s.do, why, stop: `${crowd.length} people are wondering about you` };
  }
  const w = all.filter(id => wondering(G, id)).sort((a, b) => S.npc[b].sus - S.npc[a].sus)[0];
  return w ? { ...go({ then: `${cap(whom(G, w))} is wondering about you.`, why: `${reason(odd(G, w))} It fades once you’re out of sight.` }), stop: `${whom(G, w)} is wondering about you` } : null;
}

// ---------- food, sleep and soap ----------
const falls = (S, bar) => `If ${bar} runs out you collapse${S.flags.collapsed ? '. Collapse again and they’ll hand you over.' : ', and wake up in the Sick Bay with no name to give.'}`;
function eatBag(G, why) { const i = G.S.me.bag.findIndex(b => b.k === 'food'); return i < 0 ? null : { act: 'eatitem', arg: i, do: `Press “Eat ${G.S.me.bag[i].n}”, from your bag.`, why }; }
// The Lido, if something's on. Once they're checking cards it's safer to take it away than to sit down with it.
function table(G, why) {
  const S = G.S, w = walk(G, 'lido'), h = hour({ t: S.t + w * .7 }), late = hour({ t: S.t + w * 1.2 }), m = MEALS.find(([, a, b]) => h >= a && late < b); if (!m) return null;
  const until = `It’s on until ${at5(m[2] * 60)}.`, asked = level(S) > 0 && pax(S) && !S.id && !has(S, 'card') && S.npc.ivo.warm < 50;
  return !asked && at(G, 'lido', 'buffet', { then: until, why }) || roomy(S) && at(G, 'lido', 'pocket', { then: until, why: asked ? 'The waiters are checking the cards of anyone who sits down to eat.' : why }) || null;
}
const nextMeal = S => MEALS.map(([n, a]) => { const d = Math.floor(S.t / DAY) * DAY + a * 60; return [n, d > S.t ? d : d + DAY]; }).sort((a, b) => a[1] - b[1])[0];
function starving(G) {
  const S = G.S, FALLS = falls(S, 'Food'), room = roomy(S), trays = !room ? [] : Object.keys(S.trays).map(cabinId).filter(r => offer(G, r, 'tray') && (!canEnter(G, r) || empty(G, r))).sort((a, b) => walk(G, a) - walk(G, b));
  const m = nextMeal(S);
  return eatBag(G, FALLS) || table(G, FALLS)
    || trays.length && at(G, trays[0], 'tray', { arg: ROOMS[trays[0]].num, then: 'It’s outside the door.', why: FALLS })
    || !pax(S) && at(G, 'mess', 'messmeal', { why: 'In a uniform, nobody there looks up.' })
    || room && empty(G, 'stores') && at(G, 'stores', 'tin', { then: 'Then eat it.', why: FALLS })
    || room && empty(G, 'galley') && at(G, 'galley', 'galley', { then: 'Then eat it.', why: FALLS })
    || at(G, 'obs', 'olives', { why: FALLS })
    || wait(`${cap(m[0])} starts in the Lido Buffet at ${clock(m[1])}. Keep still until then.`, FALLS);
}
function bed(G, why, lent) {                                               // lent: only your own, or one you've been lent
  const S = G.S, me = S.me, own = S.id && cabinId(S.id.cabin), sofa = S.sofa && S.sofa.until > S.t + 60 && cabinId(S.sofa.cabin);
  const mine = own && at(G, own, 'sleep', { why: why || 'It’s your own bed. Nobody will question it.' }) || sofa && at(G, sofa, 'sleep', { then: 'The sofa’s yours until 9:00.', why }); if (mine || lent) return mine;
  // Once Security are searching, the lifeboat's the last place to be asleep: they look right under the cover.
  const slept = Object.keys(S.nest).some(r => nightsIn(S, r) || S.hot[r] > S.t), free = ['bag', 'linen3', 'linen2', 'stores', 'laundry', 'boat', 'engine'].filter(r => empty(G, r, 10) && !(r === 'boat' && (today(S).rough || bosunDue(S, 600)))), dry = free.filter(r => r !== 'boat'), all = level(S) > 1 && dry.length ? dry : free, fresh = all.filter(r => !(S.hot[r] > S.t) && !again(S, r));
  const ok = fresh.length ? fresh : all.sort((a, b) => (S.hot[a] > S.t) - (S.hot[b] > S.t) || nightsIn(S, a) - nightsIn(S, b) || (S.nest[a] || 0) - (S.nest[b] || 0)).slice(0, 1);   // you've slept in all of them: the one they'd least notice
  const here = ok.includes(me.room) ? me.room : ok.length && near(G, ok.length > 1 ? ok.filter(r => r !== 'engine') : ok);
  return here ? at(G, here, 'sleep', { why: why || (slept ? fresh.length ? 'One night in a hiding place doesn’t show. A second in the same one can give you away, until you’ve left it alone for two.' : 'There’s nowhere free that you haven’t slept in lately. This is the best of them.' : 'After 22:00 the night guard questions anyone still up.') }) : null;
}
function wash(G) {
  const S = G.S, why = 'You look slept-in, and it makes people wonder about you.', own = [S.id && cabinId(S.id.cabin), S.sofa && cabinId(S.sofa.cabin)].find(r => r && canEnter(G, r));
  return own && at(G, own, 'shower', { why }) || at(G, 'spa', 'shower', { why }) || at(G, 'lobby', 'wash', { then: 'The Spa’s showers open at 6:30.', why });
}

// ---------- the last day ----------
// The best thing you could say on the gangway: { t, p, kind }, and open if nobody's there to say it to. manned asks what
// it would be with the bosun on his stool, out how you'd do in other clothes, and kind the odds of that one thing. With nothing
// left to say, t is empty.
export function gate(G, { manned = false, out = G.S.me.out, kind } = {}) {
  const S = G.S, g = S.npc.gil, d = S.npc.dragan, was = [g.room, g.what, d.room, S.me.out];
  try {
    S.me.out = out; if (manned) { g.room = 'lobby'; g.what = 'gate'; if (d.room === 'lobby') d.room = 'prom'; }
    const sc = gangwayScene(G), o = sc.opts.filter(o => !o.bye && !o.off && (!kind || !sc.who || o.kind === kind)).sort((a, b) => (b.p ?? 1) - (a.p ?? 1))[0];
    return o ? { t: o.t, p: o.p ?? 1, open: !sc.who, kind: o.kind } : { t: '', p: 0, open: false };
  } finally { [g.room, g.what, d.room, S.me.out] = was; }
}
const paxOut = S => pax(S) ? S.me.out : S.me.bag.find(b => b.k === 'outfit' && OUTFITS[b.o].k === 'pax')?.o;
const ownGate = G => gate(G, { manned: true, out: paxOut(G.S) || 'casual' });      // out of a uniform, in clothes from the Laundry if you've none with you
const bestGate = G => Math.max(gate(G, { manned: true }).p, paxOut(G.S) ? ownGate(G).p : 0);
const LUNCH = 12.6;      // when the bosun's back from it on the last day, and there for good
function nothing(G) {
  const S = G.S, had = pastBosun(G); if (today(S).last && hour(S) >= LUNCH) return `${had ? 'What you have may not' : 'You’ve nothing that will'} get you past the bosun, and he’s there until she sails at 16:00.`;
  return `${had ? 'What you have may not get you past the bosun, and he' : S.used.minute === undefined && S.used.suitcase === undefined ? 'You’ve no card and no friend to walk off with. The bosun' : 'The bosun’s got his eye on you now, and you’ve no card and no friend to walk off with. He'} won’t stand there all day.`;
}
const lastNight = S => dayOf(S) === S.days.length - 2;
const packing = S => { const h = hour(S); return lastNight(S) && (h >= 18 || h < 4) || today(S).last && h < 6; };      // from when the box starts thinking about it
// The night before: a trunk, unless there's something as good to show the bosun in the morning, or they're looking for
// you, when it's a coin toss. chosen is if it's how you've said you're going.
function trunk(G, chosen) {
  const S = G.S, h = hour(S), p = trunkOdds(S);
  if (!packing(S) || !goalDone(S) || p < .7 || !chosen && bestGate(G) >= p - .1) return null;
  const why = 'The bags go ashore first in the morning, and nine times in ten nobody opens one.';
  if (h >= OFF.trunk[0] - walk(G, 'bag') / 60 || h < 6) {
    if (empty(G, 'bag') || !chosen) return empty(G, 'bag') ? at(G, 'bag', 'intrunk', { then: 'It ends the voyage.', why }) : null;
    const t = opens(G, 'bag'); return { early: 1, ...idle(G, t ? `about ${at5(t)}` : 'the Baggage Hold is empty', 'There’s somebody in the Baggage Hold. Once they’ve gone, climb into a trunk there.', t || Infinity, t && ahead(G, five(t), 'the hold’s empty', 'The Baggage Hold should be empty.')) };
  }
  const nine = dayOf(S) * DAY + 1260; return { early: 1, ...idle(G, '21:00', `Then climb into a trunk in the Baggage Hold. ${why}`, nine, ahead(G, nine, '', INTRUNK)) };
}
const INTRUNK = 'From now on you can climb into a trunk in the Baggage Hold.';
function signOn(G) { const S = G.S, r = S.flags.job && S.npc.santos.room; return r && ROOMS[r] && up(G, 'santos') && canEnter(G, r) ? at(G, r, 'signon', { why: 'He’s a steward short, and he knows what you are. It’s a way to stay on without hiding.' }) : null; }
function porters(G) {
  const S = G.S, h = hour(S), fits = o => PORTER.includes(o); if (h >= 8.9 || h < OFF.porter[0] - walk(G, 'bag') / 60) return null;
  return fits(S.me.out) ? at(G, 'bag', 'porter', { then: 'Before 9:00.', why: 'In that uniform you’re one of the porters.' }) : wear(G, fits, 'Porters carry the bags ashore from the Baggage Hold until 9:00, and nobody looks at them.');
}
// The two that take nothing but nerve, and are one go a day each.
const NERVE = ['bluff', 'porter'], chancy = p => `${p >= .5 ? 'It’s better than even' : 'It’s a long shot'}, and you get one go. She sails at 16:00.`;
// Out of a uniform, for what you'd do in your own clothes: o, or whatever you've got to show him.
function toShow(G, o) {
  const why = NERVE.includes(o?.kind) ? `Out of a uniform you could still try “I’ll only be a minute”. ${chancy(o.p)}` : 'You’ve something to show the bosun, but not in a uniform.';
  return paxOut(G.S) ? wear(G, k => OUTFITS[k].k === 'pax', why) : at(G, 'laundry', 'rack', { arg: 'casual', why });
}
// Down the gangway, with whatever onArrival() says is the thing to say.
function down(G, o) {
  const s = at(G, 'lobby', 'gangway', { then: `Then “${o.t.replace(/^“|\.?”$/g, '')}”.`, why: o.open ? 'Nobody’s checking cards at the moment. It won’t last.' : NERVE.includes(o.kind) ? chancy(o.p) : o.p >= .6 ? 'She sails at 16:00, and from 13:00 the crew search every room.' : `${o.p >= .5 ? 'It’s better than even' : 'It’s a long shot'}, and it’s what’s left. She sails at 16:00.` });
  return s && { ...s, gate: o.p, open: o.open };
}
const NOBODY = 'At 11:40 the bosun goes for his lunch, and nobody covers the gangway.';
function gangway(G) {
  const S = G.S, h = hour(S), best = bestGate(G); let s;
  if ((s = signOn(G)) || porterOdds(S) > best && (s = porters(G))) return s;
  if (h < OFF.gangway[0] - walk(G, 'lobby') / 60) return null;
  // While there's still his lunch to come, that's a surer way than anything you'd get one go at.
  const o = onArrival(G), lunch = h < LUNCH, own = !pax(S) && ownGate(G), wise = o => !lunch || !NERVE.includes(o.kind);
  if (!o.open && own && own.p > o.p + .05 && wise(own) && ((s = toShow(G, own)) || paxOut(S))) return s;
  if (!o.open && !lunch && (s = carry(G, o.p))) return s;
  if (o.open || o.p >= .6 && wise(o) || !lunch && o.t) return down(G, o);
  return lunch ? { slack: 1, ...waitHidden(G, S.tips.includes('gil') ? NOBODY : nothing(G)) } : null;
}
// With nothing to show him and no more lunches, whoever's in a uniform can still pick up a case and carry it down.
function carry(G, p) {
  const S = G.S, crew = o => OUTFITS[o].k === 'crew', i = S.me.bag.find(b => b.k === 'outfit' && crew(b.o)), out = i?.o || (S.wanted?.out === 'steward' ? 'boiler' : 'steward'); if (!pax(S) || gate(G, { manned: true, out }).p < Math.max(p + .1, .3)) return null;
  const why = 'In a uniform you could pick up a case and carry it down the gangway. You get one go at it. She sails at 16:00.';
  return i ? wear(G, o => o === out, why) : roomy(S) && (empty(G, 'laundry') && at(G, 'laundry', 'rack', { arg: out, why }) || empty(G, 'wardrobe') && at(G, 'wardrobe', 'costume', { arg: 'officer', why })) || null;
}
// The best you could say when you got there. If there's nobody on it now, and there will be by the time you've walked down
// and found the button, it's as if they were on it already. Whoever's due is late by as long as it takes them to walk there.
export function onArrival(G, kind) {
  const S = G.S, t = S.t + walk(G, 'lobby') + 3, now = gate(G, { kind }), due = id => { const n = S.npc[id], s = planned(n, t); return s.room === 'lobby' && Math.max(S.t, s.t) + mins(n, route(n, ROOMS.lobby, ROOMS.lobby.gate, 1), n.v) < t; };
  return now.open && (due('gil') || due('dragan')) ? gate(G, { manned: true, kind }) : now;
}
function waitHidden(G, why) { const S = G.S, w = aimed(G)?.id, u = w === 'lunch' || why === NOBODY ? forLunch(G) : w === 'porter' && forBags(G) || forGangway(G); return S.me.hidden ? wait('Stay hidden.', why, u) : hideSpot(G, { why }) || wait('Keep out of the way.', why, u); }

// ---------- people ----------
const CHAT = ['lido', 'obs', 'library', 'casino', 'pool', 'sun', 'prom', 'gym', 'spa', 'shop', 'lobby', 'theatre'];
const unasked = (G, id) => { const n = G.S.npc[id], p = G.P[id]; return !p.crew && !p.kid && !n.know.home && n.sus < 40 && !n.mode; };
const unmet = (G, id) => unasked(G, id) && up(G, id);
const chatted = (G, id) => G.S.npc[id].spoke > G.S.t - 60;
// Whoever the box last named, if they're in this room and still one of the people it could mean. While you stand there it doesn't
// move on to somebody else because they've come nearer: only once you've talked, or they've gone, dropped off or turned suspicious.
const kept = (G, ids) => G.S.me.room && G.S.npc[G.named]?.room === G.S.me.room && ids.includes(G.named) ? G.named : null;
// Passengers don't talk to a uniform.
const civvies = G => pax(G.S) ? null : wear(G, o => o === 'casual' && !(G.S.wanted?.out === o && level(G.S) >= 2 && !G.S.me.hat), 'Passengers don’t chat to a uniform.') || at(G, 'laundry', 'rack', { arg: 'casual', why: 'Passengers don’t chat to a uniform.' });
// A friend is made by talking about what they like. While you're looking for Birdie, what somebody does is worth as much to you.
const finding = S => ['letter', 'ring'].includes(S.goal.id) && !goalDone(S) && !tooLate(S), seeking = S => S.goal.id === 'letter' && finding(S);
// When somebody gets to a room they're due in. They set out when their timetable says, and it can be a long way.
const arrives = (n, s) => { const a = ROOMS[planned(n, s.t - 1).room], b = ROOMS[s.room], from = a && { x: a.cx, d: a.d }; return s.t + (a ? mins(from, route(from, b, { x: b.cx }, -1), 50) : 10); };
// Who you'd find in a room when you got there, going by their timetables: a deck that's about to empty is no good to you, and with
// the lights out nobody will talk to you anywhere. Looking for somebody on the last morning, it counts whoever's on their way too.
function due(G, room) {
  const S = G.S, t = S.t + walk(G, room) + 2, late = today(S).last && finding(S);
  return S.dark > t ? [] : Object.keys(S.npc).filter(id => { const n = S.npc[id], s = planned(n, S.t); return s.room === room && planned(n, t).room === room && unmet(G, id) && !chatted(G, id) && (n.room === room || late && arrives(n, s) < t); });
}
// Anybody in here you could go up to and don't know much about.
const strangers = G => G.S.me.room ? inside(G, G.S.me.room).filter(id => unmet(G, id) && !chatted(G, id) && canTalk(G, id)) : [];
function meet(G, why) {
  const S = G.S, me = S.me; if (!pax(S)) return civvies(G);
  // Whoever's nearest, and somebody who's about to leave only if there's nobody else.
  const near = strangers(G), going = id => planned(S.npc[id], S.t + 10).room !== me.room, here = kept(G, near) || near.sort((a, b) => going(a) - going(b) || Math.abs(S.npc[a].x - me.x) - Math.abs(S.npc[b].x - me.x))[0];
  if (here) return { who: here, do: `Tap ${whom(G, here)} and talk. Ask “Where’s home?”${seeking(S) ? ' and “What do you do?”' : ', then “Talk about…” until you find what they like.'}`, why };
  const there = Object.fromEntries(CHAT.map(r => [r, due(G, r)])), r = CHAT.filter(r => r !== me.room && !wary(G, r) && !(r === 'theatre' && hour(S) >= 20.5 && hour(S) < 22)).sort((a, b) => there[b].length - there[a].length || walk(G, a) - walk(G, b))[0];
  if (!r) return null;      // somebody in every one of them is suspicious of you
  const now = there[r].filter(id => S.npc[id].room === r), k = (now.length ? now : there[r]).filter(id => !met(S.npc[id])).length;
  return there[r].length ? { room: r, some: 1, do: `Go to ${the(r)}. There${now.length ? k > 1 ? ' are' : '’s' : '’ll be'} ${k > 1 ? `${k} people` : 'somebody'} there you ${k ? 'haven’t met' : 'don’t know much about'}${now.length ? '' : ' by the time you arrive'}.`, why } : null;
}
// With nobody about, where there'll next be a few people you could ask, and when: the first room their timetables put three of them in.
function gathers(G) {
  const S = G.S, all = Object.keys(S.npc).filter(id => unasked(G, id)).map(id => S.npc[id]), end = Math.min(S.t + 300, Math.floor(S.t / DAY) * DAY + 1320);
  return CHAT.filter(r => r !== 'theatre').map(room => ({ room, t: all.flatMap(n => { const s = n.plan.find(s => s.t > S.t && s.room === room && isUp(s)); return s ? arrives(n, s) : []; }).sort((a, b) => a - b)[2] })).filter(x => x.t < end).sort((a, b) => a.t - b.t)[0];
}
// Passengers who'd walk you off, and whether it's still worth making more of them.
const pals = G => Object.keys(G.S.npc).filter(id => { const n = G.S.npc[id], p = G.P[id]; return !p.crew && !p.kid && (n.ally || n.warm >= FRIEND); }).length;
const company = G => G.S.stats.met < 12 && pals(G) < 3;
// Why bother with them. You're told what a friend does for you until you've talked to somebody, and after that how you stand.
function because(G) {
  const S = G.S, k = pals(G), w = aimed(G)?.id; if (w === 'borrowed') return 'Make a friend and tell them the truth, and they’ll lend you their key card.';
  if (w && w !== 'family') return 'Friends bring you food, lend you a sofa and vouch for you.'; if (today(S).last) return arm(S);
  if (w) return 'A friend can walk you off the ship, and one who knows the truth nearly always gets you past the bosun.';
  if (!S.stats.met) return 'Friends bring you food, lend you a sofa and vouch for you.';
  return k ? `You have ${k > 1 ? 'two friends' : 'a friend'} to walk you off.` : S.id || has(S, 'card') ? 'One friend is enough to walk you off if the card fails.' : 'You’ve no way past the bosun yet. A friend can walk you off.';
}
// What a friend's for on the last morning.
const arm = S => `A friend can walk you down the gangway. It ${hour(S) < OFF.gangway[0] ? 'opens at 8:30' : 'closes at 16:00'}.`;
// Something you know they like, and haven't talked to them about today. More: they like you, and there's something else they
// like that you haven't found.
const likes = (G, id) => { const n = G.S.npc[id]; return G.P[id].t.find((t, i) => n.know['t' + i] && !n.used.includes(t)); };
const more = (G, id) => { const n = G.S.npc[id]; return n.warm >= 30 && n.warm < FRIEND && G.P[id].t.some((t, i) => !n.know['t' + i] && !n.used.includes(t)); };
// How far off a friend they are, counting only what's certain: the least that talking about something they like can do.
function nearly(G, id, topic) {
  const n = G.S.npc[id], p = G.P[id], k = Math.ceil((FRIEND - n.warm) / pleased(p, true)), she = p.p === 'she' ? 'she' : 'he'; if (k < 1 || k > 2 && today(G.S).last) return '';      // too late for that many
  return `${n.warm >= LIKES ? `${cap(whom(G, id))} likes you. ` : ''}${['One more talk', 'Two more talks', 'Three more talks', 'Four more talks', 'Five more talks'][k - 1] || 'A few more talks'} about ${k > 1 ? `things ${she} likes` : topic || `something ${she} likes`} and ${she}’s a friend.`;
}
// Somebody to go back to, in a room you can walk into: you know what they like, or they like you already.
function friend(G) {
  const S = G.S, me = S.me; if (!pax(S) || S.dark > S.t) return null;
  const all = Object.keys(S.npc).filter(id => { const n = S.npc[id], p = G.P[id]; return !p.crew && !p.kid && !n.ally && !n.mode && n.sus < 40 && up(G, id) && CHAT.includes(n.room) && !chatted(G, id) && (likes(G, id) || more(G, id)) && (n.room === me.room ? canTalk(G, id) : !wary(G, n.room) && planned(n, S.t + walk(G, n.room) + 2).room === n.room); }), id = kept(G, all) || all.sort((a, b) => (S.npc[b].room === me.room) - (S.npc[a].room === me.room) || S.npc[b].warm - S.npc[a].warm || walk(G, S.npc[a].room) - walk(G, S.npc[b].room))[0];
  if (!id) return null;
  const n = S.npc[id], here = n.room === me.room, tell = n.warm >= OPENS.truth.at, t = likes(G, id), topic = t && low(TOPICS[t]), last = today(S).last, lend = aimed(G)?.id === 'borrowed';
  return { who: id, room: here ? undefined : n.room, do: `${here ? 'Tap' : `Go to ${the(n.room)}, tap`} ${whom(G, id)} and ${topic ? `press “Talk about ${topic}”` : `talk. Try “Talk about…” until you find what else ${G.P[id].p === 'she' ? 'she' : 'he'} likes`}.`,
    why: tell ? last && !lend ? `They like you enough to be told the truth. ${arm(S)}` : `They like you enough to be told the truth, and somebody who knows will ${{ family: 'walk you off on the last day', borrowed: 'lend you their key card' }[aimed(G)?.id || 'family'] || 'cover for you'}.` : [nearly(G, id, topic), last && (lend ? 'A friend who knows the truth will lend you their key card.' : arm(S))].filter(Boolean).join(' ') || because(G) };
}

// ---------- what you came for ----------
// Whoever fits the clues, going only by what's written in the Notebook.
export function fits(G) {
  const S = G.S, g = S.goal; if (!g.clues) return [];
  const w = G.P[g.who], topic = g.id === 'letter' ? Object.keys(TOPIC_CLUE).find(t => TOPIC_CLUE[t] === g.clues[0]) : w.t[0], doors = g.id === 'ring' ? onReceipt(G) : [];
  return Object.keys(S.npc).filter(id => {
    const p = G.P[id], k = S.npc[id].know; if (p.crew || p.kid || S.npc[id].wrong || doors.length && S.cabins[p.cabin].searched) return false;
    const says = [k.home ? p.home === w.home : null, k.t0 && p.t[0] === topic || k.t1 && p.t[1] === topic ? true : k.t0 && k.t1 ? false : null, g.id === 'letter' ? k.job ? p.jc === w.jc : null : k.cabin ? doors.includes(p.cabin) : null];
    return !says.includes(false) && says.filter(Boolean).length >= 2;
  });
}
// On the last day, gone ashore for good.
const leftFor = (S, id) => !!today(S).last && S.npc[id].room === 'ashore';
// Cabins with the part of the number that's on the receipt, empty, and not gone through yet, today or any other day, or left for good.
export const cabins = G => onReceipt(G).filter(n => !G.S.cabins[n].searched && G.S.used['ransack' + n] === undefined && !(G.S.cabins[n].party || []).some(id => leftFor(G.S, id))).map(cabinId).filter(r => offer(G, r, 'ransack') && empty(G, r, 12));
// The pass key, from the locker, while the stewards are off.
const passkey = (G, why) => has(G.S, 'passkey') || !roomy(G.S) || !empty(G, 'linen3') ? null : at(G, 'linen3', 'passkey', { why });
// Each photograph: a step if the room's clear and you could be there and done before anyone comes, or when that will be.
function shots(G) {
  const S = G.S, me = S.me, g = S.goal, h = hour(S), out = [], shoot = (room, why) => at(G, room, 'shoot', { why }), later = (t, why, u) => out.push({ later: t, why, u });
  const until = (room, night) => { const n = nextIn(G, room); return Number.isFinite(n) ? at5(n) : night; };
  if (!g.shots.control) {
    const s = (h < 5.5 || h > 11) && empty(G, 'control', 8) && shoot('control', `Nobody’s in there to stop you until ${until('control', '6:00')}.`);
    if (s) out.push(s); else { const t = opens(G, 'control'); if (t) later(t + 5, `The Control Room empties at about ${at5(t + 5)}, and there’s a page in it for you.`, ahead(G, five(t + 5), 'the Control Room’s empty', 'The Control Room should be empty.')); }
  }
  if (!g.shots.bridge) {
    // Old Pell shuts his eyes: be there after he's begun and gone before he's done.
    const doze = S.npc.pell.plan.find(s => s.what === 'doze'), end = doze && S.npc.pell.plan.find(s => s.t > doze.t)?.t, t = S.t + walk(G, 'bridge'), others = doze && Object.keys(S.npc).some(id => id !== 'pell' && isUp(planned(S.npc[id], t)) && planned(S.npc[id], t).room === 'bridge');
    const s = doze && t > doze.t + 1 && t < end - 8 && !others && shoot('bridge', 'Old Pell has the watch, and he shuts his eyes from just after five until six. Awake, he’d stop you.');
    if (s) out.push(s); else if (!lastNight(S) || h < 24) later(h < 6 && h >= 4 && doze && S.t < doze.t ? doze.t : (Math.floor((S.t - 300) / DAY) + 1) * DAY + 305, 'There’s always somebody on the Bridge. Old Pell has it before dawn, and shuts his eyes from just after five until six.', forBridge(G));
  }
  if (!g.shots.capt) {
    if (has(S, 'keys')) { const s = empty(G, 'capt', 8) && shoot('capt', 'The captain’s out, and you have the key.'); if (s) out.push(s); else { const t = opens(G, 'capt'); if (t) later(t, `The captain should be out of her cabin from about ${at5(t)}, and you have the key.`, ahead(G, five(t), 'the captain’s out', 'The captain should be out of her cabin.')); } } else {
      // With anybody else in the Spa it's worse than even, so be there when nobody is, or stay till they've gone. On the last
      // night there's no other time for it: wait in there, and before he comes out, try it whoever's looking.
      const v = S.npc.vane, w = walk(G, 'spa'), inThere = v.room === 'spa' && planned(v, S.t + w + 5).room === 'spa' && roomy(S), busy = t => Object.keys(S.npc).some(id => id !== 'vane' && isUp(planned(S.npc[id], t)) && planned(S.npc[id], t).room === 'spa'), others = w < 3 ? upIn(G, 'spa').some(id => id !== 'vane') : busy(S.t + w) || busy(S.t + w + 5);
      const last = lastNight(S), s = inThere && (!others ? at(G, 'spa', 'sauna', { why: 'He’s in the sauna, and his key ring opens the Captain’s Cabin. Have a story ready: now and then he comes out early.' })
        : last && planned(v, S.t + w + 15).room !== 'spa' ? at(G, 'spa', 'sauna', { why: 'There’s somebody else in the Spa, so it’s worse than even. It’s also your last chance at his key ring, which opens the Captain’s Cabin.' })
        : me.room === 'spa' ? wait('Stay in the Spa until there’s nobody else here.', 'The Staff Captain’s in the sauna, and the key ring in his locker opens the Captain’s Cabin. With somebody watching, it’s worse than even.')
        : last && at(G, 'spa', null, { why: 'The Staff Captain’s in the sauna, and the key ring in his locker opens the Captain’s Cabin. There’s somebody else in there: wait until they’ve gone.' }));
      const t = Math.floor((S.t - 1035) / DAY + 1) * DAY + 1035; if (s) out.push({ ...s, last }); else later(t, 'The Captain’s Cabin needs an officer’s key ring. Staff Captain Vane leaves his in the Spa while he’s in the sauna, from about 17:15 to 18:00.', ahead(G, t, 'Vane’s in the sauna', 'Staff Captain Vane should be in the sauna.'));
    }
  }
  return out;
}
function goal(G) {
  const S = G.S, g = S.goal, h = hour(S), day = h >= 7 && h < 22.5;
  if (goalDone(S) || tooLate(S)) return null;
  if (g.id === 'log') return shots(G).find(s => !s.later) || null;
  const known = fits(G).filter(id => !leftFor(S, id)), soon = today(S).last && `${g.id === 'letter' ? 'Birdie goes ashore this morning, any time from half past eight.' : 'Whoever has the ring takes it ashore this morning, any time from half past eight.'}`;
  if (g.id === 'letter') {
    const sure = 'When you’re sure, talk to them and press “I think this is for you.”';
    return !day ? null : known.some(id => up(G, id) && CHAT.includes(S.npc[id].room)) ? civvies(G) || { tab: 'people', do: 'Somebody you know about fits the letter. In the Notebook, check People against Why.', why: soon ? `${soon} ${sure}` : `${sure} A wrong guess makes them suspicious.` } : meet(G, soon || 'One of them is Birdie. The letter gives you a home town, a job and something they love.');
  }
  const key = passkey(G, `It opens every cabin, and one of them has the ring in it. ${soon || ''}`.trim()); if (key) return key;
  if (known.length && has(S, 'passkey')) return { tab: 'people', do: 'Somebody in your Notebook fits what your grandmother remembered. When their cabin’s empty, go there and press “Search the cabin”.', why: known.some(id => S.npc[id].know.cabin) ? soon ? `${soon} Try while they’re at breakfast.` : 'The ring stays in the cabin, except on formal night, when it’s worn to dinner.' : soon ? `${soon} You don’t know which cabin yet. Most people are in theirs until breakfast.` : 'You don’t know which cabin yet. Ask, once they like you, or see where they go at about half past five, to change.' };
  const some = day ? meet(G, soon || 'One of them has the ring. You know a home town, a subject and a digit of the cabin.') : null; if (some || !day || !has(S, 'passkey')) return some;
  // Nobody left to ask just now. If a cabin that fits the receipt is standing empty, that's worth a look.
  return cabins(G).length ? { tab: 'why', do: 'Search a cabin that fits the receipt, while it’s empty. In the Notebook, Why has the part of the number you can read.', why: soon || 'Most people are out of theirs until about half past five, and again at dinner.' } : null;
}

// ---------- somebody else's name ----------
function papers(G) {
  const S = G.S, h = hour(S), N = S.noshow, f = S.flags;
  if (S.id || f.joined || f.wire || (f.burnt || 0) > 1 || S.used.desk > S.t || h < 7 || h >= 22) return null;
  if (!f.noshow) return empty(G, 'radio') ? at(G, 'radio', 'wire', { why: 'Somebody booked a cabin and never came. If they aren’t on their way, their name could get you a card and a bed.' }) : null;
  if (!f.wired) { const s = empty(G, 'radio') && at(G, 'radio', 'wire', { why: `${N.n} booked a cabin and never came. Make sure they aren’t on their way before you use their name.` }); if (s) return s; }
  if (!f.nohome) return at(G, 'medical', 'look', { then: 'There are files.', why: `The desk will ask where ${N.n} is from. Guess wrong and you’re reported.` });
  if (!f.wired) return null;
  const b = S.npc.bea, there = b.room === 'lobby' && b.what === 'desk' && planned(b, S.t + walk(G, 'lobby') + 3).what === 'desk';
  return there ? pax(S) ? at(G, 'lobby', 'desk', { then: `Say you’re ${N.n}, from ${N.home}.`, why: 'A card of your own gets you a cabin, your meals and the gangway.' }) : civvies(G) : null;
}
// ---------- joining in ----------
// Whatever the passengers have on, when there's nothing better to do than wait, and it would still tell you something.
function joins(G) {
  const S = G.S; if (!pax(S) || !(finding(S) || pals(G) < 3)) return null;
  const news = id => { const p = G.P[id], k = S.npc[id].know; return !p.crew && !p.kid && (!k.name || p.t.some((_, i) => !k['t' + i])); };
  const e = today(S).events.filter(e => upIn(G, e.room).some(news) && !wary(G, e.room) && offer(G, e.room, 'join')).sort((a, b) => walk(G, a.room) - walk(G, b.room))[0];
  return e ? at(G, e.room, 'join', { why: `${S.id ? '' : 'The passengers there won’t wonder about you while you’re at it. '}You’ll learn a name or two, and something they like.` }) : null;
}

// ---------- nothing to do but wait ----------
// Where you stand: what you still lack, or that you lack nothing.
function standing(G) {
  const S = G.S, g = S.goal, D = dayOf(S), off = S.days.findIndex((d, i) => i > D && (d.last || g.id !== 'passage' && d.port)) + 1;
  const todo = goalDone(S) || tooLate(S) ? '' : { letter: 'You’ve still to give Birdie the letter. ', ring: 'You’ve still to find the ring. ', log: 'You’ve still to get all three photographs. ' }[g.id];
  const w = aimed(G), shows = w && SHOW.includes(w.id) && w.have; if (w && !shows) return `${todo}${aiming(G, w)}`;
  if (!pastBosun(G)) return `${todo}You’ve no way past the bosun yet: a card or a friend.`;
  const out = paxOut(S) || S.me.out; if ((shows ? gate(G, { manned: true, out, kind: w.id }).p : bestGate(G)) < .6) return `${todo}What you have may not get you past the bosun.`;
  if (lastNight(S) && !todo) return `Tomorrow from 8:30, go down the gangway in the Lobby and press “${gate(G, { manned: true, out, kind: shows ? w.id : undefined }).t}”.`;
  return `${todo}${S.id && !(shows && w.id !== 'card') ? 'You have a card and a cabin.' : has(S, 'card') && !(shows && w.id === 'family') ? 'You have a card to show the bosun.' : 'You have a friend to walk you off.'}${todo || !off ? '' : ` All that’s left is staying unnoticed until day ${off}, when you can get off.`}`;
}
// The next meal, and when. One that's on now is no use to you until you're hungry, but if that's before it's over, that's when
// you'll be sent to it, whatever comes after.
function mealtime(G) {
  const S = G.S, h = hour(S), on = MEALS.find(m => m[0] === meal(h)), want = S.t + (S.me.food - 60) / HUNGER * 60, [name, t] = nextMeal(S);
  const due = Math.ceil(want / 5) * 5; if (on && want > S.t && due + 1 + walk(G, 'lido') * 1.2 < S.t + (on[2] - h) * 60 && !wary(G, 'lido') && table(G)) return [want, `about ${clock(due)}, when you’ll want ${on[0]}`, ahead(G, due, `you want ${on[0]}`, `You could eat. ${cap(on[0])} is on in the Lido Buffet.`)];
  return [t, `${name} at ${clock(t)}`, forMeal(G)];
}
// What's coming next: when, in a few words, and anything there is to say about it. by is when you'd have to be up for it, and u is
// what to wait for, if there's a time to put to it.
function next(G) {
  const S = G.S, h = hour(S), f = S.flags, [t, meals, food] = mealtime(G), out = [], w = aimed(G);
  if (today(S).last && h < OFF.gangway[0]) return { by: S.t, till: { porter: 'the bags start going ashore at 7:45', job: 'Mr. Santos is up' }[w?.id] || 'the gangway opens at 8:30', why: standing(G), u: w?.id === 'porter' ? forBags(G) : w?.id === 'job' ? undefined : forGangway(G) };
  if (S.goal.id === 'log' && !S.goal.done) out.push(...shots(G).filter(s => s.later));
  if (w?.id === 'porter' && !w.have) { const t = opens(G, 'laundry'); if (t) out.push({ later: t, why: `The Laundry empties at about ${at5(t)}, and there’s a steward’s jacket in it. You need one to carry the bags.`, u: ahead(G, five(t), 'the Laundry’s empty', 'The Laundry should be empty.') }); }
  if (w?.id === 'trunk' && lastNight(S) && h > 12 && h < 21 && goalDone(S)) out.push({ later: dayOf(S) * DAY + 1260, why: aiming(G, w), u: ahead(G, dayOf(S) * DAY + 1260, '', INTRUNK) });
  if (!S.id && (!w || w.id === 'card') && f.nohome && f.wired && !f.wire && !f.joined && (f.burnt || 0) < 2 && !(S.used.desk > S.t) && h < 18.2 && !today(S).last) { const t = Math.floor(S.t / DAY) * DAY + (h < 13 ? 785 : 1095); out.push({ later: t, why: `Bea has the front desk from about ${clock(t)}. Tell her you’re ${S.noshow.n} and you’ve lost your card.`, u: ahead(G, t, 'Bea’s on the desk', 'Bea should be on the front desk.') }); }
  const own = out.sort((a, b) => a.later - b.later)[0], first = own && own.later < t, asks = !today(S).last && (finding(S) || company(G)), some = asks && gathers(G);
  if (S.dark > S.t && asks) return { by: own?.later, till: 'the lights come back on', why: 'It’s too dark to talk to anybody.' };
  if (some && some.t < (first ? own.later : t)) { const u = ahead(G, five(some.t), 'people turn up', `There should be people ${inThe(some.room)}.`); return { by: own?.later, till: `about ${at5(some.t)}, when there’ll be people ${inThe(some.room)}`, why: `${u ? `They’ll be ${inThe(some.room)}. ` : ''}${standing(G)}`, u }; }
  return { by: own?.later, till: first ? `about ${at5(own.later)}` : meals, why: own?.why || standing(G), u: first ? own.u : food };
}
// Waiting, somewhere it does you no harm: not where only the crew go, and with no card, not where there's anybody to see you.
function idle(G, till, why, by = Infinity, u) {
  const S = G.S, me = S.me, set = `You’re set until ${till}.`, home = !!S.sofa && ROOMS[me.room]?.num === S.sofa.cabin, hides = !S.id && pax(S), find = finding(S), mid = find ? 'casino' : ''; let s;
  // An early night, but not while there's somebody still to find: they'll be up and about, and you'd miss them. For the same
  // reason you wait near the Casino, in the middle of everything.
  if (!find && me.rest < 45 && me.food >= 45 && !(by < wakesAt(G)) && !(S.table === dayOf(S) && hour(S) < 20.2) && (s = bed(G, `Sleep is getting low, and there’s nothing else you need to do${S.goal.id === 'log' && !goalDone(S) ? ' just now' : ''}.`, 1))) return s;
  if (me.hidden) return wait('Stay hidden.', `${u ? 'You’re set until then.' : set} ${why}`, u);
  if (me.room && outOfPlace(S)) {
    const o = { by: mid, why: reason({ k: pax(S) ? 'zone' : 'misfit', at: me.room, out: me.out }) }; s = hides && hideSpot(G, o) || at(G, quiet(G), null, o); if (s) return s.room === me.room ? s : { ...s, do: `Leave ${the(me.room)}. ${s.do}` };
  }
  if (hides && !home && (watchers(G).length || ROOMS[me.room]?.hide) && (s = hideSpot(G, { by: mid, why: `${set} The more people see you about with no card, the more it adds to the purser’s count tonight.` }))) return { ...s, stop: 'somebody can see you' };
  return wait(u ? 'You’re set.' : set, why, u);
}

// ---------- the way off you've chosen ----------
// What you're going for, if you've pressed “Go for this” in the Notebook and there's still time for it. When there isn't, the
// box goes back to whatever's best, and says so (see lapsed()). It does the same for a trunk when it's come down to a coin toss.
// The first three are something to show the bosun.
const SHOW = ['card', 'family', 'borrowed'], TOO_LATE = { card: 11.4, family: 11.4, borrowed: 11.4, trunk: 6, porter: 8.9, lunch: LUNCH, job: 14 };
export function aimed(G) {
  const S = G.S, w = S.aim && waysOff(G).find(w => w.id === S.aim), last = today(S).last; if (!w || w.gone) return null;
  if (last && hour(S) >= TOO_LATE[w.id] && !(SHOW.includes(w.id) && w.have) && !(w.id === 'lunch' && gate(G).open)) return null;
  if (w.id === 'trunk' && packing(S) && trunkOdds(S) < .7) return null;
  return w.id === 'card' && !w.have && (S.flags.wire || last && S.used.desk > S.t) ? null : w;
}
// Where you stand with it: what you still need, or where to be, and when.
function aiming(G, w) {
  const S = G.S, D = S.days.length, day = today(S).last ? 'today' : lastNight(S) ? 'tomorrow' : `on day ${D}`, eve = lastNight(S) ? 'tonight' : `on day ${D - 1}`;
  return {
    card: 'You’ve still to get a card of your own.', family: 'You’ve still to make a friend who’ll walk you off.', borrowed: 'You’ve still to borrow a card, from somebody you’ve told the truth.',
    trunk: `You’re going with the luggage. Climb into a trunk in the Baggage Hold ${eve}, from 21:00.`, lunch: `You’re going while the bosun’s at lunch, at 11:40 ${day}. Nobody covers the gangway.`, job: `You’re signing on. Find Mr. Santos ${day} and ask about the job.`,
    porter: w.have ? `You’re carrying the bags. Be in the Baggage Hold ${day}, between 7:45 and 9:00.` : 'You’ve still to get a steward’s jacket or a boiler suit from the Laundry, to carry the bags in.',
  }[w.id];
}
// The next step towards it, or nothing if there's nothing you can do about it at the moment.
function toward(G, w) {
  const S = G.S, me = S.me; let s;
  if (w.id === 'card') return !w.have && (s = papers(G)) ? { id: 'papers', ...s } : null;
  if (w.id === 'porter') {
    if (w.have || !empty(G, 'laundry')) return null;
    if (full(S)) return { id: 'kit', ...(eatBag(G, 'You need room in your bag for a steward’s jacket.') || { do: 'Press the × beside something in your bag, to leave it behind.', why: 'You need room for a steward’s jacket or a boiler suit.' }) };
    s = at(G, 'laundry', 'rack', { arg: S.wanted?.out === 'steward' ? 'boiler' : 'steward', why: 'You need it to carry the bags ashore on the last morning. The Laundry’s empty at the moment.' }); return s && { id: 'kit', ...s, stop: 'the Laundry’s empty' };
  }
  if (!['family', 'borrowed'].includes(w.id) || w.id === 'borrowed' && w.have) return null;
  const all = Object.keys(S.npc).filter(id => !G.P[id].crew && !G.P[id].kid), know = all.filter(id => S.npc[id].ally); if (know.length && w.id === 'family') return null;
  // Somebody who knows, to ask for their card, or somebody who likes you enough to be told.
  const ok = id => { const n = S.npc[id]; return up(G, id) && !n.mode && CHAT.includes(n.room) && (n.room === me.room ? canTalk(G, id) : !(S.dark > S.t) && planned(n, S.t + walk(G, n.room) + 2).room === n.room); }, near = ids => { const l = ids.filter(ok); return kept(G, l) || l.sort((a, b) => walk(G, S.npc[a].room) - walk(G, S.npc[b].room))[0]; };
  const to = (id, press, why) => ({ id: 'friend', who: id, room: S.npc[id].room === me.room ? undefined : S.npc[id].room, do: `${S.npc[id].room === me.room ? 'Tap' : `Go to ${the(S.npc[id].room)}, tap`} ${whom(G, id)} and press “${press}”.`, why });
  if (know.length) { const id = near(know); return !id ? null : pax(S) ? { ...to(id, 'Could I borrow your key card?', 'They know the truth, and they’ll say they’ve lost it.'), quick: 1 } : { id: 'friend', ...civvies(G) }; }
  if (hour(S) <= 7 || hour(S) >= 22.3) return null;
  const tell = pax(S) && near(all.filter(id => S.npc[id].warm >= OPENS.truth.at && S.npc[id].sus < 40 && truthOdds(G.P[id]) >= .7));
  if (tell) return to(tell, 'Tell them the truth', `They like you enough to be told, and somebody who knows will ${w.id === 'family' ? `walk you off${today(S).last ? '' : ' on the last day'}` : 'lend you their key card'}.`);
  return !kept(G, strangers(G)) && (s = friend(G)) ? { id: 'friend', ...s } : (s = meet(G, because(G))) ? { id: 'meet', ...s } : null;
}
// Taking it, on the last day.
function ashore(G, w) {
  const S = G.S, h = hour(S), lunch = w.id === 'lunch';
  if (w.id === 'job') return signOn(G);
  if (w.id === 'porter') return porters(G);
  if (w.id === 'trunk' || !w.have || h < OFF.gangway[0] - walk(G, 'lobby') / 60) return null;
  const o = onArrival(G, lunch ? undefined : w.id); if (!o.open && !lunch && !pax(S)) return toShow(G);
  return o.open || !lunch && (o.p >= .5 || h >= LUNCH) ? down(G, o) : { slack: 1, ...waitHidden(G, lunch ? NOBODY : nothing(G)) };
}
// It was no good after all, or it's too late for it: for an hour and a half the box says so, before what to do instead. The front
// desk and Mr. Santos are there till she sails, so with those it's only that it's no good counting on them. And if whatever's
// best is Mr. Santos after all, because you've run into him, there's nothing to say.
function lapsed(G, s) {
  const S = G.S, aim = S.aim; if (!aim || aimed(G)) { G.lapsed = null; return s; }
  G.lapsed ||= { t: S.t }; if (S.t > G.lapsed.t + 90 || S.t < G.lapsed.t || s.hot || s.id === 'still' || !CHOSEN[aim] || aim === 'job' && s.act === 'signon') return s;
  const best = 'so it’s back to whatever’s best.', row = waysOff(G).find(w => w.id === aim), could = row && !row.gone && (aim === 'job' || ['card', 'borrowed'].includes(aim) && !(S.used.desk > S.t) && !(aim === 'card' && S.flags.wire));
  return { ...s, why: `${aim === 'borrowed' && S.id ? 'You’ve a card of your own now, so there’s no need to borrow one.' : aim === 'trunk' && packing(S) ? `They’re looking for you now, and a trunk would be an even chance, ${best}` : could ? `You’re running out of time for ${low(CHOSEN[aim])}, ${best}` : `${CHOSEN[aim]} won’t work now, ${best}`} ${s.why}`.trim() };
}
const CHOSEN = { card: 'A card of your own', family: 'A friend’s arm', borrowed: 'A borrowed card', trunk: 'Going with the luggage', porter: 'Carrying the bags', lunch: 'The bosun’s lunch', job: 'Signing on' };

// ---------- which of them it is ----------
function plan(G) {
  const S = G.S, me = S.me, h = hour(S), day = today(S), lv = level(S), of = m => Object.keys(S.npc).find(id => S.npc[id].mode === m), step = (id, s, hot) => s && s.do ? { id, ...s, ...(hot ? { hot } : {}) } : null;
  let s;
  // Danger, nearest first.
  if (S.chase) {
    const why = `${cap(whom(G, S.chase))} is after you, and catches you by touching you.`; if (me.hidden) return step('chase', { do: 'Stay where you are.', why: `${cap(whom(G, S.chase))} hasn’t seen where you went.`, wait: 1 }, 1);
    s = hideSpot(G, { why }) || at(G, quiet(G), null, { then: 'Keep moving.', why }); if (s) return step('chase', s, 1);
  }
  if (S.muster && S.t >= S.muster.from) {
    const to = clock(S.muster.to), why = `They’re searching the ship. It ends at ${to}.`;
    if (S.id && pax(S)) return step('search', me.room === 'prom' ? wait('Stay on deck with everybody else.', 'You have a card and a cabin, so you count.') : at(G, 'prom', null, { then: 'Stand with everybody else.', why: 'You have a card and a cabin, so you count.' }), 1);
    return step('search', me.hidden ? wait('Stay hidden.', why) : hideSpot(G, { why }) || wait('Keep away from anyone going through a room.', why), 1);
  }
  const rep = of('report'), n = rep && S.npc[rep];
  if (rep && !(n.talkedDown > 1) && ROOMS[n.dest]) {
    const near = canTalk(G, rep), she = G.P[rep].p === 'she', he = she ? 'she' : 'he', him = she ? 'her' : 'him', theirs = lengthOf(n, n.wp.filter(w => typeof w[1] === 'number')) / (n.v * .82);
    if (near || walk(G, n.dest) < theirs + 2) return step('report', { who: rep, room: n.dest, do: near ? `Tap ${whom(G, rep)} and talk, before ${he} reaches ${the(n.dest)}.` : `Catch ${whom(G, rep)} before ${he} reaches ${the(n.dest)}. Tap ${him} and talk.`, why: `If ${he} gets there, it goes in the purser’s ledger, and the crew get your description.` }, 1);
  }
  const co = of('approach');
  if (co) {
    if (me.hidden) return step('coming', { wait: 1, do: 'Stay hidden.', why: `${cap(whom(G, co))} is looking for you, and gives up after twenty minutes without seeing you.` }, 1);
    // Worth slipping away from once, if they're not on top of you. After that they've earned an answer.
    const n = S.npc[co], who = cap(whom(G, co)), told = typeof n.told === 'number' ? n.told : S.told, say = !pax(S) ? 'have a story ready' : S.id ? 'show them your key card' : told ? `say cabin ${told} again` : 'have a cabin number ready';
    if (G.dodge?.id !== co || S.t > G.dodge.t + 90 || S.t < G.dodge.t) G.dodge = { id: co, t: S.t };
    const far = Math.abs(n.x - me.x) + Math.abs(n.d - me.d) * 260 > 240 && n.room !== me.room, away = !(S.id && pax(S)) && S.t < G.dodge.t + 25 && (far || G.hint?.s.id === 'coming' && G.hint.s.act === 'hide' && me.goal === G.hint.s.room) && hideSpot(G, { why: `${who} is coming to ask who you are. ${reason(n.odd)} Or stay, and ${say}.` });
    return step('coming', away || { wait: 1, do: `Stay put, and ${say}.`, why: `${who} is coming to ask who you are. ${reason(n.odd)}` }, 1);
  }
  if (S.muster && S.t >= S.muster.from - 40 && !(S.id && pax(S))) {
    const from = clock(S.muster.from), why = `At ${from} everyone’s counted on deck, and then they search the ship.`; s = me.hidden ? wait('Stay hidden.', why) : hideSpot(G, { then: `Be there by ${from}.`, why }); if (s) return step('muster', s, 1);
  }
  // Getting off.
  const w = aimed(G), g = goal(G), t = !w ? trunk(G) : w.id === 'trunk' ? trunk(G, 1) : null;
  if (t && !t.early) return step('trunk', t);
  const away = leave(G);
  if (day.last && !(g && h < 11.4)) { s = w ? ashore(G, w) : gangway(G); if (s && !(s.slack && (me.food < 25 || me.neat < 40 || g || away))) return step('off', s); }
  if (!day.last && docked(S) && goalDone(S) && S.goal.id !== 'passage') { const e = !w ? onArrival(G) : SHOW.includes(w.id) && w.have ? onArrival(G, w.id) : { p: 0 }; s = e.p >= .7 && at(G, 'lobby', 'gangway', { then: `Then “${e.t.replace(/^“|\.?”$/g, '')}”.`, why: 'You have what you came for. You can get off here.' }); if (s) return step('early', { ...s, gate: e.p }); }
  // The room turning on you. If you're about to collapse, and there's food in front of you, you take some with you.
  if (away) { const eat = me.food < 25 && !away.shut && (roomy(S) && at(G, me.room, 'pocket', { why: 'Then eat it where nobody can see you.' }) || starving(G)); return eat && eat.act && (!eat.room || eat.room === me.room) ? step('food', eat, 1) : (G.left = { room: me.room, t: S.t }, step('stared', away, 1)); }
  if (me.room && !watchers(G).length && (s = dress(G))) return step('formal', s);
  // Staying on your feet. On the last morning the horn gets you up at 7:45. Lie down after that, and a long sleep would run past the gangway.
  const late = day.last || lastNight(S) && h > 21, oversleeps = () => late && wakesAt(G) > (S.days.length - 1) * DAY + 690;
  // The porters are at it from quarter to eight, so with them in mind it's an early night, and not a long lie in.
  const bags = w?.id === 'porter' && w.have && (lastNight(S) && h >= 21 || lastNight(S) && h < 4 || day.last && h < 7.5) ? 'The bags go ashore from 7:45. Be up by 7:30.' : '';
  if (me.food < 25) return step('food', starving(G), 1);
  if (me.rest < 25 && !oversleeps() && (s = bed(G, `${falls(S, 'Sleep')} ${bags}`.trim()))) return step('sleep', s, 1);
  // On a first voyage the first trunk waits for you. After that, or on any other, the first hour goes by the clock.
  if (S.tour && !S.flags.trunk && S.t < 1320 && !barred(G, 'bag') && (s = at(G, 'bag', 'trunk', { why: 'There’s a clean shirt in the first one.' }))) return step('first', s);
  // The first hour.
  if (S.t < 1020) {
    const k = S.flags.trunk || 0; s = k < 4 && S.t < 1012 && !barred(G, 'bag') && at(G, 'bag', 'trunk', { why: k ? 'Some of these belong to people who’ll want their things back, and one was never collected.' : 'There’s a clean shirt in the first one. Look like someone with a ticket.' });
    const u = ahead(G, 1020, 'the drill'); return step('first', s || { ...wait('', 'There’s a lifeboat drill. Every passenger will be out on deck until 17:45.', u), ...(u ? {} : { do: 'Press “Wait an hour”, and go at 17:00.' }) });
  }
  if (S.t + walk(G, 'linen3') < 1064 && !S.flags.passkey && empty(G, 'linen3') && (s = at(G, 'linen3', 'passkey', { why: 'Every passenger is out on deck until 17:45, so hardly anybody’s about. It opens every cabin.' }))) return step('drill', s);
  if (S.wanted?.out === me.out && lv >= 2 && !me.hat) {
    const why = `The crew are looking for someone in ${OUTFITS[me.out].a} ${lookingUntil(S)}.`, warm = h >= 17 || h < 6, passes = o => o !== me.out && (o === 'casual' || o === 'formal' && warm);
    s = wear(G, passes, why) || h > 8.2 && h < 23 && at(G, 'shop', 'hat', { why }) || wear(G, o => o !== me.out && OUTFITS[o].k === 'crew' && o !== 'officer', why); if (s) return step('wanted', s);
  }
  if (S.table === dayOf(S) && offer(G, 'dining', 'dinner') && (s = dress(G) || at(G, 'dining', 'dinner', { then: 'Before 20:15.', why: 'You’re invited, and it’s the best meal aboard.' }))) return step('dinner', s);
  // Night. Photographs are worth staying up for, and one of them is worth getting up for.
  if (w && t && (h >= 21 || h < 6)) return step('trunk', t);
  const bridge = S.goal.id === 'log' && !S.goal.shots.bridge && !(day.last && h > 5.8), dark = h >= 22.5 || h < 6.5, soon = bridge && h >= 3.5 && h < 5.9;
  if (S.goal.id === 'log' && g && (dark || h >= 20) && me.rest >= 28) return step('goal', g);
  if (dark || bridge && h >= 20.5 || bags && h >= 21) {
    const rest = bridge && (h > 12 || h < 4.75) ? 'Old Pell shuts his eyes on the Bridge just after five. Be up by 4:45.' : bags, night = s => step('night', rest && s.why.includes(rest) ? { ...s, till: S.t + ((rest === bags ? 31.5 : 28.75) - h) % 24 * 60 } : s);      // and at 4:45 it stops saying so, even if you're still on the way there
    if (me.rest < 80 && !soon && !oversleeps() && (s = bed(G, rest))) return night(s);
    const home = me.room && (S.id && ROOMS[me.room].num === S.id.cabin || S.sofa && ROOMS[me.room].num === S.sofa.cabin), nods = bridge && h >= 4.75 && S.t % DAY < BRIDGE_CALL + 20, why = nods ? callFor(BRIDGE_CALL) : bridge && rest || (bags ? aiming(G, w) : day.last || lastNight(S) && h < 4 ? 'The gangway opens at 8:30, in the Lobby.' : 'Hardly anybody’s up before breakfast, at 7:00. You’d stand out.');
    const u = soonest([bridge && forBridge(G), bags ? forBags(G) : /gangway/.test(why) ? forGangway(G) : forMeal(G)]);
    if (dark) return night(me.hidden || home ? wait(home ? 'Stay in the cabin.' : 'Stay hidden.', why, u) : hideSpot(G, { why }) || wait('Keep out of the way.', why, u));
  }
  // Once you've collapsed, whatever ran out comes before a wash until there's enough of it, and it says why.
  if (S.flags.fell && me[S.flags.fell] <= 60) {
    const food = S.flags.fell === 'food', why = `You collapsed because ${food ? 'Food' : 'Sleep'} ran out. If it happens again they’ll hand you over.`; s = food ? !wary(G, 'lido') && table(G, why) || eatBag(G, why) : !oversleeps() && bed(G, why);
    if (s) return step(food ? 'eat' : 'sleep', { ...s, fell: 1, ...(s.why === why ? {} : { why: `${why} ${s.why}` }) });
  }
  if (me.neat < 45 && (s = wash(G))) return step('neat', s);
  if (me.food < 60 && !wary(G, 'lido') && (s = table(G, 'One full meal lasts you most of a day.'))) return step('eat', s);
  if (me.food < 45 && (s = eatBag(G, meal(h) ? 'It’s quicker than going back to the Lido Buffet.' : 'There’s nothing on in the Lido Buffet at the moment.'))) return step('eat', s);
  if (pax(S) && day.formal && h > 17.6 && h < 22.3 && me.out !== 'formal' && !g?.last) { const why = 'It’s formal night. In day clothes you stand out.'; s = dress(G) || roomy(S) && !me.bag.some(b => b.o === 'formal') && empty(G, 'wardrobe') && at(G, 'wardrobe', 'costume', { arg: 'formal', then: 'Then wear them.', why }); if (s) return step('formal', s); }
  if (me.out === 'formal' && (s = dress(G))) return step('formal', s);
  // Towards the way off you've chosen. A few minutes' work comes before what you came for, when it can be done. Making a friend
  // comes before looking for somebody, which is the same conversation, but not before somebody you've found, or a photograph.
  if (w && !(g && day.last) && (s = toward(G, w)) && (!g || S.goal.id !== 'log' && (s.act || s.quick || g.who || g.some))) return step(s.id, s);
  if (g) return step('goal', g);
  if (!w && !day.last && (s = papers(G))) return step('papers', s);
  if (t) return step('trunk', t);
  if (h > 7 && h < 22.3 && !(day.last && (w || bestGate(G) >= .6))) {      // on the last morning, not if you've something to show the bosun
    // Back to somebody who likes you before anybody new, but not while you're standing beside somebody it's just sent you to.
    if (pals(G) < 2 && !(company(G) && kept(G, strangers(G))) && (s = friend(G))) return step('friend', s);
    if (company(G) && (s = meet(G, because(G)))) return step('meet', s);
  }
  if (day.last && h >= 7) return step('off', w && !(h < OFF.gangway[0] && SHOW.includes(w.id) && w.have) ? waitHidden(G, aiming(G, w)) : !w && ownGate(G).p < .6 ? waitHidden(G, nothing(G)) : me.room === 'lobby' ? wait('', forGangway(G) ? 'She sails at 16:00, and you want to be off her by then.' : 'The gangway opens at 8:30.', forGangway(G)) : at(G, 'lobby', null, { then: 'The gangway opens at 8:30.', why: 'She sails at 16:00, and you want to be off her by then.' }));
  if (s = joins(G)) return step('join', s);
  const then = next(G); return step('idle', idle(G, then.till, then.why, then.by, then.u));
}

// Out of sight behind a passage passengers aren't allowed in, with somebody from the crew walking along it: whatever's next can
// wait till they've gone, unless it's something that won't, or a meal that's nearly over.
const PROMPT = ['gangway', 'porter', 'signon', 'intrunk', 'trunk', 'passkey', 'shoot', 'sauna', 'desk', 'dinner'];
function outside(G, s) {
  const S = G.S, me = S.me, m = ['buffet', 'pocket'].includes(s.act) && MEALS.find(([, a, b]) => hour(S) < b); if (!me.hidden || s.hot || s.wait || !s.room || s.room === me.room || PROMPT.includes(s.act) || me.food < 25 || S.id || !outOfPlace(S, null) || m && hour(S) + walk(G, 'lido') / 50 + .15 > m[2]) return null;
  return Object.keys(S.npc).some(id => { const n = S.npc[id]; return G.P[id].crew && !n.ally && !n.room && !(n.d % 1) && n.d === me.d && zoneAt(n.d, n.x) === zoneAt(me.d, me.x) && awake(S, n); }) ? { id: 'still', ...wait('Stay hidden.', 'There’s somebody from the crew in the passage outside, and passengers aren’t allowed in it.') } : null;
}

// Is it still worth walking to? Some things are only worth it with nobody there.
const ALONE = ['hide', 'sleep', 'intrunk', 'passkey', 'shoot', 'tin', 'galley', 'wire', 'costume'];
function stands(G, s) {
  const S = G.S; if (!s.room || s.till <= S.t) return false;
  if (s.act) return !!offer(G, s.room, s.act, s.arg) && !(ALONE.includes(s.act) && upIn(G, s.room).length);
  if (!canEnter(G, s.room)) return false;
  if (s.who) return S.npc[s.who].room === s.room && up(G, s.who) && !(s.id === 'friend' && chatted(G, s.who));      // you may have met them on the way
  return !s.some || inside(G, s.room).some(id => unmet(G, id)) || due(G, s.room).length > 0;
}
// The box may have sent you after somebody's name for a card. When you hear that they're on their way after all, the next thing it
// tells you says so, and what to try instead: that one step, until it's done, and no other. Not if you've a card or a friend already.
function missed(G, s) {
  const S = G.S, at = S.flags.wire, c = G.missed; if (!(S.t < at + 120) || s.hot || s.id === 'still' || pastBosun(G) || aimed(G)) return s;
  if (c?.at === at) { if (c.id !== s.id || c.act !== s.act || c.who && c.who !== s.who) { c.id = null; return s; } c.who = s.who; } else G.missed = { at, id: s.id, act: s.act, who: s.who };
  const n = S.noshow.n, off = 'A friend can walk you off.';
  return { ...s, why: s.id === 'meet' ? `${n}’s name is no good now, so you’ll need a friend instead. ${off}` : s.id === 'friend' ? `${n}’s name is no good now, so you’ll need a friend instead. ${s.why.includes(off) ? off : s.why}` : `${s.why} Then find a friend to walk you off: ${n}’s name is no good now.`.trim() };
}
// Keeps to one step while you're on your way to it, so the box doesn't change its mind under you: until you're there, or
// it's no good any more, or something that can't wait comes up, or it's been the best part of half an hour. A step
// worded for being there already (“Press…”, “Tap…”) goes as soon as you leave.
export function guide(G) {
  const S = G.S, me = S.me, first = plan(G) || { id: 'idle', ...wait('Keep out of the way.', standing(G), nextUp(G)) }, told = missed(G, outside(G, first) || first), now = told.why === first.why ? lapsed(G, told) : told, was = G.hint?.s, urgent = s => s.hot && s.id !== 'stared';
  if (was?.room && !G.hint.there && S.t >= G.hint.t && S.t < G.hint.t + 25 && me.room !== was.room && me.at !== was.room && now.room !== me.room) {
    const same = now.id === was.id && now.act === was.act && now.id !== 'report', walking = me.goal === was.room && !urgent(was) && !urgent(now);
    if ((same || walking) && stands(G, was)) return was;
  }
  if (now.who && now.id !== 'report') G.named = now.who;
  G.hint = { s: now, t: S.t, there: there(G, now) }; return now;
}
// What's shown of it. With “Hints: only when it's urgent” in the menu (G.few) the box speaks up for danger, for food or sleep running
// out and getting over it, and on the last day. The tour on a first voyage is the same either way.
export function hint(G) { const s = guide(G); return !G.few || G.S.tour || s.hot || s.fell || today(G.S).last ? s : {}; }
// Whether you're where the box wants you, so that all that's left is the button.
export const there = (G, s) => { const { me, npc } = G.S; return s.who ? canTalk(G, s.who) || !!me.room && npc[s.who].room === me.room : !s.room || me.room === s.room || me.at === s.room; };
// The first voyage's tour: six ideas, each hung on the first of the box's own steps that needs it. S.tour is the ones
// you've had so far, in order, and it's only there on a first voyage. S.learnt is how many of them are done with. An idea
// shows until the box moves on to something else, and stays up while something that can't wait gets in the way.
export const TOUR = {
  shirt: 'People judge you by your clothes. Look as if you belong, and fewer of them wonder.', drill: 'An empty room is a safe one. There’s nobody in it to ask who you are.',
  key: 'Keys, names and gossip are lying about all over the ship. Take what you need while nobody can see you.', eat: 'The whole ship keeps to a timetable, and so do the people. It’s in the Notebook, under Today.',
  talk: 'Find out what somebody likes, and talk about that. Friends will say you’re with them.', sleep: 'Nobody can question somebody they can’t see. Sleep out of sight, or behind a door.',
};
const LESSON = { drill: 'key', papers: 'key', eat: 'eat', food: 'eat', dinner: 'eat', meet: 'talk', friend: 'talk', night: 'sleep', sleep: 'sleep' };
// Which idea goes with a step, or how many you've done if none does. The first trunk is the one with the shirt in it, and
// you don't tell the front desk a name while nobody can see you.
export function tour(G, s) {
  const S = G.S, had = S.tour, done = S.learnt || 0, k = s.act === 'desk' ? null : s.id === 'first' ? s.wait ? 'drill' : S.flags.trunk ? null : 'shirt' : s.id === 'goal' && (s.who || s.some) ? 'talk' : LESSON[s.id], i = had && k ? had.indexOf(k) : -1;
  if (!had) return null;
  if (!k || s.hot || i >= 0 && (i < had.length - 1 || i < done)) return { done };
  return { k, fresh: i < 0, n: k === 'sleep' ? 6 : i < 0 ? had.length + 1 : i + 1, idea: TOUR[k], done };
}
// Keeps S.tour and S.learnt up with the box. It gives the number of an idea you've just done with.
export function onTour(G, s) {
  const S = G.S, t = s.do && tour(G, s); if (!t) return 0;
  const n = S.tour.length, over = n > t.done && (t.fresh || !t.k && !s.hot); if (over) S.learnt = n; if (t.fresh) S.tour.push(t.k); return over ? n : 0;
}
// Why the box has stopped you waiting, for the line over the picture. A step can say so itself.
export function stopped(G, s) {
  const S = G.S, on = meal(hour(S)), m = nextMeal(S), why = s.stop || (['buffet', 'pocket'].includes(s.act) ? on ? `${on} is on` : `${m[0]} starts at ${clock(m[1])}` : { eat: 'you’re getting hungry', food: 'Food has nearly run out', sleep: 'Sleep has nearly run out', night: 'it’s late', neat: 'you look slept-in', muster: 'they’re about to count everybody', off: 'it’s time to get off', early: 'you can get off here', trunk: 'it’s time to go to the Baggage Hold', formal: 'it’s time to change', meet: 'there’s somebody to talk to', friend: 'there’s somebody to talk to', join: 'there’s something on you can join in' }[s.id]);
  if (['coming', 'report', 'chase', 'search'].includes(s.id)) return '';      // they've been announced already
  return `You stop waiting: ${why ? why.replace(/^(Passengers|You)/, low).replace(/\.$/, '') : 'there’s something for you to do'}.`;
}
// The same in one line, for the simulated players and the tests.
export const advice = G => { const s = guide(G); return `${s.do} ${s.why}`.trim(); };
