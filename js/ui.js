// What the page says: everything here turns the state of the voyage into HTML and changes nothing.
import { ROOMS, ROOM_LIST, CABINS, DECK_NAMES, zoneAt, the, inThe } from './ship.js';
import { TOPICS, START_PORT, lostThing } from './cast.js';
import { portrait, myLook, YOU } from './figure.js';
import { VOYAGES, OUTFITS, LEVELS, level, dayOf, dayNo, dayName, hour, today, clock, at5, docked, canEnter, inside, watchers, awake, tag, darkRoom, odd, outOfPlace, lookingUntil, shipCode } from './world.js';
import { GOALS, ENDINGS, goalSteps, goalLine, clueHints, waysOff, OFF, whose, GROUPS, groupOf, tipText, tipTimes, tipsKept, endingText, won, gaveAway, lesson } from './goals.js';
import { actsHere, full, BAG, MEALS, wakeTime, wakeCall, horn, shut, serving, whatsOn, EVENT, SHOW } from './acts.js';
import { hint, there, tour, aimed } from './guide.js';
import { reason } from './noticed.js';
import { canTalk, feeling, met, oddsWord, wouldDo, LIKES } from './talk.js';

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => s[0].toLowerCase() + s.slice(1);
const GROUND = ['#cfe0d8', '#e8d3c1', '#d3cbe6', '#f0dfae', '#c4dbe2', '#ecc9c3'];
const ground = id => GROUND[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % GROUND.length];
// What an entry did to the count, as it's printed. Nothing, if it rounds to nothing.
export const added = n => { const r = Math.round(n || 0); return r ? `${r > 0 ? '+' : '−'}${Math.abs(r)}` : ''; };
export const face = (G, id, size) => portrait(G.P[id].look, ground(id), size || 126);

// How far round the last wheel is, from the 4 to the 5.
const wheelAt = n => `${(-Math.min(100, Math.max(0, n)) / 2).toFixed(1)}%`;
export const tally = n => {
  const w = d => `<span class="wheel"><b>${d}</b></span>`;
  return `${w(0)}${w(0)}${w(5)}<span class="wheel last"><span class="strip" style="display:block;transform:translateY(${wheelAt(n)})"><b>4</b><b>5</b></span></span>`;
};

