// Keeps time, listens to fingers and keys, saves, and puts ui.js on the page.
import { ROOMS, floorY } from './ship.js';
import { newGame, readShip, restore, opens, keepsake, tick, goTo, evidence, wake, stopBusy, end, hour, level, tag as called, awake, docked, today } from './world.js';
import { won, GOT } from './goals.js';
import { START_PORT } from './cast.js';
import { start, change, drop, wakeCall, itsTime } from './acts.js';
import { hint, there, onTour, stopped, nextUp, untilLabel } from './guide.js';
import { talk, canTalk, feeling, challenge, caughtScene } from './talk.js';
import { makeView, photo } from './draw.js';
import { HEAR, heard, play, setSound, wakeSound, ambience, piano } from './sound.js';
import { guardEdges } from './edge-guard.js';
import { esc, tally, added, around, steady, namedHere, herePanel, backPanel, leavePanel, scenePanel, below, needsBar, aimLine, dayAndTime, placesSheet, notebook, auditSheet, levelLine, setupSheet, overLine, awaySheet, albumSheet, howSheet, ending, readEnding, endSheet, menuSheet, hintsLabel, hintsLine, titleHTML } from './ui.js';

const $ = id => document.getElementById(id);
const SAVE = 'head-count.v1', PREFS = 'head-count.prefs', LAST = 'head-count.last';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
// Whether it worked. In a private window it may not: the game still plays, it just won't be here tomorrow.
const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return v !== null; } catch { return false; } };
const prefs = { face: 0, voyage: 'weekend', goal: 'passage', sound: true, hints: 'all', ...load(PREFS) }; prefs.found = { ...prefs.found }; prefs.seen = { ...prefs.seen }; prefs.done = { ...prefs.done };
// Postcards, and which reasons you've finished on which lengths, outlast a voyage, and another tab may have some of its own: the
// higher count of each postcard is kept, and every tick.
const gather = () => { const { found, done } = load(PREFS) || {}; for (const k in found) prefs.found[k] = Math.max(prefs.found[k] || 0, +found[k] || 0); for (const k in done) prefs.done[k] = { ...done[k], ...prefs.done[k] }; };
const keep = () => { gather(); store(PREFS, prefs); };
// The page about the last voyage to end, in whichever tab: Postcards has it until the next one does. post is this tab's own, for a
// browser that keeps nothing.
let post = null; const lastPost = () => readEnding(load(LAST)) || post;

const SPEED = [0, 2, 6, 18];                         // ship's minutes for each of yours in seconds
const canvas = $('ship'), V = makeView(canvas), panel = $('panel'), sheet = $('sheet');
let feedTall = 0, G = null, view = 'title', speed = 1, paused = false, back = false, waiting = 0, due = null, ran = 0, ended = 0, idle = false, hot = '', tab = 'people', open = null, allFolk = false, news = { tabs: [], tips: [] };      // waiting: how many minutes more, and due is what for, if it isn't just an hour. ran: a button says “Stop waiting”, and ended is when that last stopped being so by itself. news: the pages of the Notebook with something you haven't seen, and which tips are new
let last = 0, beat = 0, saved = 0, shown = '', wasScene = null, held = false, lifted = 0, toEnd = 0, follow = true, seed = +new URLSearchParams(location.search).get('seed') || 0, first = false, quiet = 0, early = false, row = {}, leaving = null, keys = false, glad = false, folded = false, asked = 0, flash = null, ticked = null, begun = 0;      // flash: what's just gone in your bag

setSound(prefs.sound);

// ---------- keeping the voyage ----------
// One voyage is kept, and the tab that opened it last has it. TAB is written beside it, so a tab that's fallen behind
// can tell, stops, and never writes over what's there. kept is whether the last save went in.
const TAB = Math.random().toString(36).slice(2); let kept = false, away = false, told = false;
const voyage = () => { const old = load(SAVE); return opens(old?.S) ? old.S : null; };
function save({ claim, quiet } = {}) {
  if (!G || view !== 'game' || G.S.over || away) return;
  const old = claim ? null : load(SAVE);
  if (!claim && (old ? old.tab !== TAB : kept)) { if (!quiet) elsewhere(); return; }
  saved = G.S.t; kept = store(SAVE, { S: keepsake(G), tab: TAB });
  if (!kept && !told) { told = true; feedLine('This browser isn’t keeping anything, so the voyage lasts until you close the page.', 'warn'); }
}
function elsewhere() { away = true; waiting = 0; show('away', awaySheet(voyage(), G.S), true); }
addEventListener('storage', e => {
  if (e.key !== SAVE && e.key !== null) return;
  if (view === 'title') { if (!sheet.open) { front(); five(); } } else if (!G.S.over && !away && load(SAVE)?.tab !== TAB) elsewhere();
});

// ---------- the front page ----------
// A voyage somebody's sent you, in the link you opened. It's on offer until you take it or choose your own, reloads and all, and it's only
// ever for the one voyage. A link that can't be read is the ordinary front page.
let sent = readShip(new URLSearchParams(location.search).get('ship'));
function unsent() { if (!sent) return; sent = null; try { const u = new URL(location.href); u.searchParams.delete('ship'); history.replaceState(null, '', u); } catch { /* then it's on offer again next time */ } }
const front = () => { $('title').innerHTML = titleHTML(voyage(), sent); };
const five = () => { const s = $('title').querySelector('.strip'); if (s) s.style.transform = 'translateY(-50%)'; return s; };
function home() {
  shut(); save({ quiet: true });
  view = 'title'; $('app').dataset.view = 'title'; toEnd = 0; V.leave = null; V.busy = false; away = false; $('app').classList.remove('asking', 'leaving', 'chased'); $('banner').hidden = $('label').hidden = true; $('feed').innerHTML = '';
  front();
  // The ship goes about its evening behind the title. Getting there takes a slow phone a while, so the title comes up first,
  // on an evening sky, and frame() sails her there a bit at a time.
  G = newGame({ seed: 5, voyage: 'cruise', goal: 'passage' }); canvas.classList.add('wait');
  V.demo = true; V.hover = V.sel = null; frameTitle(); canvas.tabIndex = -1; canvas.setAttribute('aria-hidden', 'true'); if (keys) $('title').querySelector('button').focus();
  setTimeout(() => { if (five()) play('click'); }, 1100);
}
const DUSK = 1440 + 1082;
function frameTitle() {
  V.size(); const box = $('title').querySelector('.name'), top = box.offsetTop + box.offsetHeight + 12, tall = V.h > V.w * 1.05;
  // The whole ship under the title on a wide screen; on a phone, her bow.
  V.z = tall ? Math.max(V.w / 1100, (V.h - top) / 830) : Math.min(V.w / 1720, (V.h - top) / (V.h > 620 ? 756 : 560));
  V.x = tall ? 1664 - V.w / 2 / V.z : 850; V.y = (tall ? 742 : V.h > 620 ? 752 : 590) - V.h / 2 / V.z;
}

