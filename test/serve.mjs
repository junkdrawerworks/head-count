// What both browser tests need: Playwright, and a small server that behaves like GitHub Pages on a good or a bad connection.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
export let pw;
try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
// The server answers the way GitHub Pages does: a browser may keep each file for ten minutes, and asks again by its
// ETag. `net` is the connection: 'up', 'down' (the server drops every connection), 'stalled' (a train, a captive
// wifi: it takes each request and holds on to it), 'files stalled' (it answers for a page, then holds on to the files
// the page loads) or 'scripts stalled' (it holds on to the scripts only). With `release` set it serves the next
// release (see the end); with `release` 'files', a next release that changes the css and js but not index.html.
export const line = { net: 'up', release: false };
const held = [];
let lastAsked = 0;
export const server = createServer((req, res) => {
  lastAsked = Date.now();
  const path = new URL(req.url, 'http://x').pathname;
  if (line.net === 'down') { req.socket.destroy(); return; }
  if (line.net === 'stalled' || (line.net === 'files stalled' && !/(\/|\.html)$/.test(path)) || (line.net === 'scripts stalled' && path.endsWith('.js'))) {
    held.push([req, res]);
    return;
  }
  serve(req, res);
}).listen(0);
async function serve(req, res) {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  let body;
  try { body = await readFile(join(root, path)); } catch { res.writeHead(404); res.end(); return; }
  if (line.release && path === '/sw.js') body = Buffer.from(String(body).replace(/const FILES = '[0-9a-f]*'/, "const FILES = 'next'"));
  else if (line.release && /\.(css|js)$/.test(path)) body = Buffer.concat([body, Buffer.from('\n/* the next release */\n')]);
  if (line.release === true && path === '/index.html') body = Buffer.concat([body, Buffer.from('<!-- the next release -->\n')]);
  const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
  const head = { etag, 'cache-control': 'max-age=600', 'content-type': TYPES[extname(path)] || 'text/html' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
  res.writeHead(200, head);
  res.end(body);
}
export const base = `http://localhost:${server.address().port}/`;
// The connection comes back: the held requests are answered (as things are now, before `release` next changes).
// Chromium opens six connections to a plain server, so files still queued in the browser ask late: wait for quiet too.
export const unstall = async () => {
  line.net = 'up';
  await Promise.all(held.splice(0).map(([req, res]) => serve(req, res)));
  for (const end = Date.now() + 10000; Date.now() - lastAsked < 500 && Date.now() < end;) await new Promise(r => setTimeout(r, 100));
};
// Waits for ok() to come true, for up to ms, or fails saying what didn't happen.
export const until = async (ok, ms, what) => {
  for (const end = Date.now() + ms; !(await ok());) { assert.ok(Date.now() < end, what); await new Promise(r => setTimeout(r, 100)); }
};

// A phone, with everything that goes wrong on the page collected in `problems`.
export async function phone() {
  const browser = await pw.chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }), page = await ctx.newPage(), problems = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(base)) problems.push('left the site: ' + r.url()); });
  return { browser, ctx, page, problems };
}

// Sails a voyage to a given minute with you kept out of everyone's way, then puts you in a room and hands you the controls.
export const sail = (page, o = {}) => page.evaluate(({ t = 1440 + 768, room = 'library', goal = 'letter', me = {} }) => {
  const h = headcount, G = h.newGame({ seed: 8, voyage: 'cruise', goal }), S = G.S, r = h.rooms[room];
  while (S.t < t) { Object.assign(S.me, { food: 90, rest: 90, neat: 90, hidden: true }); S.count = 0; h.tick(G, Math.min(5, t - S.t)); G.scene = null; S.audit = false; }
  Object.assign(S.me, { room, d: r.d, x: r.cx + 14, lane: .75, wp: [], hidden: false, food: 41, rest: 70, neat: 83, ...me }); G.out.length = 0; h.begin(G);
}, o);
