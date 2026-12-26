// Goes aboard, walks about, changes, talks, saves and comes back, and gets caught, all by pressing what's on the page:
//   node test/e2e.mjs   (needs Playwright)
import assert from 'node:assert/strict';
import { phone, base, until, sail, server } from './serve.mjs';

const { browser, page, problems } = await phone();
await page.goto(base + '?test&seed=5');
await page.evaluate(() => document.fonts.ready);
const fits = async where => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel, .body')].every(e => e.scrollWidth <= e.clientWidth + 1)), true, `${where} scrolls sideways on a phone`);
const S = f => page.evaluate(`(S => ${f})(headcount.G.S)`), tap = q => page.click(q), wait = (f, what, ms = 15000) => until(() => S(f), ms, what);
const press = async (room, dy = -26) => { const [x, y] = await page.evaluate(([room, dy]) => { const h = headcount, r = h.rooms[room], b = document.getElementById('ship').getBoundingClientRect(), [x, y] = h.V.toScreen(r.cx, 640 - r.d * 72 + dy); return [b.left + x, b.top + y]; }, [room, dy]); await page.touchscreen.tap(x, y); };
const settle = () => page.waitForTimeout(500);                        // what comes up by itself takes no taps at first
await fits('the front page');

// Aboard: pick a face, a voyage and a reason.
await tap('[data-do=new]'); await fits('the first form');
await tap('label:has([name=face][value="3"])'); await tap('label:has([name=goal][value=letter])'); await tap('[data-do=start]');
assert.deepEqual(await S('[S.me.face, S.voyage, S.goal.id, S.me.room]'), [3, 'weekend', 'letter', 'bag']);
await fits('the game');
// The first voyage has a tour in the yellow box. It's still there after a reload, and still counting. When you've done with an idea
// it says so for a moment, and between one and the next it says how many you've done.
const tourAt = async () => (await page.textContent('#panel')).match(/First voyage, (\d) of 6(?! done)/)?.[1] ?? null; assert.equal(await tourAt(), '1'); assert.ok(await page.isVisible('.idea'));
await settle(); await tap('.step'); const line = async (re, what) => until(async () => re.test(await page.textContent('.tour')), 5000, what);
await page.evaluate(() => { const { G } = headcount; G.S.flags.trunk = 4; headcount.refresh(true); }); await line(/^Done: 1 of 6/, 'never said it was done'); await until(async () => await tourAt() === '2', 5000, 'never got to the second idea'); await tap('[data-do=menu]'); await tap('.sheet [data-do=home]'); await page.reload(); await tap('[data-do=continue]'); await tap('[data-do=resume]'); assert.equal(await tourAt(), '2', 'the tour was lost, or started again');
await page.evaluate(() => { headcount.G.S.flags.trunk = 0; headcount.refresh(true); }); assert.equal(await tourAt(), null, 'an idea you’ve had came round again'); await line(/^First voyage, 2 of 6 done/, 'the line went between ideas');

// What you're doing stays on one line whatever it is and however small the phone, and opens the page that says more.
for (const [width, height] of [[390, 844], [360, 640], [844, 390], [667, 375], [1280, 800]]) {
  await page.setViewportSize({ width, height });
  const lines = await page.evaluate(() => { const h = headcount, was = h.G, out = []; for (const goal of ['passage', 'letter', 'ring', 'log']) for (const t of [1000, 3 * 1440 + 700]) for (const done of [false, true]) { const G = h.newGame({ seed: 5, voyage: 'cruise', goal }); if (t > 1440) G.S.days = G.S.days.slice(0, 4), G.S.days[3] = { ...G.S.days[3], last: true, port: 'Port Amity', events: [] }; G.S.t = t; G.S.goal.done = done; h.begin(G); h.refresh(true); const a = document.getElementById('aim'), e = a.firstElementChild; out.push([a.textContent, e.scrollWidth <= e.clientWidth && e.offsetHeight < 20 && a.offsetHeight === 34]); } h.begin(was); h.refresh(true); return out; });
  for (const [t, ok] of lines) assert.ok(ok, `at ${width} wide this isn’t one line: ${t}`); assert.ok(new Set(lines.map(l => l[0])).size >= 8);
}
await page.setViewportSize({ width: 390, height: 844 });
// A finger that lands just under it gets it, and a little further down it gets the ship. Just above it are the bars.
assert.deepEqual(await page.evaluate(() => { const { left, top, bottom } = document.getElementById('aim').getBoundingClientRect(); return [top - 1, top + 1, bottom + 4, bottom + 7].map(y => document.elementFromPoint(left + 60, y).closest('[id]').id); }), ['needs', 'aim', 'aim', 'ship']);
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
await page.reload(); await tap('[data-do=continue]'); await tap('[data-do=resume]'); assert.ok(Math.abs(await S('S.t') - at) < 5 && await S('S.goal.id') === 'letter', 'came back to a different voyage');

// The purser's page at eleven at night, and an ending: a postcard, and nothing left to carry on with.
await page.evaluate(() => { const { G } = headcount; G.scene = null; Object.assign(G.S.me, { room: 'bag', d: 1, x: 1300, hidden: true, wp: [], asleep: null, busy: null }); for (const id in G.S.npc) Object.assign(G.S.npc[id], { mode: null, sus: 0 }); while (G.S.t % 1440 < 1378) { G.S.me.food = G.S.me.rest = 90; headcount.tick(G, 2); G.scene = null; } headcount.evidence(G, 9, 'Laundry: a jacket short.'); });
await until(() => page.isVisible('.ledger'), 15000, 'the purser never wrote up his book'); await fits('the purser’s page'); assert.match(await page.textContent('.ledger'), /a jacket short/); await tap('.sheet .big'); assert.ok(await page.isVisible('.ledger'), 'a tap as it opened shut the purser’s page'); await settle(); await tap('.sheet .big');
await tap('[data-do=menu]'); await page.dblclick('[data-do=giveup]'); await settle(); assert.equal(await S('!!S.over'), false, 'a double tap gave you up'); await tap('[data-do=giveup]'); await until(() => page.isVisible('.post'), 5000, 'no ending'); await fits('the ending'); await settle();
// The postmark is part of the postcard: it's clear of the words, and goes up with them.
for (const [width, height] of [[390, 844], [390, 664], [360, 640], [844, 390]]) {
  await page.setViewportSize({ width, height }); const m = await page.evaluate(() => { const at = q => document.querySelector(q).getBoundingClientRect(), body = document.querySelector('.sheet .body'), s = at('.stamp'), a = s.top - at('.post h2').top, r = document.createRange(); let over = 0; for (const q of ['.post h2', '.post .got']) { r.selectNodeContents(document.querySelector(q)); for (const l of r.getClientRects()) if (l.right > s.left + 4 && l.bottom > s.top + 4 && l.top < s.bottom - 4) over++; } body.scrollTop = 60; const moved = body.scrollTop; const b = at('.stamp').top - at('.post h2').top; body.scrollTop = 0; return { over, stays: Math.abs(a - b) < 1, moved }; });
  assert.deepEqual([m.over, m.stays], [0, true], `the postmark at ${width} by ${height}`); if (height < 400) assert.ok(m.moved > 0, 'nothing to scroll');
}
await page.setViewportSize({ width: 390, height: 844 });
// Escape puts the postcard away, and there's no ship behind it: it's the front page, whichever way you leave.
await page.keyboard.press('Escape'); await until(() => page.isVisible('#title [data-do=new]'), 1000, 'Escape on the ending didn’t reach the front page'); assert.equal(await page.isVisible('[data-do=continue]'), false); await sail(page, { goal: 'passage' }); await page.evaluate(() => headcount.end(headcount.G, 'caught')); await until(() => page.isVisible('.post'), 5000, 'no second ending'); await settle(); await tap('.sheet [data-do=home]');
assert.equal(await page.isVisible('[data-do=continue]'), false, 'a finished voyage was still there'); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('head-count.prefs')).seen.tour), 1); await tap('.gates [data-do=album]'); assert.equal(await page.locator('.cards li:not(.un)').count(), 1); await fits('the postcards');

