// Goes aboard, walks about, changes, talks, saves and comes back, and gets caught, all by pressing what's on the page:
//   node test/e2e.mjs   (needs Playwright)
import assert from 'node:assert/strict';
import { phone, base, until, server } from './serve.mjs';

const { browser, page, problems } = await phone();
await page.goto(base + '?test&seed=5');
await page.evaluate(() => document.fonts.ready);
const fits = async where => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel, .body')].every(e => e.scrollWidth <= e.clientWidth + 1)), true, `${where} scrolls sideways on a phone`);
const S = f => page.evaluate(`(S => ${f})(headcount.G.S)`), tap = q => page.click(q), wait = (f, what, ms = 15000) => until(() => S(f), ms, what);
const press = async (room, dy = -26) => { const [x, y] = await page.evaluate(([room, dy]) => { const h = headcount, r = h.rooms[room], b = document.getElementById('ship').getBoundingClientRect(), [x, y] = h.V.toScreen(r.cx, 640 - r.d * 72 + dy); return [b.left + x, b.top + y]; }, [room, dy]); await page.touchscreen.tap(x, y); };
await fits('the front page');

// Aboard: pick a face, a voyage and a reason.
await tap('[data-do=new]'); await fits('the first form');
await tap('label:has([name=face][value="3"])'); await tap('label:has([name=goal][value=letter])'); await tap('[data-do=start]');
assert.deepEqual(await S('[S.me.face, S.voyage, S.goal.id, S.me.room]'), [3, 'weekend', 'letter', 'bag']);
await fits('the game');

// What you're doing stays on one line whatever it is and however small the phone, and opens the page that says more.
for (const [width, height] of [[390, 844], [360, 640], [844, 390], [1280, 800]]) {
  await page.setViewportSize({ width, height });
  const lines = await page.evaluate(() => { const h = headcount, was = h.G, out = []; for (const goal of ['passage', 'letter', 'ring', 'log']) for (const t of [1000, 3 * 1440 + 700]) for (const done of [false, true]) { const G = h.newGame({ seed: 5, voyage: 'cruise', goal }); if (t > 1440) G.S.days = G.S.days.slice(0, 4), G.S.days[3] = { ...G.S.days[3], last: true, port: 'Port Amity', events: [] }; G.S.t = t; G.S.goal.done = done; h.begin(G); h.refresh(true); const a = document.getElementById('aim'); out.push([a.textContent, a.scrollWidth <= a.clientWidth && a.offsetHeight < 34 && a.offsetHeight > 24]); } h.begin(was); h.refresh(true); return out; });
  for (const [t, ok] of lines) assert.ok(ok, `at ${width} wide this isn’t one line: ${t}`); assert.ok(new Set(lines.map(l => l[0])).size >= 8);
}
await page.setViewportSize({ width: 390, height: 844 });
await tap('#aim'); assert.equal(await page.getAttribute('[role=tab][data-arg=why]', 'aria-selected'), 'true', 'tapping it didn’t open the Why page'); assert.match(await page.textContent('.steps'), /past the bosun/); await page.keyboard.press('Escape');

// A trunk has better clothes in it. Tapping a room in the picture walks you there, and so does the list.
await tap('[data-id=trunk]'); await wait("S.me.neat > 70 || S.flags.trunk", 'the trunk never opened');
await tap('[data-do=places]'); await fits('the list of rooms'); await tap('[data-do=go][data-arg=library]');
await tap('#speed'); await wait("S.me.room === 'library'", 'never got to the Library');
await until(async () => await page.textContent('.panel h2') === 'Library', 3000, 'the page doesn’t say Library');
await page.waitForTimeout(700); await press('obs'); await wait("S.me.goal === 'obs' || S.me.room === 'obs'", 'tapping a room didn’t go there'); await wait("S.me.room === 'obs'", 'never got to the Lookout Lounge');

// Someone to talk to: a passenger, put beside you.
const pal = await page.evaluate(() => { const { G, rooms } = headcount, id = Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid), m = G.S.me; Object.assign(G.S.npc[id], { room: m.room, x: m.x + 20, d: m.d, lane: .5, wp: [], mode: null, hold: G.S.t + 200, sus: 0, what: 'sit', pose: 'stand' }); headcount.refresh(true); return id; });
await tap(`[data-do=talk][data-arg=${pal}]`); assert.ok(await page.isVisible('.opt'), 'nobody said anything');
const stopped = await S('S.t'); await page.waitForTimeout(400); assert.equal(await S('S.t'), stopped, 'the clock ran on while you talked');
for (let i = 0; i < 12 && await page.evaluate(() => !!headcount.G.scene); i++) await tap('.opt:last-child');
assert.equal(await page.evaluate(() => !!headcount.G.scene), false, 'no way out of the conversation');

// The notebook.
await tap('[data-do=notebook]'); for (const t of ['people', 'today', 'why', 'count']) { await tap(`[role=tab][data-arg=${t}]`); await fits('the notebook, ' + t); } await page.keyboard.press('Escape');

// Paused is paused; then leave and come back to the same place.
await tap('#pause'); const at = await S('S.t'); await page.waitForTimeout(300); assert.equal(await S('S.t'), at, 'pausing didn’t');
await tap('[data-do=menu]'); await tap('.sheet [data-do=home]'); assert.ok(await page.isVisible('[data-do=continue]'), 'the voyage wasn’t kept');
await page.reload(); await tap('[data-do=continue]'); assert.ok(Math.abs(await S('S.t') - at) < 5 && await S('S.goal.id') === 'letter', 'came back to a different voyage');

