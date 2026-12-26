// Everything anyone says to you, and what you can say back.
// A scene is { who, text, opts: [{ t, s, p, f }] }. t is what you say, s a line under it, p the odds (shown as a word),
// and f runs when it's picked and gives the next scene, or nothing to end. good is a line under what they said, about what came
// of it, hint a quieter one, and heart that you said the right thing. ask says they came to you with it, so that
// leaving the game doesn't get you out of it: 1 for a question, or why you're caught.
import { chance, pick, deal, between, shuffle, int } from './rng.js';
import { TOPICS, LOST, lostThing, START_PORT } from './cast.js';
import { ROOMS, CABINS, cabinId, inThe } from './ship.js';
import { stewardOf } from './plan.js';
import { OUTFITS, hour, dayOf, today, level, docked, stopBusy, startReport, inBook, formal, evidence, end, say, emit, darkRoom, awake, odd, mark, nameOf, lower, lookFor } from './world.js';
import { gossipTip, give, full, learn, meal } from './acts.js';
import { goalDone, tooLate } from './goals.js';
import { reason, KEYS } from './noticed.js';

export const oddsWord = p => p >= .9 ? 'Very likely' : p >= .7 ? 'Good odds' : p >= .5 ? 'Better than even' : p >= .32 ? 'Risky' : p >= .14 ? 'Long shot' : 'Desperate';
const clamp = p => Math.max(.02, Math.min(.98, p));
const warm = (n, d) => { n.warm = Math.max(0, Math.min(100, n.warm + d)); };
const calm = (n, to = 0) => { n.sus = Math.min(n.sus, to); };
const low = s => s.toLowerCase();
const first = p => /^(Sister|Colonel|Captain|Dr\.|Old|Little|Big|Staff)/.test(p.n) ? p.n : p.n.split(' ')[0];
// What people will do for you as they come to like you. This is the one list: the buttons in a conversation, the Notebook, and
// what you're told on the way all read it. at is how warm they have to be, and night means it takes another night aboard.
export const LIKES = 34, FRIEND = 60;
// How much more somebody likes you for talking about one of their subjects: less if you knew it already, or they're strict.
export const pleased = (p, known) => (known ? 14 : 21) - p.strict * 4;
const guest = p => !p.crew && !p.kid;
export const OPENS = {
  plate: { at: LIKES, who: guest, does: 'bring you a plate from the buffet', tab: 'Would bring you a plate, when there’s food out' },
  spare: { at: 40, who: p => ['roux', 'sal', 'ivo', 'winston', 'anders', 'dee'].includes(p.id), does: 'find you something to eat' },
  table: { at: 40, who: guest, night: 1, does: 'find you a chair at dinner' },
  shower: { at: 46, who: guest, does: 'lend you their shower' },
  sofa: { at: 58, who: guest, night: 1, does: 'lend you a sofa for the night' },
  truth: { at: 66, who: p => !p.kid && !['dragan', 'finch'].includes(p.id), tab: 'You could tell them the truth' },
};
const would = (G, id, k) => { const o = OPENS[k]; return G.S.npc[id].warm >= o.at && o.who(G.P[id]) && !(o.night && today(G.S).last); };
const most = (G, id, over = 0) => Object.keys(OPENS).filter(k => would(G, id, k) && OPENS[k].at > over).at(-1);
// The most they'd do for you, for the Notebook. Once they've gone ashore for good, that's only to walk you off.
export const wouldDo = (G, id) => { const p = G.P[id], n = G.S.npc[id], k = most(G, id); return n.ally ? `Will cover for you${guest(p) ? ', and walk you off the ship' : ''}` : k && !(n.room === 'ashore' && today(G.S).last) ? OPENS[k].tab || `Would ${OPENS[k].does}` : ''; };
// The first time somebody likes you enough for something new, you're told what. n.step is as far as you've been told, and
// after means their name's just been said.
function grown(G, id, after) {
  const n = G.S.npc[id], p = G.P[id], was = n.step || 0; if (n.ally || n.warm <= was) return ''; n.step = n.warm;
  const k = most(G, id, was), name = first(p), word = was < FRIEND && n.warm >= FRIEND ? 'is a friend now' : was < LIKES && n.warm >= LIKES ? 'likes you now' : '', [he, him, his] = p.p === 'she' ? ['She', 'her', 'her'] : ['He', 'him', 'his'], known = after || word;
  return [word && `${after ? he : name} ${word}.`, k && (k === 'truth' ? `You could tell ${known ? him : name} the truth. ${he} might cover for you.` : `${known ? `${he}’d` : `${name} would`} ${OPENS[k].does.replace('their', his)}.`)].filter(Boolean).join(' ');
}
// How likely somebody is to take the truth well, once they like you enough to be told it.
export const truthOdds = p => clamp(p.strict < .25 ? .97 : 1.04 - p.strict * .85);
// You can know who somebody is without ever having said a word to them. Working beside them counts, and so does bingo.
export const met = n => !!(n.met || n.worked || n.joined);
export const feeling = n => n.ally ? 'Knows the truth, and is on your side' : n.warm >= FRIEND ? 'A friend' : n.warm >= LIKES ? 'Likes you' : n.warm >= 15 ? 'On nodding terms' : met(n) ? 'Barely knows you' : n.know.name ? 'Heard about, not met' : 'Stranger';
const isCrewNow = S => OUTFITS[S.me.out].k === 'crew';

export function canTalk(G, id) {
  const S = G.S, n = S.npc[id], me = S.me;
  if (!n || me.hidden || me.asleep || n.mode === 'chase' || n.room === 'ashore' || !awake(S, n)) return false;
  if (Math.abs(n.d - me.d) > .2 || me.d % 1) return false;
  if (n.room && n.room === me.room) return !darkRoom(S, me.room);
  return !(n.room && !ROOMS[n.room]?.open) && !(me.room && !ROOMS[me.room].open) && Math.abs(n.x - me.x) < 62;
}