// The yellow box: it takes you to the room it names, puts the button straight under itself and rings it, and leaves the pressing to you.
const scene = o => sail(page, o);
const inView = q => page.evaluate(q => { const b = document.querySelector(q)?.getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(); return !!b && b.top >= p.top - 1 && b.bottom <= p.bottom + 1; }, q);
for (const how of ['box', 'arrow', 'T']) {
  await scene(); assert.match(await page.textContent('.step'), /^Go to the Lido Buffet and press “Have lunch”.*Take me there$/); assert.ok(await page.isVisible('#point'), 'the Lido is out of the picture, and no arrow');
  if (how === 'box') await tap('.step'); else if (how === 'arrow') await tap('#point'); else await page.keyboard.press('t');
  assert.equal(await S('S.me.goal'), 'lido', `${how} didn’t set off`); await until(async () => /On your way$/.test(await page.textContent('.step')), 3000, 'it doesn’t say you’re on your way');
}
await tap('#speed'); await wait("S.me.room === 'lido' && !S.me.wp.length", 'never got to the Lido Buffet'); await tap('#pause'); await until(async () => /^Press “Have lunch”/.test(await page.textContent('.step')), 3000, 'the box didn’t name the button');
assert.match(await page.textContent('.step + .named > .act.next'), /^Have lunch/, 'the button isn’t under the box, or isn’t ringed'); assert.equal(await page.isVisible('#point'), false);
for (const [width, height] of [[390, 844], [360, 640], [844, 390], [1280, 800]]) {
  await page.setViewportSize({ width, height }); await page.waitForTimeout(200); await tap('.step'); assert.equal(await S('!!S.me.busy'), false, 'the box pressed the button itself'); await page.waitForTimeout(100); assert.ok(await inView('.act.next'), `the button is out of sight at ${width} by ${height}`);
  assert.ok(await page.evaluate(() => { const c = document.getElementById('clock'); return c.scrollWidth <= c.parentElement.clientWidth; }), `the time is cut off at ${width} by ${height}`); await fits(`the box at ${width}`);
}
await page.setViewportSize({ width: 390, height: 844 }); await tap('.act.next'); assert.equal(await S('S.me.busy.label'), 'Have lunch');
// Somebody to talk to is under the box too, however long the list they're out of, and so is what to eat in your bag. Neither's in two places.
await scene({ room: 'lido', me: { food: 90 } }); await until(async () => /^Tap .* and talk/.test(await page.textContent('.step')), 3000, 'nobody to talk to at lunch'); await tap('#pause'); await tap('.step'); await page.waitForTimeout(100); assert.ok(await inView('.named > .person.next'), 'the box didn’t show who'); assert.equal(await page.evaluate(() => !!headcount.G.scene), false); assert.equal(await page.evaluate(() => { const ids = [...document.querySelectorAll('.person')].map(b => b.dataset.arg); return new Set(ids).size === ids.length; }), true, 'somebody’s there twice');
await scene({ t: 1440 + 660, me: { food: 20 } }); await until(async () => /^Press “Eat .*”, from your bag\./.test(await page.textContent('.step')), 3000, 'starving, with a sandwich'); await tap('#pause'); await tap('.step'); await page.waitForTimeout(100); assert.ok(await inView('.named > .next'), 'the box didn’t show the sandwich'); assert.equal(await page.isVisible('.bag [data-do=use]'), false, 'the sandwich is there twice'); await tap('.named > .next'); await wait('!S.me.busy && S.me.food > 25', 'paused, and the sandwich was never eaten', 5000);
// Whatever it is, it's the first thing after the box, and all of it's on the screen before you scroll, on a small phone as well, and on one on its side.
const under = () => page.evaluate(() => { const n = document.querySelector('.step').nextElementSibling, b = n.firstElementChild, r = b.getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(); return { is: n.className, next: b.classList.contains('next'), what: b.dataset.do, seen: r.top >= p.top && r.bottom <= p.bottom && r.bottom <= innerHeight, scrolled: document.getElementById('panel').scrollTop }; });
for (const [width, height] of [[390, 844], [390, 664], [360, 640], [844, 390], [667, 375], [667, 331]]) {
  await page.setViewportSize({ width, height }); const ok = what => ({ is: 'named', next: true, what, seen: true, scrolled: 0 });
  await page.evaluate(() => { const h = headcount, G = h.newGame({ seed: 5, voyage: 'weekend', goal: 'passage' }); Object.assign(G.S, { tour: [], waits: 1 }); h.begin(G); h.refresh(true); }); assert.match(await page.textContent('.step'), /^Press “Go through a trunk”/); assert.deepEqual(await under(), ok('act'), `the first button of all, at ${width} by ${height}`);
  for (const [goal, t, room] of [['passage', 1440 + 1275, 'casino'], ['letter', 1440 + 768, 'lido'], ['ring', 1440 + 640, 'library']]) { await scene({ t, room, goal, me: { food: 90 } }); await page.evaluate(() => { const { S } = headcount.G; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; }); await tap('#pause'); await until(async () => /^Tap /.test(await page.textContent('.step')), 3000, `nobody to talk to in the ${room}`); assert.deepEqual(await under(), ok('talk'), `somebody in the ${room} at ${width} by ${height}`); }
  await scene({ t: 1440 + 660, me: { food: 20 } }); await tap('#pause'); assert.deepEqual(await under(), ok('use'), `the sandwich at ${width} by ${height}`);
}
await page.setViewportSize({ width: 390, height: 844 });
// All the way there the box stays where it is, and the line over it is one line, whichever way you go.
for (const [width, height] of [[390, 844], [360, 640], [844, 390]]) for (const [from, to] of [['bag', 'lido'], ['library', 'linen3'], ['engine', 'capt']]) {
  await page.setViewportSize({ width, height }); await scene({ room: from, me: { food: 90 } }); await tap('#pause');
  const seen = await page.evaluate(to => { const { G, go, tick, refresh } = headcount, S = G.S, at = {}; for (const id in S.npc) S.npc[id].room = 'ashore'; go(to); for (let i = 0; i < 400 && S.me.wp.length; i++) { tick(G, .25); G.scene = null; refresh(true); if (S.me.wp.length) at[document.querySelector('.step').getBoundingClientRect().top] = document.querySelector('.panel h2').textContent; } return { at, there: S.me.room || S.me.at }; }, to);
  assert.equal(seen.there, to); assert.equal(Object.keys(seen.at).length, 1, `the box moved on the way from ${from} to ${to}, at ${width}: ${JSON.stringify(seen.at)}`);
}
// “Go to…” opens at the room the box means, marked, wherever that is on the list, or at the one you're in.
for (const [width, height] of [[360, 640], [390, 844], [844, 390]]) for (const [room, at, o, means] of [['library', 1440 + 768, {}, 'lido'], ['library', 1440 + 840, { neat: 20, food: 90 }, 'spa'], ['library', 1440 + 1380, { food: 90, rest: 30, card: 1 }, 'card'], ['bag', 1440 + 768, { hidden: true, food: 90, card: 1 }, null]]) {
  await page.setViewportSize({ width, height }); await scene({ t: at, room, goal: 'passage', me: { food: 41, rest: 70, neat: 83, ...o } }); if (o.card) await page.evaluate(() => { const { S } = headcount.G; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; S.stats.met = 12; headcount.G.hint = null; headcount.refresh(true); }); await tap('#pause'); await tap('[data-do=places]');
  const got = await page.evaluate(() => { const b = document.querySelector('.sheet .body').getBoundingClientRect(), m = document.querySelector('.sheet .next'), e = m || document.querySelector('.sheet .here'), r = e.getBoundingClientRect(); return { means: m?.dataset.arg.replace('c' + headcount.G.S.noshow.cabin, 'card') ?? null, says: m && m.textContent.endsWith('The yellow box means here'), seen: r.top >= b.top && r.bottom <= b.bottom, box: !!headcount.V.hint.room }; });
  assert.equal(got.seen, true, `it’s off the screen at ${width} by ${height}: ${JSON.stringify(got)}`); assert.equal(got.means, means, `at ${width}`); assert.equal(got.says, means ? true : null); await fits('the list of rooms, marked'); await page.keyboard.press('Escape');
}
// Stopped at a locked door, you see why before you see anything else, and without scrolling.
for (const [width, height] of [[844, 390], [390, 844], [360, 640]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 660, room: 'lobby', me: { food: 90 } }); await page.evaluate(() => { const { G, rooms } = headcount, r = rooms.office; Object.assign(G.S.me, { room: null, at: 'office', d: r.d, x: r.cx, lane: 0, wp: [] }); headcount.refresh(true); }); await tap('#pause');
  assert.match(await page.textContent('h2 + .locked'), /^It’s locked\. An officer’s key ring opens it\./); assert.ok(await inView('.locked'), `why the door won’t open is out of sight at ${width} by ${height}`); assert.ok(await page.evaluate(() => document.querySelector('.locked').getBoundingClientRect().bottom < document.querySelector('.step').getBoundingClientRect().top));
}
await page.setViewportSize({ width: 390, height: 844 });
// With nothing to do, and nothing on, it's the Wait button, and waiting stops when there's something to do again.
await scene({ t: 1440 + 690, me: { food: 59, hidden: true }, goal: 'passage', room: 'bag' }); await page.evaluate(() => { headcount.G.S.stats.met = 20; for (const d of headcount.G.S.days) d.events = []; headcount.G.S.id = { n: headcount.G.S.noshow.n, cabin: headcount.G.S.noshow.cabin }; headcount.refresh(true); });
assert.match(await page.textContent('.step'), /Press “Wait until lunch, 12:00”/); assert.ok(await page.isVisible('#until.next') && !await page.isVisible('#wait.next')); await tap('#wait'); await until(async () => await page.textContent('#wait') === 'Wait an hour', 15000, 'never stopped waiting'); assert.ok(await S('S.t') < 1440 + 735, 'waited straight through the start of lunch'); assert.match(await page.textContent('#feed'), /You stop waiting: lunch (is on|starts at 12:00)\./, 'nothing said why');
// “Wait until” goes on past the hour, to the minute it says, and then says what it's time for. Only one of the two is ever on.
const alone = o => scene({ t: 1440 + 1010, me: { food: 90, rest: 90, hidden: true }, goal: 'passage', room: 'bag', ...o }).then(() => page.evaluate(() => { const { G } = headcount, S = G.S; S.stats.met = 20; for (const d of S.days) d.events = []; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; for (const id in S.npc) Object.assign(S.npc[id], { room: 'ashore', wp: [], mode: null, plan: [{ t: 0, room: 'ashore', what: 'ashore' }] }); headcount.refresh(true); })), row = () => page.evaluate(() => ['wait', 'until'].map(id => { const b = document.getElementById(id); return b.hidden ? null : `${b.textContent}${b.classList.contains('on') ? '*' : ''}`; }));
await alone(); await tap('#until'); await page.waitForTimeout(250); assert.deepEqual(await row(), ['Wait an hour', 'Stop waiting*']); await tap('#wait'); await page.waitForTimeout(200); assert.deepEqual(await row(), ['Stop waiting*', 'Wait until supper, 22:00']); await tap('#wait'); await page.waitForTimeout(200); assert.deepEqual(await row(), ['Wait an hour', 'Wait until supper, 22:00']);
await page.keyboard.press('u'); await until(async () => (await row())[1] !== 'Stop waiting*', 20000, 'never stopped waiting'); assert.equal(Math.round(await S('S.t')), 1440 + 1320, 'not when it said'); assert.match(await page.textContent('#feed'), /It’s 22:00\. Supper is on in the Lido Buffet\./); assert.doesNotMatch(await page.textContent('#feed'), /You stop waiting/); assert.deepEqual(await row(), ['Wait an hour', 'Wait until breakfast, 7:00']);
// It stops for what stops an hour's wait, and for getting hungry, whatever the box was asking for when you pressed it.
await alone({ me: { food: 40, rest: 90, hidden: true } }); assert.match(await page.textContent('.step'), /“Eat Half a sandwich”/); await tap('#until'); await until(async () => (await row())[1] !== 'Stop waiting*', 20000, 'never stopped waiting'); assert.ok(await S('S.me.food') > 20 && await S('S.t') < 1440 + 1300, 'you’d have starved'); assert.match(await page.textContent('#feed'), /You stop waiting: Food has nearly run out\./);
await alone(); await tap('#until'); await page.waitForTimeout(400); await page.evaluate(() => { headcount.G.out.push({ type: 'say', tone: 'warn', text: 'Somebody’s looking at you.' }); }); await page.waitForTimeout(400); assert.deepEqual(await row(), ['Wait an hour', 'Wait until supper, 22:00']); assert.ok(await S('S.t') < 1440 + 1100);
// It's there with the others at every size, none of them cut short and the row no taller for it, with the dot on the Notebook. Asleep it's no use, and on a first voyage's tour it isn't there.
for (const [width, height] of [[320, 568], [360, 640], [390, 844], [667, 375], [844, 390], [1280, 800]]) { await page.setViewportSize({ width, height }); for (const t of [1440 + 700, 4 * 1440 + 420]) { await alone({ t }); await page.evaluate(() => { headcount.G.out.push({ type: 'tip', id: 'leak' }); }); await page.waitForTimeout(300); const r = await page.evaluate(() => { const all = [...document.querySelectorAll('.dock button')]; return { n: all.filter(b => b.offsetWidth).length, tall: document.querySelector('.dock').offsetHeight, cut: all.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => b.textContent) }; }); assert.deepEqual(r, { n: 4, tall: 48, cut: [] }, `${width} by ${height}, ${t}`); } }
await page.evaluate(() => { headcount.G.S.tour = []; headcount.refresh(true); }); assert.equal(await page.isVisible('#until'), false); await page.keyboard.press('u'); assert.deepEqual(await row(), ['Wait an hour', null]); await page.setViewportSize({ width: 390, height: 844 });

