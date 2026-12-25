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

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