function begin(S) {
  shut(); away = false; canvas.classList.remove('wait');
  G = S; G.few = prefs.hints === 'few'; view = 'game'; $('app').dataset.view = 'game'; V.demo = false; paused = false; speed = 1; slowed = null; minds = { sus: null, rang: {}, last: 0 }; thump = 0; waiting = ran = ended = 0; news = { tabs: [], tips: [] }; shown = ''; wasScene = null; allFolk = false; follow = true; saved = G.S.t; toEnd = 0; V.leave = null; V.busy = false; glad = false; ticked = null; begun = performance.now();
  $('feed').innerHTML = $('aloud').textContent = ''; voice = { say: new Map(), at: 0, step: '', low: {} }; panel.scrollTop = 0; $('app').classList.remove('asking'); canvas.tabIndex = 0; canvas.removeAttribute('aria-hidden');
  V.size(); V.z = V.w < 700 ? Math.max(V.fit(), Math.min(1.05, V.h / 400)) : Math.max(V.fit(), Math.min(1.25, V.h / 700)); V.x = G.S.me.x; V.y = floorY(G.S.me.d) - 60; V.clamp();
  refresh(true); wasScene = null; save({ claim: true });
}
// What ends a voyage asks first. A double tap is one press, not an answer.
function sure(b, ask) { const now = performance.now(); if (b.dataset.sure) return now - b.dataset.sure > 350; b.dataset.sure = now; b.textContent = ask; return false; }
function fresh(b) {
  const old = voyage(); if (old) { $('over').textContent = overLine(old); if (!sure(b, 'Press again to slip aboard')) return; }
  const f = new FormData($('setup')); prefs.face = +f.get('face'); if (!sent) { prefs.voyage = f.get('voyage'); prefs.goal = f.get('goal'); } keep();
  const N = newGame(sent || { seed: seed || Math.floor(Math.random() * 2 ** 31), voyage: prefs.voyage, goal: prefs.goal }); unsent(); N.S.me.face = prefs.face;
  if (!prefs.seen.tour && !Object.keys(prefs.found).length) { N.S.tour = []; N.S.waits = 1; } prefs.seen.tour = 1; keep();      // the first voyage has a tour, and only the first, and its clock waits for you
  begin(N); banner('Day 1', `${START_PORT}. She sails at half past four`); play('hide');
  if (!G.few && Object.values(prefs.found).reduce((n, k) => n + k, 0) >= 3) once('hints', 'You know the ship by now. If you’d rather work things out yourself, you can have fewer hints: it’s in the menu.');
}

// ---------- what just happened ----------
// n is what it added to the purser's count. A small picture has room for two of these, or one, and what makes way first is
// the oldest that isn't a warning. It's there for as long as it takes to read while
// the ship's moving: paused, or with something open over it, it waits. The last dozen are in the Notebook, under Today, and
// tapping one opens that.
const small = () => V.w < 700 && V.h < 700 || V.h < 500;
const feedLine = (text, tone = '', n = 0, loud = /warn|bad/.test(tone) || n >= 9, log = true) => {
  if (view === 'game' && log) { const said = G.S.said ||= []; said.push({ t: G.S.t, n: Math.round(n), text }); if (said.length > 12) said.shift(); }
  const f = $('feed'), p = document.createElement('p'); p.className = tone; p.life = 3200 + text.length * 62; p.born = performance.now(); if (loud) p.dataset.loud = 1; p.innerHTML = (added(n) ? `<b>Purser ${added(n)}%</b>` : '') + esc(text); f.append(p);
  while (f.children.length > (small() ? V.h < 250 ? 1 : 2 : 3)) ([...f.children].find(c => !c.dataset.loud) || f.firstChild).remove();
};
const fade = dt => { for (const p of [...$('feed').children]) { p.life -= dt * 1000; if (p.life < 0) p.classList.add('out'); if (p.life < -500) p.remove(); } };
const caption = e => [...$('feed').children].find(p => { const r = p.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
// Things that are only explained the first time they happen to you, ever. prefs.seen remembers which.
const once = (k, text, tone) => { if (prefs.seen[k]) return; prefs.seen[k] = 1; keep(); feedLine(text, tone, 0, true); };
function banner(t, sub) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.innerHTML = `${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}`; b.hidden = false; aloud('banner', t, sub); clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, 4200); }
const NIGHTS = ['', 'One night', 'Two nights', 'Three nights', 'Four nights', 'Five nights', 'Six nights'];
function happened() {
  const S = G.S, all = G.out.splice(0), tune = all.some(e => e.type === 'goal'), hear = k => { if (!tune || k === 'goal') play(k); };      // nothing plays over the tune you've waited for
  for (const e of all) {
    if (view !== 'game') continue;
    if (e.type === 'say') { feedLine(e.text, e.tone, 0, e.loud); if (e.tone === 'warn' || e.tone === 'bad') { if (!e.no) { waiting = 0; slow(); } hear(e.tone); } else if (e.tone === 'good') hear('good'); }
    else if (e.type === 'count') { hear('click'); if (e.text) feedLine(e.text, '', e.n); if (!S.audit) once('count', 'Mr. Finch, the purser, writes down anything that doesn’t add up. At 100% he searches the ship.'); }
    else if (e.type === 'bells') waiting = 0;
    else if (e.type === 'goal') { waiting = 0; speed = 1; slowed = null; glad = true; }
    else if (e.type === 'tip' || e.type === 'ally') { const t = e.type === 'tip' ? 'today' : 'people'; news.tabs = [...news.tabs.filter(x => x !== t), t]; if (e.type === 'tip') news.tips.push(e.id); }
    else if (e.type === 'newday') { delete S.tour; const d = S.days[e.D]; banner(`Day ${e.D + 1}`, d.last ? `${d.port}. The gangway opens at 8:30` : `${d.port ? `${d.port} until five` : d.rough ? 'At sea, and it’s rough' : d.formal ? 'At sea. Formal night' : 'At sea'}. ${NIGHTS[S.days.length - 1 - e.D]} to go`); }
    else if (e.type === 'arrive') { if (panel.scrollTop) panel.scrollTop = 0; allFolk = false; voice.here = true; if (e.at) { feedLine('Locked.', '', 0, false, false); hear('lock'); } }
    else if (e.type === 'bag' && e.item) flash = { item: e.item, from: performance.now() };
    else if (e.type === 'over') record();
    if (HEAR[e.type]) hear(HEAR[e.type]);
  }
  if (glad && !G.scene && !S.over && view === 'game') { glad = false; banner(...GOT[S.goal.id]); }      // if somebody's talking, once they've finished
}
// The voyage is over: the postcard is yours and there's nothing to carry on with, from this moment. The page about it
// waits a breath.
// Off down the gangway: you see yourself go, with the friend who's taking you if there is one. A tap or a key and it's the page.
const WALK = 2200, still = matchMedia('(prefers-reduced-motion: reduce)');
const walksOff = ({ was, kind }) => was && ![was, kind].includes('porter') && G.S.me.room === 'lobby' && !still.matches;
for (const type of ['pointerdown', 'keydown']) addEventListener(type, e => { if (!V.leave || !toEnd || e.repeat || /^(Tab|Shift|Control|Alt|Meta)$/.test(e.key)) return; if (performance.now() - V.leave.from > 350) toEnd = 1; e.preventDefault(); e.stopPropagation(); }, true);
function record() {
  const k = G.S.over.kind, tab = load(SAVE)?.tab; gather(); first = !prefs.found[k]; prefs.found[k] = (prefs.found[k] || 0) + 1; if (won(G.S)) prefs.done[G.S.goal.id] = { ...prefs.done[G.S.goal.id], [G.S.voyage]: 1 }; keep(); post = ending(G); if (!store(LAST, post)) store(LAST, null);      // better none than the one before
  if (tab === TAB) store(SAVE, null); kept = false; const now = performance.now(), o = G.S.over; toEnd = now + 700;
  if (walksOff(o)) { toEnd = now + WALK; V.leave = { from: now, k: 0, who: o.was === 'family' ? o.who : null }; follow = true; play('horn'); }
}
function finish() {
  toEnd = 0; V.busy = false; const S = G.S, k = S.over.kind; try { post.pic = photo(G); } catch { /* it's only the picture */ } if (post.pic) store(LAST, post);      // if there's no room for the picture, the words are there already
  show('end', endSheet(G, first, post), true); play(won(S) ? 'goal' : k === 'caught' ? 'bad' : 'good'); if (k !== 'caught' && !V.leave) play('horn');
}

