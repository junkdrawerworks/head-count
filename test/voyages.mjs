// Four kinds of player take whole voyages, and everything they're shown is read for mistakes. What the yellow box tells
// them is held to the ship as it stands. One test file per length of voyage uses this, so node runs them side by side.
import './nodom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';
import { actsHere, meal, MEALS } from '../js/acts.js';
import { goalSteps, endingText, won, GOALS } from '../js/goals.js';
import { guide, there, nextUp, untilLabel } from '../js/guide.js';
import { ROOMS } from '../js/ship.js';
import { reason, KEYS } from '../js/noticed.js';
import { restore, people, nameOf, canEnter, watchers, oddness, outOfPlace, inside, awake, today, hour } from '../js/world.js';
import { herePanel, scenePanel, needsBar, placesSheet, notebook, auditSheet, endSheet, shareText, dayAndTime } from '../js/ui.js';

const BAD = /undefined|NaN|\[object|null\b|Infinity/;

// Is what the box says so? That the room can be walked into, and the button it names is there once you have; that nobody
// is named before you've heard their name; and that a room it calls empty is.
export function truth(G, s) {
  const S = G.S, me = S.me, is = (ok, why) => assert.ok(ok, `${why}: “${s.do} ${s.why}” (${s.id}, minute ${Math.round(S.t)}, in ${me.room || me.at || 'the passage'})`), said = `${s.do} ${s.why}`;
  is(/[.”?]$/.test(s.do) && !/\.\.|\.”\.|  /.test(said) && s.do.length < 160 && said.length < 330, 'reads badly');
  if (s.act && s.act !== 'eatitem') {
    const door = !canEnter(G, s.room), here = me.room === s.room || door && me.at === s.room; is(ROOMS[s.room] && (!door || ['tray', 'knock'].includes(s.act)), 'can’t get in');
    if (here && !me.wp.length) { const a = actsHere(G).find(a => a.id === s.act && a.arg === s.arg); is(a, 'no such button'); is(s.do.includes(`“${a.label}”`) && !a.off, 'the button says something else'); }
    is(!['hide', 'shoot', 'passkey', 'tin', 'galley'].includes(s.act) || here || s.room === 'bridge' || !inside(G, s.room).some(id => awake(S, S.npc[id]) && id !== S.chase), 'somebody’s in there');
  } else if (s.room) is(canEnter(G, s.room) || s.id === 'report', 'can’t get in');
  if (s.room && !there(G, s)) is(!/^(Press|Tap) /.test(s.do), 'you aren’t there');
  if (s.use !== undefined) is(me.bag[s.use]?.k === 'outfit' && s.do.includes(me.bag[s.use].n) && (s.room || !watchers(G).length), 'can’t change here');
  if (s.act === 'eatitem') is(me.bag[s.arg]?.k === 'food', 'nothing to eat');
  if (/^Stay hidden/.test(s.do)) is(me.hidden, 'you aren’t');
  if (me.room && !me.wp.length && !['coming', 'report', 'chase', 'search'].includes(s.id) && watchers(G).some(id => oddness(G, id)[2] === 'zone')) is(!s.wait && !s.who && !['buffet', 'pocket', 'eatitem'].includes(s.act), 'the crew don’t let passengers in here');
  if (s.id === 'idle' && s.wait && me.room && !me.hidden) is(!outOfPlace(S), 'only the crew go in here');
  if (/Be up by 4:45/.test(said)) is(hour(S) > 12 || hour(S) < 4.76, 'it’s later than that');
  const desk = said.match(/front desk from about (\d+):(\d+)/), dawn = S.t - S.t % 1440; if (desk) is(!S.npc.bea.plan.some(p => p.what === 'desk' && p.t > S.t + 30 && p.t < dawn + desk[1] * 60 + +desk[2] - 40), 'she’s there sooner than that');
  // The button for waiting that it names is there, says the same, and is for something that hasn't happened yet: a meal when it starts, and nothing at all once she's as good as sailed.
  if (s.wait && !s.hot) is(s.do.includes(`“${s.until ? untilLabel(s.until) : 'Wait an hour'}”`) && !S.chase, 'nothing to press');
  for (const u of [s.until, nextUp(G)]) if (u) { is(!S.tour && u.t > S.t && u.t - S.t < 1440 && u.t < (S.days.length - 1) * 1440 + 960 && /^Wait until (.{3,30}, )?\d+:\d\d$/.test(untilLabel(u)), `“${untilLabel(u)}”`); const m = MEALS.find(m => m[0] === u.n); if (m) is(u.t % 1440 === m[1] * 60, 'that isn’t when it starts'); }
  for (const id in G.P) if (!G.P[id].crew && nameOf(G, id) !== G.P[id].n) is(!said.includes(G.P[id].n), 'you haven’t heard that name');
  if (!S.flags.noshow) is(!said.includes(S.noshow.n), 'you haven’t heard that name');
  if (S.flags.joined || S.flags.wire) is(s.id !== 'papers', 'they’re aboard, or on their way');
  if (today(S).last && s.act === 'gangway' && hour(S) < 12.6) is(s.open || s.gate >= .5, 'that’s a long shot, and lunch is coming');
}

// Nothing left over: whatever just ended has let go of everybody it had hold of. Checked after every step.
export function clean(G) {
  const S = G.S, me = S.me, is = (ok, why) => assert.ok(ok, `${why} (minute ${Math.round(S.t)}, in ${me.room || me.at || 'the passage'})`); if (G.scene) is(G.scene.opts.length, `nothing to answer: ${G.scene.text}`); if (G.scene || S.over) return;
  is(me.wp.length || !(me.d % 1), 'you’re standing between decks'); is(!(me.room && me.at), 'in a room, and at a door'); is(!(me.wp.length && (me.hidden || me.asleep)), 'walking, and hidden or asleep'); is(!(me.asleep && me.busy), 'asleep, and busy');
  is(me.wp.length || !me.goal || me.room === me.goal || me.at === me.goal, 'on the way somewhere, and standing still');
  is(!S.muster || S.t <= S.muster.to + 1, 'the muster never ended'); is(!S.sofa || S.t <= S.sofa.until + 1, 'the sofa’s still yours after nine');
  const after = Object.keys(S.npc).filter(id => S.npc[id].mode === 'chase'); is(S.chase ? after.includes(S.chase) : !after.length, `${S.chase || 'nobody'} is after you, and ${after.join() || 'nobody'} is running`);
  for (const id in S.npc) { const n = S.npc[id]; is(n.wp.length || !(n.d % 1) || n.mode, `${id} is standing between decks`); is(n.plan.length, `${id} has nothing to do`); is(!(n.hold > S.t + (n.mode === 'report' ? 5 : 15)) || me.busy?.arg === id, `${id} is standing still for ${Math.round(n.hold - S.t)} minutes`); is(!n.mode || S.t - n.since < 90, `${id} has been on the way to ${n.mode} for an hour and a half`); }
}

// Do the words agree with the ship? s is everything on show: a line that's just come up, a scene, or a page of the Notebook.
const SELF = { vane: /Captain Vane takes/, bea: /Bea has the front desk/, finch: /Mr\. Finch does the count/, pell: /Old Pell has the bridge/, odette: /Odette in the laundry/, gil: /[Tt]he bosun (has the gangway|looks in|won’t look)/ };
export function agrees(G, what, s) {
  const S = G.S, h = hour(S), is = (ok, why) => assert.ok(ok, `${why}: “${s.slice(0, 300)}” (${what}, minute ${Math.round(S.t)}, in ${S.me.room || S.me.at || 'the passage'})`);
  is(!/(Enjoy your|Good) evening/.test(s) || h >= 16 || h < 4, 'it isn’t evening'); is(!/(Enjoy your|Good) morning/.test(s) || h >= 4 && h < 12, 'it isn’t morning'); is(!/Enjoy your afternoon/.test(s) || h >= 12 && h < 17, 'it isn’t afternoon');
  is(!/(?<!Evening\. )\bMorning\./.test(s) || h >= 4 && h < 12, 'it isn’t morning');      // Evening. Morning. Whichever.
  is(!/yesterday/.test(s) || S.t > 1440 + 240 || /tale/.test(what), 'there wasn’t a yesterday'); is(!/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\b/.test(s) || what !== 'said', 'nobody knows what day of the week it is');
  is(!S.flags.joined || !/never boarded|never came|Did not board/.test(s), 'they’re aboard'); is(!/\b[Ii]n the (Promenade|Sun Deck|Pool|Bridge|Lifeboat)\b/.test(s), 'you’d say “on” or “at”');
  is(!/^(Bosun|Purser|Captain|Security|Man|Woman|Girl|Boy|Twin|Teenager) [a-z]/.test(s), 'who? The, or a');
}
function agreesScene(G) {
  const S = G.S, s = G.scene, id = s.who, p = id && G.P[id], is = (ok, why) => assert.ok(ok, `${why}: “${s.text}” (${id}, minute ${Math.round(S.t)}, in ${S.me.room || S.me.at || 'the passage'})`); agrees(G, 'scene', s.text); for (const o of s.opts) agrees(G, 'answer', `${o.t} ${o.s || ''}`);
  if (SELF[id]) is(!SELF[id].test(s.text), 'talking about themselves as somebody else'); if (p && s.tense) { const says = s.text.match(/”? (he|she) says\b/); is(!says || says[1] === p.p, 'the wrong pronoun'); }
  if (/Keith’s right there/.test(s.text)) is(S.npc.keith.room === S.me.room && awake(S, S.npc.keith), 'he isn’t'); if (/Keith’s on shift/.test(s.text)) is(S.npc.keith.room !== 'ashore' && awake(S, S.npc.keith), 'he isn’t');
  if (id === 'weiss') is(S.npc.weiss.room !== 'ashore', 'she’s ashore'); if (s.ask === 1 && S.npc[id].spoke) is(!/can’t place you|think we’ve met|who are you with/i.test(s.text), 'you’ve talked');
  for (const o of s.opts) { const t = `${o.t} ${o.s || ''}`; if (/from the buffet/.test(t)) is(meal(hour(S)), 'there’s no buffet on'); if (/your table tonight/.test(t)) is(!today(S).last && hour(S) < 19, 'there’s no dinner to come'); if (/You know this one|you don’t know it/.test(t)) is(!S.flags.joined, 'they’re aboard'); if (/right there/.test(t) && s.ask === 1) is(Object.keys(G.P).some(f => o.t.includes(G.P[f].n) && awake(S, S.npc[f]) && S.npc[f].room === S.me.room), 'they aren’t'); }
}

// The last player does what the box says, having pressed “Go for this” on each of the ways off in turn.
const AIMS = ['card', 'family', 'borrowed', 'trunk', 'porter', 'lunch', 'job'];
export function voyages(voyage, seeds) {
  const goals = Object.keys(GOALS); for (const goal of goals) for (const style of ['random', 'shy', 'social', 'box']) test(`${voyage}, ${goal}, ${style}`, () => sail(voyage, goal, style, seeds));
  for (const [i, aim] of AIMS.entries()) test(`${voyage}, going for ${aim}`, () => { const ends = [0, 1, 2].flatMap(k => sail(voyage, goals[(i + k) % 4], 'box', [seeds[k % seeds.length] + 20], aim)); if (voyage !== 'long' || !['card', 'trunk'].includes(aim)) assert.ok(ends.includes(aim), `${aim}: ${ends}`); });      // a week is long enough for a name to be claimed, or for a trunk to be a coin toss
}
function sail(voyage, goal, style, seeds, aim) {
  let wins = 0; const ends = [];
  for (const seed of seeds) {
    let n = 0, was0 = null; const seen = new Set();
    const read = (what, s) => { if (seen.has(s)) return; seen.add(s); assert.ok(!BAD.test(s), `${what} (seed ${seed}): ${s.match(new RegExp('.{0,80}(' + BAD.source + ').{0,80}'))?.[0]}`); };
    const { G, log } = play({ seed, voyage, goal, style, aim, check(G) {
      const S = G.S, m = S.me; n++; clean(G);
      for (const k of ['food', 'rest', 'neat']) assert.ok(m[k] >= 0 && m[k] <= 100, `${k} is ${m[k]}`);
      assert.ok(S.count >= 0 && S.count <= 100 && Number.isFinite(S.t) && Number.isFinite(m.x) && Number.isFinite(m.d), 'the numbers are off');
      for (const id in S.npc) assert.ok(Number.isFinite(S.npc[id].x) && Number.isFinite(S.npc[id].d) && Number.isFinite(S.npc[id].sus), `${id} is nowhere`);
      for (const e of G.out) if (e.text) { read('said', e.text); agrees(G, 'said', e.text); }
      // Nobody comes over, or goes to report you, without something to say about you.
      for (const id in S.npc) if (['approach', 'report'].includes(S.npc[id].mode)) assert.ok(KEYS.includes(S.npc[id].odd?.k) && reason(S.npc[id].odd).length > 9, `${id} is on the way to ${S.npc[id].mode} for no reason`);
      if (G.scene?.ask === 1) assert.ok(G.scene.saw, `no reason for: ${G.scene.text}`);
      if (G.scene) { read('scene', scenePanel(G)); if (G.scene !== was0) { was0 = G.scene; agreesScene(G); } }
      else if (n % 5 === 0) read('panel', herePanel(G, { allFolk: true }));
      if (n % 40 === 0) { read('needs', needsBar(G)); read('places', placesSheet(G)); for (const t of ['people', 'today', 'why', 'count']) { const page = notebook(G, t); read(t, page); if (t !== 'people') agrees(G, t, page); if (t === 'today') assert.equal(page.match(/<h3>((Day|Night) \d+) of/)[1], dayAndTime(S).split(',')[0], 'two different days'); } read('audit', auditSheet(G)); }
      const was = n % 25 ? '' : JSON.stringify(S), s = guide(G); read('advice', `${s.do} ${s.why}`); agrees(G, 'advice', `${s.do} ${s.why}`); if (was) assert.equal(JSON.stringify(S), was, 'looking at the box changed the voyage');
      if (!G.scene && !m.busy && !m.asleep && !S.over) truth(G, s);
    } });
    if (style === 'box') assert.deepEqual(log.misses, [], `buttons that weren’t there on arrival (seed ${seed})`); wins += won(G.S);
    assert.ok(G.S.over, `never ended (seed ${seed}): ${log.loop || 'ran out of turns at ' + G.S.t}`); ends.push(G.S.over.kind);
    read('the end', endSheet(G, true)); read('result', shareText(G)); assert.ok(endingText(G).length);
    const back = restore(JSON.parse(JSON.stringify(G.S))); assert.equal(Object.keys(back.P).length, 54); assert.ok(people(G.S));
  }
  if (style === 'box' && !aim) assert.ok(wins * 2 >= seeds.length, `did as the box said, and won ${wins} of ${seeds.length}`);
  return ends;
}
