// What the game does back: the picture, the walk off the ship, sounds, captions and keys, on a phone and with a mouse:
//   node test/feel.mjs   (needs Playwright)
import assert from 'node:assert/strict';
import { pw, base, until, sail, server } from './serve.mjs';

const browser = await pw.chromium.launch(), problems = [], SEEN = JSON.stringify({ seen: { mark: 1, count: 1, page: 1, tour: 1 } });
const open = async (o = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', ...o }), page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.addInitScript(s => { if (!localStorage.getItem('head-count.prefs')) localStorage.setItem('head-count.prefs', s); }, SEEN); await page.goto(base + '?test&seed=8'); await page.evaluate(() => document.fonts.ready); return page;
};
const page = await open(), S = (f, p = page) => p.evaluate(`(S => ${f})(headcount.G.S)`), has = (q, p = page) => p.evaluate(q => !!document.querySelector(q), q);

// ---------- the picture ----------
// The colour of the picture at a place on the ship, after a frame.
const colour = (x, y, p = page) => p.evaluate(async ([x, y]) => { const { V } = headcount; V.drag = true; V.x = x; V.y = y; V.clamp(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const [a, b] = V.toScreen(x, y), c = V.canvas.getContext('2d').getImageData(Math.round(a * V.dpr), Math.round(b * V.dpr), 1, 1).data; V.drag = false; return [...c].slice(0, 3); }, [x, y]);
const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), light = a => a[0] + a[1] + a[2];
// When the lights go out the ship goes dark, and the sky and the sea don't.
await sail(page, { t: 1440 + 700, room: 'bag', goal: 'passage', me: { hidden: true } }); await page.click('#pause');
{ const PLACES = { sky: [[1600, 60], [1500, 200], [60, 250], [200, 60]], ship: [[1465, 300], [1120, 300], [690, -20], [1546, 412], [300, 640], [92, 380], [1472, 340]] }, look = async () => { const o = {}; for (const k in PLACES) { o[k] = []; for (const at of PLACES[k]) o[k].push(await colour(...at)); } return o; };
  const before = await look(); await page.evaluate(() => { headcount.G.S.dark = 1e9; }); const after = await look();
  PLACES.sky.forEach((at, i) => assert.ok(apart(before.sky[i], after.sky[i]) < 40, `the sky at ${at} went dark with the ship: ${before.sky[i]} to ${after.sky[i]}`)); PLACES.ship.forEach((at, i) => assert.ok(light(after.ship[i]) < 170, `a light left on at ${at}: ${after.ship[i]}`));
  await page.evaluate(() => { headcount.G.S.dark = 0; }); const again = await look(); PLACES.ship.forEach((at, i) => assert.ok(apart(before.ship[i], again.ship[i]) < 6, `${at} stayed dark`)); }