// The purser's page at eleven at night, and an ending: a postcard, and nothing left to carry on with.
await page.evaluate(() => { const { G } = headcount; G.scene = null; Object.assign(G.S.me, { room: 'bag', d: 1, x: 1300, hidden: true, wp: [], asleep: null, busy: null }); for (const id in G.S.npc) Object.assign(G.S.npc[id], { mode: null, sus: 0 }); while (G.S.t % 1440 < 1378) { G.S.me.food = G.S.me.rest = 90; headcount.tick(G, 2); G.scene = null; } headcount.evidence(G, 9, 'Laundry: a jacket short.'); });
await until(() => page.isVisible('.ledger'), 15000, 'the purser never wrote up his book'); await fits('the purser’s page'); assert.match(await page.textContent('.ledger'), /a jacket short/); await tap('.sheet .big');
await tap('[data-do=menu]'); await tap('[data-do=giveup]'); await tap('[data-do=giveup]'); await until(() => page.isVisible('.post'), 5000, 'no ending'); await fits('the ending'); await tap('.sheet [data-do=home]');
assert.equal(await page.isVisible('[data-do=continue]'), false, 'a finished voyage was still there'); await tap('.gates [data-do=album]'); assert.equal(await page.locator('.cards li:not(.un)').count(), 1); await fits('the postcards');

// The yellow box: it takes you to the room it names, puts the button first and rings it, and leaves the pressing to you.
const scene = (o = {}) => page.evaluate(({ t = 1440 + 768, room = 'library', goal = 'letter', me = {} }) => {
  const h = headcount, G = h.newGame({ seed: 8, voyage: 'cruise', goal }), S = G.S, r = h.rooms[room];
  while (S.t < t) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true }); S.count = 0; h.tick(G, Math.min(5, t - S.t)); G.scene = null; S.audit = false; }
  Object.assign(S.me, { room, d: r.d, x: r.cx + 14, lane: .75, wp: [], hidden: false, food: 41, rest: 70, neat: 83, ...me }); G.out.length = 0; h.begin(G);
}, o);
const inView = q => page.evaluate(q => { const b = document.querySelector(q)?.getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(); return !!b && b.top >= p.top - 1 && b.bottom <= p.bottom + 1; }, q);
for (const how of ['box', 'arrow', 'T']) {
  await scene(); assert.match(await page.textContent('.step'), /^Go to the Lido Buffet and press “Have lunch”.*Take me there$/); assert.ok(await page.isVisible('#point'), 'the Lido is out of the picture, and no arrow');
  if (how === 'box') await tap('.step'); else if (how === 'arrow') await tap('#point'); else await page.keyboard.press('t');
  assert.equal(await S('S.me.goal'), 'lido', `${how} didn’t set off`); await until(async () => /On your way$/.test(await page.textContent('.step')), 3000, 'it doesn’t say you’re on your way');
}
await tap('#speed'); await wait("S.me.room === 'lido' && !S.me.wp.length", 'never got to the Lido Buffet'); await tap('#pause'); await until(async () => /^Press “Have lunch”/.test(await page.textContent('.step')), 3000, 'the box didn’t name the button');
assert.match(await page.textContent('.acts .act:first-child'), /^Have lunch/); assert.ok(await page.isVisible('.act.next:first-child'), 'the button isn’t ringed'); assert.equal(await page.isVisible('#point'), false);
for (const [width, height] of [[390, 844], [360, 640], [844, 390], [1280, 800]]) {
  await page.setViewportSize({ width, height }); await page.waitForTimeout(200); await tap('.step'); assert.equal(await S('!!S.me.busy'), false, 'the box pressed the button itself'); await page.waitForTimeout(100); assert.ok(await inView('.act.next'), `the button is out of sight at ${width} by ${height}`);
  assert.ok(await page.evaluate(() => { const c = document.getElementById('clock'); return c.scrollWidth <= c.parentElement.clientWidth; }), `the time is cut off at ${width} by ${height}`); await fits(`the box at ${width}`);
}
await page.setViewportSize({ width: 390, height: 844 }); await tap('.act.next'); assert.equal(await S('S.me.busy.label'), 'Have lunch');
// Somebody to talk to is picked out in the list, which can be a long way down it; so is what to eat in your bag.
await scene({ room: 'lido', me: { food: 90 } }); await until(async () => /^Tap .* and talk.*Show me who$/.test(await page.textContent('.step')), 3000, 'nobody to talk to at lunch'); await tap('#pause'); await tap('.step'); await page.waitForTimeout(100); assert.ok(await inView('.person.next'), 'the box didn’t show who'); assert.equal(await page.evaluate(() => !!headcount.G.scene), false);
await scene({ t: 1440 + 660, me: { food: 20 } }); await until(async () => /^Press “Eat .*in your bag below.*Show me$/.test(await page.textContent('.step')), 3000, 'starving, with a sandwich'); await tap('#pause'); await tap('.step'); await page.waitForTimeout(100); assert.ok(await inView('.bag .next'), 'the box didn’t show the sandwich');
// With nothing to do it's the Wait button, and waiting stops when there's something to do again.
await scene({ t: 1440 + 690, me: { food: 59, hidden: true }, goal: 'passage', room: 'bag' }); await page.evaluate(() => { headcount.G.S.stats.met = 20; headcount.G.S.id = { n: headcount.G.S.noshow.n, cabin: headcount.G.S.noshow.cabin }; headcount.refresh(true); });
assert.match(await page.textContent('.step'), /Press “Wait an hour”/); assert.ok(await page.isVisible('#wait.next')); await tap('#wait'); await until(async () => await page.textContent('#wait') === 'Wait an hour', 15000, 'never stopped waiting'); assert.ok(await S('S.t') < 1440 + 735, 'waited straight through the start of lunch');

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
