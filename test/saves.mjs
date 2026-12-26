// Nothing is lost: leaving in the middle of things, coming back, a second tab, a new voyage over an old one, a browser
// that keeps nothing, and a save that can't be read:   node test/saves.mjs   (needs Playwright)
import assert from 'node:assert/strict';
import { phone, base, until, sail, server } from './serve.mjs';

const { browser, ctx, page, problems } = await phone();
const S = (f, p = page) => p.evaluate(`(S => ${f})(headcount.G.S)`), has = (q, p = page) => p.isVisible(q);
const saved = (p = page) => p.evaluate(() => JSON.parse(localStorage.getItem('head-count.v1'))?.S ?? null), prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('head-count.prefs')));
const go = (p = page) => p.evaluate(() => document.querySelector('[data-do=resume]')?.click());      // the card you come back to, unless something's already come up
const back = async (p = page) => { await p.reload(); await p.click('[data-do=continue]'); await go(p); };
const settle = (p = page) => p.waitForTimeout(500);                   // a question, or a page that opens by itself, takes no taps at first
// Somebody walks up to you in whatever room you're in: beside you, and not believing a word of it.
const comes = (id, o = {}, p = page) => p.evaluate(([id, o]) => { const { G } = headcount, m = G.S.me; Object.assign(G.S.npc[id], { room: m.room, d: m.d, x: m.x + 18, lane: m.lane, wp: [], mode: 'approach', since: G.S.t, follow: 0, hold: 0, sus: 90, cool: 0, warm: 0, ...o }); }, [id, o]);
const asked = (p = page) => p.evaluate(() => headcount.G.scene && { who: headcount.G.scene.who, tense: !!headcount.G.scene.tense, ask: headcount.G.scene.ask, n: headcount.G.scene.opts.length });
await page.goto(base + '?test');

// Asked something, and the phone locks, or the tab goes, or you leave by the menu: the same minute, and they ask again.
for (const how of ['reload', 'menu', 'crash']) {
  await sail(page, { goal: 'passage' }); await page.evaluate(() => { headcount.G.S.t += 41; }); await comes('dragan'); await until(asked, 5000, 'she never asked'); const t = await S('S.t'), close = await S('S.stats.close'), n = await S('S.npc.dragan.challenged');
  assert.ok(Math.abs((await saved()).t - t) < .1, `${how}: not saved when the question came up`);
  if (how === 'reload') await page.reload(); else if (how === 'menu') { await page.click('[data-do=menu]'); await page.click('.sheet [data-do=home]'); }
  else { await page.evaluate(() => { headcount.G.S.t += 300; }); const kept = await page.evaluate(() => localStorage.getItem('head-count.v1')); await page.goto('about:blank'); await page.goto(base + '?test'); await page.evaluate(k => localStorage.setItem('head-count.v1', k), kept); await page.reload(); }
  await page.click('[data-do=continue]'); await go(); assert.ok(Math.abs(await S('S.t') - t) < 2, `${how}: came back ${t - await S('S.t')} minutes earlier`);
  await until(async () => (await asked())?.who === 'dragan', 5000, `${how}: leaving got you out of the question`); assert.ok(await S('S.t') - t < 3, 'she took her time'); assert.equal(await S('S.stats.close'), close, 'counted twice'); assert.equal(await S('S.npc.dragan.challenged'), n, 'it’s a harder question the second time');
}
// The waiter asks while you're sitting down to your dinner, and the phone goes. He's still asking, you're still sitting there, and it's still your dinner.
await sail(page, { goal: 'passage', t: 1440 + 1145, room: 'dining', me: { food: 20 } }); await page.evaluate(async () => {
  const { start } = await import(new URL('js/acts.js', document.baseURI)), { G } = headcount, S = G.S, ivo = S.npc.ivo; for (const n of Object.values(S.npc)) n.sus = 0; Object.assign(ivo, { room: 'dining', d: S.me.d, x: S.me.x + 40, wp: [], hold: 0, warm: 0 }); start(G, 'dinner');
  for (let i = 1; !G.scene && i < 60; i++) { S.r = i * 7919; Object.assign(S.me.busy, { asked: 0, left: 47 }); headcount.tick(G, .25); } headcount.refresh(true);
}); assert.deepEqual(await asked().then(a => [a.who, a.ask]), ['ivo', 1]); const at = await S('S.t'); await back(); await until(async () => (await asked())?.who === 'ivo', 3000, 'he forgot what he was asking'); assert.ok(await S('S.t') - at < 1); assert.equal(await S('S.me.busy.id'), 'dinner'); assert.equal(await S('S.used.dinner'), undefined);
await settle(); await page.evaluate(async () => { const { G } = headcount, o = G.scene.opts.find(o => o.p > .2); for (let i = 1; i < 200; i++) { G.S.r = i * 104729; const { chance } = await import(new URL('js/rng.js', document.baseURI)), was = G.S.r; if (chance(G.S, .15)) { G.S.r = was; break; } } document.querySelectorAll('.opt')[G.scene.opts.indexOf(o)].click(); });
await until(async () => /Carry on eating/.test(await page.textContent('#panel')), 3000, 'he wasn’t having it'); await settle(); await page.click('.opt'); assert.match(await page.textContent('.doing'), /dinner/); await page.evaluate(() => { for (let i = 0; i < 60 && headcount.G.S.me.busy; i++) { for (const n of Object.values(headcount.G.S.npc)) n.sus = 0; headcount.tick(headcount.G, 1); } }); assert.ok(await S('S.me.food > 80 && S.stats.meals === 1'), 'and after all that, no dinner');
// Caught is still caught. Somebody on the way to the purser is still on the way. Somebody only chatting gets on with it.
await page.evaluate(() => { const { G } = headcount; G.scene = null; Object.assign(G.S.npc.dragan, { mode: null, sus: 0 }); headcount.refresh(true); }); await comes('dragan'); await until(asked, 5000, 'she never asked');
await settle(); await page.evaluate(() => { const { G } = headcount, o = G.scene.opts[0]; G.S.r = 1; G.scene.opts = [{ ...o, f: () => headcount.caught(G, 'dragan', 'card') }]; headcount.refresh(true); }); await page.click('.opt');
assert.equal((await asked()).ask, 'card'); const opts = await page.locator('.opt').allTextContents(); await back(); await until(asked, 3000, 'she let you go'); assert.deepEqual(await page.locator('.opt').allTextContents(), opts);
const pal = await (async () => { await sail(page, { goal: 'letter', room: 'library' }); return page.evaluate(() => { const { G } = headcount, id = G.S.goal.who, m = G.S.me; G.S.t += 41; for (const k in G.S.npc) G.S.npc[k].sus = 0; Object.assign(G.S.npc[id], { room: m.room, d: m.d, x: m.x + 18, lane: m.lane, wp: [], hold: G.S.t + 200, what: 'sit', pose: 'stand', know: { name: 1 }, told: 'vague' }); headcount.refresh(true); return id; }); })();