// A question mark is explained the first time one appears, and never again.
const marked = async () => { await scene({ room: 'library' }); await page.evaluate(() => { const { G } = headcount, m = G.S.me, n = G.S.npc.sal; Object.assign(n, { room: m.room, d: m.d, x: m.x + 20, lane: .5, wp: [], hold: G.S.t + 60, sus: 30, cool: 0 }); }); await page.waitForTimeout(400); return (await page.textContent('#feed')).split('A question mark over someone').length - 1; };
await page.evaluate(() => { const k = 'head-count.prefs', p = JSON.parse(localStorage.getItem(k)); p.seen = {}; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload(); assert.equal(await marked(), 1, 'the first one wasn’t explained'); assert.equal(await marked(), 0, 'explained twice');

// How sure he is fits in its corner, at every level and in every port, and in port you can still tell.
const ports = await page.evaluate(() => import('./js/cast.js').then(c => [c.HOME_PORT, ...c.PORTS])); assert.ok(ports.length > 4);
for (const [width, height] of [[320, 568], [360, 640], [390, 844], [844, 390], [768, 1024], [1024, 768], [1199, 800], [1240, 800], [1280, 800]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 700, room: 'bag', goal: 'passage', me: { hidden: true } });
  for (const port of [null, ...ports]) for (const [count, says] of [[0, 'The count looks right'], [30, 'numbers are off'], [60, 'hey’re looking'], [80, 'ooking for you']]) {
    const l = await page.evaluate(([port, count]) => { const { G, refresh } = headcount, S = G.S; S.days[1].port = port; S.count = count; refresh(true); const e = document.getElementById('level'); return { t: e.textContent, over: e.scrollWidth - e.clientWidth }; }, [port, count]);
    assert.ok(l.over <= 0, `“${l.t}” is cut off at ${width}`); assert.ok(l.t.includes(port && !count ? port : says), l.t); assert.equal(l.t.includes('ort: '), !!port, l.t);
  }
}
// The first time the count goes up there's a line about what it is, and the first night's page says it too. Then neither does.
await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { const k = 'head-count.prefs', p = JSON.parse(localStorage.getItem(k)); p.seen = {}; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload();
for (const first of [true, false]) {
  await scene({ t: 1440 + 700, room: 'bag', goal: 'passage', me: { hidden: true } }); await page.evaluate(() => { document.getElementById('feed').innerHTML = ''; headcount.evidence(headcount.G, 3, 'Laundry: a jacket short.'); }); await until(async () => /Purser \+3%/.test(await page.textContent('#feed')), 3000, 'nothing said what it added');
  assert.equal(/Mr\. Finch, the purser.*At 100% he searches the ship/.test(await page.textContent('#feed')), first);
  await scene({ t: 1440 + 1379, room: 'bag', goal: 'passage', me: { hidden: true } }); await until(() => page.isVisible('.ledger'), 9000, 'no page'); assert.match(await page.textContent('.sure'), first ? /^\d+% sure there’s one too many\. At 100% he counts everyone and searches every room\.$/ : /^\d+% sure there’s one too many\.$/); await settle(); await tap('.sheet .big');
}
// Captions: two on a phone, one on a short picture, and a warning stays when an ordinary one has to go. You're in the clear
// above them, and the last few are in the Notebook.
for (const [width, height, room, n] of [[390, 844, 'library', 2], [390, 844, 'lido', 2], [360, 640, 'library', 1], [360, 640, 'lobby', 1], [844, 390, 'library', 2], [1280, 800, 'library', 3]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 700, room, goal: 'passage' }); await page.evaluate(() => { const { G } = headcount; for (const id in G.S.npc) G.S.npc[id].cool = 1e9; document.getElementById('feed').innerHTML = ''; G.out.push({ type: 'say', text: 'An ordinary line, first of all, that’s long enough to take two lines on a phone.' }, { type: 'say', tone: 'warn', text: 'A warning about the woman with a cane, who’s coming over to ask you who you are.' }, { type: 'say', text: 'Another ordinary line.' }, { type: 'say', text: 'And one more.' }); });
  await page.waitForTimeout(1700); const m = await page.evaluate(() => { const { V, G } = headcount, f = document.getElementById('feed'), all = [...f.children].map(p => p.textContent); return { all, clear: V.toScreen(G.S.me.x, 640 - G.S.me.d * 72)[1] <= V.h - f.offsetHeight }; });
  assert.equal(m.all.length, n, `${width} by ${height}: ${m.all}`); assert.ok(m.all.some(t => /^A warning/.test(t)), 'the warning went first'); if (width < 1000) assert.ok(m.clear, `you’re behind the captions in the ${room} at ${width} by ${height}`);
  // Nor does the arrow to where the box says go sit on them.
  const over = await page.evaluate(async () => { const { G, V } = headcount; G.S.me.rest = 3; G.S.me.food = 90; headcount.refresh(true); let shown = 0; for (const [x, y] of [[0, 0], [300, 200], [-300, 200], [300, -200], [0, -400], [0, 400]]) { V.x += x; V.y += y; V.clamp(); await new Promise(r => setTimeout(r, 60)); const p = document.getElementById('point'); if (p.hidden) continue; shown++; if (!/translate/.test(p.style.transform) || !/rotate/.test(p.firstElementChild.style.transform)) return 'it isn’t pointing'; const a = p.firstElementChild.getBoundingClientRect(); if ([...document.querySelectorAll('.feed p')].some(c => { const b = c.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; })) return `at ${x}, ${y}`; } return shown ? '' : 'no arrow'; });
  assert.equal(over, width > 1000 ? 'no arrow' : '', `the arrow’s on the captions in the ${room} at ${width} by ${height}`);
  await tap('[data-do=notebook]'); await tap('[role=tab][data-arg=today]'); assert.match(await page.textContent('.sheet .body'), /^What just happened.*And one more.*Another ordinary line.*A warning/); await page.keyboard.press('Escape');
}
// The front page's name and buttons don't wait for the ship, which comes along after. You can start without her.
{ const p = await page.context().newPage(); await p.addInitScript(() => { const look = () => { if (!document.querySelector('#title [data-do=new]')) return requestAnimationFrame(look); window.first = { t: headcount.G.S.t, wait: document.querySelector('.stage canvas').classList.contains('wait') }; }; addEventListener('DOMContentLoaded', look); });
  await p.goto(base + '?test'); await p.waitForFunction(() => window.first); const first = await p.evaluate(() => window.first); assert.ok(first.t < 1440 + 1000 && first.wait, `the title waited for the ship: ${JSON.stringify(first)}`); await p.waitForFunction(() => headcount.G.S.t >= 1440 + 1082 && !document.querySelector('.stage canvas').classList.contains('wait'), null, { timeout: 15000 });
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.evaluate(() => { headcount.begin(headcount.newGame({ seed: 8, voyage: 'cruise', goal: 'passage' })); }); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => headcount.G.S.t < 1200 && !document.querySelector('.stage canvas').classList.contains('wait')), 'starting early went wrong'); await p.close(); }
// Asleep, the hours fly past and she isn't drawn again for each: but she's right as soon as you're up.
await scene({ t: 1440 + 1400, room: 'bag', goal: 'passage' }); { const n = await page.evaluate(async () => { const { G, V } = headcount; G.S.me.rest = 5; let n = 0, key = V.key; const t = G.S.t, from = performance.now(); [...document.querySelectorAll('.act')].find(b => /^Sleep/.test(b.textContent)).click(); while (performance.now() - from < 4000) { await new Promise(r => requestAnimationFrame(r)); if (V.key !== key) { n++; key = V.key; } } return { n, mins: G.S.t - t }; });
  assert.ok(n.mins > 120 && n.n <= 4, `drawn ${n.n} times in ${Math.round(n.mins)} minutes`); await tap('[data-do=getup]'); await tap('[data-do=pause]'); await page.waitForTimeout(200); assert.ok(await page.evaluate(async () => { const { V } = headcount, was = V.key; V.key = ''; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return V.key === was; }), 'the light’s behind the clock'); }