// For anybody listening to the page: where you've got to, what to do next when that changes, a gauge running low, and the
// banners. Once every three seconds at most, all in one go, and not over somebody's question or behind the Notebook.
let voice = { say: new Map(), at: 0, step: '', low: {} };
const aloud = (k, ...t) => voice.say.set(k, t.filter(Boolean).map(t => t.replace(/[.?!]?$/, m => m || '.')).join(' '));
function listen(s) {
  const m = G.S.me; if (voice.here) { voice.here = false; aloud('here', panel.querySelector('h2')?.textContent, panel.querySelector('[data-live=seen]')?.textContent); }
  for (const [n, v] of [['Food', m.food], ['Sleep', m.rest], ['Neat', m.neat]]) { if (v < 25 && !voice.low[n]) aloud(n, `${n} is low`); voice.low[n] = v < (voice.low[n] ? 35 : 25); }
  if (s.do && s.do !== voice.step) { voice.step = s.do; aloud('step', s.do, G.S.waits && 'The clock starts when you do'); }
  if (!voice.say.size || G.scene || sheet.open || last - voice.at < 3000) return; voice.at = last; text($('aloud'), [...voice.say.values()].join(' ')); voice.say.clear();
}

// ---------- drawing the page ----------
// Something that comes up by itself can land under a thumb that was on its way to something else. So for a moment it takes
// no taps, and its buttons fade in over that moment. Number keys wait twice as long, as 3 is also a speed. early is a finger that was already down.
const hush = () => { quiet = performance.now() + 450; asked = quiet + 450; early = held; }, hushed = () => early || performance.now() < quiet;
function show(name, html, itself) { written(); if (itself) hush(); else quiet = early = 0; open = name; sheet.className = 'sheet' + (itself ? ' fresh' : ''); sheet.innerHTML = html; const h = sheet.querySelector('h2'); h.id = 'sheet-name'; h.tabIndex = -1; if (!sheet.open) sheet.showModal(); if (!keys) sheet.focus({ preventScroll: true }); else if (itself) h.focus(); const b = sheet.querySelector('.body'); if (b) b.scrollTop = 0; $('label').hidden = true; }
// Mr. Finch's page. He writes it a line at a time, however many there are, thinks about it, and then says what he makes of it while the
// counter turns. It's all there from the start for anybody having it read to them, and for the button. A tap anywhere else shows the lot.
let pens = [], unsaid = false;
const written = () => { pens.forEach(clearTimeout); pens = []; sheet.classList.remove('writing'); };
const verdict = () => { unsaid = false; play('click'); };
function write() {
  if (still.matches) return verdict();
  const lines = [...sheet.querySelectorAll('.ledger li')], step = Math.min(270, 750 / lines.length), at = Math.round(400 + step * lines.length); let last = -200; unsaid = true;
  lines.forEach((li, i) => { const t = Math.round(150 + step * i); li.style.animationDelay = `${t}ms`; li.style.animationDuration = `${Math.round(step)}ms`; if (t - last >= 130) { last = t; pens.push(setTimeout(play, t, 'pencil')); } });
  sheet.querySelector('footer').style.setProperty('--at', `${at}ms`); sheet.classList.add('writing'); pens.push(setTimeout(verdict, at), setTimeout(written, at + 700));
}
// Closes it because something else is happening, so nothing follows from its being closed.
function shut() { open = null; if (sheet.open) sheet.close(); }
sheet.addEventListener('cancel', e => { if (hushed()) e.preventDefault(); });
sheet.addEventListener('close', () => {
  if (sheet.open) return;                                        // another one is up already
  written();
  const was = open; open = null; sheet.innerHTML = ''; if (was === 'notebook' && !news.tabs.includes('today')) news.tips = [];
  if (was === 'audit') { Object.assign(G.S, { audit: false, lastAudit: G.S.t, auditNote: null }); save(); } else if (was === 'away' || was === 'end') home();      // there's no ship to go back to
  if (keys && document.activeElement === document.body) if (view === 'game') heading(); else $('title').querySelector('button').focus();
});
sheet.addEventListener('toggle', e => { if (e.target.matches('.fold:not(.before)')) folded = !e.target.open; }, true);      // the clues stay folded once you've folded them
// The pages of the Notebook, with the arrows.
sheet.addEventListener('keydown', e => {
  const on = e.target.closest('[role=tab]'); if (!on) return; const all = [...on.parentElement.children], i = all.indexOf(on), to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined) return;
  e.preventDefault(); DO.tab(on, all[(to + all.length) % all.length].dataset.arg);
});
sheet.addEventListener('click', e => { if (hushed()) return; if (sheet.matches('.writing') && !e.target.closest('[data-do]')) { written(); if (unsaid) verdict(); } else if (e.target === sheet && open !== 'end' && open !== 'away') sheet.close(); });

