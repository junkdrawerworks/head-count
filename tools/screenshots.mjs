// Renders the README screenshots (docs/*.png) and the link preview (og.png):  node tools/screenshots.mjs
// Voyages are seeded, so the same pictures come out every time.
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pw, base, root, server } from '../test/serve.mjs';

const browser = await pw.chromium.launch();
await mkdir(join(root, 'docs'), { recursive: true });
async function open(viewport, deviceScaleFactor) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: true, serviceWorkers: 'block' }), page = await ctx.newPage();
  await page.goto(base + '?test'); await page.evaluate(() => document.fonts.ready); return page;
}
// Sails a voyage to a given minute with you kept out of the way, then puts you in a room.
const sail = (page, o) => page.evaluate(({ t, room, seed = 8, voyage = 'cruise', goal = 'ring', face = 1, out = 'casual', bag = [], needs = {} }) => {
  const h = headcount, G = h.newGame({ seed, voyage, goal }), S = G.S, r = h.rooms[room];
  while (S.t < t) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true }); S.count = 0; h.tick(G, Math.min(5, t - S.t)); G.scene = null; S.audit = false; }
  Object.assign(S.me, { room, d: r.d, x: r.cx + 14, lane: .75, face, out, wp: [], hidden: false, food: 71, rest: 48, neat: 83, ...needs }); S.me.bag.push(...bag); G.out.length = 0; h.begin(G);
}, o);
const make = async (name, fn) => { const page = await open({ width: 390, height: 844 }, 2); await fn(page); await page.screenshot({ path: join(root, `docs/phone-${name}.png`) }); await page.context().close(); };

await Promise.all([
  make('lunch', async page => {
    await sail(page, { t: 1440 + 768, room: 'lido', bag: [{ k: 'outfit', o: 'steward', n: 'Steward’s jacket' }] });
    await page.evaluate(() => { const { G } = headcount; let i = 0; for (const id in G.S.npc) { const n = G.S.npc[id]; if (n.room !== 'lido' || G.P[id].crew || G.P[id].kid || i > 2) continue; n.know = { name: 1, home: 1 }; n.warm = [70, 40, 20][i]; n.sus = [0, 0, 34][i++]; } G.S.count = 21; headcount.refresh(true); });
    await page.waitForTimeout(700);
  }),
  make('question', async page => {
    await sail(page, { t: 1440 + 880, room: 'library', out: 'casual' });
    for (let i = 0; i < 2; i++) await page.tap('#pause');      // so it's drawn for a finger, without the ring that shows the keyboard where it is
    await page.evaluate(() => { const h = headcount, { G } = h, m = G.S.me; G.S.told = 306; G.S.count = 44; Object.assign(G.S.npc.dragan, { room: 'library', d: m.d, x: m.x - 34, lane: .75, wp: [], mode: null, f: 1, pose: 'stand', sus: 72 }); G.scene = h.challenge(G, 'dragan'); });
    await page.waitForTimeout(700);
  }),
  make('purser', async page => {
    await sail(page, { t: 1440 + 1377, room: 'bag' });
    await page.evaluate(() => { const h = headcount, { G } = h; G.S.lastAudit = 1440 + 300; for (const [t, n, x] of [[1440 + 480, 5, 'Lido, breakfast: 41 plates out, 42 back.'], [1440 + 800, 9, 'Laundry: a steward’s jacket short.'], [1440 + 1160, 4, 'Dining Room: 55 covers. Who?']]) { h.evidence(G, n, x); G.S.ledger[G.S.ledger.length - 1].t = t; } G.S.count = 31; G.S.me.hidden = true; });
    await page.waitForSelector('.ledger'); await page.waitForTimeout(2300);      // once he's finished writing
  }),
  // The link preview: the front page itself, without its buttons.
  (async () => { const page = await open({ width: 1200, height: 630 }, 1); await page.addStyleTag({ content: '.gates, .foot { visibility: hidden } .title { padding-top: 24px !important } .name h1 { font-size: 100px !important }' }); await page.setViewportSize({ width: 1200, height: 631 }); await page.setViewportSize({ width: 1200, height: 630 }); await page.waitForTimeout(1900); await page.screenshot({ path: join(root, 'og.png') }); })(),
]);
await browser.close(); server.close();
console.log('screenshots written');