// “Wake me at” is beside Get up, and says when it's on. Press it again and it's off.
for (const [width, height] of [[390, 844], [320, 568], [844, 390], [1280, 800]]) { await page.setViewportSize({ width, height }); await scene({ t: 1440 + 1400, room: 'bag', goal: 'log', me: { rest: 5, food: 90 } }); await page.evaluate(() => { [...document.querySelectorAll('.act')].find(b => /^Sleep/.test(b.textContent)).click(); document.getElementById('pause').click(); });
  const on = async () => [await page.getAttribute('[data-do=call]', 'aria-pressed'), /You’ll wake at 4:45, or if/.test(await page.textContent('.doing'))]; assert.equal(await page.textContent('[data-do=call]'), 'Wake me at 4:45'); assert.deepEqual(await on(), ['false', false]);
  const [a, b] = await page.evaluate(() => ['getup', 'call'].map(d => { const r = document.querySelector(`[data-do=${d}]`).getBoundingClientRect(); return [r.top, r.right, r.left, r.bottom, document.querySelector('.panel').getBoundingClientRect().bottom]; })); assert.ok(a[0] === b[0] && a[1] < b[2] && b[3] <= b[4], `not beside Get up, or off the bottom, at ${width} by ${height}: ${a} and ${b}`);
  await tap('[data-do=call]'); assert.deepEqual(await on(), ['true', true]); await page.waitForTimeout(400); await tap('[data-do=call]'); assert.deepEqual(await on(), ['false', false]); if (width > 390) continue;
  await page.waitForTimeout(400); await tap('[data-do=call]'); await tap('#pause'); await until(() => page.evaluate(() => !headcount.G.S.me.asleep), 20000, 'still asleep'); assert.ok(await S('S.t % 1440') < 290 && await S('S.t % 1440') >= 285); assert.match(await page.textContent('#feed'), /It’s 4:45\. Old Pell shuts his eyes on the Bridge just after five\./); }
await page.setViewportSize({ width: 390, height: 844 });
// The Notebook's tabs stay where they are, whichever you're on.
for (const [width, height] of [[360, 640], [390, 844], [844, 390], [1280, 800]]) { await page.setViewportSize({ width, height }); await scene({ t: 1440 + 700, room: 'library' }); await tap('[data-do=notebook]'); const tops = []; for (const t of ['people', 'today', 'why', 'count']) { await tap(`[role=tab][data-arg=${t}]`); tops.push(await page.evaluate(() => Math.round(document.querySelector('.tabs').getBoundingClientRect().top))); } assert.equal(new Set(tops).size, 1, `the tabs move about at ${width}: ${tops}`); await page.keyboard.press('Escape'); }
// Where you last saw somebody takes you there.
await scene({ t: 1440 + 700, room: 'library' }); await page.evaluate(() => { const { S, P } = headcount.G, id = Object.keys(S.npc).find(id => !P[id].crew && !P[id].kid); for (const o in S.npc) delete S.npc[o].where; Object.assign(S.npc[id], { met: 1, where: 'casino', when: S.t - 90 }); S.npc[id].know.name = 1; });
await tap('[data-do=notebook]'); await tap('[role=tab][data-arg=people]'); assert.match(await page.textContent('.known .last'), /^Last seen: the Casino, \d+:\d\d$/); await tap('.known .last'); assert.equal(await page.evaluate(() => document.querySelector('.sheet').open), false); assert.equal(await S('S.me.goal'), 'casino');
// The dot on the Notebook means there's something new in it. It opens there, with what's new at the top, and the page that's still got something has a dot of its own.
await page.setViewportSize({ width: 390, height: 844 }); await scene({ t: 1440 + 700, room: 'library' }); assert.equal(await page.isVisible('#unread'), false); await page.evaluate(() => { const { G } = headcount; G.S.tips.push('leak', 'sauna'); G.out.push({ type: 'ally', id: 'sal' }, { type: 'tip', id: 'leak' }, { type: 'tip', id: 'sauna' }); }); await until(() => page.isVisible('#unread'), 2000, 'no dot');
{ const at = () => page.evaluate(() => [document.querySelector('[role=tab][aria-selected=true]').dataset.arg, [...document.querySelectorAll('.tabs .new')].map(i => i.parentElement.dataset.arg).join(), /^Just found out.*sauna.*leaking pipe/.test(document.querySelector('.sheet .body').textContent)]);
  await tap('[data-do=notebook]'); assert.deepEqual(await at(), ['today', 'people', true]); assert.ok(await page.isVisible('#unread')); await tap('[role=tab][data-arg=people]'); assert.deepEqual(await at(), ['people', '', false]); await tap('[role=tab][data-arg=today]'); assert.deepEqual(await at(), ['today', '', true], 'gone before you’d finished'); await page.keyboard.press('Escape'); await until(async () => !await page.isVisible('#unread'), 1000, 'the dot’s still there');
  await tap('[data-do=notebook]'); assert.deepEqual(await at(), ['today', '', false]); assert.match(await page.textContent('.sheet .body'), /You found outThe Staff Captain’s in the sauna/); await page.keyboard.press('Escape'); }