const ICON = { pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h3.6v14H5zM11.4 3H15v14h-3.6z"/></svg>', play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.8 16.6 10 5 17.2z"/></svg>' };
const put = (el, html) => { if (el.dataset.was !== html) { el.dataset.was = html; el.innerHTML = html; } };
const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
// What changes with the clock, or with everybody who walks past, is changed where it is, so the rest of the panel stays put.
const LIVE = /<(\w+)[^>]*? data-live="([^"]*)".*?<\/\1>/g; let live = {};
function inPlace(html) {
  for (const [now, , k] of html.matchAll(LIVE)) {
    const el = live[k] !== now && panel.querySelector(`[data-live="${k}"]`); if (!el) continue; live[k] = now;
    const t = document.createElement('template'); t.innerHTML = now; const to = t.content.firstChild; for (const a of to.attributes) el.setAttribute(a.name, a.value); el.innerHTML = to.innerHTML;
  }
}
// Where somebody using the keyboard carries on from when the button they pressed has gone.
function heading() { const h = keys && panel.querySelector('h2'); if (h) h.tabIndex = -1; (h || panel).focus({ preventScroll: true }); }
function refresh(force) {
  const S = G.S, m = S.me; if (!paused) back = false;
  text($('clock'), dayAndTime(S));
  text($('level'), levelLine(S)); $('level').className = level(S) > 1 ? 'hot' : '';
  const t = $('tally'); if (!t.firstChild) t.innerHTML = tally(S.count); t.querySelector('.strip').style.transform = `translateY(${(-S.count / 2).toFixed(1)}%)`; t.setAttribute('aria-label', `The purser’s count: ${Math.round(S.count)}% sure there’s one too many. Open his ledger`);
  put($('needs'), needsBar(G)); put($('aim'), aimLine(G));
  // While somebody's talking to you the ship waits, so there's nothing to pause, nowhere to go and no hour to wait.
  $('app').classList.toggle('asking', !!G.scene); $('app').classList.toggle('leaving', !!V.leave); $('app').classList.toggle('chased', !!S.chase && !S.over); for (const b of [$('pause'), $('places')]) b.disabled = !!G.scene;
  put($('pause'), paused ? ICON.play : ICON.pause); $('pause').classList.toggle('on', paused); $('pause').setAttribute('aria-label', paused ? 'Carry on' : 'Pause');
  text($('speed'), ['', '1×', '3×', '9×'][speed]); $('speed').classList.toggle('on', speed > 1); $('speed').setAttribute('aria-label', `Speed ${['', '1×', '3×', '9×'][speed]}`);
  // Where the box is pointing. If it said to wait, waiting stops as soon as it has something better.
  // Waiting for something further off, or with fewer hints, it also stops for anything urgent that's come up since.
  const s = G.scene || m.busy || m.asleep || S.over ? {} : hint(G); V.hint = s; if (!(waiting > 0)) due = null; else if (due && s.wait && !s.hot) idle = true; if (waiting > 0 && s.do && !s.wait && (idle || (due || G.few) && s.hot && s.id !== hot)) { waiting = 0; const why = stopped(G, s); if (why) feedLine(why, '', 0, true, false); }
  const done = onTour(G, s); if (done) ticked = { n: done, till: performance.now() + 2600 }; if (m.asleep && S.tour?.includes('sleep')) delete S.tour;      // one idea at a time, and the first night's the end of it
  const going = waiting > 0; if (ran && !going) ended = performance.now(); ran = going;
  const to = going && due || s.until || nextUp(G), w = $('wait'), u = $('until');
  text(w, going && !due ? 'Stop waiting' : 'Wait an hour'); w.classList.toggle('on', going && !due); w.classList.toggle('next', !!s.wait && !s.until && !going);
  u.hidden = !to || !!S.tour; u.parentElement.classList.toggle('four', !u.hidden); if (to) text(u, going && due ? 'Stop waiting' : untilLabel(to)); u.classList.toggle('on', going && !!due); u.classList.toggle('next', !!s.until && !going); w.disabled = u.disabled = !!m.asleep || !!G.scene;
  $('unread').hidden = !news.tabs.length;
  const [sx, sy] = V.toScreen(m.x, floorY(m.d) - 20); $('findme').hidden = sx > -10 && sy > -10 && sx < V.w + 10 && sy < V.h + 10;
  if ((held || performance.now() < lifted) && !force) return;      // don't move a button that's being pressed, or has just been, in case you're about to press it again
  // The people here keep the order they were in when you came in.
  const at = m.room || m.at || ''; if (row.G !== G || row.at !== at) row = { G, at, ids: [] }; if (!G.scene) { const up = namedHere(G, s); row.ids = steady(row.ids, around(G), id => !!S.npc[id].mode, up, row.up); row.up = up; }
  const html = V.leave ? leavePanel(G) : G.scene ? scenePanel(G) : back ? backPanel(G) : herePanel(G, { counted: !!prefs.seen.count || S.ledger.length, allFolk, folk: row.ids, leaving: leaving?.it, ticked: performance.now() < ticked?.till && ticked.n }), sig = html.replace(/--v:\d+/g, '').replace(LIVE, '<$2>');
  if (sig === shown && !force) { const v = html.match(/--v:(\d+)/), i = panel.querySelector('.doing i'); if (v && i) i.style.setProperty('--v', v[1]); inPlace(html); return; }
  shown = sig; const on = document.activeElement, had = panel.contains(on) ? on : null;
  panel.className = 'panel' + (G.scene ? ' scene' + (G.scene.tense ? ' tense' : '') + (performance.now() < quiet ? ' fresh' : '') : '');
  const top = panel.scrollTop; panel.innerHTML = html; live = {};
  if (G.scene !== wasScene) { panel.scrollTop = 0; wasScene = G.scene; if (G.scene) panel.querySelector('.ask').focus({ preventScroll: true }); else if (had) heading(); } else { panel.scrollTop = top; if (had && had !== panel) { const { do: what, arg, id } = had.dataset, same = what && [...panel.querySelectorAll(`[data-do="${what}"]:not(:disabled)`)].find(b => b.dataset.arg === arg && b.dataset.id === id) || had.matches('.ask') && panel.querySelector('.ask') || panel.querySelector('.doing button'); if (same) same.focus({ preventScroll: true }); else heading(); } }
  more(); light();
}
// Whatever's just gone in the bag lights up once, however often the panel's drawn again meanwhile.
function light() {
  const at = flash ? performance.now() - flash.from : 0; if (!flash || at > 1400) { flash = null; return; }
  const i = G.S.me.bag.indexOf(flash.item), li = panel.querySelector(`.bag [data-n="${i}"], .named [data-do="use"][data-arg="${i}"]`); for (const e of li ? [li, li.firstElementChild] : []) e.animate([{ background: '#ffd35c' }, { background: '#ffd35c', offset: .4 }, {}], 1400).currentTime = at;
}
// The bottom edge fades while there's more to scroll to. If that's answers, a line there says how many.
const hid = () => { const all = [...panel.querySelectorAll('.opt')], end = panel.getBoundingClientRect().bottom, out = by => all.filter(o => o.getBoundingClientRect().bottom > end - by); return [out(2).length ? out(36) : [], all.length]; };
function more() { panel.classList.toggle('below', panel.scrollHeight - panel.scrollTop - panel.clientHeight > 10); const b = panel.querySelector('.rest'); if (!b) return; const [out, all] = hid(); b.hidden = !out.length; text(b, below(out.length, all)); }
panel.addEventListener('scroll', more, { passive: true }); addEventListener('resize', () => more());

