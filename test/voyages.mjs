// Four kinds of player take whole voyages, and everything they're shown is read for mistakes. What the yellow box tells
// them is held to the ship as it stands. One test file per length of voyage uses this, so node runs them side by side.
import './nodom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';
import { actsHere } from '../js/acts.js';
import { goalSteps, endingText, won, GOALS } from '../js/goals.js';
import { guide } from '../js/guide.js';
import { ROOMS } from '../js/ship.js';
import { reason, KEYS } from '../js/noticed.js';
import { restore, people, nameOf, canEnter, watchers, inside, awake, today, hour } from '../js/world.js';
import { herePanel, scenePanel, needsBar, placesSheet, notebook, auditSheet, endSheet, shareText } from '../js/ui.js';

const BAD = /undefined|NaN|\[object|null\b|Infinity/;

// Is what the box says so? That the room can be walked into, and the button it names is there once you have; that nobody
// is named before you've heard their name; and that a room it calls empty is.
export function truth(G, s) {
  const S = G.S, me = S.me, is = (ok, why) => assert.ok(ok, `${why}: “${s.do} ${s.why}” (${s.id}, minute ${Math.round(S.t)}, in ${me.room || me.at || 'the passage'})`), said = `${s.do} ${s.why}`;
  is(/[.”?]$/.test(s.do) && !/\.\.|  /.test(said) && s.do.length < 160 && said.length < 330, 'reads badly');
  if (s.act && s.act !== 'eatitem') {
    const door = !canEnter(G, s.room), here = me.room === s.room || door && me.at === s.room; is(ROOMS[s.room] && (!door || ['tray', 'knock'].includes(s.act)), 'can’t get in');
    if (here && !me.wp.length) { const a = actsHere(G).find(a => a.id === s.act && a.arg === s.arg); is(a, 'no such button'); is(s.do.includes(`“${a.label}”`) && !a.off, 'the button says something else'); }
    is(!['hide', 'shoot', 'passkey', 'tin', 'galley'].includes(s.act) || here || s.room === 'bridge' || !inside(G, s.room).some(id => awake(S, S.npc[id]) && id !== S.chase), 'somebody’s in there');
  } else if (s.room) is(canEnter(G, s.room) || s.id === 'report', 'can’t get in');
  if (s.use !== undefined) is(me.bag[s.use]?.k === 'outfit' && s.do.includes(me.bag[s.use].n) && (s.room || !watchers(G).length), 'can’t change here');
  if (s.act === 'eatitem') is(me.bag[s.arg]?.k === 'food', 'nothing to eat');
  if (/^Stay hidden/.test(s.do)) is(me.hidden, 'you aren’t');
  if (s.wait && !s.hot) is(/“Wait an hour”/.test(s.do) && !S.chase, 'nothing to press');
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

export function voyages(voyage, seeds) {
  for (const goal of Object.keys(GOALS)) for (const style of ['random', 'shy', 'social', 'box']) test(`${voyage}, ${goal}, ${style}`, () => {
    let wins = 0;
    for (const seed of seeds) {
      let n = 0; const seen = new Set();
      const read = (what, s) => { if (seen.has(s)) return; seen.add(s); assert.ok(!BAD.test(s), `${what} (seed ${seed}): ${s.match(new RegExp('.{0,80}(' + BAD.source + ').{0,80}'))?.[0]}`); };
      const { G, log } = play({ seed, voyage, goal, style, check(G) {
        const S = G.S, m = S.me; n++; clean(G);
        for (const k of ['food', 'rest', 'neat']) assert.ok(m[k] >= 0 && m[k] <= 100, `${k} is ${m[k]}`);
        assert.ok(S.count >= 0 && S.count <= 100 && Number.isFinite(S.t) && Number.isFinite(m.x) && Number.isFinite(m.d), 'the numbers are off');
        for (const id in S.npc) assert.ok(Number.isFinite(S.npc[id].x) && Number.isFinite(S.npc[id].d) && Number.isFinite(S.npc[id].sus), `${id} is nowhere`);
        for (const e of G.out) if (e.text) read('said', e.text);
        // Nobody comes over, or goes to report you, without something to say about you.
        for (const id in S.npc) if (['approach', 'report'].includes(S.npc[id].mode)) assert.ok(KEYS.includes(S.npc[id].odd?.k) && reason(S.npc[id].odd).length > 9, `${id} is on the way to ${S.npc[id].mode} for no reason`);
        if (G.scene?.ask === 1) assert.ok(G.scene.saw, `no reason for: ${G.scene.text}`);
        if (G.scene) read('scene', scenePanel(G));
        else if (n % 5 === 0) read('panel', herePanel(G, { allFolk: true }));
        if (n % 40 === 0) { read('needs', needsBar(G)); read('places', placesSheet(G)); for (const t of ['people', 'today', 'why', 'count']) read(t, notebook(G, t)); read('audit', auditSheet(G)); }
        const was = n % 25 ? '' : JSON.stringify(S), s = guide(G); read('advice', `${s.do} ${s.why}`); if (was) assert.equal(JSON.stringify(S), was, 'looking at the box changed the voyage');
        if (!G.scene && !m.busy && !m.asleep && !S.over) truth(G, s);
      } });
      if (style === 'box') assert.deepEqual(log.misses, [], `buttons that weren’t there on arrival (seed ${seed})`); wins += won(G.S);
      assert.ok(G.S.over, `never ended (seed ${seed}): ${log.loop || 'ran out of turns at ' + G.S.t}`);
      read('the end', endSheet(G, true)); read('result', shareText(G)); assert.ok(endingText(G).length);
      const back = restore(JSON.parse(JSON.stringify(G.S))); assert.equal(Object.keys(back.P).length, 54); assert.ok(people(G.S));
    }
    if (style === 'box') assert.ok(wins * 2 >= seeds.length, `did as the box said, and won ${wins} of ${seeds.length}`);
  });
}