// A way off you've chosen, in the Notebook under Why: tap it, then “Go for this”. The page stays where it was, the box changes, and it's
// still chosen when you come back. Pressing it again leaves it to the box.
for (const width of [360, 1280]) {
  await page.setViewportSize({ width, height: 800 }); await scene({ t: 3 * 1440 + 1200, room: 'library', goal: 'passage', voyage: 'cruise' }); await page.evaluate(() => { const { G } = headcount; G.S.id = { n: 'Jo Bell', cabin: 301, since: 0 }; Object.assign(G.S.me, { food: 90, rest: 90, neat: 90, out: 'formal' }); headcount.refresh(true); }); const box = () => page.textContent('.step'), chosen = () => S('S.aim ?? null'); assert.doesNotMatch(await box(), /trunk/);
  const row = '.ways li:has([data-arg=trunk])', go = '.ways [data-arg=trunk]'; await tap('#aim'); assert.equal(await page.isVisible(go), false); await tap(`${row} summary`); assert.equal(await page.textContent(go), 'Go for this'); await fits(`a way off, open, ${width} wide`); const { height } = await page.locator(go).boundingBox(); assert.ok(height >= 44, `${height} tall`);
  await page.locator(go).scrollIntoViewIfNeeded(); const top = () => page.evaluate(() => Math.round(document.querySelector('.sheet .body').scrollTop)), was = await top(); await tap(go); assert.equal(await chosen(), 'trunk'); assert.equal(await top(), was, 'the page jumped'); assert.equal(await page.textContent(go), 'Stop going for this'); assert.match(await page.textContent(`${row} summary`), /You’re going for this$/); assert.equal(await page.evaluate(() => document.activeElement.dataset.arg), 'trunk'); await fits(`a way off, chosen, ${width} wide`);
  await page.keyboard.press('Escape'); assert.match(await box(), /trunk in the Baggage Hold/); await page.reload(); await tap('[data-do=continue]'); await tap('[data-do=resume]'); assert.equal(await chosen(), 'trunk'); assert.match(await box(), /trunk in the Baggage Hold/);
  await tap('#aim'); assert.ok(await page.isVisible(go)); await tap(go); assert.equal(await chosen(), null); assert.equal(await page.textContent(go), 'Go for this'); assert.ok(await page.isVisible(go)); await page.keyboard.press('Escape'); assert.doesNotMatch(await box(), /trunk/);
}
// Tap a room and its name stays up a moment. Hold a finger on it and you get the name, and go nowhere. A finger that shakes is still a tap.
await page.setViewportSize({ width: 390, height: 844 });
const finger = async (type, [x, y]) => page.evaluate(([type, x, y]) => { const c = document.querySelector('.stage canvas'); c.setPointerCapture = () => {}; c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: x, clientY: y })); }, [type, x, y]), named = () => page.evaluate(() => { const l = document.getElementById('label'); return l.hidden ? null : l.textContent; });
for (const how of ['tap', 'hold', 'shake', 'drag']) {
  await scene({ t: 1440 + 700, room: 'library', goal: 'passage' }); await page.waitForTimeout(700); const at = await page.evaluate(() => { const { V, rooms } = headcount, b = document.querySelector('.stage canvas').getBoundingClientRect(), [x, y] = V.toScreen(rooms.c401.cx, 640 - rooms.c401.d * 72 - 58); return [b.left + x, b.top + y]; });
  await finger('pointerdown', at); if (how === 'hold') { await until(async () => await named() === 'Cabin 401', 2000, 'no name came up'); await page.waitForTimeout(300); } if (how === 'shake') for (let i = 0; i < 14; i++) await finger('pointermove', [at[0] + i % 2 * 2, at[1]]); if (how === 'drag') for (let i = 1; i < 8; i++) await finger('pointermove', [at[0] + i * 6, at[1]]);
  await finger('pointerup', at); await finger('pointerleave', at); await page.waitForTimeout(60); assert.equal(await S('S.me.goal') === 'c401', how === 'tap' || how === 'shake', `${how}: ${await S('S.me.goal')}`); assert.equal(await named(), how === 'drag' ? null : 'Cabin 401', how); if (how !== 'drag') await until(async () => await named() === null, 3000, 'the name never went away');
}

// In a full room a tap on the one with the ring gets them, not whoever's beside them, and the name that comes up under a finger is
// theirs. A tap that's clearly on somebody else gets somebody else.
for (const [width, height] of [[390, 844], [360, 640]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 1275, room: 'casino', goal: 'passage', me: { food: 90 } }); await page.evaluate(() => { const { S } = headcount.G; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; }); await tap('#pause'); await until(() => page.evaluate(() => !!headcount.V.hint?.who), 3000, 'nobody has the ring'); await page.waitForTimeout(300);
  const who = await page.evaluate(() => headcount.V.hint.who);
  // All in one go, so that nobody has walked on between working out where they are and the tap.
  const got = await page.evaluate(who => {
    const h = headcount, { G, V } = h, { npc } = G.S, c = document.querySelector('.stage canvas'), b = c.getBoundingClientRect(), at = id => { const [x, y] = V.toScreen(npc[id].x, V.footY(npc[id]) - 15); return [x + b.left, y + b.top]; }, was = JSON.stringify(G.S); c.setPointerCapture = () => {};
    const ring = V.hint, tap = ([x, y]) => { G.scene = null; V.hint = ring; for (const type of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: x, clientY: y })); const got = G.scene?.who; G.scene = null; Object.assign(npc[who], JSON.parse(was).npc[who]); return got; };
    const p = at(who), off = id => Math.hypot(at(id)[0] - p[0], at(id)[1] - p[1]), room = Object.keys(npc).filter(id => id !== who && npc[id].room === 'casino'), near = []; for (let i = 0; i < 40; i++) { const a = i * 2.4, d = i * 10 / 39; near.push(tap([p[0] + d * Math.cos(a), p[1] + d * Math.sin(a)])); }
    const other = room.filter(id => off(id) > 24 && !G.P[id].crew && V.personAt(G, npc[id].x, V.footY(npc[id]) - 15) === id)[0]; return { near: [...new Set(near)], beside: room.filter(id => off(id) < 12).length, other, got: tap(at(other)) };
  }, who);
  assert.deepEqual(got.near, [who], `within 10px of them, at ${width} by ${height}`); assert.ok(got.beside > 0, 'there’s nobody beside them'); assert.ok(got.other, 'there’s nobody else to tap'); assert.equal(got.got, got.other, 'you can’t get anybody else');
}
// The name that comes up while you hold a finger there is the one you'd get.
{ await scene({ t: 1440 + 1275, room: 'casino', goal: 'passage', me: { food: 90 } }); await page.evaluate(() => { const { S } = headcount.G; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; }); await tap('#pause'); await until(() => page.evaluate(() => !!headcount.V.hint?.who), 3000, 'nobody has the ring'); await page.waitForTimeout(700);
  const by = await page.evaluate(() => { const { G, V } = headcount, n = G.S.npc[V.hint.who], b = document.querySelector('.stage canvas').getBoundingClientRect(), [x, y] = V.toScreen(n.x, V.footY(n) - 15); return [x + b.left + 7, y + b.top - 6]; }); await finger('pointerdown', by); await until(async () => !!await named(), 2000, 'no name came up'); const name = await named(); await finger('pointerup', by);
  assert.ok(name.startsWith(await page.evaluate(() => document.querySelector('.named .person span').firstChild.textContent)), `the name’s somebody else’s: ${name}`); }