// A warning puts you back to 1×. Once it's come to nothing, or it's over, you go back to the speed you'd set.
let slowed = null, minds = { sus: null, rang: {}, last: 0 }, thump = 0;
function slow() { if (speed > 1) { slowed = { speed }; speed = 1; } if (slowed) slowed.left = 4; }
// While the ship's moving: whether anybody's after you, and whether anybody's begun to wonder.
function danger(dt) {
  const S = G.S, m = S.me, c = S.npc[S.chase];
  if (slowed && !Object.values(S.npc).some(n => n.mode) && (slowed.left -= dt) < 0) { speed = slowed.speed; slowed = null; }
  // A heartbeat, quicker the closer they are, and the red edge round the picture with it.
  if (!c) thump = 0; else if ((thump -= dt) <= 0) { thump = .45 + Math.min(1, (Math.abs(c.x - m.x) + Math.abs(c.d - m.d) * 160) / 500) * .65; play('heart'); if (!still.matches) canvas.parentElement.animate([{ opacity: 1 }, { opacity: .45 }], { duration: thump * 1000, pseudoElement: '::before' }); }
  // Two soft notes the first time somebody who can see you is suspicious, and not again for the same person for half an hour.
  const was = minds.sus; minds.sus = {}; for (const id in S.npc) { const n = S.npc[id]; minds.sus[id] = n.sus; if (was && n.sus > 40 && !(was[id] > 40) && n.sees && !n.ally && !n.mode && !(minds.rang[id] > S.t - 30)) { minds.rang[id] = S.t; if (last - minds.last > 1500) { minds.last = last; play('seen'); } } }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  if (document.hidden || !G) return;
  V.dtw = 0; V.fast = false; V.still = still.matches;
  const S = G.S, m = S.me;
  if (view === 'title') { if (S.t < DUSK) { const from = performance.now(); do { tick(G, 15); m.food = m.rest = 100; G.scene = null; } while (S.t < DUSK && performance.now() - from < 24); G.out.length = 0; return; } canvas.classList.remove('wait'); V.dtw = dt * 1.4; tick(G, V.dtw); m.food = m.rest = 100; m.hidden = true; G.scene = null; if (S.t > 1440 + 1330) S.t = 1440 + 1330; } else {
    if (!paused && !S.waits && !sheet.open && !G.scene && !S.over) {
      const rate = m.asleep ? 50 : waiting > 0 ? 40 : m.busy ? Math.max(9, SPEED[speed]) : S.chase ? 1.6 : SPEED[speed], was = S.t;
      V.fast = rate > 8; tick(G, waiting > 0 && !m.asleep ? Math.min(rate * dt, waiting) : rate * dt); V.dtw = S.t - was; danger(dt); fade(dt);
      if (waiting > 0 && (waiting -= V.dtw) < .01) { waiting = 0; if (due?.now && !G.scene) feedLine(itsTime(due.t, due.now), '', 0, true, false); }
      if (S.t - saved > 45) save();
    }
    if (G.scene && G.scene !== wasScene) { waiting = 0; if (G.scene.tense && !wasScene) play('warn'); hush(); follow = true; paused = false; refresh(true); save(); }
    if (!prefs.seen.mark && !G.scene && Object.values(S.npc).some(n => n.sees && n.sus > 14 && !n.ally && !n.mode)) once('mark', 'A question mark over someone means they’re wondering about you. If it fills up, they come and ask. Leave, and it fades.', 'warn');
    if (S.audit && !G.scene && !S.over && !sheet.open) { waiting = 0; show('audit', auditSheet(G, !prefs.seen.page), true); prefs.seen.page = prefs.seen.count = 1; keep(); write(); save(); }
    if (V.leave) { V.leave.k = Math.max(0, Math.min(1, (now - V.leave.from) / WALK)); V.busy = true; V.z += (Math.max(V.z, 1.7) - V.z) * (1 - Math.exp(-dt * 3.2)); }      // a little closer, without drawing her again for each step of the way
    if (follow && !V.drag) { const k = 1 - Math.exp(-dt * 3.2); V.x += ((V.leave ? V.door : m.x + (m.wp.length ? m.f * 40 : 0)) - V.x) * k; V.y += (floorY(m.d) - 44 + (small() ? feedTall / 2 / V.z : 0) - V.y) * k; V.clamp(); }      // clear of the captions
  }
  if (G.out.length) happened();
  V.draw(G, dt); point(); if (view === 'game' && (pointing() || !$('label').hidden)) place();
  if (view === 'game') {
    if (toEnd && now > toEnd) finish();
    if ((beat += dt) > .14) { beat = 0; feedTall = $('feed').childElementCount ? $('feed').offsetHeight : 0; refresh(); listen(V.hint); ambient(); }
    const c = S.npc.coral; piano(dt, c.pose === 'piano' && !c.wp.length && m.room === 'obs' && !paused && !sheet.open);
  }
}
// An arrow at the edge of the picture when the place the box names is out of sight. It keeps off the captions, and waits for a banner.
function point() {
  const p = $('point'), s = view === 'game' && !G.S.over && $('banner').hidden && V.hint, off = s && s.do && !there(G, s) && ROOMS[s.room]; if (!off) { p.hidden = true; return; }
  const [x, y] = V.toScreen(off.cx, floorY(off.d) - 34), out = x < 0 || y < 0 || x > V.w || y > V.h; p.hidden = !out; if (!out) return;
  const px = Math.max(26, Math.min(V.w - 26, x)), py = Math.max(26, Math.min(V.h - 26 - (px < 490 && feedTall ? feedTall + 8 : 0), y)); p.style.transform = `translate(${Math.round(px - 22)}px, ${Math.round(py - 22)}px)`; p.firstElementChild.style.transform = `rotate(${Math.round(Math.atan2(y - py, x - px) * 180 / Math.PI)}deg)`;
}
// How loud the sea and the engine are: by where you are, the weather, whether she's tied up, and whether the lights are on.
function noise() {
  const S = G.S, m = S.me, r = m.room && ROOMS[m.room], d = Math.round(m.d), port = docked(S), sea = r?.out ? 1 : d < 2 ? .1 : .3, engine = d === 0 ? 1 : d === 1 ? .62 : d === 2 ? .3 : .1;
  return [port ? sea * .4 : today(S).rough ? sea * 1.3 + .15 : sea, S.dark > S.t ? 0 : port ? engine * .3 : engine];
}
const ambient = () => ambience(...noise());