// ---------- being asked ----------
const ASK = {
  security: ['Could I see your key card, please?', 'I don’t think we’ve met. Key card?', 'Just a moment. Which cabin are you in?'],
  steward: ['Nobody told me about a new steward.', 'That’s one of our jackets. Who are you?'],
  cook: ['Who are you, and why are you in my whites?'],
  boiler: ['You’re not on my watch. You’re not on anybody’s watch.'],
  officer: ['That isn’t your uniform.', 'I know every officer on this ship. There are six.'],
  zone: ['You can’t be in here. It’s crew only.', 'Are you lost? You look lost. You’d better be lost.'],
  pax: ['Forgive me, but I can’t place you. Which cabin are you in?', 'I’ve been watching you, and I’ve decided to just ask. Who are you with?'],
  // The same question, from somebody you've already talked to.
  met: ['You never did say which cabin you’re in.', 'We’ve talked, and I still couldn’t tell you which cabin you’re in.'], told: ['Which cabin did you say it was?', 'Remind me. Which cabin is it?'], again: ['You again. Could I see that key card?', 'We’ve met. I haven’t seen your key card yet, though.'],
  buffet: ['Sorry, we’re checking cards at the buffet today. Yours?'],
  dinner: ['Good evening. And which table are you? I don’t seem to have you.'],
  muster: ['Fifty-two, fifty-three, fifty-four. And you are?'],
  gate: ['One moment. I haven’t got anyone down as still to go.'],
  cabin: ['What are you doing in my cabin?', 'Excuse me. This is our cabin.'],
};
// What anybody says as you go.
const bye = S => { const h = hour(S); return h < 4 ? 'Get some sleep' : `Enjoy your ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}`; };
// Whose cabin that is, when you'd know: the missing passenger's, once they've turned up.
const theirsNow = (S, num) => S.flags.joined && num === S.noshow.cabin && `${S.noshow.n}’s in there now`;
// Under the question, if they've asked it before: that it's harder now, and that they've heard some of your answers already.
const askedBefore = (p, times, used) => { const [He, he, him] = p.p === 'she' ? ['She', 'she', 'her'] : ['He', 'he', 'him']; return times ? `${He}’s asked you ${['', 'twice ', 'three times ', 'four times '][times - 1] ?? 'many times '}before, so ${he}’s harder to convince${used ? `, and an excuse you’ve used on ${him} won’t work again` : ''}.` : ''; };
// Believed by one, and whoever else was on their way over to ask, near enough to hear it, turns back. Security always ask for themselves.
const atWork = (p, s) => p.crew && !!s && !['off', 'asleep', 'ashore', 'drill', 'muster'].includes(s.what) && (s.what !== 'work' || !['mess', 'ward', p.bed].includes(s.room) && (ROOMS[s.room]?.zone !== 'pax' || ['lobby', 'medical'].includes(s.room)));
function overheard(G, id) {
  const S = G.S, ids = Object.keys(S.npc).filter(o => o !== id && S.npc[o].mode === 'approach' && !G.P[o].sec && canTalk(G, o)), many = ids.length > 1;
  for (const o of ids) { const n = S.npc[o]; calm(n, 18); Object.assign(n, { mode: null, go: true, saw: null, odd: null, cool: S.t + 280 }); n.seen[0] *= .15; }
  const names = ids.map((o, i) => i ? lower(nameOf(G, o)) : nameOf(G, o)), back = ids.every(o => atWork(G.P[o], S.npc[o].plan[0]));
  if (ids.length) say(G, `${many ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]} heard that, and ${back ? many ? 'go back to work' : 'goes back to work' : many ? 'leave it there' : 'leaves it there'}.`, 'good');
}
export function challenge(G, id, why) {
  const S = G.S, n = S.npc[id], p = G.P[id], me = S.me, lv = level(S), room = me.room && ROOMS[me.room], times = n.challenged || 0;
  // Why they've come: what they noticed when they set off, if they came over specially, or how you look now.
  if (KEYS.includes(why)) n.odd = odd(G, id, why); else if (n.mode !== 'approach' || !n.odd) n.odd = odd(G, id);
  if (n.mode) n.go = true;       // they came over specially. Whichever way it ends, they've somewhere else to be
  n.mode = null; n.hold = S.t + 3; n.challenged = times + 1;
  const crewMe = isCrewNow(S), dept = OUTFITS[me.out].dept, own = p.dept === dept;
  const theirs = room && (p.cabin && p.cabin === room.num || p.bed === room.id);
  const kind = ASK[why] ? why : (theirs ? 'cabin' : !p.crew ? 'pax' : p.sec ? 'security' : crewMe && own ? dept : crewMe && p.dept === 'officer' ? 'zone' : room && ['crew', 'galley', 'engine', 'office', 'bridge'].includes(room.zone) ? 'zone' : crewMe ? (ASK[dept] ? dept : 'zone') : 'security');
  const asks = !n.spoke && n.challenged < 2 ? kind : kind === 'security' ? 'again' : kind === 'pax' ? typeof n.told === 'number' ? 'told' : 'met' : kind;
  const drag = p.strict * .12 + lv * .07 + (me.neat < 40 ? .14 : 0) + (n.challenged - 1) * .13 + (why === 'muster' ? .22 : 0) + (theirs ? .12 : 0) - n.warm * .003;
  const opts = [], used = n.usedLine = n.usedLine || {}, keith = S.npc.keith;
  const win = (text, after) => { calm(n, 18); n.saw = null; n.cool = S.t + 280; n.seen[0] *= .15;  n.hold = S.t + 1; S.stats.stories++; after?.(); overheard(G, id); return { who: id, text, opts: [{ t: me.busy ? 'Carry on eating' : 'Go', f() {} }] }; };
  const lose = text => { const hint = stopBusy(G, 1); n.hold = 0; if (p.sec) return caughtScene(G, id, 'card', text); n.sus = 100; startReport(G, id); return { who: id, text, hint, opts: [{ t: 'Say nothing', s: 'They walk off, quickly', f() {} }] }; };
  const roll = (o, base, yes, no, after) => { const p = clamp(base - drag); opts.push({ ...o, p, f: () => { if (o.key) used[o.key] = 1; return chance(S, p) ? win(pick(S, yes), after) : lose(pick(S, no)); } }); };

  const card = me.bag.find(b => b.k === 'card');
  if (S.id && !crewMe) opts.push({ t: 'Show your key card', s: `${S.id.n}, ${S.id.cabin}`, p: .98, f: () => win(`${S.id.n}. ${S.id.cabin}. Thank you. Sorry to trouble you.`) });
  else if (card && !crewMe) roll({ t: 'Show the card you’ve borrowed', s: card.n, key: 'card' + card.cabin }, .92 - (p.crew && p.rank >= 1.5 ? .16 : 0) - (n.know.cabin ? 0 : 0), ['It’s barely a glance. “Thank you.”'], ['“That’s odd. I had breakfast with them this morning.”']);
  if (crewMe) {
    if (!used.fresh) roll({ t: `“I’m new. Mr. Santos took me on at ${START_PORT}.”`, key: 'fresh' }, id === 'santos' ? .02 : .82 - (own ? .16 : 0) - (p.rank >= 1.5 ? .1 : 0), ['“He never tells us anything. Well. Welcome aboard. It doesn’t get better.”', '“Another one. All right. Don’t touch the big tap.”'], [`“That’s funny. I was with Mr. Santos at ${START_PORT}.”`, '“Did he. I’ll ask him.”']);
    if (!used.cover) roll({ t: '“I’m covering for Keith.”', key: 'cover' }, id === 'keith' ? .01 : .68, ['A long sigh. “Somebody always is.”', '“Course you are. Tell him he owes me a shift.”'], [id === 'keith' ? '“I’m Keith.”' : !awake(S, keith) || ['ashore', G.P.keith.bed].includes(keith.room) ? '“Nobody told me Keith was off.”' : keith.room && keith.room === me.room ? '“Keith’s right there.”' : '“Keith’s on shift. I just saw him.”']);
    roll({ t: 'Pick something up and keep walking', s: 'Works on most people, for a while' }, .5 - n.challenged * .06, ['They watch you go, and then somebody calls them, and they forget.'], ['“Oi. Put the lamp down.”']);
  } else {
    // A cabin number. Whether it holds depends on who's asking and who's really in there.
    const nums = [...new Set([typeof n.told === 'number' ? n.told : null, S.told, ...shuffle(S, CABINS.map(c => c.num)).slice(0, 3)].filter(Boolean))].slice(0, why === 'muster' ? 1 : 3);
    if (!theirs) for (const c of nums.slice(0, 2)) {
      const party = S.cabins[c].party, vacant = !party?.length && !theirsNow(S, c), theirsToo = p.cabin === c;
      let b = .84 - p.strict * .12;
      if (theirsToo) b = 0; else if (stewardOf(c) === id) b = .06; else if (['finch', 'bea', 'santos'].includes(id)) b = vacant ? .2 : .14;
      else if (p.cabin && Math.abs(p.cabin - c) === 1) b -= .3;
      if (typeof n.told === 'number' && n.told !== c) b -= .45; else if (n.told === c) b += .06;
      const s = theirsNow(S, c) || (n.told === c ? 'What you told them before' : S.told === c ? 'What you’ve been telling people' : S.flags.manifest ? (vacant ? 'Nobody’s booked in there' : 'There’s someone in there already') : typeof n.told === 'number' ? `You told them ${n.told} last time` : 'A number off the top of your head');
      const shown = S.flags.manifest || theirsToo ? b : typeof n.told === 'number' ? b : Math.max(.35, Math.min(.66, b));   // you can't tell which numbers are bad ones
      const p2 = clamp(b - drag);
      opts.push({ t: `“I’m in ${c}.”`, s, p: clamp(shown - drag), f: () => chance(S, p2) ? win(pick(S, [`“${c}. Right you are. ${bye(S)}.”`, `“Ah, ${c}. Sorry. There’s a lot of you to remember.”`]), () => { n.told = c; S.told = c; }) : lose(theirsToo ? '“No, you aren’t. I am.”' : pick(S, [`“${c}? I don’t think so.”`, `“I’ve just come from ${c}.”`])) });
    }
    if (theirs && !used.wrong) roll({ t: '“Oh! Is this not 214? I’m so sorry.”', key: 'wrong' }, .92, ['“There isn’t a 214. It’s all right. Everyone does it once.”'], ['They look at the drawer. The drawer’s open.']);
    else if (!used.lost) roll({ t: '“I’m so sorry, I’m completely lost.”', s: room && room.zone !== 'pax' ? '' : `You’re standing ${room ? inThe(room.id) : 'in a passage'}`, key: 'lost' }, room && room.zone === 'pax' || theirs ? .5 : .84, ['“Up the stairs, past the crew door, follow the carpet. Off you go.”', '“It happens. Whoever numbered this ship was drunk.”'], ['“You didn’t look lost. You looked as if you knew just where you were going.”', '“Lost on the way to where?”']);
  }
  const friend = Object.keys(S.npc).filter(f => f !== id && (S.npc[f].warm >= 45 || S.npc[f].ally) && !G.P[f].kid && !(crewMe && !G.P[f].crew)).sort((a, b) => (S.npc[b].ally ? 100 : 0) + S.npc[b].warm - (S.npc[a].ally ? 100 : 0) - S.npc[a].warm)[0];
  if (friend && !used['f' + friend]) { const q = S.npc[friend], here = q.room && q.room === me.room; roll({ t: `“I’m with ${G.P[friend].n}. Ask them.”`, s: here && awake(S, q) ? 'They’re right there' : q.ally ? 'They’ll back you up' : 'If they’re asked, they might', key: 'f' + friend }, .6 + q.warm / 300 + (q.ally ? .2 : 0) + (here ? .15 : 0), [`“Oh, you’re with ${first(G.P[friend])}! Why didn’t you say?”`], [`“${first(G.P[friend])} says they’ve no idea who you are.” It isn’t true. Or they were flustered. Either way.`], () => { q.warm = Math.max(0, q.warm - 4); }); }
  if (!S.muster && !S.flags.noRun) opts.push({ t: 'Run', s: RUNS(p), f: () => run(G, id) });
  // At a muster, in somebody's cabin, with every line used, there'd be one answer or none. You can always say sorry, and you can always say nothing.
  if (!opts.length) roll({ t: 'Say sorry, and keep on saying it', s: 'You’ve run out of anything better' }, .5, ['“All right. All right. Off you go.”'], ['“Sorry for what, exactly?”']);
  if (opts.length < 2) opts.push({ t: 'Say nothing', s: p.sec ? 'They’ll draw their own conclusions' : 'They’ll take it to the purser', f: () => lose('They wait. You wait. It isn’t an answer, and they notice that.') });
  return { who: id, text: '“' + pick(S, ASK[asks] || ASK.security) + '”', opts, tense: 1, ask: 1, saw: reason(n.odd), hint: askedBefore(p, times, Object.keys(used).some(k => !k.startsWith('card'))) };
}
const RUNS = p => p.sec ? 'Security will chase you. Get out of sight, then hide' : 'They’ll go and report you';
function run(G, id) {
  const S = G.S, n = S.npc[id], p = G.P[id];
  const cost = stopBusy(G, 1); if (cost) say(G, cost, 'warn');
  S.me.hidden = false; S.stats.ran = (S.stats.ran || 0) + 1;
  if (p.sec) { n.mode = 'chase'; n.since = S.t; n.follow = 0; n.hold = S.t + 1.6; S.chase = id; n.lastOut = S.me.out; lookFor(S, S.me.out); evidence(G, 9, `${inBook(p)} pursued a person in ${OUTFITS[S.me.out].a}. Person ran.`); say(G, 'Go. Get out of sight, then hide.', 'bad'); } else { n.lastOut = S.me.out; n.sus = 100; startReport(G, id); }
}
export function foundScene(G, id) {
  const S = G.S, p = G.P[id], n = S.npc[id], r = ROOMS[S.me.room];
  S.me.hidden = false; S.me.pose = 'stand';
  const text = { engine: 'A lamp comes round the end of the boiler, and there you are with the tomatoes.', stores: 'A crate slides out, and there’s a face where it was.', laundry: 'Somebody lifts the top sheet off the cart, and then the next one, and then you.', boat: 'The canvas goes back, and there’s a lot of sky, and a face in the middle of it.', bag: 'A flashlight comes round the edge of the trunk and stops on your shoe.' }[r.id] || (r.num ? 'The wardrobe opens. You’re standing in it.' : 'The towels move, and there’s someone on the other side of them.');
  const sc = challenge(G, id, r.num && p.cabin === r.num ? 'cabin' : undefined);
  for (const o of sc.opts) if (o.p) { const was = o.p, f = o.f; o.p = clamp(o.p * .62); o.f = () => chance(S, o.p / was) ? f() : (n.sus = 100, p.sec ? caughtScene(G, id, 'found') : (startReport(G, id), { who: id, text: '“No. No, I don’t think so. Stay there.” They don’t wait to see whether you do.', opts: [{ t: 'Go, now', f() {} }] })); }
  n.odd = odd(G, id, 'found');
  return { ...sc, text: `${text}\n${sc.text}`, tense: 1, saw: reason(n.odd) };
}
// how is what you were caught at: a question ('card'), running ('chase'), hiding ('found'), or collapsing.
const caught = (G, id, how, more) => end(G, 'caught', { who: id, how, at: G.S.me.room, odd: G.S.npc[id].odd, ...more });
export function caughtScene(G, id, why, line) {
  const S = G.S, p = G.P[id], opts = [];
  const friend = Object.keys(S.npc).filter(f => !G.P[f].crew && !G.P[f].kid && (S.npc[f].ally || S.npc[f].warm >= 78)).sort((a, b) => S.npc[b].warm - S.npc[a].warm)[0];
  if (friend) opts.push({ t: `Ask for ${G.P[friend].n}`, s: `${S.npc[friend].ally ? 'They know what you are. ' : ''}They’d pay your fare. That ends the voyage`, p: S.npc[friend].ally ? .95 : .7, f: () => chance(S, S.npc[friend].ally ? .95 : .7) ? end(G, 'paid', { who: friend }) : caught(G, id, why) });
  if (why !== 'chase' && !S.chase) opts.push({ t: 'Run', s: RUNS(p), f: () => run(G, id) });
  if (why === 'chase' && !S.flags.slipped) opts.push({ t: 'Slip out of your jacket and keep going', s: 'It’ll only work once', p: .4, f: () => { S.flags.slipped = 1; if (!chance(S, .4)) return caught(G, id, why); S.npc[id].hold = S.t + 7; run(G, id); S.npc[id].hold = S.t + 7; } });
  opts.push({ t: 'Go quietly', s: 'This ends the voyage', f: () => caught(G, id, why) });
  return { who: id, text: (line ? line + '\n' : '') + (why === 'chase' ? 'There’s a hand on your shoulder. “That’s enough, now.”' : '“I think you’d better come with me.”'), opts, tense: 1, ask: why };
}
export function collapseScene(G, why) {
  const S = G.S, me = S.me, food = why === 'food';
  // The doctor goes ashore in port like anybody else. Then it's whoever's about.
  const doc = S.npc.weiss.room !== 'ashore', who = doc ? 'weiss' : ['marisol', 'odette', 'joon', 'bea'].find(id => S.npc[id].room !== 'ashore') || 'weiss', she = G.P[who].p, her = she === 'he' ? 'him' : 'her';
  // Somebody's carried you there, so that's where you are, and nobody's after you any more.
  const there = (a, x, pose) => Object.assign(a, { room: 'medical', at: null, d: 4, x, lane: .7, wp: [], pose });
  there(me, 716, 'lie'); Object.assign(me, { hidden: false, goal: null, lane: 1 }); S.chase = null; for (const n of Object.values(S.npc)) if (n.mode === 'chase' || n.mode === 'approach') { n.mode = null; n.go = true; }
  for (const [i, id] of (S.flags.collapsed ? [who, 'dragan'] : [who]).entries()) Object.assign(there(S.npc[id], 744 + i * 22, 'stand'), { go: true, mode: null });      // nor on their way to tell on you
  if (S.flags.collapsed) return { who, text: doc ? 'You wake up in the Sick Bay again. Dr. Weiss is there, and so is Ms. Dragan, with her hat in her hands.\n“You’re not ill,” says the doctor. “You’re not anybody.”' : `You wake up in the Sick Bay again. The doctor’s ashore. ${first(G.P[who])} is there, and so is Ms. Dragan, with her hat in her hands.\n“You’re not ill,” says Ms. Dragan. “You’re not anybody.”`, opts: [{ t: 'Go quietly', s: 'This ends the voyage', f: () => caught(G, 'dragan', 'collapse', { why }) }] };
  return { who, text: `${food ? 'The floor comes up. When you open your eyes' : 'You shut your eyes for a second, standing up. When you open them'} you’re in the Sick Bay ${doc ? 'with a drip in your arm and a doctor looking at an empty folder' : `with a glass of water in your hand. The doctor’s ashore, so it’s ${first(G.P[who])}, looking at an empty folder`}.\n“${food ? 'When did you last eat' : 'When did you last sleep'}?” ${she} says. “And who are you?”`, opts: [{ t: '“I’m fine. I should get back to my cabin.”', s: `${she === 'he' ? 'He' : 'She'} writes it down for the purser`, f: () => {
    S.flags.collapsed = 1; S.flags.fell = why; Object.assign(me, { food: 46, rest: 58, lane: .7, pose: 'stand' });
    evidence(G, 12, 'Sick Bay: a person collapsed. No name, no cabin, no file.');
    return { who, text: `“I’ll let you go this once,” ${she} says. “If you’re carried in here again, I have to call Ms. Dragan.”`, opts: [{ t: `Thank ${her}, and go`, f() {} }] };
  } }] };
}
export const telegramScene = (G, t) => { const S = G.S, N = S.noshow, d = t === undefined ? -1 : dayOf(S) - dayOf({ t }), since = d === 0 && hour({ t }) < 12 ? 'since this morning' : d === 1 ? 'since yesterday' : d > 1 ? 'since the day before yesterday'.slice(0, d > 2 ? 0 : 99) || 'for days' : 'already'; return { who: 'finch', text: `“Well, this is a puzzle,” says Mr. Finch, to nobody. “I have ${N.n} here at the desk, with a suitcase, wanting the key to ${N.cabin}. And I have ${N.n} in ${N.cabin} ${since}.”\nHe reaches for his pen.`, opts: [{ t: 'Be somewhere else', s: 'The card’s no good now', f() {} }] }; };