// ---------- leaving ----------
// In port there's a way off, with a sign over it that's lit once you can use it.
const sign = () => colour(975, 640 - 4 * 72 - 50);
for (const [t, lit] of [[1440 + 700, null], [2 * 1440 + 700, true], [4 * 1440 + 480, false], [4 * 1440 + 530, true]]) { await sail(page, { t, room: 'bag', goal: 'passage', me: { hidden: true } }); const c = await sign(); assert.equal(apart(c, [23, 104, 109]) < 25 ? true : apart(c, [93, 81, 105]) < 25 ? false : null, lit, `the sign at ${t}: ${c}`); }
// You walk off the way you'd expect: through the door, with your friend if it's a friend who's taking you. The postcard is yours from the first step.
const ready = async (kind, p = page, day = 4) => {
  await sail(p, { t: day * 1440 + 570, room: 'lobby', goal: 'passage', me: { x: 905 } });
  await p.evaluate(kind => { const { G, refresh } = headcount, S = G.S, pal = Object.keys(S.npc).find(i => !G.P[i].crew && !G.P[i].kid); if (kind === 'family') { S.npc[pal].ally = 1; S.npc[pal].warm = 95; S.npc[pal].know.name = 1; } if (kind === 'lunch') for (const id in S.npc) if (S.npc[id].room === 'lobby') Object.assign(S.npc[id], { room: 'mess', d: 1, wp: [], hold: 1e9 }); if (kind === 'card') S.id = { n: S.noshow.n, cabin: S.noshow.cabin, since: 1 }; S.me.bag = S.me.bag.filter(b => b.k !== 'card'); refresh(true); [...document.querySelectorAll('.act')].find(b => /gangway/.test(b.textContent)).click(); }, kind);
  await until(() => p.evaluate(() => !!headcount.G.scene), 9000, 'nobody on the gangway, and no gangway'); await p.waitForTimeout(500);
}, off = (kind, p = page) => p.evaluate(kind => { const { G } = headcount, i = G.scene.opts.findIndex(o => ({ card: /your key card/, family: /^Walk down with/, lunch: /^Walk off$/ })[kind].test(o.t)); G.S.r = 7; document.querySelectorAll('.opt')[i].click(); return [G.S.over?.kind, performance.now()]; }, kind);
for (const kind of ['card', 'family', 'lunch', 'early']) {
  const how = kind === 'early' ? 'card' : kind; await ready(how, page, kind === 'early' ? 2 : 4); let ended; for (let i = 0; i < 8 && !ended; i++) { [ended] = await off(how); if (!ended) { await page.evaluate(() => { headcount.G.scene = null; }); await ready(how, page, kind === 'early' ? 2 : 4); } } assert.equal(ended, kind);
  assert.equal(await page.evaluate(() => localStorage.getItem('head-count.v1')), null); assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('head-count.prefs')).found))[kind] >= 1, 'no postcard till you’re off');
  await page.waitForTimeout(700); assert.equal(await has('.post'), false, `${kind}: you never saw yourself go`); assert.match(await page.textContent('#panel'), kind === 'family' ? /^Down the gangwayWith .+, arm in arm\./ : /^Down the gangwayDon’t look back/); assert.equal(await page.locator('#panel button').count(), 0, 'something else to press');
  assert.equal(await page.evaluate(() => { const { V, G } = headcount; return V.leave.k > .15 && V.leave.k < .9 && !!V.leave.who === !!G.S.over.who; }), true);
  if (kind === 'family') await until(() => has('.post'), 5000, 'you walked off and that was all');
  else if (kind === 'lunch') { await page.keyboard.press('Enter'); await until(() => has('.post'), 400, 'a key didn’t skip it'); }
  else { await page.touchscreen.tap(...(kind === 'card' ? [195, 820] : [195, 300])); await until(() => has('.post'), 400, 'a tap didn’t skip it'); await page.waitForTimeout(300); assert.equal(await page.textContent('.sheet h2').then(t => t !== 'Notebook'), true); }
  // And there's nothing of it left behind for the front page or the next voyage.
  await page.waitForTimeout(500); await page.click('.sheet [data-do=home]'); if (kind === 'card') { await page.click('[data-do=new]'); await page.click('[data-do=start]'); assert.equal(await S('S.t < 980'), true); } assert.deepEqual(await page.evaluate(() => [headcount.V.leave, headcount.V.busy, document.getElementById('app').dataset.view]), [null, false, kind === 'card' ? 'game' : 'title']);
}
// Shut the page half way down and the postcard's kept, and the voyage is over. If you'd rather things kept still, there's no walk at all.
await page.evaluate(s => localStorage.setItem('head-count.prefs', s), SEEN); await page.reload(); await ready('lunch'); await off('lunch'); await page.waitForTimeout(400); assert.equal(await has('.post'), false); await page.reload(); assert.equal(await has('[data-do=continue]'), false); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('head-count.prefs')).found), { lunch: 1 }); await page.click('[data-do=new]'); await page.click('[data-do=start]'); assert.equal(await S('S.t < 980'), true);
{ const calm = await open({ reducedMotion: 'reduce' }); await ready('lunch', calm); await off('lunch', calm); assert.equal(await calm.evaluate(() => headcount.V.leave), null); await until(() => has('.post', calm), 1500, 'no ending'); await calm.context().close(); }