// ---------- doing things ----------
function go(id) {
  const m = G.S.me;
  if (G.scene || G.S.over) return;
  if (m.asleep) { feedLine('You’re asleep. Get up first.'); return; }
  goTo(G, id); follow = true; waiting = ran = 0; paused = false; play('tap'); refresh(true);
}
// Opens the Notebook at a page, which is then a page you've seen. With something new in it, that's the page the button opens.
const book = t => { tab = t; news.tabs = news.tabs.filter(x => x !== t); show('notebook', notebook(G, tab, folded, news)); };
const step = next => { if (G.S.over) { G.scene = null; } else G.scene = next || null; happened(); refresh(true); save(); };
// When waiting stops by itself, often because somebody's on their way over, “Stop waiting” turns into something that would start it
// again. A press that was meant for the one, and comes a moment late, doesn't do the other.
const justEnded = () => ran && !(waiting > 0) || ended && performance.now() - ended < 500;
const DO = {
  new: () => show('setup', setupSheet(prefs, voyage(), sent)), start: fresh, own: () => { prefs.face = +new FormData($('setup')).get('face'); unsent(); front(); five(); DO.new(); }, home: () => home(),
  continue: () => { const S = voyage(); if (!S) { home(); return; } begin(restore(S)); if (G.scene || S.over || S.waits) return; paused = back = true; refresh(true); if (keys) panel.querySelector('.big').focus(); },
  resume: () => { paused = false; refresh(true); },
  how: () => show('how', howSheet()), album: () => { gather(); show('album', albumSheet(prefs.found, lastPost(), prefs.done)); }, close: () => sheet.close(),
  menu: () => show('menu', menuSheet(prefs.sound, true, kept, G.few, G.S.tour)),
  hints: b => { G.few = !G.few; prefs.hints = G.few ? 'few' : 'all'; keep(); b.textContent = hintsLabel(G.few); $('hints-are').textContent = hintsLine(G.few, G.S.tour); play('tap'); refresh(true); },
  sound: b => { prefs.sound = !prefs.sound; keep(); setSound(prefs.sound); b.textContent = `Sound is ${prefs.sound ? 'on' : 'off'}`; b.setAttribute('aria-pressed', prefs.sound); },
  giveup: b => { if (!sure(b, 'Press again to hand yourself in')) return; shut(); if (G.S.over) return; G.scene = null; end(G, 'caught'); happened(); },
  pause: () => { if (G.scene) return; paused = !paused; refresh(); }, speed: () => { speed = speed % 3 + 1; slowed = null; paused = false; refresh(); },
  wait: () => { if (G.scene || $('wait').disabled || justEnded()) return; waiting = waiting > 0 && !due ? 0 : 60; ran = waiting > 0; due = null; const s = G.S.me.busy ? {} : hint(G); idle = !!s.wait; hot = s.hot ? s.id : ''; paused = false; refresh(); },
  // Until whatever's next. What the button says is what it does, so it goes by the box in the same way.
  until: () => { if (G.scene || $('until').hidden || $('until').disabled || justEnded()) return; if (waiting > 0 && due) waiting = 0; else { const s = G.S.me.busy ? {} : hint(G); due = s.until || nextUp(G); if (!due) return; waiting = due.t - G.S.t; idle = !!s.wait; hot = s.hot ? s.id : ''; } ran = waiting > 0; paused = false; refresh(); }, findme: () => { follow = true; },
  places: () => { if (G.scene) return; show('places', placesSheet(G));
    // Opens at the room the box means, or the one you're in, or your deck: the list is three screens long.
    const m = G.S.me, b = sheet.querySelector('.body'), on = sheet.querySelector('.next') || sheet.querySelector('.here') || sheet.querySelector(`[data-arg="${m.at}"]`), at = on || b.querySelectorAll('h3')[7 - Math.round(m.d)], r = at.getBoundingClientRect(), o = b.getBoundingClientRect(); b.scrollTop = r.top - o.top - (on ? (b.clientHeight - r.height) / 2 : 0); if (keys) on?.focus({ preventScroll: true }); }, go: (b, arg) => { sheet.close(); go(arg); },
  // The yellow box: to the room or the person, and once you're there, to the button it names. Pressing that is up to you.
  step: () => {
    const m = G.S.me; if (G.scene || G.S.over || m.busy || m.asleep) return;
    const s = hint(G); if (!there(G, s)) { if (m.goal === s.room && m.wp.length) { follow = true; paused = false; } else go(s.room); return; }
    if (s.tab) { book(s.tab); return; }
    const b = s.wait ? $(s.until ? 'until' : 'wait') : panel.querySelector('.next'); if (!b) return; play('tap'); b.scrollIntoView({ block: 'nearest' }); b.classList.remove('look'); void b.offsetWidth; b.classList.add('look');
  },
  skip: () => { delete G.S.tour; delete G.S.waits; refresh(true); save(); },
  why: () => book('why'), notebook: () => book(news.tabs.at(-1) || tab), count: () => book('count'), tab: (b, arg) => { book(arg); sheet.querySelector(`[data-arg="${arg}"]`).focus(); },
  // The way off you're going for, or not any more. The page stays where it is.
  aim: (b, id) => { const top = sheet.querySelector('.body').scrollTop; if (G.S.aim === id) delete G.S.aim; else G.S.aim = id; G.hint = G.lapsed = null; play('tap'); refresh(true); save(); book('why'); sheet.querySelector('.body').scrollTop = top; const go = sheet.querySelector(`.ways [data-arg="${id}"]`); go.closest('details').open = true; go.focus({ preventScroll: true }); },
  talk: (b, id) => speak(id), say: (b, i) => { const o = G.scene?.opts[+i]; if (o && !o.off || G.scene && !G.scene.opts.length) { play('tap'); step(o?.f()); } },
  act: b => { waiting = ran = 0; paused = false; const a = b.dataset.arg; start(G, b.dataset.id, a === '' ? undefined : /^\d+$/.test(a) ? +a : a); play('tap'); step(G.scene); },
  use: (b, i) => { const it = G.S.me.bag[+i]; if (it?.k === 'food') { paused = false; start(G, 'eatitem', +i); } else change(G, +i); happened(); refresh(true); },
  // The × is next to Eat or Wear, so it asks first, and a double tap isn't an answer.
  drop: (b, i) => {
    const it = G.S.me.bag[+i], now = performance.now(); if (!it) return;
    if (leaving?.it !== it || now - leaving.t > 4000) { leaving = { it, t: now }; setTimeout(() => { if (leaving?.it === it && performance.now() - leaving.t > 3900) { leaving = null; if (view === 'game') refresh(true); } }, 4000); refresh(true); return; }
    if (now - leaving.t < 350) return; leaving = null; drop(G, +i); happened(); refresh(true);
  },
  rest: () => { const o = hid()[0][0]; if (o) panel.scrollBy({ top: o.getBoundingClientRect().top - panel.getBoundingClientRect().top - 8, behavior: still.matches ? 'auto' : 'smooth' }); }, stop: () => { stopBusy(G); refresh(true); }, getup: () => { wake(G); refresh(true); }, call: () => { const a = G.S.me.asleep; if (!a) return; if (a.call) delete a.call; else a.call = wakeCall(G) || undefined; play('tap'); refresh(true); }, allfolk: () => { allFolk = true; refresh(true); },
  share: async () => { const t = (open === 'end' ? post : lastPost()).share, out = $('shared'); try { await navigator.clipboard.writeText(t); out.innerHTML = '<p class="got" style="margin-top:12px">Copied. Paste it wherever you like. The link in it is to this same ship.</p>'; } catch { out.innerHTML = `<textarea rows="4" readonly aria-label="The result">${esc(t)}</textarea>`; const box = out.firstChild; box.style.height = `${box.scrollHeight + 4}px`; box.select(); } out.scrollIntoView({ block: 'nearest' }); },
};
// A first voyage's clock starts with the first thing you tap, or the first key: not with opening the menu to leave, and not
// with the second half of a double tap on “Slip aboard”. That press does whatever it always does, but for Pause and Space, as the
// ship's only standing still because you haven't started.
function started() { if (view !== 'game' || !G.S.waits || performance.now() - begun < 400) return false; delete G.S.waits; refresh(); save(); return true; }
document.addEventListener('click', e => { const what = e.target.closest('[data-do]')?.dataset.do; if (what === 'menu' || e.target.closest('.sheet') && what !== 'go') return; if (started() && what === 'pause') e.stopPropagation(); }, true);
addEventListener('keydown', e => { if (sheet.open || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(Shift|CapsLock|Tab)$/.test(e.key)) return; const on = e.target.closest?.('button, a'); if (on && keys && /^( |Enter)$/.test(e.key)) return; if (started() && e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
function speak(id) { if (!canTalk(G, id)) return; paused = false; follow = true; if (G.S.me.busy) stopBusy(G); G.S.me.wp = []; G.S.me.goal = null; waiting = ran = 0; play('tap'); step(talk(G, id)); }
// Whether you're getting about with Tab. If you are, the focus stays where you put it and Space presses what's there. If you
// pressed something with a mouse or a finger, it lets go, so that Space goes on pausing the ship and not pressing it again.
addEventListener('keydown', e => { if (e.key === 'Tab') keys = true; if (e.repeat && e.key === 'Enter' && e.target.closest?.('button')) e.preventDefault(); }, true);      // held down, Enter is one press
addEventListener('pointerdown', () => { keys = false; }, true);
document.addEventListener('click', e => { wakeSound(); const b = e.target.closest('[data-do]'); if (e.detail) { if (b && !b.closest('.sheet')) b.blur(); } else keys = true; if (b && !b.disabled && !(V.leave && toEnd) && !(hushed() && b.closest('.opts, .sheet'))) DO[b.dataset.do]?.(b, b.dataset.arg); });
panel.addEventListener('pointerdown', () => { held = true; }); addEventListener('pointerdown', () => { if (performance.now() < quiet) early = true; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (held) lifted = performance.now() + 350; setTimeout(() => { held = early = false; }, 60); });

// ---------- fingers on the ship ----------
const fingers = new Map(); let pinch = 0, moved = 0, downAt = 0, from = [0, 0], holding = false;
const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const zoom = (k, px, py) => { const [wx, wy] = V.toWorld(px, py); V.z *= k; V.clamp(); V.x = wx - (px - V.w / 2) / V.z; V.y = wy - (py - V.h / 2) / V.z; V.clamp(); V.busy = true; clearTimeout(zoom.t); zoom.t = setTimeout(() => { V.busy = false; }, 180); };
canvas.addEventListener('pointerdown', e => { if (view !== 'game' || (e.pointerType === 'mouse' && e.button)) return; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); clearTimeout(hold.t); if (fingers.size === 1) { moved = 0; downAt = performance.now(); from = spot(e); holding = false; if (e.pointerType !== 'mouse') hold.t = setTimeout(hold, 450); } else { moved = 99; pinch = 0; } });
// Who's under a finger or the pointer. Anybody with a ring round them comes first, and so does anybody on their way to question you.
const whoAt = (x, y) => V.personAt(G, x, y, Object.keys(G.S.npc).filter(id => (id === V.hint?.who || ['approach', 'report'].includes(G.S.npc[id].mode)) && canTalk(G, id)));
// Keep a finger still on a room or a person and it says who or what they are, and you don't go anywhere.
function hold() { if (fingers.size !== 1 || moved > 10 || view !== 'game') return; const [x, y] = V.toWorld(...from), who = whoAt(x, y), r = V.roomAt(x, y); if (!who && !r) return; holding = true; tag(r, who); clearTimeout(tag.t); }
canvas.addEventListener('contextmenu', e => { if (fingers.size) e.preventDefault(); });
canvas.addEventListener('pointermove', e => {
  if (view !== 'game') return;
  const p = spot(e), was = fingers.get(e.pointerId);
  if (!was) { if (e.pointerType === 'mouse') { if (caption(e)) { V.hover = null; $('label').hidden = true; canvas.style.cursor = 'pointer'; } else hover(p); } return; }
  if (fingers.size === 1) {
    moved = Math.max(moved, Math.hypot(p[0] - from[0], p[1] - from[1]));      // how far from where it came down, not how much it shook on the way
    if (moved > 10) { holding = false; V.drag = true; follow = false; canvas.classList.add('drag'); $('label').hidden = true; V.hover = null; V.x -= (p[0] - was[0]) / V.z; V.y -= (p[1] - was[1]) / V.z; V.clamp(); }
  }
  fingers.set(e.pointerId, p);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { follow = false; zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } pinch = d; }
});
const up = e => {
  const tap = fingers.delete(e.pointerId) && !fingers.size && moved <= 10 && !holding && e.type === 'pointerup' && performance.now() - downAt < 700; clearTimeout(hold.t);
  if (holding && !fingers.size) { holding = false; tag.t = setTimeout(() => { $('label').hidden = true; }, 1500); }
  if (!fingers.size) { V.drag = false; canvas.classList.remove('drag'); } pinch = 0;
  if (tap) started();
  // A line that's only just come up under your finger isn't what you were pressing.
  const line = tap && !G.S.over && caption(e); if (line && downAt - line.born > 300) { book('today'); sheet.querySelector('#said')?.scrollIntoView({ block: 'nearest' }); } else if (tap) pressed(spot(e), e.pointerType === 'mouse');
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { if (view !== 'game') return; e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...spot(e)); else { V.x += e.deltaX / V.z; V.clamp(); } if (V.z > V.fit() * 1.02) follow = false; if (!fingers.size && !caption(e)) hover(spot(e)); }, { passive: false });
// A finger leaves the picture every time it lifts, so only a mouse takes the name away with it.
canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; V.hover = null; $('label').hidden = true; });
function pressed(p, mouse) {
  if (G.scene || G.S.over) return;
  const [x, y] = V.toWorld(...p), who = whoAt(x, y), r = V.roomAt(x, y);
  if (who && canTalk(G, who)) { V.sel = who; speak(who); return; }
  if (r && G.S.me.room !== r.id) { V.sel = null; if (mouse) V.hover = r.id; go(r.id); tag(r, null, mouse); } else if (r && who) { V.sel = who; }
}
// The name of a room, or a person, by the pointer or under your finger. With a mouse, a room whose own sign you can read isn't named
// again. A finger is always told, as that's how you know that holding it there has worked.
function tag(r, who, mouse) {
  const l = $('label'); if (!r && !who) { l.hidden = true; return; }
  const n = who && G.S.npc[who]; tag.of = { r, who, mouse: mouse && !who };
  put(l, who ? `${esc(called(G, who))}<small>${!awake(G.S, n) ? 'Asleep' : n.sus > 40 ? 'Suspicious' : n.know.name || G.P[who].crew ? feeling(n) : 'You haven’t met'}</small>` : esc(r.name));
  l.hidden = false; place(); clearTimeout(tag.t); if (!V.hover) tag.t = setTimeout(() => { l.hidden = true; }, 1500);
}
// Whether the pointer's on a room. It can be still while its name comes or goes, because you've got closer or the picture has moved.
const pointing = () => !!V.hover && tag.of?.mouse && !V.drag && !sheet.open;
// Whether a room's own sign is up, all of it in the picture, with nothing over it and the lights on.
function signed(r) {
  const s = !(G.S.dark > G.S.t) && V.signs().find(s => s.r === r); if (!s) return false;
  const c = canvas.getBoundingClientRect(), [x, y, w, h] = [s.x, s.top, s.w, s.h].map(v => v / V.dpr); return x >= 0 && y >= 0 && x + w <= V.w && y + h <= V.h && ![$('findme'), $('point'), ...$('feed').children].some(e => { const b = e.getBoundingClientRect(); return b.width && b.left < c.left + x + w && b.right > c.left + x && b.top < c.top + y + h && b.bottom > c.top + y; });
}
function place() {
  const l = $('label'), { r, who, mouse } = tag.of; if (mouse) { const [a, top] = V.toScreen(r.x0, floorY(r.d) - 66), [b, foot] = V.toScreen(r.x1, floorY(r.d)); if (l.hidden = b < 0 || a > V.w || foot < 0 || top > V.h || signed(r)) return; }
  const n = who && G.S.npc[who], [x, y] = who ? V.toScreen(n.x, floorY(n.d) - 46) : V.toScreen(r.cx, floorY(r.d) - 66), w = l.offsetWidth / 2 + 4; l.style.left = Math.max(w, Math.min(V.w - w, x)) + 'px'; l.style.top = Math.max(52, y) + 'px';
}
function hover(p) { const [x, y] = V.toWorld(...p), who = whoAt(x, y), r = V.roomAt(x, y); V.hover = r && r.id !== G.S.me.room && !who ? r.id : null; canvas.style.cursor = r || who ? 'pointer' : 'grab'; tag(r, who, true); }