// ---------- conversation ----------
const DULL = ['“Mm,” they say, in a way that closes the subject.', '“I couldn’t tell you the first thing about it.”', '“Oh, that’s more my sister’s line.”', 'They nod for slightly too long.', '“Is it? Well. There you are.”', '“I had a boss who talked about that.” There isn’t any more to the story.', 'They look at the sea until you’ve finished.', '“You’d get on with my dentist.”',
  '“Good Lord,” they say, kindly.', '“I always think that’s the sort of thing other people know about.”', '“My neighbour was like that. No, I’m thinking of somebody else.”', 'They say “Right” four times, each shorter than the last.', '“There was a programme about it. I turned over.”', 'They wait to see if there’s more. There is.', '“Fancy,” they say, and don’t.', '“I expect it’s very interesting once you’re in it.”'];
const AGAIN = ['There you are.', 'Oh, it’s you. Good.', 'I was hoping you’d come by.', 'Hello again.', 'Sit down before someone else does.'];
const COOLER = ['Yes?', 'Hello.', 'Oh. Hello again.'];
const TRUE = {
  'Otis Grady': '“A stowaway.” He starts to laugh, and it takes him a while to stop. “Sixty years I’ve waited for one of you to turn up so I could pay it back.”',
  'Sister Maeve Doyle': '“I see.” She thinks about it. “I’ll have to pray on that. There. I’ve prayed on it. What do you need?”',
  'Magda Szabo': 'She puts down the needle. She looks at the ceiling for a good long time, the way that guard must have. “I heard nothing clink,” she says.',
  'Winifred Abernathy': '“I had forty years of people riding without a ticket, dear. The ones who’d no choice, I never saw them get on.”',
  'Dolores Pike': '“Honey, I knew on day one. I’ve just been enjoying the work.”',
  'Lou Petrakis': '“I know. You stopped holding your shoulders funny on the second day. That’s when I knew.”',
  'Theo Blum': '“You’re the man alone on the boat.” He’s opened the laptop. “Say all of that again, slower.”',
  'Buck Tanner': '“Well, hell. Go left and I’ll go right.”',
  'Vivian Moreau': '“Darling, of course you are. Chin up. Never look down once. I’ll be your staircase.”',
  'Per Lindqvist': '“There was always somebody on the freight,” he says. “I used to leave a thermos.”',
  'Felix Hart': '“It’s never the hand they’re watching.” He does something with a coin. “I’ll be the other hand.”',
  'Winston Clarke': 'He polishes one glass all the way round. “What you’re having is a ginger ale,” he says, “and what I heard was the cricket.”',
  'Odette Baptiste': '“The sock,” she says. “Every voyage, one sock over. I knew it was somebody.”',
  'Big Anders': 'He goes behind the boiler and comes back with a tomato. That seems to be the answer.',
  'Aurelio Santos': 'He straightens your collar. “I am two stewards short,” he says. “I’ve been writing that you’re one of them ever since we sailed.”',
};
const YES = ['They don’t say anything for a while. Then: “Have you eaten?”', '“Right,” they say. “Right. Well, I’m no good at secrets, so don’t tell me any more than that.” And then they ask for the whole story.', '“I wondered. You never complain about the food.”', '“Good for you,” they say, quite fiercely.'];
const NO = ['Their face goes polite. “I wish you hadn’t told me that.” They’re already looking for someone in a uniform.', '“I paid four thousand dollars for this cruise,” they say, and stand up.'];