export function whereName(G) {
  const S = G.S, me = S.me;
  if (me.room) return ROOMS[me.room].name;
  if (me.at) return `Outside ${ROOMS[me.at].num ? 'cabin ' + ROOMS[me.at].num : 'the ' + ROOMS[me.at].name}`;
  if (me.d % 1) return 'On the stairs';
  return DECK_NAMES[Math.round(me.d)];
}
export const dayAndTime = S => `${dayName(S)}, ${clock(S.t)}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

function stateLine(G) {
  const S = G.S, me = S.me, w = watchers(G).length;
  if (me.asleep) return ['Asleep', ''];
  if (me.hidden) { const n = inside(G, me.room).filter(id => awake(S, S.npc[id])).length; return [n ? `Hidden. ${plural(n, 'person is', 'people are')} in the room with you` : 'Hidden, and nobody’s about', '']; }
  const worst = Math.max(0, ...watchers(G).map(id => S.npc[id].ally ? 0 : S.npc[id].sus));
  // The heading's the deck and this is the rest of it, a line each, so that the yellow box stays where it is all the way there.
  const passage = !me.room && !me.at && !(me.d % 1);
  if (me.wp.length && me.goal) { const way = `n your way to ${the(me.goal).replace(/ on [AB] Deck$/, '')}`; return passage ? [`o${way}`, '', 'In the passage, '] : [`O${way}`, '']; }
  if (me.room && darkRoom(S, me.room)) return [`${S.dark > S.t ? 'The lights are out' : 'It’s dark'}. Nobody can see you`, ''];
  const off = `${passage ? 'In the passage. ' : ''}${outOfPlace(S) ? `${outOfPlace(S)}. ` : ''}`;
  if (!w) return [`${off}Nobody can see you`, ''];
  return [`${off}${plural(w, 'person', 'people')} can see you${worst > 45 ? ', and somebody’s staring' : worst > 20 ? ', and you’ve been noticed' : ''}`, worst > 45 ? 'seen' : ''];
}

function personRow(G, id, next) {
  const S = G.S, me = S.me, n = S.npc[id], p = G.P[id], ok = canTalk(G, id), zed = !awake(S, n);
  // What's wrong, for anybody who's thinking about it hard enough to do something.
  const why = !n.ally && (n.mode || n.sus > 40) ? ` ${reason(n.mode && n.odd || odd(G, id))}` : '', dark = me.room && darkRoom(S, me.room);
  const mood = n.mode === 'report' ? 'On the way to report you' : n.mode ? `Coming for you.${why}` : zed ? 'Asleep' : dark ? S.dark > S.t ? 'Can’t see you' : n.what === 'stage' ? 'On stage' : 'Watching the show' : n.sus >= 70 ? `Doesn’t believe you.${why}` : n.sus > 40 && !n.ally ? `Suspicious.${why}` : n.sus > 14 ? 'Wondering about you' : !p.crew && OUTFITS[S.me.out].k === 'crew' && !n.ally ? 'Hasn’t looked up' : feeling(n);
  const cls = zed ? '' : n.mode || n.sus > 40 ? 'hot' : n.sus > 14 ? 'wary' : n.ally || n.warm >= LIKES ? 'friend' : '';
  const role = p.crew && n.know.name ? `<small>${esc(p.role)}</small>` : '';
  return `<button type="button" class="person ${cls}${next ? ' next' : ''}" data-do="talk" data-arg="${id}" ${ok ? '' : 'disabled'}><img alt="" src="${face(G, id)}"><span>${esc(tag(G, id))}<small>${ok && !cls && !n.know.name ? 'Talk to them' : mood}</small></span></button>`;
}
export const around = G => {
  const S = G.S, me = S.me, near = Object.keys(S.npc).filter(id => { const n = S.npc[id]; return n.room !== 'ashore' && (me.room ? n.room === me.room : canTalk(G, id)); });
  const rank = id => { const n = S.npc[id]; return (n.mode ? 1000 : 0) + (n.ally ? 300 : 0) + (canTalk(G, id) ? 200 : 0) + n.sus * 2 + n.warm; };
  return near.sort((a, b) => rank(b) - rank(a) || (a < b ? -1 : 1));
};

// The same people in the order they were in, so that a row isn't somebody else's by the time your thumb gets to it.
// Newcomers go at the end. Only somebody who starts coming over, or goes to report you, moves to the top.
// up is whoever's under the yellow box instead, and had is who that was a moment ago. If up had a place in the list it's kept
// for them, and had takes it if they've none of their own, so nobody else moves.
export const steady = (was, now, urgent, up, had) => {
  const old = up !== had && was.includes(up) && now.includes(had) && !was.includes(had) ? was.map(id => id === up ? had : id) : was, here = now.filter(id => id !== up || old.includes(id));
  const ids = [...old.filter(id => here.includes(id)), ...here.filter(id => !old.includes(id))], top = id => id !== up && urgent(id); return [...ids.filter(top), ...ids.filter(id => !top(id))];
};

// up is what's under the yellow box instead, and leaving is what you've been asked about leaving behind.
function bagList(G, up, leaving) {
  const S = G.S, me = S.me, use = b => b.k === 'food' ? 'Eat' : b.k === 'outfit' ? 'Wear' : '', label = b => { const l = b.k === 'lost' && S.lost.find(l => l.id === b.id && l.asked); return l ? `${G.P[l.who].n}’s ${lostThing(l.id).bare}` : b.n; };      // whose it is, if they've told you
  const items = me.bag.map((b, i) => i === up ? '' : `<li data-n="${i}">${use(b) && !me.busy && !me.asleep ? `<button type="button" data-do="use" data-arg="${i}"><em>${use(b)}</em> ${esc(b.n)}</button>` : b.k === 'letter' ? `<button type="button" data-do="why"><em>Read</em> ${esc(b.n)}</button>` : `<span>${esc(label(b))}</span>`}${b.k === 'letter' || b.k === 'idcard' ? '' : `<button type="button" class="x${b === leaving ? ' sure' : ''}" data-do="drop" data-arg="${i}" aria-label="Leave ${esc(b.n)} behind${b === leaving ? '? Press again to do it' : ''}">${b === leaving ? 'Leave it behind?' : '×'}</button>`}</li>`).join('');
  // What you came for, and what your grandmother gave you to find it by, are on you, not in the bag: they take up no room, and
  // you can't leave them behind.
  const g = S.goal, shots = g.id === 'log' ? Object.values(g.shots).filter(Boolean).length : 0, chip = t => `<li class="kept"><button type="button" data-do="why">${t}</button></li>`;
  const kept = shots ? chip(`Photographs: ${shots} of 3`) : g.id === 'ring' && !g.done ? chip('<em>Read</em> The receipt') : '';
  return `<h3>Wearing: ${esc(OUTFITS[me.out].n.toLowerCase())}${me.hat ? ', sunhat and dark glasses' : ''}${g.id === 'ring' && g.done ? ', and your grandmother’s ring' : ''}</h3>${kept || items ? `<ul class="bag">${kept}${items}</ul>` : ''}<h3>${full(S) ? 'Your bag’s full' : me.bag.length ? `${me.bag.length} of ${BAG} in your bag` : kept ? 'Nothing else in your bag' : 'There’s nothing in your bag'}</h3>`;
}

// How likely something is to come off, in a word.
const odds = p => p === undefined ? '' : `<em class="o${p >= .7 ? 3 : p >= .5 ? 2 : p >= .32 ? 1 : 0}">${oddsWord(p)}</em>`;
// The yellow box, and straight under it whatever it names: the person, the button or the thing in your bag. Pressing the box
// takes you there, or points at that once you're there. It never presses it for you.
function stepBox(G, s, named, ticked) {
  if (!s.do) return '';
  const me = G.S.me, on = there(G, s), go = on ? s.tab ? 'Open the Notebook' : '' : me.goal === s.room && me.wp.length ? 'On your way' : 'Take me there';
  // The tour's line stays up between one idea and the next. ticked is the one you've just done with, for a moment.
  const t = tour(G, s), idea = !ticked && t?.idea, head = t ? `<div class="tour"><span>${ticked ? `Done: ${ticked} of 6` : t.k ? `First voyage, ${t.n} of 6` : t.done ? `First voyage, ${t.done} of 6 done` : 'First voyage'}</span><button type="button" data-do="skip">Skip the tour</button></div>` : '';
  return `${head}<button type="button" class="step${s.hot ? ' hot' : ''}" data-do="step">${esc(s.do)}${s.why ? `<small>${esc(s.why)}</small>` : ''}${go ? `<b${go === 'On your way' ? ' class="going"' : ''}>${go}</b>` : ''}${G.S.waits ? '<small class="starts">The clock starts when you do.</small>' : ''}</button>${named ? `<div class="named">${named}</div>` : ''}${idea ? `<p class="idea">${esc(idea)}</p>` : ''}`;
}
// Asleep: when you'll wake, and the one thing worth getting up for.
function sleeping(G) {
  const S = G.S, r = ROOMS[S.me.room], h = hour(S), wakes = wakeTime(G), last = (S.days.length - 1) * 1440, five = x => clock(Math.floor(x * 12) * 5), safe = r?.id === 'medical' || r?.num && [S.id?.cabin, S.sofa?.cabin].includes(r.num);
  const m = h >= 21 || h < 10 ? MEALS[0] : MEALS.find(m => m[2] > h), up = S.goal.id === 'log' && !S.goal.shots.bridge && (h >= 20 || h < 5.8) ? 'Old Pell shuts his eyes on the Bridge from just after 5:00 until 6:00.'
    : S.t > last - 240 && S.t < last + 540 && S.aim === 'porter' && aimed(G)?.have ? 'Porters carry the bags ashore from 7:45 to 9:00.' : S.t > last - 240 ? S.t < last + 510 ? S.goal.clues && !S.goal.done ? `${S.goal.id === 'letter' ? 'Birdie' : 'Whoever has the ring'} goes ashore ${h < 12 ? 'this morning' : 'tomorrow'}, any time from 8:30.` : 'The gangway opens at 8:30.' : 'The gangway’s open until 16:00.' : r?.num && r.num === S.sofa?.cabin && r.num !== S.id?.cabin ? 'The sofa’s yours until 9:00.'
    : m && `${cap(m[0])} is on in the Lido Buffet ${h >= m[1] && h < m[2] ? '' : `from ${five(m[1])} `}until ${five(m[2])}.`;
  return [wakes > last + 960 ? 'You’ll sleep past 16:00, when she sails. Get up before then.' : `You’ll wake ${wakes === horn(S) ? `at ${at5(wakes)}, when the ship’s horn goes` : wakes === S.me.asleep.call ? `at ${clock(wakes)}` : `about ${at5(wakes)}`}${safe ? '' : ', or if somebody finds you'}.`, up];
}
// While you walk down the gangway there's nothing else to press.
export function leavePanel(G) {
  const { was, who } = G.S.over; return `<h2>Down the gangway</h2><p class="state">${was === 'family' ? `With ${esc(G.P[who].n)}, arm in arm.` : 'Don’t look back.'}</p><p class="quiet" style="margin-top:12px">Tap, or press a key, for your postcard.</p>`;
}
// Coming back to a voyage: where you are, what you came for and what's next. Nothing moves until you say.
export function backPanel(G) {
  const S = G.S, me = S.me, s = me.busy || me.asleep ? {} : hint(G), where = me.room ? inThe(me.room) : me.at ? `outside ${the(me.at)}` : me.d % 1 ? 'on the stairs' : `in a passage on ${DECK_NAMES[Math.round(me.d)]}`;
  const now = me.asleep ? [`You’re asleep ${where}.`, sleeping(G)[0]] : [me.wp.length && me.goal ? `You’re on your way to ${the(me.goal)} in ${OUTFITS[me.out].a}.` : `You’re ${where} in ${OUTFITS[me.out].a}.`, me.busy ? `Half done: ${low(me.busy.label)}.` : ''];
  const next = me.asleep ? sleeping(G)[1] : s.do;
  return `<h2>${esc(dayAndTime(S))}</h2>${S.chase ? '<p class="state seen">Security is after you.</p>' : ''}<p class="state">${esc(now.filter(Boolean).join(' '))}</p><p class="state what">${esc(goalLine(G))}.</p>${next ? `<p class="lesson${s.hot ? ' hot' : ''}">${esc(next)}</p>` : ''}<button type="button" class="big" data-do="resume">Carry on</button>`;
}
// Whoever the box is telling you to talk to, if they're here.
export const namedHere = (G, s) => s.who && there(G, s) && around(G).includes(s.who) ? s.who : null;
// data-live marks the few words that change from one minute to the next: app.js changes those where they are, and leaves
// the rest of the panel alone.
export function herePanel(G, ui) {
  const S = G.S, me = S.me, [st, cls, lead] = stateLine(G), s = me.busy || me.asleep ? {} : hint(G), up = namedHere(G, s), bag = up ? undefined : s.use ?? (s.act === 'eatitem' ? s.arg : undefined);
  const folk = ui.folk || around(G).filter(id => id !== up), all = actsHere(G), next = !up && bag === undefined && s.do && there(G, s) && all.find(a => a.id === s.act && a.arg === s.arg), acts = all.filter(a => a !== next);
  const actRow = a => `<button type="button" class="act${a === next ? ' next' : ''}" data-do="act" data-id="${a.id}" data-arg="${a.arg ?? ''}" ${a.off ? 'disabled' : ''}><span>${esc(a.label)}${a.cost && (ui.counted ?? S.ledger.length) ? ` <b title="What it adds to the purser’s count">+${a.cost}</b>` : ''}</span><small data-live="${a.id}${a.arg ?? ''}">${esc([a.sub, a.mins > 4 ? `${a.mins}\u00a0min` : ''].filter(Boolean).join('. ').replace('?.', '?'))}</small>${odds(a.p)}</button>`;
  const item = me.bag[bag], named = up ? personRow(G, up, true) : item ? `<button type="button" class="act next" data-do="use" data-arg="${bag}"><span>${item.k === 'food' ? 'Eat' : 'Wear'} ${esc(item.n)}</span><small>From your bag</small></button>` : next ? actRow(next) : '';
  const no = me.wp.length || me.busy || me.asleep || me.hidden ? '' : shut(G);
  // Why you've stopped at a door is the first thing you'd ask, so it comes before who can see you there.
  const locked = me.at && !canEnter(G, me.at) ? `It’s locked. ${ROOMS[me.at].num ? 'You’d need a pass key, or their card.' : `An officer’s key ring opens it. ${S.tips.includes('sauna') ? 'Staff Captain Vane leaves his in the Spa from about 17:15 to 18:00.' : 'Officers carry them.'}`}` : '';
  let h = `<h2>${esc(whereName(G))}</h2>${locked ? `<p class="state locked">${locked}</p>` : ''}<p class="state ${cls}" data-live="seen">${lead ? `<span class="lead">${lead}</span>` : ''}${esc(st)}</p>${no ? `<p class="state">${esc(no)}</p>` : ''}`;
  if (me.busy) h += `<div class="doing">${esc(me.busy.label)}<i style="--v:${((1 - me.busy.left / me.busy.total) * 100).toFixed(0)}"></i>${me.busy.id === 'talked' ? '' : '<button type="button" class="act" data-do="stop">Stop</button>'}</div>`;
  else if (me.asleep) h += `<div class="doing">${ROOMS[me.room]?.id === 'medical' ? 'In a real bed, with the curtain round it' : 'Getting some sleep'}<i style="--v:${me.rest.toFixed(0)}"></i><p>${esc(sleeping(G)[0])}</p><div class="acts"><button type="button" class="act" data-do="getup">Get up</button>${wakeCall(G) ? `<button type="button" class="act" data-do="call" aria-pressed="${!!me.asleep.call}">Wake me at ${clock(wakeCall(G))}</button>` : ''}</div>${sleeping(G)[1] ? `<p>${esc(sleeping(G)[1])}</p>` : ''}</div>`;
  else h += stepBox(G, s, named, ui.ticked);
  if (acts.length) h += `<h3>What you could do</h3><div class="acts">${acts.map(actRow).join('')}</div>`;
  // The first six. Somebody who was in the list and is under the box now keeps their place in it.
  if (folk.length && !me.asleep) { const some = folk.filter((id, i) => ui.allFolk || i < 6), left = folk.filter(id => id !== up && !some.includes(id)).length; h += `<h3>${me.room ? 'In here' : 'Close by'}</h3><div class="folk">${some.map(id => id === up ? `<div class="gap" aria-hidden="true">${esc(tag(G, id))}<small>Under the yellow box</small></div>` : personRow(G, id)).join('')}${left ? `<button data-live="more" type="button" class="more" data-do="allfolk" aria-label="and ${plural(left, 'more person', 'more people')}">and ${left} more</button>` : ''}</div>`; }
  return h + bagList(G, bag, ui.leaving);
}

// You said the right thing.
const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5C5.4 15 1.5 11.4 1.5 7A5.4 5.4 0 0 1 12 4.6 5.4 5.4 0 0 1 22.5 7c0 4.4-3.9 8-10.5 13.5z"/></svg>';
// On a phone short answers go two to a row, in the order they're in, so that the last of them is on the screen too. Not when it's
// a question about you: there it's worth reading every one.
const pairs = (s, opts) => { const short = o => !s.tense && !o.s && o.p === undefined && o.t.length < 26, two = []; for (let i = 0; i < opts.length - 1; i++) if (!two[i] && short(opts[i]) && short(opts[i + 1])) two[i] = two[i + 1] = true; return two; };
export function scenePanel(G) {
  const s = G.scene, opts = s.opts.length ? s.opts : [{ t: 'Go' }], two = pairs(s, opts), p = s.who && G.P[s.who], n = p && G.S.npc[s.who], known = n?.know.name || p?.crew;
  const who = p ? `<div class="who${s.heart ? ' heart' : ''}"><img alt="" src="${face(G, s.who, 186)}">${s.heart ? HEART : ''}<div><h2>${esc(known ? p.n : cap(p.d))}</h2><p>${esc(p.crew ? p.role : known ? cap(p.d) : '')}${n.know.name && !s.tense ? `. ${esc(feeling(n))}` : ''}</p>${s.saw ? `<p class="saw">Why they’re asking: ${esc(low(s.saw))}</p>` : ''}</div></div>` : `<h2>The gangway</h2>`;
  const asks = `${p ? known ? p.n : cap(p.d) : 'The gangway'}: ${[s.text, s.good, s.hint].filter(Boolean).join(' ')}`;
  return `<div class="ask" role="group" tabindex="-1" aria-label="${esc(asks)}">${who}<div class="says">${s.text.split('\n').map(t => `<p>${esc(t)}</p>`).join('')}${s.good ? `<p class="good">${esc(s.good)}</p>` : ''}${s.hint ? `<p class="hint">${esc(s.hint)}</p>` : ''}</div></div><div class="opts">${opts.map((o, i) => `<button type="button" class="opt${two[i] ? ' half' : ''}" data-do="say" data-arg="${i}" ${o.off ? 'disabled' : ''}><span>${esc(o.t)}</span>${odds(o.p)}${o.s ? `<small>${esc(o.s)}</small>` : ''}</button>`).join('')}</div><button type="button" class="rest" data-do="rest" tabindex="-1" aria-hidden="true" hidden></button>`;
}
// How many answers are below the bottom of the panel, for the line that says so.
export const below = (n, all) => n < 1 ? '' : n === all ? `${n === 1 ? 'The answer is' : `${n} answers`} further down` : `${n} more answer${n === 1 ? '' : 's'}`;

export const aimLine = G => `<span>${esc(goalLine(G))}</span>`;
export function needsBar(G) {
  const m = G.S.me, one = (n, v) => `<div class="need ${v < 25 ? 'low' : v < 45 ? 'mid' : ''}" role="img" aria-label="${n}: ${Math.round(v)} out of 100">${n}<i style="--v:${Math.max(3, Math.round(v))}"></i></div>`;
  return one('Food', m.food) + one('Sleep', m.rest) + one('Neat', m.neat);
}

// ---------- sheets ----------
export const sheetHead = (t, pic = '') => `<header>${pic}<h2>${t}</h2><button type="button" class="close" data-do="close" aria-label="Close">×</button></header>`;

// The room the yellow box means is marked, the way the button it names is.
export function placesSheet(G) {
  const S = G.S, me = S.me, means = G.scene || me.busy || me.asleep ? null : hint(G).room, row = r => {
    const n = inside(G, r.id).length, here = S.me.room === r.id, locked = r.lock && !canEnter(G, r.id);
    const tray = r.num && S.trays[r.num] && 'Tray outside', yours = r.num && (S.id?.cabin === r.num ? 'Your cabin' : S.sofa?.cabin === r.num ? `Your sofa until ${clock(S.sofa.until)}` : ''), off = !r.num && !locked && outOfPlace(S, r.id), on = r.id === 'lido' && serving(S) || whatsOn(S, r.id), first = yours && tray ? `${yours}, tray outside` : yours || tray || (locked ? 'Locked' : off) || on;
    const sub = here ? 'You’re here' : S.chase && r.hide && !locked && !n ? 'Empty. You can hide here' : [first, n ? `${n}\u00a0there` : yours || tray || locked ? '' : first ? 'empty' : 'Empty'].filter(Boolean).join(', ');
    const lives = r.num && Object.keys(S.npc).find(id => G.P[id].cabin === r.num && S.npc[id].know.cabin && S.npc[id].know.name);      // whose it is, once you know
    return `<button type="button" class="${here ? 'here' : r.id === means ? 'next' : ''}" data-do="go" data-arg="${r.id}"${here ? ' aria-current="true"' : ''}>${r.num ? '<span class="sr">Cabin </span>' : ''}${esc(r.num || r.name.replace(/, [AB] Deck$/, ''))}${lives ? `<i>${esc(G.P[lives].n.split(' ').pop())}</i>` : ''}<small>${sub}</small>${r.id === means && !here ? '<small class="means">The yellow box means here</small>' : ''}</button>`;
  };
  let h = '';
  for (let d = 7; d >= 0; d--) { const rs = ROOM_LIST.filter(r => r.d === d).sort((a, b) => a.x0 - b.x0), big = rs.filter(r => !r.num), nums = rs.filter(r => r.num); h += `<h3>${DECK_NAMES[d]}</h3>${big.length ? `<div class="deck">${big.map(row).join('')}</div>` : ''}${nums.length ? `<div class="deck nums" style="margin-top:6px">${nums.map(row).join('')}</div>` : ''}`; }
  return `${sheetHead('Go to…')}<div class="body">${h}</div>`;
}

const TABS = [['people', 'People'], ['today', 'Today'], ['why', 'Why'], ['count', 'Count']];
// news is what's new since you last looked: { tabs } says which pages have something, and { tips } which tips they are.
export function notebook(G, tab, folded, news = {}) {
  const body = { people: peopleTab, today: todayTab, why: whyTab, count: countTab }[tab](G, folded, news.tips), dot = id => id !== tab && news.tabs?.includes(id) ? '<i class="new"><span class="sr">, something new</span></i>' : '';
  return `${sheetHead('Notebook')}<div class="tabs" role="tablist" aria-label="Pages">${TABS.map(([id, n]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="page" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" data-do="tab" data-arg="${id}">${n}${dot(id)}</button>`).join('')}</div><div class="body" id="page" role="tabpanel" aria-labelledby="tab-${tab}" tabindex="0">${body}</div>`;
}
const cluesHead = S => S.goal.id === 'letter' ? 'What the letter says' : 'What she remembered';
// People you've met come before people you've only heard about. While you're looking for somebody, the clues are at the top,
// and people are in with whoever else it could or couldn't be.
function peopleTab(G, folded) {
  const S = G.S, g = S.goal, seek = g.clues && !g.done, named = id => { const k = S.npc[id].know; return k.name || k.home || k.job; }, told = id => typeof S.npc[id].told === 'number', ids = Object.keys(S.npc).filter(id => named(id) || told(id));
  // Who you are, as far as anybody's concerned.
  const say = S.id ? `You’re ${S.id.n}, cabin ${S.id.cabin}` : S.told ? `You’ve been telling people you’re in ${S.told}` : '', other = S.id ? ids.filter(id => told(id) && S.npc[id].told !== S.id.cabin).length : 0;
  const you = say ? `<div class="known you"><img alt="" src="${portrait(myLook(S.me), '#f0dfae', 126)}"><div><strong>Your story</strong><p>${esc(say)}</p><p class="quiet">${S.id ? `The key card says so.${other ? ` You told ${other === 1 ? 'one person' : `${other} people`} something else.` : ''}` : 'Say the same number every time. They remember.'}</p></div></div>` : '';
  const clues = seek ? `<details class="fold"${folded ? '' : ' open'}><summary>${cluesHead(S)}</summary>${g.clues.map(c => `<p>${esc(c)}</p>`).join('')}</details>` : '';
  if (!ids.length) return `${you}${clues}<p style="margin-top:12px">You haven’t met anybody yet. What people tell you about themselves goes here, and so does what you’ve told them.</p>`;
  const rank = id => (met(S.npc[id]) ? 1000 : 0) + (S.npc[id].mode ? 500 : 0) + (S.npc[id].ally ? 200 : 0) + S.npc[id].warm + S.npc[id].sus * .4 + (S.npc[id].last || 0) / 1e4;
  // Where you last saw somebody yourself, and when. Pressing it takes you there, if you aren't there and you can go.
  const spotted = n => {
    if (!met(n) || !ROOMS[n.where]) return ''; const d = dayOf(S) - dayOf({ t: n.when }), says = esc(`Last seen: ${the(n.where)}, ${clock(n.when)}${d < 1 ? '' : d < 2 ? ' yesterday' : ` on day ${dayOf({ t: n.when }) + 1}`}`);
    return S.me.room === n.where || G.scene || S.over ? `<p class="quiet">${says}</p>` : `<button type="button" class="last" data-do="go" data-arg="${n.where}">${says}</button>`;
  };
  const row = (id, note = '') => {
    const p = G.P[id], n = S.npc[id], k = n.know, likes = p.t.filter((_, i) => k['t' + i]).map(t => TOPICS[t].toLowerCase());
    const l = S.lost.find(l => l.who === id && l.asked && l.got !== 2), facts = [p.crew ? p.role : named(id) ? cap(p.d) : '', k.home && p.home && !note.startsWith('From') && `From ${p.home}`, !p.crew && k.job && p.job && !p.kid && cap(p.job), k.cabin && p.cabin && `Cabin ${p.cabin}`, likes.length && `Likes ${likes.join(' and ')}`].filter(Boolean).join('. ');
    const mood = n.sus > 40 && !n.ally ? '<p class="hot">Suspicious of you</p>' : `<p class="${n.ally || n.warm >= LIKES ? 'friend' : 'quiet'}">${[feeling(n), wouldDo(G, id)].filter(Boolean).join('. ')}</p>`;
    return `<div class="known"><img alt="" src="${face(G, id)}"><div><strong>${esc(p.crew || named(id) ? p.n : p.d)}</strong>${facts ? `<p>${esc(facts)}</p>` : ''}${note ? `<p class="told">${esc(note)}</p>` : ''}${l ? `<p class="told">Lost: ${lostThing(l.id).a}${l.got ? `. ${lostThing(l.id).many ? 'They’re' : 'It’s'} in your bag` : ''}</p>` : ''}${mood}${typeof n.told === 'number' ? `<p class="told">You told them you’re in ${n.told}</p>` : ''}${spotted(n)}</div></div>`;
  };
  ids.sort((a, b) => rank(b) - rank(a)); if (!seek) return you + ids.map(id => row(id)).join('');
  const at = {}; for (const id of ids) { const [k, note] = groupOf(G, id); (at[k] ||= []).push(row(id, note)); }
  return you + clues + Object.entries(GROUPS[g.id]).filter(([k]) => at[k]).map(([k, n]) => `<h3>${n}</h3>${at[k].join('')}`).join('');
}
const hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`; };
function todayTab(G, _, news = []) {
  const S = G.S, D = Math.floor(S.t / 1440), n = Math.max(0, dayOf(S)), day = S.days[n], h = hour(S) + (D > dayOf(S) ? 24 : 0), L = [], N = S.noshow, joins = S.flags.wire && N.joins;
  if (dayOf(S) === 0) L.push([16.5, 'Sail from ' + START_PORT], [17, 'Lifeboat drill. Every passenger out on deck']);
  if (day.port) L.push([7.75, `Arrive ${day.port}`], ...(day.last ? [[OFF.gangway[0], 'Passengers go ashore. Gangway in the Lobby', OFF.gangway[1]], [13, 'Crew go through every room'], [16, 'She sails. Be off her by then']] : [[17, `Sail from ${day.port}`]]));
  const guest = S.table === dayOf(S), host = guest && S.tableWith?.find(id => S.npc[id].know.name), dinner = guest ? `Dinner at ${host ? `${G.P[host].n}’s` : 'your friends’'} table, in the Dining Room` : 'Dinner in the Dining Room, by table';
  if (!day.last) { if (dayOf(S)) L.push([7, 'Breakfast, in the Lido until ten', 10]); if (dayOf(S)) L.push([12, 'Lunch, in the Lido until half past two', 14.5]); if (dayOf(S)) L.push([16, 'Tea, in the Lido', 17.2]); L.push([19, dinner, 20.3], [SHOW[0], `${day.show}, in the Theatre`, SHOW[1]], [22, 'Late supper, in the Lido', 23.6]); if (day.formal) L.push([18.25, 'Formal night. Captain’s cocktails in the Lobby']); }
  for (const e of day.events) L.push([e.h, `${e.n}, ${inThe(e.room)}`, e.h + EVENT]);
  if (day.drill) L.push([10.5, 'Crew drill. Half the crew will be out on deck']);
  if (joins === n) L.push([15 + 2 / 3, `${N.n} ${S.flags.joined ? 'came' : 'comes'} aboard at ${day.port}`]);
  // What you've found out has its hours too. Whatever's open this minute goes at the top, with how long you've got.
  const mine = S.tips.flatMap(id => tipTimes(S, id) || []), open = mine.filter(w => w.from <= h && h < w.to).sort((a, b) => a.to - b.to); for (const w of mine) if (!open.includes(w)) L.push([w.from, w.text, w.to, 1]);
  if (S.sofa) open.unshift({ to: 9, text: `The sofa in ${S.sofa.cabin} is yours.` });
  L.sort((a, b) => a[0] - b[0]);
  const line = ([t, x, end = t + .4, found]) => `<li class="${end <= h ? 'past' : ''}"><time>${hm(t)}${found ? `<small>to ${hm(end)}</small>` : ''}</time><span>${found ? '<small>You found out</small>' : ''}${esc(x)}</span></li>`, dots = ids => `<ul class="dots">${ids.map(t => `<li>${esc(tipText(S, t))}</li>`).join('')}</ul>`;
  const next = S.days.slice(n + 1).map((d, i) => [n + 2 + i, `${d.last ? `${d.port}, the last port` : d.port ? `${d.port} until five` : d.formal ? 'At sea. Formal night' : 'At sea'}${joins === n + 1 + i ? `. ${N.n} comes aboard at 15:40` : ''}`]);
  const said = (S.said || []).slice().reverse(), told = l => `<ul class="lines">${l.map(e => `<li><time>${clock(e.t)}</time><span>${esc(e.text)}</span>${e.n ? `<b>${added(e.n)}</b>` : ''}</li>`).join('')}</ul>`;
  const fresh = news.filter(id => S.tips.includes(id)).reverse(), kept = tipsKept(S).filter(id => !fresh.includes(id)).reverse(), h3 = (t, body, id) => body ? `<h3${id ? ` id="${id}"` : ''}>${t}</h3>${body}` : '';
  return h3('Just found out', fresh.length ? dots(fresh) : '')
    + h3('Now', open.length ? `<ul class="lines now">${open.map(w => `<li><time><small>until</small>${hm(w.to)}</time><span>${esc(w.text)}</span></li>`).join('')}</ul>` : '')
    + h3('What just happened', said.length ? told(said.slice(0, 3)) + (said.length > 3 ? `<details class="fold before"><summary>And before that</summary>${told(said.slice(3))}</details>` : '') : '', 'said')
    + h3(`${dayName(S)} of ${S.days.length}${day.rough ? '. Rough weather. The open decks are empty, and walking is slower.' : ''}`, `<ul class="lines">${L.map(line).join('')}</ul>`)
    + h3('After that', next.length ? `<ul class="lines">${next.map(([d, x]) => `<li><time>Day ${d}</time><span>${esc(x)}</span></li>`).join('')}</ul>` : '')
    + h3('What you’ve picked up', kept.length ? dots(kept) : S.tips.length ? '' : '<p class="quiet">Nothing yet. Look around rooms, and ask people if they’ve heard anything.</p>');
}
// A way off, in the list of them. Tap it for the button that has the yellow box work towards it, or stop.
function wayRow(G, w) {
  const on = G.S.aim === w.id, says = `<b>${esc(w.t)}</b><small>${esc(w.how)}</small><small>${esc(w.when)}</small>${on ? `<small class="going">${aimed(G) ? 'You’re going for this' : 'You were going for this. The yellow box is back to whatever’s best'}</small>` : ''}`; if (w.gone) return `<li class="gone">${says}</li>`;
  return `<li class="${w.have ? 'have' : ''}"><details name="way"${on ? ' open' : ''}><summary>${says}</summary><button type="button" data-do="aim" data-arg="${w.id}" aria-label="${on ? 'Stop going for this' : 'Go for this'}: ${esc(w.t)}">${on ? 'Stop going for this' : 'Go for this'}</button></details></li>`;
}
function whyTab(G) {
  const S = G.S, g = GOALS[S.goal.id];
  return `<h3>${esc(g.n)}</h3><p>${esc(g.d)}</p>${S.goal.clues && S.goal.done ? `<p class="clue">${esc(S.goal.id === 'letter' ? `Birdie is ${whose(G)}` : `It was ${whose(G)}`)}.</p>` : S.goal.clues ? `<h3>${cluesHead(S)}</h3>${S.goal.clues.map((c, i) => `<p class="clue">${esc(c)}<small>${esc(clueHints(G)[i])}</small></p>`).join('')}` : ''}<h3>What’s left to do</h3>${S.goal.id === 'log' && !S.goal.done ? '<p class="quiet">The crew stop you taking a photograph if they’re awake in the room, unless they’re friends.</p>' : ''}<ul class="steps">${goalSteps(G).map(s => `<li class="${s.done ? 'done' : s.gone ? 'gone' : ''}">${esc(s.t)}${s.how ? `<small>${esc(s.how)}</small>` : ''}</li>`).join('')}</ul><h3>Ways off at ${esc(S.days.at(-1).port)}, day ${S.days.length}</h3><p class="quiet">Ticked when you have what it takes. Tap one and press “Go for this”, and ${G.few && !today(S).last ? 'on the last day ' : ''}the yellow box works towards it.</p><ul class="steps ways">${waysOff(G).map(w => wayRow(G, w)).join('')}</ul><p class="quiet">With nothing to show at the gangway, you get one go a day at “I’ll only be a minute”, and one at carrying a case down in a uniform. Crew search every room from 13:00, and she sails at 16:00.${S.goal.id === 'passage' ? '' : `${S.goal.done ? ' You’ve done what you came for, so any port will do' : ' Once you’ve done what you came for, any port will do'}, with a card or a friend’s arm.`}</p>`;
}
function countTab(G) {
  const S = G.S, lv = level(S), byDay = {};
  for (const e of S.ledger) (byDay[Math.floor((e.t - 240) / 1440)] ||= []).push(e);
  return `<h3>${LEVELS[lv].n}</h3><p>${LEVELS[lv > 2 && !S.wanted ? 2 : lv].d}</p>${S.wanted ? `<p style="margin-top:6px">The crew are looking for someone in ${esc(OUTFITS[S.wanted.out].a)} ${lookingUntil(S)}.</p>` : ''}<p class="quiet" style="margin-top:6px">The purser is ${Math.round(S.count)}% sure there’s one more person aboard than there should be. At 100% he musters the ship and searches it. It fades a little on nights when nothing new turns up.</p>${S.ledger.length ? Object.keys(byDay).sort((a, b) => b - a).map(d => `<h3>Day ${+d + 1}</h3><ul class="lines">${byDay[d].slice().reverse().map(e => `<li class="${e.n < 0 ? 'off' : ''}"><time>${clock(e.t)}</time><span>${esc(e.text)}</span><b>${added(e.n)}</b></li>`).join('')}</ul>`).join('') : '<p style="margin-top:12px">Nothing in his ledger so far.</p>'}`;
}

// How sure he is, in the strip along the top: in port, that and the port, as short as they'll go.
export const levelLine = S => { const lv = level(S), port = docked(S); return !port ? LEVELS[lv].n : lv ? `Port: ${LEVELS[lv].port}` : `In port: ${port}`; };
// The purser's page, last thing at night. The list scrolls if it's been a busy day; what he makes of it is always in view, with the counter
// as it is now. --was is where the counter was before today's entries, for when it turns.
export function auditSheet(G, first) {
  const S = G.S, es = S.ledger.filter(e => e.t > (S.lastAudit ?? 0) && e.t <= S.t), sum = es.reduce((n, e) => n + e.n, 0);
  const verdict = ['“Fifty-four,” he writes, and underlines it.', '“Fifty-four,” he writes. Then he counts it again.', '“Fifty-four,” he writes. Then, in pencil, very small: “55?”', '“FIFTY-FIVE,” he writes, and presses so hard that it goes through to tomorrow.'][level(S)];
  return `${sheetHead('Meanwhile, in the Purser’s Office', `<img alt="" src="${face(G, 'finch')}">`)}<div class="page"><ul class="ledger body">${es.length ? es.map(e => `<li><span>${esc(e.text)}</span><b>${added(e.n)}</b></li>${/passengers mention someone/.test(e.text) ? `<li><span class="note">${first ? 'They noticed you because you spent a long time among them without a friend or a key card. ' : ''}Spend less time in crowded rooms until you have a key card.</span><b></b></li>` : ''}`).join('') : '<li><span>Day ' + dayNo(S) + '. Nothing out of place.</span><b>0</b></li>'}${S.auditNote ? `<li><span class="note">${esc(S.auditNote)}</span><b></b></li>` : ''}</ul></div><footer><div class="tally" aria-hidden="true" style="--was:${wheelAt(S.count - sum)}">${tally(S.count)}</div><p class="sum">${verdict}</p><p class="sure"><b>${Math.round(S.count)}%</b> sure there’s one too many.${first ? ' At 100% he counts everyone and searches every room.' : ''}</p><button type="button" class="big" data-do="close">Good night, Mr. Finch</button></footer>`;
}

export const overLine = old => `You have a voyage on day ${dayNo(old)}. Slipping aboard again ends it.`;
// This tab has fallen behind: the voyage went on, or ended, in another one. The same ship begun again from a link is a new voyage, so if
// it's well behind this one it's that.
export function awaySheet(old, mine) {
  const same = old && shipCode(old) === shipCode(mine) && old.t > mine.t - 60, [head, line, go] = !old ? ['This voyage is over', 'It ended in another tab. If there was a postcard, it’s in Postcards.', '']
    : same ? ['This voyage is open in another tab', `It’s at ${dayAndTime(old).toLowerCase()} there, so it’s stopped here.`, 'Carry on here'] : ['There’s a new voyage in another tab', `Only one is kept, so this one has ended. The new one is at ${dayAndTime(old).toLowerCase()}.`, 'Carry on with the new one'];
  return `${sheetHead(head)}<div class="body"><p>${line}</p></div><footer${go ? ' class="two"' : ''}><button type="button" class="big${go ? ' alt' : ''}" data-do="home">${go ? 'Leave it' : 'Front page'}</button>${go ? `<button type="button" class="big" data-do="continue">${go}</button>` : ''}</footer>`;
}
// The lengths you've finished a reason on, in the order they're offered. p.done has a tick for each: { letter: { cruise: 1 } }.
const lengths = (done, k) => Object.keys(VOYAGES).filter(v => done?.[k]?.[v]).map(v => VOYAGES[v].n);
// sent is a voyage somebody's sent you, in a link: how long and why are settled, and the face is yours to choose.
const SENT = 'Somebody sent you this voyage. The same people are in the same cabins.';
export function setupSheet(p, old, sent) {
  const radio = (name, v, on, inner, label) => `<label><input type="radio" name="${name}" value="${v}" ${on ? 'checked' : ''} ${label ? `aria-label="${label}"` : ''}><span>${inner}</span></label>`;
  const trip = ([k, v]) => `${v.n}<small>${v.d}</small>`, why = ([k, g]) => `${g.n}<small>${g.d}</small><small class="how">${g.how}</small>${lengths(p.done, k).length ? `<b class="did">Done: ${lengths(p.done, k).join(', ')}</b>` : ''}`;
  const choose = () => `<h3 id="q-trip">How long a trip?</h3><div class="pick three" role="radiogroup" aria-labelledby="q-trip">${Object.entries(VOYAGES).map(e => radio('voyage', e[0], p.voyage === e[0], trip(e))).join('')}</div><h3 id="q-why">Why are you aboard?</h3><div class="pick" role="radiogroup" aria-labelledby="q-why">${Object.entries(GOALS).map(e => radio('goal', e[0], p.goal === e[0], why(e))).join('')}</div>`;
  const given = () => `<h3>The voyage</h3><div class="pick"><span>${trip([sent.voyage, VOYAGES[sent.voyage]])}</span><span>${why([sent.goal, GOALS[sent.goal]])}</span></div><button type="button" class="own" data-do="own">Choose my own voyage instead</button>`;
  return `${sheetHead('Before you go aboard')}<form class="body" id="setup">${sent ? `<p class="lesson">${SENT}</p>` : ''}<h3 id="q-face">Which one is you?</h3><div class="pick faces" role="radiogroup" aria-labelledby="q-face">${YOU.map((_, i) => radio('face', i, p.face === i, `<img alt="" src="${portrait(myLook({ face: i, out: 'casual' }), GROUND[i], 150)}">`, YOU[i].n)).join('')}</div>${sent ? given() : choose()}</form><footer><p class="over" id="over" role="status">${old ? overLine(old) : ''}</p><button type="button" class="big" data-do="start">Slip aboard</button></footer>`;
}

// last is the page about your last voyage. It's shut until you open it, so that the postcards are on the screen too.
export function albumSheet(found, last, done) {
  const ks = Object.keys(ENDINGS), n = ks.filter(k => found[k]).length;
  const again = last ? `<details class="ended"><summary>${last.pic ? `<img src="${esc(last.pic)}" alt="">` : ''}<span><b>Your last voyage</b><small>${esc(last.n)}. ${esc(last.port)}, day\u00a0${esc(last.day)}</small></span></summary>${postcard(last, false, '<button type="button" class="big alt" data-do="share">Copy the result</button>')}</details>` : '';
  const stamps = `<h3>Reasons you’ve finished</h3><ul class="stamps">${Object.keys(GOALS).map(k => { const on = lengths(done, k); return `<li class="${on.length ? '' : 'un'}"><strong>${GOALS[k].n}</strong>${(on.length ? on : ['Not yet']).map(t => `<span>${t}</span>`).join(' ')}</li>`; }).join('')}</ul>`;
  return `${sheetHead('Postcards')}<div class="body">${again}${stamps}<p>${n ? `You’ve ${n === ks.length ? `all ${n}` : `${n} of the ${ks.length}`} postcards. There’s one for every way a voyage can end.` : `There are ${ks.length} ways a voyage can end. You get a postcard for each.`}</p><ul class="cards" style="margin-top:13px">${ks.map(k => found[k] ? `<li><strong>${ENDINGS[k].n}</strong>${ENDINGS[k].d}<i>${found[k]}</i></li>` : `<li class="un">${ENDINGS[k].d}</li>`).join('')}</ul></div>`;
}

// The same keys as the README, for anybody with a keyboard: css hides them where there's no mouse.
const KEYS = [['Space', 'pause, or carry on'], ['1 2 3', 'how fast time goes, or your answer when somebody asks'], ['← ↑ ↓ →', 'look around the ship'], ['+ −', 'closer, or further away'], ['F', 'find yourself'], ['T', 'go where the yellow box says'], ['G', 'the list of rooms'], ['N', 'the Notebook'], ['W', 'wait an hour'], ['U', 'wait until whatever’s next'], ['Esc', 'close whatever’s open']];
export const howSheet = () => `${sheetHead('How it works')}<div class="body"><ul class="dots"><li><b>You’re a stowaway.</b> Do what you came for, then get off at the last port without being caught. The strip at the top says what and by when, and the yellow box says what to do next. Tap the box and you’ll walk there.</li><li><b>Tap a room to walk there.</b> Drag to look around the ship, and pinch or scroll to get closer. What you can do in a room is listed under the picture, or beside it on a wide screen.</li><li><b>Missed a line? Tap it.</b> The last dozen are in the Notebook, under Today.</li><li><b>Everybody aboard has a day of their own.</b> They get up, eat, work, go ashore and go to bed, all at once, whether you’re watching or not. Learn when a room is empty.</li><li><b>You need food, sleep and a wash.</b> Run out of food or sleep and you collapse, and wake up in the Sick Bay. Collapse a second time and they’ll hand you over.</li><li><b>People notice things that don’t fit.</b> A bubble over someone’s head is how suspicious they are. When it’s full they’ll come and ask. Have an answer, and remember what you said last time. Each time the same person asks, they’re harder to convince, but everybody forgets a little overnight.</li><li><b>What you wear matters.</b> A uniform makes passengers look through you, and makes the people who really wear one look twice.</li><li><b>Friends help.</b> Find out what someone likes and talk about it. They’ll bring you food, lend you a sofa and, if you tell them the truth, lie for you.</li><li><b>The purser is counting.</b> Everything that doesn’t add up goes in his ledger, and the counter at the top creeps from 54 to 55. A red +2 on a button is what pressing it adds. At 100% he musters everyone and searches the ship.</li><li><b>There’s more than one way off.</b> They’re in the Notebook, under Why. Choose one and the yellow box works towards it. If you don’t, it picks for you.</li><li><b>Rather work it out yourself?</b> In the menu you can have fewer hints. The yellow box then only speaks up when it’s urgent.</li></ul><div class="keys"><h3>Keys</h3><dl>${KEYS.map(([k, t]) => `<div><dt>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join(' ')}</dt><dd>${t}</dd></div>`).join('')}</dl></div></div>`;

// Where it ended: the port you got off at, or wherever she was when you were caught or paid for. Until half past four on the first
// day that's where she sails from.
const tiedUp = S => docked(S) || (S.t < 990 ? START_PORT : ''), overAt = S => { const o = S.over; return o.port || (['paid', 'caught'].includes(o.kind) ? tiedUp(S) || 'At sea' : S.days[S.days.length - 1].port); };
const one = (n, a, b) => n === 1 ? a : b;
// Everything the page about the ending says, in plain words and numbers. app.js puts the picture with it, as pic, and keeps it for
// Postcards until the next voyage ends. It's words, not the voyage, so it still opens when the game's moved on.
export function ending(G) {
  const S = G.S, o = S.over, e = ENDINGS[o.kind], w = !!won(S), g = S.goal.id, st = S.stats;
  const verdict = o.kind === 'paid' ? today(S).last ? 'Paid for, and free to go' : 'Paid for, and staying aboard' : w ? (g === 'passage' ? 'You got there' : `You got there, and you did what you came for`) : o.kind === 'caught' ? `Caught on day ${dayNo(S)}` : o.kind === 'again' ? 'You never got off' : g === 'passage' ? 'Off, but not where you were going' : 'Off, but without what you came for';
  const n = Object.values(S.npc).filter(x => x.warm >= 60 || x.ally).length, port = tiedUp(S);
  return { v: 1, n: e.n, w, verdict, port: overAt(S), day: dayNo(S), sees: `The whole ship, ${port ? `tied up at ${port}` : 'at sea'}, at ${clock(S.t)}`, story: endingText(G), gave: gaveAway(G), tell: lesson(G), share: shareText(G),
    stats: [[`${Math.round(S.count)}%`, 'how sure Mr. Finch was'], [st.met, `${one(st.met, 'person', 'people')} met`], [n, `${one(n, 'friend', 'friends')} made`], [st.stories, `${one(st.stories, 'story', 'stories')} told`], [st.meals, `${one(st.meals, 'meal', 'meals')} you didn’t pay for`], [st.close, `close ${one(st.close, 'call', 'calls')}`]] };
}
export const readEnding = e => e?.v === 1 && [e.n, e.port, e.share].every(t => typeof t === 'string') && [e.story, e.gave, e.stats].every(l => Array.isArray(l) && l.every(x => x)) ? e : null;
function postcard(e, first, more = '') {
  const stamp = `<div class="stamp" aria-hidden="true">${esc(e.port.toUpperCase())}<br>DAY ${esc(e.day)}</div>`;
  return `<div class="post">${e.pic ? `<div class="photo"><img src="${esc(e.pic)}" alt="${esc(e.sees)}" width="1160" height="580" decoding="sync">${stamp}</div>` : stamp}<h2>${esc(e.n)}</h2><p class="got ${e.w ? '' : 'no'}">${esc(e.verdict)}${first ? '. A new postcard' : ''}</p><div class="story">${e.story.map(t => `<p>${esc(t)}</p>`).join('')}</div>${e.gave.length ? `<h3>What gave you away</h3><ul class="gave">${e.gave.map(g => `<li><span>${esc(g.t)}</span>${g.n ? `<b>+${esc(g.n)}</b>` : ''}</li>`).join('')}</ul>` : ''}${e.tell ? `<p class="lesson">${esc(e.tell)}</p>` : ''}<ul class="stats">${e.stats.map(([n, t]) => `<li><b>${esc(n)}</b>${esc(t)}</li>`).join('')}</ul>${more}<div id="shared"></div></div>`;
}
export const endSheet = (G, first, e = ending(G)) => `<div class="body">${postcard(e, first)}</div><footer class="two"><button type="button" class="big alt" data-do="share">Copy the result</button><button type="button" class="big" data-do="home">Another voyage</button></footer>`;
export function shareText(G) {
  const S = G.S, o = S.over, port = overAt(S), v = VOYAGES[S.voyage].n.toLowerCase();
  const how = { card: 'walked off under another name', family: 'walked off on a friend’s arm', borrowed: 'walked off on somebody else’s card', porter: 'carried the bags off and kept walking', trunk: 'left as luggage', lunch: 'walked off while the bosun was at lunch', bluff: 'talked my way off with nothing at all', job: 'got taken on as crew', paid: 'got caught, and a friend paid my fare', early: 'got off early', again: 'am still aboard', caught: 'got caught' }[o.kind];
  // Whether you did it, but never who it was: somebody else has still to find out.
  const g = S.goal, did = { letter: `Letter ${g.done ? '' : 'not '}delivered. `, ring: `Ring ${g.done ? '' : 'not '}recovered. `, log: `Pages: ${Object.values(g.shots || {}).filter(Boolean).length} of 3. ` }[g.id] || '';
  return `Head Count, ${v}: I ${how}${o.kind === 'again' ? '' : o.kind === 'caught' || port === 'At sea' ? ` on day ${dayNo(S)}` : ` at ${port}`}. ${did}${plural(S.stats.met, 'person', 'people')} met, ${plural(S.stats.stories, 'story', 'stories')} told, and the purser was ${Math.round(S.count)}% sure.\nThe same ship, if you’d like a go: https://head-count.junkdrawer.works/?ship=${shipCode(S)}`;
}
// The switch for the yellow box, and what it comes to.
export const hintsLabel = few => `Hints: ${few ? 'only when it’s urgent' : 'all'}`;
export const hintsLine = (few, tour) => few ? `The yellow box only speaks up for danger, when Food or Sleep is running out, and on the last day.${tour ? ' That’s from when the tour’s over.' : ''}` : 'The yellow box always says what to do next.';
export const menuSheet = (sound, inGame, kept, few, tour) => `${sheetHead('Head Count')}<div class="body"><div class="menu"><button type="button" class="big alt" data-do="sound" aria-pressed="${sound}">Sound is ${sound ? 'on' : 'off'}</button><button type="button" class="big alt" data-do="hints" aria-describedby="hints-are">${hintsLabel(few)}</button><p class="quiet" id="hints-are" role="status">${hintsLine(few, tour)}</p><button type="button" class="big alt" data-do="how">How it works</button><button type="button" class="big alt" data-do="album">Postcards</button>${inGame ? `<button type="button" class="big alt" data-do="home">${kept ? 'Leave it for now' : 'Leave it, and lose the voyage'}</button><button type="button" class="big alt" data-do="giveup">Give yourself up</button>` : ''}</div><p class="foot quiet" style="text-shadow:none;margin-top:16px"><a href="https://junkdrawer.works/">Part of junkdrawer.works</a> · <a href="https://junkdrawer.works/privacy.html">Privacy</a></p></div>`;

export function titleHTML(save, sent) {
  const note = sent ? `<p class="sent">${SENT}</p>` : '';      // over the button it's about
  return `<div class="name"><h1>Head Count</h1><div class="tally" aria-hidden="true">${tally(0)}</div><p>You’re a stowaway. The manifest says 54 people are aboard the Second Wind, and you make 55. Eat, sleep, look as if you belong, and get off at the last port.</p></div><div><div class="gates">${save ? `<button type="button" class="big" data-do="continue">Carry on: ${dayAndTime(save).toLowerCase()}</button>${note}<button type="button" class="big alt" data-do="new">${sent ? 'The voyage you were sent' : 'New voyage'}</button>` : `${note}<button type="button" class="big" data-do="new">Slip aboard</button>`}<div class="row"><button type="button" class="big alt" data-do="how">How it works</button><button type="button" class="big alt" data-do="album">Postcards</button></div></div><p class="foot"><a href="https://junkdrawer.works/">Part of junkdrawer.works</a> · <a href="https://junkdrawer.works/privacy.html">Privacy</a></p></div>`;
}