addEventListener('keydown', e => {
  if (view !== 'game' || sheet.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase(), on = e.target.closest?.('button, a'), idle = !on || !keys;
  if (G.scene) { if (/^[1-9]$/.test(k) && G.scene.opts[k - 1] && !hushed() && !e.repeat && performance.now() > asked) DO.say(null, k - 1); return; }
  const pan = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (pan && (idle || !panel.contains(on))) { follow = false; V.x += pan[0] * 90 / V.z; V.y += pan[1] * 72 / V.z; V.clamp(); e.preventDefault(); }
  else if (k === ' ' && idle) { DO.pause(); e.preventDefault(); } else if (/^[123]$/.test(k)) { speed = +k; slowed = null; paused = false; refresh(); }
  else if (k === 'g') { DO.places(); e.preventDefault(); } else if (k === 't') DO.step(); else if (k === 'n') DO.notebook(); else if (k === 'w') DO.wait(); else if (k === 'u') DO.until(); else if (k === 'f') follow = true; else if (k === '+' || k === '=') zoom(1.25, V.w / 2, V.h / 2); else if (k === '-') zoom(.8, V.w / 2, V.h / 2);
});
// Put the phone away and the ship waits, until you press Carry on.
document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (view === 'game' && !G.scene && !G.S.over && !G.S.waits) { paused = true; refresh(); } save(); }); addEventListener('pagehide', () => save());
new ResizeObserver(() => { if (view === 'title') frameTitle(); else V.size(); }).observe(canvas);
guardEdges({ surfaces: [canvas] });
if (new URLSearchParams(location.search).has('test')) window.headcount = { get G() { return G; }, V, go, refresh, begin, newGame, tick, end, evidence, challenge, caught: caughtScene, rooms: ROOMS, heard, noise };   // for the tests and the pictures in docs/

home();
document.fonts?.ready.then(() => { V.key = ''; });
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.claude && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