export function talk(G, id) {
  const S = G.S, n = S.npc[id], p = G.P[id];
  if (n.mode === 'report') return intercept(G, id);
  if (n.mode === 'approach' || (n.sus >= 70 && S.t > n.cool && !n.ally)) return challenge(G, id);
  const c = { left: 3 + (n.warm > 40 ? 1 : 0), n: 0 }, fresh = !n.met;
  n.hold = S.t + 2; n.spoke = S.t;
  let hint, text = fresh ? '“' + p.hi + '”' : '“' + pick(S, n.warm >= 30 ? AGAIN : COOLER) + '”';
  if (fresh) { n.met = n.know.name = 1; S.stats.met++; if (p.crew || p.cabin === null) n.know.job = 1; }
  if (isCrewNow(S) && !p.crew) text = pick(S, ['They hold out an empty glass without looking up.', '“Oh, good. Could we get another chair?”', 'They carry on talking as if you were a lamp.']);
  const l = S.lost.find(l => l.who === id && l.got !== 2);
  if (l && !isCrewNow(S) && n.warm >= 15 && !l.asked) { const { a, many, it } = lostThing(l.id); l.asked = 1; text += `\n“${LOST.find(x => x.id === l.id).ask}”`; hint = `${p.p === 'she' ? 'She' : 'He'}’s lost ${many ? 'some ' : ''}${a}${l.got ? `, and you’ve got ${it}` : `. “Look around” might turn ${it} up`}.`; }
  return menu(G, id, c, text, { hint });
}
const leave = (G, id, c) => { const S = G.S, n = S.npc[id], m = Math.max(1, c.n * 3.5); n.hold = S.t + m; if (c.n) S.me.busy = { id: 'talked', arg: id, left: m, total: m, label: `Talking to ${first(G.P[id])}` }; };