// Zoomed out they're small, and your finger isn't. The rooms above and below are still the rooms above and below.
assert.deepEqual(await page.evaluate(() => {
  const { G, V, rooms } = headcount, casino = rooms.casino, id = Object.keys(G.S.npc).find(i => G.S.npc[i].room === 'casino'), n = { ...G.S.npc[id], x: casino.cx }, z = V.z, y = V.footY(n) - 15, who = (dx, dy) => V.personAt({ S: { npc: { [id]: n } } }, n.x + dx, y + dy, [id]) === id;
  const at = k => { V.z = k; const got = [...[0, 10, 18, 40].map(px => who(px / k, 0)), who(0, -70), who(0, 70)]; V.z = z; return got.map(Number).join(''); }; return [.23, .5, 1].map(at);
}), ['110000', '111000', '111000']);      // right out, 18 pixels is the room next door

// However busy the day, the purser's page fits, with what he makes of it and the button in view.
for (const [width, height, n] of [[360, 640, 10], [390, 664, 10], [390, 844, 16], [844, 390, 10], [360, 640, 1]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 1379, room: 'bag', goal: 'passage', me: { hidden: true } }); await page.evaluate(n => { const { G, evidence } = headcount; G.S.lastAudit = G.S.t - 1; for (let i = 0; i < n; i++) evidence(G, 3, 'Theo Blum, 312: a person in day clothes who couldn’t say where they belonged.'); }, n);
  await until(() => page.isVisible('.ledger'), 9000, 'no page'); await page.waitForTimeout(200); const m = await page.evaluate(() => { const at = q => document.querySelector(q).getBoundingClientRect(), d = at('#sheet'), p = document.querySelector('.page'); return { in: ['.sheet .big', '.sum', '.sure'].every(q => at(q).bottom <= d.bottom && at(q).top >= at('.page').top), screen: d.bottom <= innerHeight && d.top >= 0, scrolls: p.scrollHeight > p.clientHeight + 1, lines: document.querySelectorAll('.ledger li').length }; });
  assert.deepEqual(m, { in: true, screen: true, scrolls: n > 1, lines: n }, `${n} entries at ${width} by ${height}`); await fits('a long purser’s page'); await settle(); await tap('.sheet .big');
}
await page.setViewportSize({ width: 390, height: 844 });

// A tap on its way to something else, as a question comes up, isn't your answer. Nor is a finger that was already down, or a number.
const comes = () => page.evaluate(() => { const { G } = headcount, m = G.S.me; m.wp = []; Object.assign(G.S.npc.dragan, { room: m.room, d: m.d, x: m.x + 18, lane: m.lane, wp: [], mode: 'approach', since: G.S.t, follow: 0, hold: 0, sus: 90, cool: 0 }); return new Promise(ok => { const look = () => G.scene ? ok(G.scene.text) : requestAnimationFrame(look); look(); }); });
const said = () => page.evaluate(() => headcount.G.scene?.text ?? null);
for (const how of ['tap', 'key', 'finger down']) {
  await scene({ goal: 'passage' }); const spot = await page.evaluate(() => { const b = document.querySelector('.act').getBoundingClientRect(); return [b.left + 30, b.top + 10]; });
  if (how === 'finger down') await page.evaluate(() => document.querySelector('.act').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })));
  const asks = await comes(); await page.waitForTimeout(100); if (how === 'key') await page.keyboard.press('1'); else if (how === 'tap') { await page.evaluate(() => document.querySelector('.opt').click()); await page.touchscreen.tap(...spot); } else { await page.waitForTimeout(500); await page.evaluate(() => { document.querySelector('.opt').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 })); document.querySelector('.opt').click(); }); }
  assert.equal(await said(), asks, `${how}: answered for you`); await settle(); await tap('.opt'); assert.notEqual(await said(), asks, `${how}: then it took no answer at all`);
}
// Answers that are further down are counted along the bottom, and pressing that shows them to you. It doesn't answer for you, and
// it's gone once you've seen the last. With all of them on the screen there's no such line.
for (const [width, height, some] of [[844, 390, true], [667, 331, true], [320, 568, true], [1280, 1000, false]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 1275, room: 'casino', goal: 'passage', me: { food: 90 } }); await page.evaluate(() => { const { S } = headcount.G; S.id = { n: S.noshow.n, cabin: S.noshow.cabin }; }); await tap('#pause'); await until(() => page.isVisible('.named .person'), 3000, 'nobody to talk to');
  await page.evaluate(() => Object.assign(headcount.G.S.npc[document.querySelector('.named .person').dataset.arg], { warm: 70, met: 1, know: { name: 1, home: 1, t0: 1 } })); await tap('.named .person'); const asks = await said(), seen = new Set();
  const look = () => page.evaluate(() => { const p = document.getElementById('panel').getBoundingClientRect(), b = document.querySelector('.rest'), end = b.hidden ? p.bottom : b.getBoundingClientRect().top; return { line: b.hidden ? '' : b.textContent, at: Math.abs(b.getBoundingClientRect().bottom - p.bottom) < 1, all: document.querySelectorAll('.opt').length, up: [...document.querySelectorAll('.opt')].filter(o => o.getBoundingClientRect().bottom > end + 2).length, seen: [...document.querySelectorAll('.opt')].filter(o => { const r = o.getBoundingClientRect(); return r.top > p.top - 2 && r.bottom < end + 2; }).map(o => o.dataset.arg) }; });
  let l = await look(), n = 0; assert.equal(!!l.line, some, `at ${width} by ${height}: ${JSON.stringify(l)}`);
  for (;; n++) { l.seen.forEach(i => seen.add(i)); if (!l.line) break; assert.ok(n < 6, 'it never goes'); assert.ok(l.at, 'it isn’t along the bottom'); assert.equal(l.line, l.up === l.all ? `${l.up} answers further down` : `${l.up} more answer${l.up > 1 ? 's' : ''}`); const was = l.up; await tap('.rest'); await until(async () => (l = await look()).up < was, 3000, 'pressing it did nothing'); await page.waitForTimeout(500); l = await look(); }
  assert.equal(seen.size, l.all, `there are answers you’re never shown at ${width} by ${height}`); assert.equal(await said(), asks, 'it answered for you'); await fits('a long question');
}
await page.setViewportSize({ width: 390, height: 844 });
// Somebody you tapped yourself needs no such pause. And the people in the room stay where they are in the list, whoever's under the box.
await scene({ room: 'lido', t: 1440 + 730, me: { food: 90 } }); const rows = () => page.evaluate(() => [...document.querySelectorAll('.folk .person')].map(b => b.dataset.arg)); await page.waitForTimeout(300); let order = await rows(), moved = 0;
for (let i = 0; i < 40; i++) { await page.evaluate(() => { const { G } = headcount; for (const id in G.S.npc) { G.S.npc[id].sus = Math.random() * 60; G.S.npc[id].mode = null; } G.S.me.food = 90; headcount.tick(G, 1); G.scene = null; headcount.refresh(true); }); const now = await rows(), both = order.filter(id => now.includes(id)); if (JSON.stringify(now.filter(id => both.includes(id))) !== JSON.stringify(both)) moved++; order = now; } assert.equal(moved, 0, 'rows changed places');
// When the box means somebody else, whoever it was takes their place, and nobody else moves at all.
{ await scene({ room: 'lido', me: { food: 90 } }); await tap('#pause'); await page.evaluate(() => { const { G } = headcount; for (const n of Object.values(G.S.npc)) if (n.room === 'lido') Object.assign(n, { hold: G.S.t + 60, sus: 0, wp: [] }); G.S.id = { n: G.S.noshow.n, cabin: G.S.noshow.cabin }; G.hint = null; headcount.refresh(true); }); let swaps = 0;
  const at = () => page.evaluate(() => [document.querySelector('.named .person')?.dataset.arg, [...document.querySelectorAll('.folk > .person, .folk > .gap')].map(b => b.dataset.arg)]); let [who, list] = await at();
  for (let i = 0; i < 5; i++) { await page.evaluate(who => { const { G } = headcount; G.S.npc[who].spoke = G.S.t; G.hint = null; headcount.refresh(true); }, who); const [now, then] = await at(); if (!now) break; if (now !== who) swaps++; assert.deepEqual(list.map((id, i) => i < then.length && (id === then[i] || id === now)), list.map(() => true), `${list} became ${then}, with ${now} for ${who}`); [who, list] = [now, then]; }
  assert.ok(swaps > 2, `${swaps}`); }
