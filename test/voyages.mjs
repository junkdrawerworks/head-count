// Three kinds of player take whole voyages, and everything they're shown is read for mistakes. One test file per
// length of voyage uses this, so node runs them side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';
import { actsHere } from '../js/acts.js';
import { advice, goalSteps, endingText, GOALS } from '../js/goals.js';
import { restore, people } from '../js/world.js';
import { herePanel, scenePanel, needsBar, placesSheet, notebook, auditSheet, endSheet, shareText } from '../js/ui.js';

const BAD = /undefined|NaN|\[object|null\b|Infinity/;
globalThis.document ||= { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => k === 'canvas' ? {} : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true }), toDataURL: () => 'data:,' }) };

export function voyages(voyage, seeds) {
  for (const goal of Object.keys(GOALS)) for (const style of ['random', 'shy', 'social']) test(`${voyage}, ${goal}, ${style}`, () => {
    for (const seed of seeds) {
      let n = 0; const seen = new Set();
      const read = (what, s) => { if (seen.has(s)) return; seen.add(s); assert.ok(!BAD.test(s), `${what} (seed ${seed}): ${s.match(new RegExp('.{0,80}(' + BAD.source + ').{0,80}'))?.[0]}`); };
      const { G, log } = play({ seed, voyage, goal, style, check(G) {
        const S = G.S, m = S.me; n++;
        for (const k of ['food', 'rest', 'neat']) assert.ok(m[k] >= 0 && m[k] <= 100, `${k} is ${m[k]}`);
        assert.ok(S.count >= 0 && S.count <= 100 && Number.isFinite(S.t) && Number.isFinite(m.x) && Number.isFinite(m.d), 'the numbers are off');
        for (const id in S.npc) assert.ok(Number.isFinite(S.npc[id].x) && Number.isFinite(S.npc[id].d) && Number.isFinite(S.npc[id].sus), `${id} is nowhere`);
        for (const e of G.out) if (e.text) read('said', e.text);
        if (G.scene) read('scene', scenePanel(G));
        else if (n % 5 === 0) read('panel', herePanel(G, { allFolk: true }));
        if (n % 40 === 0) { read('needs', needsBar(G)); read('places', placesSheet(G)); for (const t of ['people', 'today', 'why', 'count']) read(t, notebook(G, t)); read('audit', auditSheet(G)); }
        read('advice', advice(G)); goalSteps(G); actsHere(G);
      } });
      assert.ok(G.S.over, `never ended (seed ${seed}): ${log.loop || 'ran out of turns at ' + G.S.t}`);
      read('the end', endSheet(G, true)); read('result', shareText(G)); assert.ok(endingText(G).length);
      const back = restore(JSON.parse(JSON.stringify(G.S))); assert.equal(Object.keys(back.P).length, 54); assert.ok(people(G.S));
    }
  });
}