function menu(G, id, c, text, { good, hint = '', heart, ran } = {}) {
  const S = G.S, n = S.npc[id], p = G.P[id], me = S.me, opts = [], crewMe = isCrewNow(S), pr = p.p === 'she' ? 'her' : p.p === 'he' ? 'him' : 'them';
  const again = (t, d = 1, { good, ...more } = {}) => { const had = c.left > 0; c.left -= d; c.n += 1; if (more.heart) emit(G, 'liked', {}); return menu(G, id, c, t, { good: [good, grown(G, id, good)].filter(Boolean).join(' '), ran: had && c.left <= 0, ...more }); };
  // They'll want to know where you belong.
  if (c.n === 1 && !crewMe && n.told === null && !n.ally && !p.kid && !S.id && !c.asked && chance(S, .4 + p.nosy * .5)) { c.asked = 1; return askCabin(G, id, c, text, { good, hint, heart }); }

  const l = S.lost.find(l => l.who === id && l.got === 1), li = me.bag.findIndex(b => b.k === 'lost' && b.id === l?.id);
  if (li >= 0) opts.push({ t: `“Is this yours?”`, s: `Give back: ${me.bag[li].n.toLowerCase()}`, f: () => { me.bag.splice(li, 1); l.got = 2; warm(n, 46); calm(n); emit(G, 'bag', {}); return again(pick(S, ['They don’t say thank you straight away. They have to hold it for a bit first.', '“Oh. Oh, you found it.” They’ve got hold of your sleeve.', '“I’d given it up,” they say. “I’d honestly given it up.”']), 0, { heart: 1 }); } });

  if (c.left > 0) {
    if (crewMe && !p.crew) {
      opts.push({ t: 'Clear the glasses, slowly', s: 'People talk in front of a uniform', f: () => { const f = learnFact(G, id); return again(f || 'They’re talking about the shrimp.'); } });
    } else {
      const mine = p.t.map((t, i) => ({ t, i })).filter(({ t }) => !n.used.includes(t)), known = mine.filter(({ i }) => n.know['t' + i]);
      let list = known.map(k => k.t);
      if (list.length < 3) { const rest = shuffle(S, Object.keys(TOPICS).filter(t => !p.t.includes(t) && !n.used.includes(t))); const unk = mine.filter(({ i }) => !n.know['t' + i]).map(k => k.t); if (unk.length && chance(S, .8)) list.push(unk[0]); list = [...list, ...rest].slice(0, 3); }
      c.list = c.list && c.list.every(t => !n.used.includes(t)) && c.list.length === 3 ? c.list : shuffle(S, list);
      for (const t of c.list) {
        const i = p.t.indexOf(t), known = i >= 0 && n.know['t' + i];
        opts.push({ t: `Talk about ${low(TOPICS[t])}`, s: known ? `You know ${pr}: ${pr === 'him' ? 'he' : pr === 'her' ? 'she' : 'they'}’ll like that` : '', topic: 1, f: () => {
          n.used.push(t); c.list = null;
          if (i >= 0) { const was = n.know['t' + i]; n.know['t' + i] = 1; warm(n, pleased(p, was)); n.sus = Math.max(0, n.sus - 14); return again(was ? pick(S, ['You’re both still talking when the light’s changed.', `“${p.tale[i]}” It’s better the second time.`, 'They tell you the long version.']) : `“${p.tale[i]}”`, 1, { heart: 1, good: was ? '' : `${first(p)} likes ${low(TOPICS[t])}. That’s in your Notebook.` }); }
          warm(n, 3); return again(deal(S, 'dull', DULL), 1, { hint: 'Not their subject.' });
        } });
      }
      if (!p.crew && !n.know.home) opts.push({ t: '“Where’s home?”', f: () => { n.know.home = 1; warm(n, 4); return again(`“${p.home}. ${deal(S, 'home', HOME)}”`); } });
      else if (!p.crew && !n.know.job) opts.push({ t: '“What do you do?”', f: () => { n.know.job = 1; warm(n, 4); return again(p.kid ? '“I’m a kid,” they say, kindly.' : `It turns out ${first(p)} ${p.job}.`); } });
      // Somebody who likes you will tell you where they sleep. Anybody else would want to know why you're asking.
      if (guest(p) && n.warm >= LIKES && !n.know.cabin) opts.push({ t: '“Which cabin are you in?”', f: () => { n.know.cabin = 1; return again(`“${p.cabin}. ${deal(S, 'door', DOOR)}”`); } });
    }
    if (!n.used.includes('tip')) opts.push({ t: '“Heard anything?”', s: 'Gossip about rooms, keys and people', f: () => { n.used.push('tip'); const t = chance(S, .5) ? null : gossipTip(G, id); const f = t || learnOther(G, id); return again(f ? `“${f}”` : '“Nothing I’d repeat.” They wait to be asked again, and then the moment’s gone.'); } });
  }
  // Below what you could ask them first, and never twice to the same person.
  if (S.goal.id === 'letter' && !S.goal.done && !n.wrong && !p.crew && !p.kid && !crewMe && c.n > 0) opts.push({ t: '“I think this is for you.”', s: 'If they’re not Birdie, they’ll wonder where you got it', f: () => {
    if (S.goal.who === id) { S.goal.done = true; me.bag = me.bag.filter(b => b.k !== 'letter'); n.ally = 1; n.warm = 100; calm(n); emit(G, 'goal', {}); return { who: id, text: `${first(p)} looks at the envelope and doesn’t open it.\n“Nobody’s called me Birdie since—” and then ${p.p === 'she' ? 'she' : 'he'} does open it, and reads it, and reads it again.\n“How did you get here with this?” So you say.`, opts: [{ t: 'Stay a while', s: 'They’ll walk down the gangway with you', f: () => leave(G, id, { n: 4 }) }] }; }
    n.wrong = 1; warm(n, -12); n.sus = Math.min(100, n.sus + 26); mark(G, id, 'letter', 26); return again('They read the first line, fold it up again and hand it back. “This isn’t for me,” they say. “Where did you get it?”\nNot Birdie, then.', 2);
  } });
  // Favours. The ones that get you what you came for, or off the ship, are always in view. The comforts come after them, and
  // more than two of those go behind one button, so nothing you've earned is ever left out. is names it there.
  const favours = [], comforts = [], gift = (to, o) => to.push(full(S) ? { ...o, s: 'Your bag’s full', off: 1 } : o);
  if (!crewMe || p.crew) {
    // Anybody who likes you well enough can be asked, and the button's the same whoever it is, so being offered it tells you nothing.
    // Once you've found the box, or it's gone ashore, there's nobody else to ask.
    if (S.goal.id === 'ring' && !S.goal.done && guest(p) && n.warm >= 40 && !n.wrong && !tooLate(S) && (!S.goal.found || S.goal.who === id)) favours.push({ t: '“You bought a ring from my grandmother.”', s: 'If it wasn’t them, they’ll like you less', p: clamp(.12 + n.warm / 220), f: () => { const pp = clamp(.12 + n.warm / 220); if (S.goal.who !== id) { n.wrong = 1; warm(n, -12); return again('“I’ve never bought a ring in my life,” they say. They look at their own hands, and then at you.\nNot the one, then.', 2); } if (chance(S, pp)) { S.goal.done = true; S.goal.found = 1; emit(G, 'goal', {}); return { who: id, text: 'A long look. Then they turn it round on their finger, twice, and it comes off.\n“I remember her,” they say. “I’ve remembered her more often than I’d like.”', opts: [{ t: 'Take it', f: () => leave(G, id, c) }] }; } n.sus = 100; n.warm = 0; startReport(G, id, 'ring'); return { who: id, text: '“I’m sure I don’t know what you mean,” they say, and they put that hand in their pocket. “Which cabin did you say you were in?”', opts: [{ t: 'Oh no', f() {} }] }; } });
    if (!n.ally && would(G, id, 'truth')) { const pp = truthOdds(p); favours.push({ t: 'Tell them the truth', s: 'If they take it well, they’ll cover for you from now on', p: pp, f: () => {
      if (chance(S, pp)) { n.ally = 1; n.warm = 100; calm(n); emit(G, 'ally', { id }); if (id === 'santos') S.flags.job = 1; return { who: id, text: (TRUE[p.n] || pick(S, YES)) + (id === 'santos' ? today(S).last ? ' “Ask me about the job.”' : ' “Find me on the last day and ask about the job.”' : ''), opts: [{ t: 'Thank them', s: 'They’ll cover for you from now on', f: () => leave(G, id, c) }] }; }
      n.sus = 100; n.warm = 10; startReport(G, id, 'truth'); return { who: id, text: pick(S, NO), opts: [{ t: 'Oh no', f() {} }] };
    } }); }
    if (n.ally && !p.crew && !p.kid && !S.id && !me.bag.some(b => b.k === 'card')) favours.push({ t: '“Could I borrow your key card?”', s: `Opens ${p.cabin}, and gets you past most questions`, f: () => { give(G, { k: 'card', n: `${first(p)}’s key card`, cabin: p.cabin, who: id }); return again('“I’ll say I dropped it in the pool,” they say. “I do drop things in the pool.”', 1); } });
    if (n.ally && p.dept === 'steward' && !me.bag.some(b => b.k === 'passkey') && ['joon', 'marisol', 'keith', 'odette'].includes(id)) gift(favours, { t: '“I need a key.”', s: 'The pass key', f: () => { give(G, { k: 'passkey', n: 'Pass key' }); S.flags.passkey = 1; return again(id === 'keith' ? '“Yeah.”' : '“I lose about two of these a month,” they say.', 1); } });
    if (would(G, id, 'plate') && n.plate !== dayOf(S) && meal(hour(S))) gift(comforts, { is: 'a plate', t: '“Could you bring me something from the buffet?”', s: 'A plate, and no questions', f: () => { give(G, { k: 'food', n: 'A plate under a napkin', v: 48 }); n.plate = dayOf(S); warm(n, -3); return again('They come back with far too much, and watch until you start.', 1); } });
    if (would(G, id, 'table') && hour(S) > 9 && hour(S) < 19 && S.table !== dayOf(S)) comforts.push({ is: 'a chair at dinner', t: '“Is there room at your table tonight?”', s: 'Dinner at seven, as their guest', f: () => { S.table = dayOf(S); S.tableWith = S.parties[p.party].ids.slice(); return again('“There’s always a chair. Seven o’clock. Wear something nice.”', 1); } });
    if (would(G, id, 'shower') && me.neat < 72) comforts.push({ is: 'a shower', t: '“Could I possibly use your shower?”', s: `Cabin ${p.cabin}`, f: () => { me.neat = 100; n.know.cabin = 1; warm(n, -4); emit(G, 'washed', {}); c.n += 3; return again('“Is yours broken too?” Everyone’s is, apparently. There are little soaps.', 1); } });
    if (would(G, id, 'sofa') && !S.sofa && (hour(S) > 15 || hour(S) < 3)) comforts.push({ is: 'a sofa', t: '“Would you mind if I slept on your sofa?”', s: `Cabin ${p.cabin}, until nine`, f: () => { const D = Math.floor((S.t + 540) / 1440); S.sofa = { cabin: p.cabin, until: D * 1440 + 540 }; n.know.cabin = 1; warm(n, -4); return again(pick(S, ['“Is it the neighbours? It’s always the neighbours. Come whenever. I’ll leave it on the latch.”', '“Snoring?” they say, with deep sympathy.'])); } });
    if (would(G, id, 'spare') && n.plate !== dayOf(S)) gift(comforts, { is: 'some food', t: '“Anything going spare?”', s: 'Food, probably', f: () => { give(G, { k: 'food', n: id === 'anders' ? 'Three warm tomatoes' : id === 'winston' ? 'A bowl of club olives' : id === 'sal' ? 'A baked potato, enormous' : 'Leftovers, in foil', v: 34 }); n.plate = dayOf(S); return again('It appears from under the counter, and nobody mentions it.', 1); } });
  }
  opts.push(...favours);
  if (comforts.length > 2) { const is = comforts.map(o => o.is), all = `${is.slice(0, -1).join(', ')} or ${is.at(-1)}`; opts.push({ t: 'Ask a favour', s: all[0].toUpperCase() + all.slice(1), f: () => ({ who: id, text: '“Go on,” they say. “What is it?”', opts: [...comforts, { t: 'Never mind', bye: 1, f: () => ({ ...scene, heart: 0 }) }] }) }); } else opts.push(...comforts);
  opts.push({ t: c.left > 0 ? 'Leave it there' : 'Let them get on', bye: 1, f: () => leave(G, id, c) });
  // What you're trying to do, and how long they'll stay: every question takes one, whichever it is. Nobody stops for a uniform.
  if (!crewMe || p.crew) hint = [hint, !c.n && !hint && p.t.some(t => !n.used.includes(t)) && 'Find something they like to talk about.', c.left > 0 ? `They’ve time for ${c.left} more.` : ran && 'That’s enough for now.'].filter(Boolean).join(' ');
  const scene = { who: id, text, good, hint, heart, opts }; return scene;
}
// After the name of the place. Nobody says the same as anybody else until they've all been used.
const HOME = ['Have you been? No. Nobody has.', 'You’d know it if you’d been through it.', 'It’s all right. It’s home.', 'Born and stayed.', 'It’s nicer than it sounds.', 'Somebody has to be from there.', 'Everybody’s got a cousin there. Ask them.', 'It was bigger when I was small.', 'I left once. I went back.', 'They moved the post office. That was the news.', 'The weather’s not what you’d go for.', 'It’s on the way to somewhere else.'];
// After the number of the cabin.
const DOOR = ['The door sticks. You have to mean it.', 'Somebody next door sings.', 'The pipes start at six.', 'There’s a picture of a ship in it, in case we forget.', 'It’s bigger than our first flat.', 'I say it out loud when I leave, so I can find it again.', 'It has a lamp nobody can turn off.', 'I got lost twice yesterday.'];
const WHERE = ['“Oh, nice. Is yours damp?”', '“That’s down by the linen cupboard, isn’t it.”', '“Lovely.” They won’t remember. Or they will.', '“Then you’ll have heard the pipes.” You say you have.', '“We asked for that one. They said it was taken.” That seems to settle something.', '“Is that the side with the view?” You say it depends what they mean by view.', '“I’ll never remember that,” they say, and say it twice under their breath.', '“And do they do your towels?” You say they do. So far it’s going well.'];
function askCabin(G, id, c, text, notes) {
  const S = G.S, n = S.npc[id], p = G.P[id], opts = [];
  const nums = [...new Set([S.told, 306, ...shuffle(S, CABINS.map(k => k.num)).slice(0, 4)].filter(Boolean))].slice(0, 3);
  for (const num of S.told ? nums.slice(0, 2) : nums.slice(1, 4).concat(nums[0]).slice(0, 3)) opts.push({ t: `“${num}.”`, s: theirsNow(S, num) || (S.told === num ? 'What you’ve been telling people' : S.flags.manifest ? (S.cabins[num].party?.length ? 'Somebody’s in there' : 'Nobody’s booked in there') : S.told ? 'A different story' : 'Pick one and stick to it. They compare notes'), f: () => {
    n.told = num; if (!S.told) S.told = num; S.stats.stories++; c.n++;
    if (num === p.cabin) { n.sus = 92; n.cool = 0; mark(G, id, 'own', 92); return { who: id, text: '“No,” they say slowly. “We’re in ' + num + '.”', opts: [{ t: 'Laugh as if it’s a joke', p: .35, f: () => { if (chance(S, .35)) { n.sus = 45; n.told = 'vague'; return menu(G, id, c, 'They laugh too, a bit late.'); } startReport(G, id, 'own'); return { who: id, text: 'They don’t laugh.', opts: [{ t: 'Oh no', f() {} }] }; } }] }; }
    if (Math.abs(num - p.cabin) === 1) { const empty = !S.cabins[num].party?.length; n.sus = Math.min(100, n.sus + (empty ? 24 : 38)); mark(G, id, 'next', 24); return menu(G, id, c, empty ? `“Next to us? We thought that was empty.” They think about it. “You’re very quiet.”` : `“But that’s next door to us,” they say. “I thought that was ${G.P[S.cabins[num].party[0]].n.split(' ').pop()}.”`); }
    return menu(G, id, c, deal(S, 'cabin', WHERE));
  } });
  opts.push({ t: '“Oh, down the end somewhere.”', s: 'Nothing to remember, but they’ll wonder a bit', f: () => { n.sus = Math.min(100, n.sus + 7 + p.nosy * 12); c.n++; return menu(G, id, c, p.nosy > .6 ? '“Which end?”' : '“They all look the same, don’t they.”'); } });
  return { who: id, text: text + '\n“And where have they put you?”', ...notes, opts };
}
function learnFact(G, id) {
  const S = G.S, p = G.P[id], n = S.npc[id], todo = ['home', 'job', 't0', 't1'].filter(k => !n.know[k]);
  n.know.name = 1;
  if (!todo.length) return null;
  const k = pick(S, todo); n.know[k] = 1;
  return { home: `Somebody asks ${first(p)} about ${p.home}. That’s home, then.`, job: `“You wouldn’t think it,” somebody’s saying, “but ${first(p)} ${p.job}.”`, t0: `“${p.tale[0]}”`, t1: `“${p.tale[1]}”` }[k];
}
// Gossip about somebody else aboard.
function learnOther(G, id) {
  const S = G.S, others = shuffle(S, Object.keys(S.npc).filter(o => o !== id && !G.P[o].crew && !G.P[o].kid && ['home', 'job', 't0', 't1'].some(k => !S.npc[o].know[k])));
  for (const o of others) {
    const q = G.P[o], n = S.npc[o], todo = ['home', 'job', 't0', 't1'].filter(k => !n.know[k]);
    const k = pick(S, todo); n.know[k] = 1; n.know.name = 1;
    return { home: `${q.n}, you know, the ${q.d[0].toLowerCase()}${q.d.slice(1)}. From ${q.home}, of all places.`, job: `See ${q.n}? ${q.p === 'she' ? 'She' : 'He'} ${q.job}.`, t0: `Don’t get ${q.n} started on ${TOPICS[q.t[0]].toLowerCase()}.`, t1: `If you want to get on with ${q.n}, it’s ${TOPICS[q.t[1]].toLowerCase()}. Trust me.` }[k];
  }
  return null;
}
function intercept(G, id) {
  const S = G.S, n = S.npc[id], p = G.P[id], lv = level(S), opts = [];
  n.hold = S.t + 2;
  const go = (t, s, base, yes) => { const pp = clamp(base - p.strict * .2 - lv * .06 - (n.talkedDown || 0) * .3); opts.push({ t, s, p: pp, f: () => { n.talkedDown = (n.talkedDown || 0) + 1; n.hold = S.t + 1; if (chance(S, pp)) { n.mode = null; n.sus = 22; n.cool = S.t + 300; n.go = true; return { who: id, text: yes, opts: [{ t: 'Breathe', f() {} }] }; } n.mode = 'report'; return { who: id, text: 'They shake their head and keep walking.', opts: [{ t: 'Let them go', f() {} }] }; } }); };
  go('“Please. I can explain.” Then explain, badly', '', .58, 'It takes a while. Somewhere in the middle they stop looking at the desk and start looking at you.');
  go('“You’re right to say something. I’d do the same.”', 'Sound like someone who’d know the purser', .5 + (S.me.neat > 70 ? .14 : -.1), '“Well,” they say. “As long as somebody’s dealing with it.”');
  const l = S.lost.find(l => l.who === id && l.got === 1), li = S.me.bag.findIndex(b => b.k === 'lost' && b.id === l?.id);
  if (li >= 0) opts.push({ t: '“Before you do: is this yours?”', s: S.me.bag[li].n, p: .97, f: () => { S.me.bag.splice(li, 1); l.got = 2; n.mode = null; n.sus = 0; n.cool = S.t + 900; n.go = true; n.hold = S.t + 1; warm(n, 46); return { who: id, text: 'They’ve quite forgotten what they were going to say to the purser.', good: grown(G, id), opts: [{ t: 'Good', f() {} }] }; } });
  opts.push({ t: 'Let them go', bye: 1, f: () => { n.hold = 0; } });
  return { who: id, text: p.crew ? '“I’m sorry. I have to tell someone. It’s the rules.”' : '“I’m just going to have a word with the purser,” they say, not looking at you. “It’s probably nothing.”', opts, tense: 1 };
}

