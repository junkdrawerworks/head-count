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
await page.evaluate(() => localStorage.setItem('head-count.prefs', JSON.stringify({ seen: { tour: 1 } }))); await page.reload(); await ready('lunch'); await off('lunch'); await page.waitForTimeout(400); assert.equal(await has('.post'), false); await page.reload(); assert.equal(await has('[data-do=continue]'), false); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('head-count.prefs')).found), { lunch: 1 }); await page.click('[data-do=new]'); await page.click('[data-do=start]'); assert.equal(await S('S.t < 980'), true);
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

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