// The letter goes over, and it stays over.
await page.click(`[data-do=talk][data-arg=${pal}]`); for (let i = 0; i < 6 && !await S('S.goal.done'); i++) { const l = page.locator('.opt', { hasText: 'I think this is for you' }); await (await l.count() ? l : page.locator('.opt')).first().click(); }
assert.ok(await S('S.goal.done')); const given = await S('S.t'); await back(); assert.ok(await S('S.goal.done') && await S('S.t') >= given, 'the letter came back'); await page.waitForTimeout(400); assert.equal(await asked(), null); assert.ok(await S(`(S.npc.${pal}.hold || 0) <= S.t`), 'they’d stand there for an hour');
await sail(page, { goal: 'passage' }); await page.evaluate(() => { const { G } = headcount, id = Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid), m = G.S.me; Object.assign(G.S.npc[id], { room: m.room, d: m.d, x: m.x + 18, lane: m.lane, mode: 'report', dest: 'lobby', hold: 0, wp: [['x', m.x + 500], ['d', 4]] }); headcount.refresh(true); }); await page.click('.person.hot'); assert.ok((await asked()).tense); await back(); await page.waitForTimeout(300);
assert.equal(await S("Object.values(S.npc).filter(n => n.mode === 'report').length"), 1, 'they forgot what they were going to say'); assert.equal(await S("Object.values(S.npc).filter(n => n.mode === 'approach').length"), 0);