// ---------- the front desk, and the gangway ----------
export function deskScene(G, id) {
  const S = G.S, n = S.npc[id], p = G.P[id], N = S.noshow, opts = [], kind = id === 'bea', know = S.flags.nohome, takes = kind ? .96 : .7;
  n.hold = S.t + 2;
  const bad = (text, hint) => { n.sus = 100; n.hold = S.t + 1; startReport(G, id, 'desk'); return { who: id, text, hint, opts: [{ t: 'Walk away', f() {} }] }; }, back = () => { n.hold = S.t + 1; n.sus = Math.min(60, n.sus + 5); };
  if (S.flags.noshow && !S.flags.joined && (S.flags.burnt || 0) < 2) opts.push({ t: `“${N.n}. ${N.cabin}.”`, s: know ? `From ${N.home}. You know this one` : 'They’ll ask your home town, and you don’t know it', f: () => {
    const towns = shuffle(S, [N.home, ...shuffle(S, ['Duluth', 'Halifax', 'Cork', 'Tucson', 'Leeds', 'Toledo', 'Savannah'].filter(h => h !== N.home)).slice(0, 2)]);
    return { who: id, text: kind ? '“Oh! We had you down as not coming.” She’s typing. “I just need your home town. For the form.”' : '“We had you down as not boarding,” says Mr. Finch, and uncaps his pen. “Home town?”', tense: 1, opts: [...towns.map(t => ({ t: `“${t}.”`, s: know && t === N.home ? 'You know this one' : '', p: !know ? takes / 3 : t === N.home ? takes : .02, f: () => {      // a guess is one in three, whichever you press
      const ok = t === N.home && chance(S, takes);
      n.hold = S.t + 1;
      if (!ok) {
        S.used.desk = S.t + 1440; S.flags.burnt = (S.flags.burnt || 0) + 1; if (t === N.home) S.flags.nohome = 1;
        return bad(t === N.home && kind ? '“That’s right,” she says. “And you’ve been aboard since when, exactly? Only it’s very quiet up there.” She’s looking past you, for Mr. Finch.' : t === N.home ? '“That’s right,” he says. “And you’ve been aboard since when, exactly? Only you haven’t eaten.” He knows. He counted.' : kind ? '“Hm. That’s not what I’ve got.” She’s stopped smiling. “I’ll just get Mr. Finch.”' : '“No,” says Mr. Finch, very quietly.', S.flags.burnt > 1 || today(S).last ? 'That name’s no use now.' : `They’ll be watching for that name. Try once more tomorrow${t === N.home ? '' : ', with the right town'}.`);
      }
      S.id = { n: N.n, cabin: N.cabin, since: S.t }; S.told = N.cabin; give(G, { k: 'idcard', n: `Key card, ${N.n}` });
      S.cabins[N.cabin].slept = 0; const was = Math.min(S.count, 16); S.count -= was; S.ledger.push({ t: S.t, n: was < 1 ? 0 : -Math.round(was), text: `${N.n}, ${N.cabin}: aboard after all. ${was < 1 ? 'One less to look for' : 'That accounts for a good deal'}.` });
      emit(G, 'count', { n: -was }); emit(G, 'id', {}); calm(n);
      return { who: id, text: kind ? `“There you go. Sorry about the photo, it just does that.” It’s a picture of a thumb. The card says ${N.n}, ${N.cabin}.` : `He turns the ledger round and writes it in. “Fifty-five,” says Mr. Finch, and shuts his eyes for a moment, like a man putting down a suitcase.`, opts: [{ t: `Be ${N.n}`, s: 'You have a cabin, a bed and a name', f() {} }] };
    } })), { t: '“I’ll come back when I’ve found my booking.”', s: 'They’ll wonder a bit', bye: 1, f: back }] };
  } });
  const alone = Object.keys(S.npc).filter(o => !G.P[o].crew && S.npc[o].know.name && S.npc[o].know.cabin && S.parties[G.P[o].party].ids.length === 1 && S.npc[o].room !== 'lobby').slice(0, 2);
  for (const o of alone) { const pp = clamp((kind ? .5 : .08) - level(S) * .1); opts.push({ t: `“${G.P[o].n}, ${G.P[o].cabin}.”`, s: 'They know what the passengers look like, more or less', p: pp, f: () => { n.hold = S.t + 1; if (!chance(S, pp)) return bad(`“You’re not ${G.P[o].n}.”`); give(G, { k: 'card', n: `${first(G.P[o])}’s key card`, cabin: G.P[o].cabin, who: o }); return { who: id, text: '“There you go. Try to keep hold of this one.”', opts: [{ t: 'Go', f() {} }] }; } }); }
  opts.push({ t: S.flags.noshow || alone.length ? '“Never mind. Found it.”' : '“Oh. Never mind. It’s in my other jacket.”', s: S.flags.noshow || alone.length ? '' : 'You need a name first: someone who’s on the list and isn’t here', bye: 1, f: back });
  return { who: id, text: kind ? '“Lost your card? No problem. What’s the name?”' : '“Your key card,” says Mr. Finch. “Lost. I see. Name?”', opts };
}
// Who has the gangway: the bosun, or Ms. Dragan when she's in the Lobby at a port of call, or nobody.
export function onGate(G) { const S = G.S, gil = S.npc.gil, on = gil.room === 'lobby' && gil.what === 'gate', dragan = S.npc.dragan.room === 'lobby'; return dragan && !today(S).last ? 'dragan' : on || dragan ? 'gil' : null; }
// What you get one go a day at, and where it's kept that you've had it. Being turned away with one leaves you the other.
const ONCE = { bluff: 'minute', porter: 'suitcase' };
export function gangwayScene(G) {
  const S = G.S, me = S.me, day = today(S), lv = level(S), who = onGate(G), opts = [], last = day.last;
  const fin = (kind, extra = {}) => end(G, last || goalDone(S) && S.goal.id !== 'passage' ? kind : 'early', { port: day.port, was: kind, gate: who, ...extra });
  const pages = S.goal.id === 'log' && Object.values(S.goal.shots).filter(Boolean).length, note = last || S.goal.done ? '' : { letter: 'You haven’t given Birdie the letter', ring: 'You haven’t got the ring', log: pages ? `You’ve ${pages} of 3 pages` : 'You haven’t got any of the pages' }[S.goal.id] || 'This isn’t where you were going';
  if (!who) {
    const desk = ['finch', 'bea'].find(o => S.npc[o].room === 'lobby' && awake(S, S.npc[o])), pp = desk ? clamp(.86 - lv * .13 - (me.neat < 40 ? .12 : 0) + (me.hat ? .05 : 0)) : 0;
    return { who: null, text: `There’s a gangway, a clipboard and an empty stool. Nobody’s on it.${desk ? ` ${desk === 'finch' ? 'Mr. Finch' : 'Bea'} is at the desk behind you, writing something down.` : ''}`, tense: desk ? 1 : 0, opts: [{ t: 'Walk off', s: [desk ? 'Don’t hurry' : '', note].filter(Boolean).join('. '), ...(desk ? { p: pp } : {}), f: () => { if (!desk || chance(S, pp)) return fin('lunch'); S.npc[desk].sus = 80; return challenge(G, desk, 'gate'); } }, { t: 'Not yet', bye: 1, f() {} }] };
  }
  const he = G.P[who].p, He = he === 'she' ? 'She' : 'He', him = he === 'she' ? 'her' : 'him', his = he === 'she' ? 'her' : 'his';
  const fail = (text, o) => { if (ONCE[o.kind]) S.used[ONCE[o.kind]] = S.t; S.tried = { kind: o.kind, p: o.p, who: o.who, better: better(o) }; S.npc[who].sus = 100; S.npc[who].odd = odd(G, who, 'gate'); if (who === 'dragan') return caughtScene(G, who, 'gate', text); startReport(G, who); return { who, text, opts: [{ t: 'Step back inside', f() {} }] }; };
  // What you had to show and didn't, if it was likelier than what you tried, for the last page. In a uniform, that's what you'd have had out of it.
  const better = tried => { const out = me.out; me.out = 'casual'; const o = gangwayScene(G).opts.filter(o => ['card', 'borrowed', 'family'].includes(o.kind) && o.kind !== tried.kind && o.p >= .5 && o.p > tried.p).sort((a, b) => b.p - a.p)[0]; me.out = out; return o && { kind: o.kind, p: o.p, who: o.who }; };
  const add = (t, s, pp, kind, extra, no) => { pp = clamp(pp - (me.neat < 40 ? .12 : 0)); const o = { t, s: [s, note].filter(Boolean).join('. '), p: pp, kind, who: extra.who, f: () => chance(S, pp) ? fin(kind, extra) : fail(no, o) }; opts.push(o); };
  // What takes nothing but nerve is one go a day each, whoever's there to see it: they tell each other.
  const spent = then => opts.push({ t: `${He}’s got ${his} eye on you now`, s: ['You get one go a day at that', then].filter(Boolean).join('. '), off: 1, f() {} });
  if (OUTFITS[me.out].k === 'pax') {
    if (S.id) add('Hand over your key card', `${S.id.n}, ${S.id.cabin}`, .98, 'card', {}, '');
    const card = me.bag.find(b => b.k === 'card');
    if (card) add('Hand over the card you borrowed', card.n, .8 - lv * .07, 'borrowed', { who: card.who }, `“You’ve gone ashore already,” ${he} says. “Ten minutes ago. Taller.”`);
    const f = Object.keys(S.npc).filter(o => !G.P[o].crew && !G.P[o].kid && (S.npc[o].ally || S.npc[o].warm >= 60)).sort((a, b) => (S.npc[b].ally ? 100 : 0) + S.npc[b].warm - (S.npc[a].ally ? 100 : 0) - S.npc[a].warm)[0];
    if (f) add(`Walk down with ${G.P[f].n}`, S.npc[f].room === 'ashore' ? `They’ve come back up for you${S.npc[f].ally ? '' : ', and think you’ve got a ticket'}` : S.npc[f].ally ? 'They’ve been waiting for you' : 'They think you’ve got a ticket', S.npc[f].ally ? .93 - lv * .04 : .66 - lv * .08, 'family', { who: f }, `“One card, two people,” ${he} says. “I can count to two.”`);
    if (S.used.minute !== undefined) spent(opts.length ? '' : 'Come back with a card or a friend');
    else add('“I’ll only be a minute.”', `${opts.length ? `${He}’ll want to see a card` : 'It’s all you’ve got'}, and you get one go a day`, .16 - lv * .04 + (S.npc.gil.warm > 40 ? .4 : 0), 'bluff', {}, `“Card,” ${he} says. You haven’t got one. ${He} can see you haven’t got one.`);
  } else if (S.used.suitcase !== undefined) spent('Come back in your own clothes, with a card or a friend');
  else add('Pick up a case and carry it down', 'As if it’s your job, and you get one go a day', .6 - lv * .1, 'porter', {}, `“Bags go off from the hold,” ${he} says. “Everyone knows that. Who are you?”`);
  opts.push({ t: 'Not yet', bye: 1, f() {} });
  return { who, text: who === 'dragan' ? 'Ms. Dragan has the gangway. She looks at every face, and then at every card, and then at the face again.' : 'The bosun has a stool, a clipboard and a machine that beeps. “Card, please. Mind the step.”', opts, tense: 1 };
}