const talked = await page.evaluate(() => { const b = document.querySelector('.person:not(:disabled)'); b.click(); const was = headcount.G.scene?.text; document.querySelector('.opt').click(); return [was, headcount.G.scene?.text]; }); assert.ok(talked[0] && talked[0] !== talked[1], 'you had to wait to say hello');

// The way out of a conversation is on the screen as it opens, with short answers two to a row on a phone and one to a row where there's room.
for (const [width, height, two] of [[390, 844, true], [390, 664, true], [1280, 800, false]]) {
  await page.setViewportSize({ width, height }); await scene({ t: 1440 + 1275, room: 'casino', goal: 'passage' }); await page.evaluate(() => [...document.querySelectorAll('.person:not(:disabled)')].find(b => !headcount.G.P[b.dataset.arg].crew).click()); await page.waitForTimeout(100);
  const top = await page.evaluate(() => [...document.querySelectorAll('.half')].map(b => Math.round(b.getBoundingClientRect().top))); assert.ok(top.length > 1); assert.equal(top[0] === top[1], two, `${width} by ${height}: ${top}`); assert.match(await page.textContent('.opt:last-child'), /^Leave it there$/); assert.ok(await inView('.opt:last-child'), `no way out in sight at ${width} by ${height}`); await fits(`a conversation at ${width}`);
}
await page.setViewportSize({ width: 390, height: 844 });

// The moment you do what you came for: one banner, at the ship's own pace, and for the letter not until you've finished talking.
const hit = q => page.evaluate(q => document.querySelector(q).click(), q);      // at 9× the list is drawn again too often to aim at
for (const [goal, says] of [['ring', 'You’ve got the ringNow get off the ship with it'], ['log', 'All three pagesNow get off the ship with them'], ['letter', 'Birdie has the letterNow get off the ship']]) {
  await scene({ goal, t: 1440 + 700, room: 'library', me: { food: 90 } }); await page.waitForTimeout(100);
  await page.evaluate(goal => { const h = headcount, { G } = h, S = G.S, me = S.me, g = S.goal, r = h.rooms[{ ring: 'c' + G.P[g.who]?.cabin, log: 'control', letter: 'library' }[goal]]; window.seen = []; window.looking?.disconnect(); window.looking = new MutationObserver(() => { const b = document.getElementById('banner'); if (!b.hidden) seen.push(b.textContent); }); looking.observe(document.getElementById('banner'), { attributes: true, attributeFilter: ['hidden'] });
    for (const id in S.npc) if (S.npc[id].room === r.id) Object.assign(S.npc[id], { room: 'dining', d: h.rooms.dining.d, x: h.rooms.dining.cx, wp: [] }); if (goal === 'log') Object.assign(g.shots, { bridge: 1, capt: 1 }); Object.assign(me, { room: r.id, d: r.d, x: r.cx, wp: [] }); if (goal === 'letter') Object.assign(S.npc[g.who], { room: r.id, d: r.d, x: r.cx + 24, lane: .5, wp: [], hold: S.t + 90, sus: 0, mode: null, warm: 30, what: 'sit', pose: 'sit' }); h.refresh(true); }, goal);
  await tap('#speed'); await tap('#speed'); assert.equal(await page.textContent('#speed'), '9×');
  if (goal === 'letter') { await hit(`[data-do=talk][data-arg=${await S('S.goal.who')}]`); const give = page.locator('.opt', { hasText: 'I think this is for you' }); for (let i = 0; i < 4 && !await give.count(); i++) await tap('.opt'); await give.click(); assert.equal(await S('S.goal.done'), true); await page.waitForTimeout(300); assert.deepEqual(await page.evaluate(() => seen), [], 'the banner talked over Birdie'); await tap('.opt'); }
  else { await hit(goal === 'ring' ? '[data-id=ransack]' : '[data-id=shoot]'); await wait('S.goal.done', 'never finished'); }
  await until(() => page.isVisible('#banner'), 2000, `no banner for the ${goal}`); await page.waitForTimeout(250); assert.deepEqual([await page.textContent('#speed'), await page.textContent('#wait')], ['1×', 'Wait an hour'], goal);
  assert.equal(await page.isVisible('#point'), false, 'the arrow’s in front of the banner'); assert.ok(await page.evaluate(() => { const b = document.getElementById('banner').getBoundingClientRect(), f = document.getElementById('feed').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && (!f.height || b.bottom <= f.top); }), `${goal}: the banner’s cut off, or on the captions`);
  await page.waitForTimeout(500); assert.deepEqual(await page.evaluate(() => seen), [says]);
}

// The letter in your bag, and the receipt, open the page they're on. The clues over the list of people stay folded once you've folded them.
for (const goal of ['letter', 'ring']) {
  await scene({ room: 'library', goal }); await page.locator('.bag button', { hasText: goal === 'letter' ? 'Read The letter' : 'Read The receipt' }).click(); assert.equal(await page.getAttribute('[role=tab][data-arg=why]', 'aria-selected'), 'true'); assert.equal(await page.locator('.clue small').count(), 3); await fits(`the ${goal}’s clues`);
  await tap('[role=tab][data-arg=people]'); const open = () => page.evaluate(() => document.querySelector('.fold').open); assert.equal(await open(), goal === 'letter'); if (goal === 'letter') { await tap('.fold summary'); assert.equal(await open(), false); await tap('[role=tab][data-arg=why]'); await tap('[role=tab][data-arg=people]'); assert.equal(await open(), false, 'unfolded itself'); } await page.keyboard.press('Escape');
}