// You come back to a short card, and nothing moves until you say: Carry on, or a room you tap.
for (const [how, o, says] of [['in a room', { room: 'bag' }, /You’re in the Baggage Hold in day clothes\./], ['asleep', { room: 'bag', me: { hidden: true, asleep: { q: 8.5, dirt: 1, until: 1440 + 1300 }, rest: 30 } }, /You’re asleep in the Baggage Hold\. You’ll wake about \d+:\d\d/], ['chased', { room: 'laundry' }, /Security is after you\..*You’re in the Laundry/], ['walking', { room: 'bag' }, /You’re on your way to the Lido Buffet/]]) {
  await sail(page, { goal: 'passage', t: 1440 + 700, ...o }); if (how === 'chased') await page.evaluate(() => { const { G } = headcount; G.S.chase = 'dragan'; Object.assign(G.S.npc.dragan, { room: null, d: 1, x: 1500, mode: 'chase', since: G.S.t, follow: 0, hold: G.S.t + 9, sus: 95 }); }); if (how === 'walking') await page.evaluate(() => headcount.go('lido'));
  await page.evaluate(() => dispatchEvent(new Event('pagehide'))); await page.reload(); await page.click('[data-do=continue]'); const t = await S('S.t'), card = await page.textContent('#panel'); assert.match(card, says, how); assert.match(card, /^Day 2, \d+:\d\d.*Get off at Port Amity on day 5, by 16:00.*Carry on$/, how); assert.equal(await page.locator('#panel button').count(), 1);
  await page.waitForTimeout(400); assert.equal(await S('S.t'), t, `${how}: the ship went on without you`); if (how === 'in a room') await page.evaluate(() => headcount.go('prom')); else await page.click('[data-do=resume]'); await until(() => S(`S.t > ${t}`), 3000, `${how}: it never started again`); assert.equal(await has('[data-do=resume]'), false);
}
// Put the phone away and she waits. Nothing's lost, and it's the ordinary pause you come back to.
await sail(page, { goal: 'passage', t: 1440 + 700 }); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); const put = await S('S.t'); assert.ok(Math.abs((await saved()).t - put) < .1); await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForTimeout(400); assert.equal(await S('S.t'), put, 'she sailed on by herself'); assert.equal(await page.getAttribute('#pause', 'aria-label'), 'Carry on'); await page.click('#pause'); await until(() => S(`S.t > ${put}`), 3000, 'she never started again');

// The purser's page is there again if you left before you'd read it, and the next one starts where it stopped.
await sail(page, { goal: 'passage', room: 'bag', t: 1440 + 1377, me: { hidden: true } }); await page.evaluate(() => headcount.evidence(headcount.G, 9, 'Laundry: a jacket short.')); await until(() => has('.ledger'), 9000, 'no page');
await back(); await until(() => has('.ledger'), 5000, 'the page never came back'); assert.match(await page.textContent('.ledger'), /a jacket short/); await settle(); await page.click('.sheet .big'); await page.waitForTimeout(300); assert.equal(await has('.ledger'), false); assert.equal(await S('S.audit'), false); assert.ok(await S('S.t - S.lastAudit < 9')); await back(); await page.waitForTimeout(500); assert.equal(await has('.ledger'), false, 'it came up again after you’d read it');

// A voyage that's over is over at once: the postcard's there, and nothing to carry on with, before the page about it is.
await page.evaluate(() => { headcount.end(headcount.G, 'card'); }); await until(async () => (await prefs())?.found.card === 1, 600, 'no postcard yet'); assert.equal(await saved(), null); await page.reload(); assert.equal(await has('[data-do=continue]'), false, 'a finished voyage was still there');

// A new voyage says what it ends, and asks twice.
await sail(page, { t: 2 * 1440 + 700, goal: 'passage' }); await page.click('[data-do=menu]'); await page.click('.sheet [data-do=home]'); const was = await saved(); await page.click('[data-do=new]');
assert.equal(await page.textContent('#over'), 'You have a voyage on day 3. Slipping aboard again ends it.'); await page.dblclick('[data-do=start]'); assert.deepEqual(await saved(), was, 'one press, or a double tap, and it was gone'); assert.match(await page.textContent('[data-do=start]'), /^Press again/); await page.waitForTimeout(400); await page.click('[data-do=start]'); assert.equal(await S('S.t < 980'), true); assert.ok((await saved()).t < 980);