// ---------- things that used to finish in silence ----------
const heard = (p = page) => p.evaluate(() => headcount.heard.splice(0)), feed = (p = page) => p.evaluate(() => [...document.querySelectorAll('#feed p:not(.out)')].map(p => p.textContent)), act = (re, p = page) => p.locator('.act', { hasText: re }).first().click(), calm = (p = page) => p.evaluate(() => { for (const id in headcount.G.S.npc) headcount.G.S.npc[id].sus = 0; });
// It says what you've got, there's a sound, and it lights up in your bag, once.
await sail(page, { t: 1440 + 500, room: 'c301', goal: 'passage' }); await page.evaluate(() => { const { G, refresh } = headcount; G.S.me.at = 'c301'; G.S.me.room = null; G.S.trays[301] = 'Half a club sandwich'; for (const id in G.S.npc) if (G.S.npc[id].d === G.S.me.d) G.S.npc[id].hold = 1e9; refresh(true); }); await heard();
await act('Take what’s left'); await until(() => page.evaluate(() => headcount.G.S.me.bag.some(b => b.n === 'Half a club sandwich')), 5000, 'no sandwich'); await page.waitForTimeout(60); assert.ok((await feed()).includes('Half a club sandwich. It’s in your bag.')); assert.ok((await heard()).includes('bag'));
const lit = () => page.evaluate(() => [...document.querySelectorAll('.bag li')].filter(l => l.getAnimations().length).map(l => l.textContent)); await until(async () => /^Eat Half a club sandwich×$/.test((await lit()).join()), 1000, 'it didn’t light up'); await page.evaluate(() => headcount.refresh(true)); assert.equal((await lit()).length, 1, 'drawing the panel again put it out'); await page.waitForTimeout(1500); await page.evaluate(() => headcount.refresh(true)); assert.equal((await lit()).length, 0, 'it lit up again');
// A locked door says so, and rattles. That isn't news, so it isn't in the Notebook.
await sail(page, { t: 1440 + 700, room: 'bridge', goal: 'passage' }); await heard(); await page.evaluate(() => headcount.go('capt')); await until(async () => { await calm(); return S('S.me.at === "capt"'); }, 9000, 'never got to the Captain’s door'); await page.waitForTimeout(50); assert.ok((await heard()).includes('lock')); assert.ok((await feed()).includes('Locked.')); assert.ok(!(await S('(S.said || []).some(e => e.text === "Locked.")')));
// What only tells you no leaves the speed alone.
await sail(page, { t: 1440 + 760, room: 'lido', goal: 'passage', me: { bag: [{ k: 'outfit', o: 'formal', n: 'Evening clothes' }] } }); await calm(); await page.click('#speed'); await page.click('.bag [data-do=use]'); assert.match((await feed()).join(), /^Not with people watching/); assert.equal(await page.textContent('#speed'), '3×'); assert.ok((await heard()).includes('warn'));

// ---------- being noticed, and chased ----------
const alone = () => page.evaluate(() => { const { S } = headcount.G; for (const id in S.npc) Object.assign(S.npc[id], { sus: 0, mode: null, cool: 1e9, hold: 0 }); S.me.food = S.me.rest = S.me.neat = 90; }), speedOf = () => page.textContent('#speed');
// Two soft notes when somebody begins to wonder, once for each of them, and no caption.
await sail(page, { t: 1440 + 700, room: 'library', goal: 'passage' }); await alone(); await page.waitForTimeout(300); await heard();
const wonder = sus => page.evaluate(sus => { const { S } = headcount.G, n = S.npc.p4a; Object.assign(n, { room: 'library', d: S.me.d, x: S.me.x + 30, wp: [], hold: 1e9, pose: 'stand', cool: 1e9, sus }); return n.sees; }, sus);
await until(() => wonder(0), 9000, 'they never saw you'); const said = await feed(); await wonder(55); await until(async () => (await heard()).includes('seen'), 2000, 'no notes'); assert.deepEqual((await feed()).filter(t => !said.includes(t)), []); await wonder(0); await page.waitForTimeout(150); await wonder(55); await page.waitForTimeout(1700); assert.ok(!(await heard()).includes('seen'), 'twice for the same person');
// A warning slows you down until it's come to nothing. If you've picked a speed since, that's your speed.
await alone(); await page.click('#speed'); await page.click('#speed'); assert.equal(await speedOf(), '9×'); const warn = () => page.evaluate(() => { headcount.G.S.npc.gil.mode = 'report'; headcount.G.out.push({ type: 'say', text: 'The bosun is going to tell the purser.', tone: 'bad' }); }); await warn(); await until(async () => await speedOf() === '1×', 1000, 'it didn’t slow down');
await page.evaluate(() => { Object.assign(headcount.G.S.npc.gil, { hold: 1e9, wp: [['d', 0]], since: headcount.G.S.t }); }); await page.waitForTimeout(4600); if (await S('!!S.npc.gil.mode')) assert.equal(await speedOf(), '1×', 'back to full speed with him on his way'); await alone(); await until(async () => await speedOf() === '9×', 7000, 'it stayed slow for good');
await warn(); await until(async () => await speedOf() === '1×', 1000, 'it didn’t slow down'); await alone(); await page.click('#speed'); await page.waitForTimeout(4800); assert.equal(await speedOf(), '3×', 'it changed the speed you’d picked');
// After you: a red edge and a heartbeat, quicker the nearer they are. Both stop when it does, and when the ship does.
const edge = () => page.evaluate(() => getComputedStyle(document.querySelector('.stage'), '::before').display === 'block'), chase = far => page.evaluate(far => { const { S } = headcount.G, n = S.npc.dragan; Object.assign(S.me, { room: null, d: 5, x: 900, wp: [], hidden: false }); Object.assign(n, { mode: 'chase', since: S.t, follow: 0, hold: 1e9, room: null, d: 5, x: 900 + far, wp: [], sus: 100 }); S.chase = 'dragan'; }, far), beats = async () => { await heard(); await page.waitForTimeout(2600); return (await heard()).filter(k => k === 'heart').length; };
await alone(); assert.equal(await edge(), false); await chase(620); const slow = await beats(); assert.equal(await edge(), true); await chase(60); const quick = await beats(); assert.ok(slow >= 2 && quick > slow, `${slow} beats far off, ${quick} near`); await page.click('#pause'); assert.ok(await beats() <= 1); await page.click('#pause');
await page.evaluate(() => { headcount.G.S.chase = null; headcount.G.S.npc.dragan.mode = null; }); await page.waitForTimeout(250); assert.equal(await edge(), false); assert.equal(await beats(), 0); await chase(400); await page.waitForTimeout(250); await page.click('[data-do=menu]'); await page.click('.sheet [data-do=home]'); assert.equal(await edge(), false, 'a red edge on the front page'); assert.equal(await beats(), 0);
// The engine: loud at the bottom of the ship, quiet in port, and off when the lights are. The sea's louder when it's rough.
const noise = o => page.evaluate(async o => { const { G } = headcount, S = G.S; Object.assign(S, { t: o.t, dark: o.dark ? 1e9 : 0 }); Object.assign(S.me, { room: null, d: 0 }); S.days.forEach(d => { d.rough = !!o.rough; }); return headcount.noise(); }, o);
await sail(page, { t: 1440 + 700, room: 'library', goal: 'passage' }); { const sea = 1440 + 700, port = 2 * 1440 + 700, [at, inn, dark, rough] = [await noise({ t: sea }), await noise({ t: port }), await noise({ t: sea, dark: 1 }), await noise({ t: sea, rough: 1 })]; assert.ok(at[1] === 1 && inn[1] < .5 && inn[1] > 0 && dark[1] === 0 && rough[0] > at[0] && inn[0] < at[0], JSON.stringify([at, inn, dark, rough])); }