// The × asks first. A double tap is one tap, it stops asking after four seconds, and the other buttons still work meanwhile.
await scene({ room: 'library', goal: 'letter' }); await page.evaluate(() => { headcount.G.S.me.bag = [{ k: 'letter', n: 'The letter' }, { k: 'food', n: 'Two bread rolls', v: 22 }, { k: 'passkey', n: 'Pass key' }]; headcount.refresh(true); }); const bag = () => page.evaluate(() => headcount.G.S.me.bag.map(b => b.n).join()), x = '.bag li:nth-child(3) .x';
await page.locator(x).evaluate(b => { b.click(); document.querySelector('.bag li:nth-child(3) .x').click(); }); assert.match(await bag(), /Pass key/); assert.equal(await page.textContent(x), 'Leave it behind?'); await fits('being asked about the pass key'); await page.waitForTimeout(4300); assert.equal(await page.textContent(x), '×');
await tap(x); await page.waitForTimeout(400); await tap('.bag li:nth-child(2) .x'); assert.match(await bag(), /rolls,Pass key/); await page.waitForTimeout(400); await tap('.bag li:nth-child(2) .x'); assert.equal(await bag(), 'The letter,Pass key'); await tap('.bag li:nth-child(2) .x'); await page.waitForTimeout(400); await tap('.bag li:nth-child(2) .x'); assert.equal(await bag(), 'The letter');
// Asked something with five answers: you can see most of them, there's a fade if there are more, and you're in the picture.
for (const [width, height, whole] of [[390, 844, 5], [390, 664, 5], [360, 640, 4], [844, 390, 2], [667, 375, 2]]) {
  await page.setViewportSize({ width, height }); await scene({ room: 'library', t: 1440 + 760, goal: 'passage' }); await page.evaluate(() => { const { G, V } = headcount, id = Object.keys(G.S.npc).find(id => !G.P[id].crew && !G.P[id].kid); Object.assign(G.S.npc[id], { ally: 1, warm: 90 }); document.getElementById('pause').click(); V.x = 150; V.y = 900; });
  // Looking at the other end of the ship, by hand, and paused: tapping somebody unpauses, and either way it comes back to you.
  await page.locator('#ship').focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.evaluate(() => { document.getElementById('pause').click(); }); await comes(); await settle(); await page.waitForTimeout(1500);
  const m = await page.evaluate(() => { const { V, G } = headcount, p = document.getElementById('panel'), r = p.getBoundingClientRect(), o = [...p.querySelectorAll('.opt')].map(b => b.getBoundingClientRect().bottom <= r.bottom + 1), x = V.toScreen(G.S.me.x, 0)[0]; return { n: o.length, whole: o.filter(Boolean).length, fade: p.classList.contains('below'), seen: x > 0 && x < V.w && V.h > 60, off: ['pause', 'places', 'wait'].map(i => document.getElementById(i).disabled) }; });
  assert.equal(m.n, 5); assert.ok(m.whole >= whole, `${m.whole} of 5 in view at ${width} by ${height}`); assert.equal(m.fade, m.whole < 5); assert.ok(m.seen, 'you’re out of the picture'); assert.deepEqual(m.off, [true, true, true]); await fits(`a question, ${width} by ${height}`);
  await page.evaluate(() => { document.getElementById('panel').scrollTop = 9999; }); await page.waitForTimeout(60); assert.equal(await page.evaluate(() => document.getElementById('panel').classList.contains('below')), false);
  // The ship starts again when they've gone, whatever you pressed meanwhile.
  await page.locator('#pause').click({ force: true }); await page.keyboard.press('Space'); await page.evaluate(() => { const { G } = headcount; G.scene = null; for (const id in G.S.npc) G.S.npc[id].sus = 0; headcount.refresh(true); }); const t = await page.evaluate(() => headcount.G.S.t); await until(() => page.evaluate(t => headcount.G.S.t > t + .3, t), 4000, 'the ship stayed frozen'); assert.deepEqual(await page.evaluate(() => ['pause', 'places', 'wait'].map(i => document.getElementById(i).disabled)), [false, false, false]);
}
// Leave in the middle of a question and carry on, on a small phone on its side: every button on the front page is on the screen, and the ship's still there when you're back.
for (const [width, height] of [[667, 375], [844, 390], [360, 640]]) {
  await page.setViewportSize({ width, height }); await scene({ room: 'library', t: 1440 + 760, goal: 'passage' }); await comes(); await settle(); await tap('[data-do=menu]'); await tap('.sheet [data-do=home]');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#title button')].filter(b => { const r = b.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight; }).map(b => b.textContent)), [], `off the front page at ${width} by ${height}`);
  await tap('[data-do=continue]'); await page.waitForTimeout(300); const v = await page.evaluate(() => { const { V, G } = headcount, [x, y] = V.toScreen(G.S.me.x, V.footY(G.S.me)); return [V.h > 60, V.z > .3, x > 0 && x < V.w && y > 0 && y < V.h]; }); assert.deepEqual(v, [true, true, true], `no ship at ${width} by ${height}`);
}
await page.setViewportSize({ width: 390, height: 844 });
// The keyboard. Space pauses and the arrows look about, even when you've just clicked a button. If you got to it with Tab, Space presses it.
await scene({ room: 'library' }); const now = () => page.evaluate(() => ({ paused: document.getElementById('pause').classList.contains('on'), speed: document.getElementById('speed').textContent, wait: document.getElementById('wait').textContent, x: Math.round(headcount.V.x) }));
const space = () => page.keyboard.press('Space'); await page.click('#speed'); assert.equal((await now()).speed, '3×'); await space(); let k = await now(); assert.deepEqual([k.paused, k.speed], [true, '3×'], 'Space after clicking the speed'); const vx = k.x; await page.click('#pause'); await space(); assert.equal((await now()).paused, true, 'Space after clicking pause');
await page.click('[data-do=notebook]'); await page.keyboard.press('Escape'); await space(); assert.equal((await now()).paused, false, 'Space after the notebook'); await page.keyboard.press('ArrowLeft'); assert.ok((await now()).x < vx, 'the arrow didn’t look left'); await page.click('#wait'); await space(); k = await now(); assert.deepEqual([k.paused, k.wait], [true, 'Stop waiting'], 'Space after clicking Wait'); await page.click('#wait'); if ((await now()).paused) await space();
await page.locator('#speed').focus(); await page.keyboard.press('Shift+Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'pause'); await page.keyboard.press('Tab'); const sp = (await now()).speed; await space(); k = await now(); assert.equal(k.paused, false, 'Space on a button you’d got to with Tab paused the ship'); assert.notEqual(k.speed, sp); assert.equal(await page.evaluate(() => document.activeElement.id), 'speed');
// In a question, Tab users land on the question, with the answers next. Space isn't an answer, and nor is Enter till you're on one.
await comes(); await settle(); assert.ok(await page.evaluate(() => document.activeElement.matches('.ask'))); let q = await said(); await page.keyboard.press('Enter'); await space(); assert.equal(await said(), q); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); assert.notEqual(await said(), q); await scene({ room: 'library' }); await page.click('#speed'); q = await comes(); await settle(); await space(); assert.equal(await said(), q, 'Space answered for you'); await page.waitForTimeout(500); await page.keyboard.press('1'); assert.notEqual(await said(), q);
// Everything you'd press is a finger high, but for the strip along the top, which is as wide as the phone.
const small = where => page.evaluate(() => [...document.querySelectorAll('button, a')].filter(b => b.offsetParent && !b.closest('[hidden]') && b.id !== 'aim').map(b => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), g = a.content !== 'none' && a.position === 'absolute' ? -(parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0) : 0; return [b.textContent.trim().slice(0, 20) || b.getAttribute('aria-label'), Math.round(r.height + Math.max(0, g))]; }).filter(([n, h]) => h < 44)).then(l => assert.deepEqual(l, [], `too small to press, ${where}`));
for (const width of [390, 360]) { await page.setViewportSize({ width, height: 740 }); await scene({ room: 'lido', t: 1440 + 760 }); await page.waitForTimeout(100); await small(`in the Lido, ${width} wide`); await tap('[data-do=notebook]'); await small(`in the notebook, ${width} wide`); await tap('.close'); }
await page.setViewportSize({ width: 390, height: 844 });

// Skipping the tour ends it for good, and so does starting a second voyage. On the first voyage the clock waits for the first
// thing you tap, or the first key, and nothing waits after that. Leaving isn't starting, and it doesn't look paused.
const aboard = async () => { await tap('[data-do=new]'); await tap('[data-do=start]'); if (await page.isVisible('[data-do=start]')) { await settle(); await tap('[data-do=start]'); } await until(() => page.isVisible('.step'), 3000, 'never got aboard'); };
const leave = async () => { await tap('[data-do=menu]'); await tap('.sheet [data-do=home]'); await page.reload(); await tap('[data-do=continue]'); };
for (const how of ['skipped', 'left alone', 'pause', 'a key', 'the ship']) {
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.evaluate(() => localStorage.clear()); await aboard(); const t = await S('S.t');
  const held = async when => { assert.equal(await S('S.t'), t, `${how}: the clock started by itself, ${when}`); assert.equal(await tourAt(), '1', how); assert.match(await page.textContent('.step'), /The clock starts when you do\.$/); assert.equal(await page.getAttribute('#pause', 'aria-label'), 'Pause', 'it looks paused'); assert.equal(await page.locator('#pause.on, .act:disabled, [data-do=resume]').count(), 0); };
  await page.waitForTimeout(how === 'left alone' ? 3000 : 600); await held('after six of the ship’s minutes'); if (how === 'left alone') assert.match(await page.textContent('#aloud'), /trunk”\. The clock starts when you do\./); await leave(); await page.waitForTimeout(600); await held('when you came back');
  if (how === 'skipped') { await tap('[data-do=skip]'); assert.equal(await tourAt(), null); assert.ok(await page.isVisible('.step')); } else if (how === 'pause') await tap('#pause'); else if (how === 'a key') await page.keyboard.press('Space'); else if (how === 'the ship') await press('bag'); else await tap('.step');
  await wait(`S.t > ${t}`, `${how}: the clock never started`, 4000); assert.equal((await now()).paused, false, `${how} paused it`); await until(async () => !/The clock starts/.test(await page.textContent('#panel')), 2000, `${how}: it still says so`); if (how !== 'skipped' && how !== 'left alone') continue;
  await leave(); await tap('[data-do=resume]'); assert.equal(await tourAt(), how === 'skipped' ? null : '1', how);
  await tap('[data-do=menu]'); await tap('.sheet [data-do=home]'); await aboard(); assert.equal(await tourAt(), null, `${how}: a second voyage had a tour`); await wait(`S.t > ${t}`, 'the second voyage waited', 4000);
}

assert.deepEqual(problems, [], 'problems while playing');
await browser.close(); server.close();
console.log('all good');