// Two tabs. The one that opened it last has it; the other stops, says so, and never writes over it.
const two = await ctx.newPage(); two.setDefaultTimeout(15000); two.on('pageerror', e => problems.push(e.message)); await two.goto(base + '?test'); await two.click('[data-do=continue]');
await until(() => has('.sheet'), 5000, 'the first tab carried on'); assert.equal(await page.textContent('.sheet h2'), 'This voyage is open in another tab'); const stop = await S('S.t'); await page.waitForTimeout(300); assert.equal(await S('S.t'), stop);
await two.evaluate(() => { const { G } = headcount; G.S.stats.met = 20; while (G.S.t < 1440 + 600) { Object.assign(G.S.me, { food: 90, rest: 90, hidden: true }); G.S.count = 0; headcount.tick(G, 10); G.scene = null; G.S.audit = false; } }); await two.click('[data-do=menu]'); await two.click('.sheet [data-do=home]');
const late = await saved(); assert.equal(late.stats.met, 20); await page.evaluate(() => { dispatchEvent(new Event('pagehide')); }); assert.deepEqual(await saved(), late, 'the older tab wrote over it'); await settle(); await page.click('[data-do=home]'); assert.deepEqual(await saved(), late); assert.match(await page.textContent('[data-do=continue]'), /day 2/);
// Without the word from the browser that another tab has it, the next save finds out.
await two.click('[data-do=continue]'); await two.evaluate(() => { window.addEventListener('storage', e => e.stopImmediatePropagation(), true); const k = JSON.parse(localStorage.getItem('head-count.v1')); localStorage.setItem('head-count.v1', JSON.stringify({ ...k, tab: 'another' })); dispatchEvent(new Event('pagehide')); }); assert.equal(await two.textContent('.sheet h2'), 'This voyage is open in another tab');
// Carry on here, and it's the later one, in this tab now.
await settle(two); await two.click('.sheet [data-do=continue]'); assert.equal(await S('S.stats.met', two), 20); assert.equal(await has('.sheet', two), false);
// Every postcard is kept, whichever tab it came from, and a voyage finished in one can't come back from the other.
await page.reload(); await page.click('[data-do=continue]'); await until(() => has('.sheet', two), 5000, 'the second tab carried on'); await settle(two); await two.click('.sheet [data-do=continue]'); await until(() => has('.sheet'), 5000, 'the first tab carried on'); await two.evaluate(() => { headcount.end(headcount.G, 'family'); }); await until(() => has('.post', two), 5000, 'no ending');
assert.equal(await page.textContent('.sheet h2'), 'This voyage is open in another tab'); await settle(); await page.click('.sheet [data-do=continue]'); assert.equal(await has('[data-do=continue]'), false, 'it came back'); assert.equal(await saved(), null);
await page.click('[data-do=new]'); await page.click('[data-do=start]'); await page.click('[data-do=menu]'); await page.click('.sheet [data-do=sound]'); assert.deepEqual((await prefs()).found, { card: 1, family: 1 }, 'a postcard went missing'); await two.close();
// After your third you're told, once, that you can have fewer hints. Which you have is kept with your postcards, and is the same on the next voyage.
{ const again = async () => { await page.evaluate(() => { document.querySelector('.sheet[open]')?.close(); headcount.end(headcount.G, 'card'); }); await until(() => has('.post'), 5000, 'no ending'); await settle(); await page.click('.post ~ footer [data-do=home], footer [data-do=home]'); await page.click('[data-do=new]'); await page.click('[data-do=start]'); return /you can have fewer hints: it’s in the menu/.test(await page.textContent('#feed')); };
  assert.doesNotMatch(await page.textContent('#feed'), /fewer hints/, 'too soon'); assert.equal(await again(), true, 'nobody told you'); assert.equal(await again(), false, 'told twice');
  await page.click('[data-do=menu]'); await page.click('[data-do=hints]'); assert.equal((await prefs()).hints, 'few'); await page.reload(); await page.click('[data-do=continue]'); await go(); assert.equal(await has('.step'), false); await again(); assert.equal(await has('.step'), false); await page.click('[data-do=menu]'); assert.equal(await page.textContent('[data-do=hints]'), 'Hints: only when it’s urgent'); await page.click('[data-do=hints]'); assert.equal((await prefs()).hints, 'all'); }

// A save this game can't read is left alone, and there's a new voyage to be had.
for (const bad of ['{"S":{"v":1}}', 'not json', '{"S":{"v":1,"t":970,"days":[],"parties":[],"npc":{},"me":{}}}', '{"S":{"v":0,"t":970}}', '[]']) {
  await page.evaluate(() => { document.querySelector('.sheet[open]')?.close(); }); await page.goto('about:blank'); await page.goto(base + '?test'); await page.evaluate(b => localStorage.setItem('head-count.v1', b), bad); await page.reload(); assert.equal(await has('[data-do=continue]'), false, bad); await page.click('[data-do=new]'); assert.equal(await page.textContent('#over'), ''); await page.click('[data-do=start]'); assert.ok(await S('S.t < 980'), bad); assert.ok((await saved()).t < 980);
}
// A browser that keeps nothing says so, once, and leaving says what it costs.
const none = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await none.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } })); const bare = await none.newPage(); bare.setDefaultTimeout(15000); bare.on('pageerror', e => problems.push(e.message)); await bare.goto(base + '?test');
await bare.click('[data-do=new]'); await bare.click('[data-do=start]'); assert.match(await bare.textContent('#feed'), /This browser isn’t keeping anything/); await bare.evaluate(() => { document.getElementById('feed').innerHTML = ''; dispatchEvent(new Event('pagehide')); headcount.G.S.t += 50; }); await bare.waitForTimeout(300); assert.doesNotMatch(await bare.textContent('#feed'), /isn’t keeping/); assert.equal(await has('.sheet', bare), false);
await bare.click('[data-do=menu]'); assert.equal(await bare.textContent('.menu [data-do=home]'), 'Leave it, and lose the voyage');

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