// ---------- captions ----------
// A line is there for as long as the ship's moving, not the clock on the wall: paused, in a question or with the Notebook open, it waits.
const line = (text, tone) => page.evaluate(([text, tone]) => { headcount.G.out.push({ type: 'say', text, tone }); }, [text, tone]), shown = async t => (await feed()).includes(t);
await sail(page, { t: 1440 + 700, room: 'library', goal: 'passage' }); await alone(); await line('The bosun’s about.', 'warn'); await until(() => shown('The bosun’s about.'), 1000, 'no line'); await page.click('#pause'); await page.waitForTimeout(15000); assert.ok(await shown('The bosun’s about.'), 'it went while the ship was paused');
await page.click('#pause'); await page.click('[data-do=notebook]'); await page.waitForTimeout(5000); await page.keyboard.press('Escape'); assert.ok(await shown('The bosun’s about.'), 'it went behind the Notebook'); await until(async () => !await shown('The bosun’s about.'), 6500, 'it never went'); await until(async () => await page.locator('#feed p').count() === 0, 2000, 'it’s still in the way');
// Tap one and it's the Notebook, at what just happened, with the last dozen. One that's only just come up under your finger isn't what you were pressing.
await page.evaluate(() => { headcount.G.S.said = []; for (let i = 1; i <= 14; i++) headcount.G.out.push({ type: 'say', text: `Line ${i}.` }); }); await until(() => shown('Line 14.'), 1000, 'no lines'); await page.waitForTimeout(400); const lineBox = await page.locator('#feed p').last().boundingBox(); await page.touchscreen.tap(lineBox.x + 20, lineBox.y + 12);
assert.equal(await page.textContent('.sheet h2'), 'Notebook'); assert.deepEqual(await page.evaluate(() => { const all = [...document.querySelectorAll('#said ~ .lines, #said ~ .before .lines')].slice(0, 2).map(l => [...l.querySelectorAll('span')].map(e => e.textContent)); return [all[0], all[1].length, all[1].at(-1)]; }), [['Line 14.', 'Line 13.', 'Line 12.'], 9, 'Line 3.']); assert.equal(await page.isVisible('#said'), true);
await page.click('.before summary'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await line('And one more, right under your finger.'); await until(() => shown('And one more, right under your finger.'), 1000, 'no line'); await page.evaluate(() => { document.querySelector('#feed p:last-child').born = performance.now() + 5000; }); const under = await page.locator('#feed p').last().boundingBox(); await page.touchscreen.tap(under.x + 30, under.y + 12); assert.equal(await has('.sheet h2'), false, 'a line got in the way of a tap');

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
