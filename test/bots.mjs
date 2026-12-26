// Simulated players. `node test/bots.mjs 200` prints how a few hundred voyages went, for tuning.
// The unit tests borrow play() to check that nothing breaks however you play.
import { newGame, tick, wake, goTo, hour, today, docked, dayOf, level, inside, watchers, awake, VOYAGES } from '../js/world.js';
import { actsHere, start, change, drop } from '../js/acts.js';
import { talk, canTalk, LIKES } from '../js/talk.js';
import { ROOMS, ROOM_LIST, CABINS } from '../js/ship.js';
import { GOALS, SHOTS, won, goalDone, goalSteps, groupOf, endingText } from '../js/goals.js';
import { guide, fits, cabins } from '../js/guide.js';
import { rng } from './rand.mjs';

const pub = ['lido', 'obs', 'library', 'casino', 'pool', 'sun', 'prom', 'theatre', 'gym', 'spa', 'lobby', 'dining', 'shop'];

function randomBot(G, R) {
  const S = G.S, a = actsHere(G).filter(a => !a.off), who = Object.keys(S.npc).filter(id => canTalk(G, id));
  const k = R();
  if (S.me.wp.length) { if (k < .05) goTo(G, ROOM_LIST[Math.floor(R() * ROOM_LIST.length)].id); return tick(G, 1); }   // and changes its mind on the way
  if (k < .3 && a.length) { const x = a[Math.floor(R() * a.length)]; return start(G, x.id, x.arg); }
  if (k < .45 && who.length) { G.scene = talk(G, who[Math.floor(R() * who.length)]); return; }
  if (k < .5 && S.me.bag.length) { const i = Math.floor(R() * S.me.bag.length); if (S.me.bag[i].k === 'outfit') change(G, i); else if (S.me.bag[i].k === 'food') start(G, 'eatitem', i); else if (R() < .1 && S.me.bag[i].k !== 'letter') drop(G, i); return; }
  if (k < .65) return goTo(G, ROOM_LIST[Math.floor(R() * ROOM_LIST.length)].id);
  tick(G, 5 + R() * 20);
}
const NAME = /You know this one$|and you don’t know it$/;      // the missing passenger's name at the front desk, and then their town
const best = o => o.bye ? .01 : o.p ?? (/^Run/.test(o.t) ? .3 : /quietly/.test(o.t) ? .01 : .5);
function pickOpt(G, R, style) {
  const { tense } = G.scene, opts = G.scene.opts.filter(o => !o.off);
  if (style === 'random') return opts[Math.floor(R() * opts.length)];
  if (G.scene.opts.some(o => o.t === 'Not yet')) { const o = opts.filter(o => o.t !== 'Not yet').sort((a, b) => best(b) - best(a))[0]; if (o && (best(o) >= .5 || hour(G.S) > 13.5)) return o; G.notyet = hour(G.S) < 11.7 ? 11.75 : hour(G.S) + .5; return opts.find(o => o.t === 'Not yet'); }
  G.turns = (G.turns || 0) + 1; if (G.turns > 14 && !tense) { const b = opts.find(o => o.bye); if (b) return b; }
  if (tense || opts.some(o => o.p && !/ring from my/.test(o.t))) { const s = opts.filter(o => !/truth|ring from my/.test(o.t) || (o.p ?? 1) > .8).sort((a, b) => best(b) - best(a)); return s[0]; }
  const f = re => opts.find(o => re.test(o.t));
  const S = G.S;
  if (S.flags.noshow) { const h = opts.find(o => NAME.test(o.s || '')); if (h) return h; }
  const known = opts.find(o => /You know/.test(o.s || ''));
  if (S.goal.id === 'letter' && !S.goal.done && f(/this is for you/)) { const k = S.npc[G.scene.who].know, p = G.P[G.scene.who]; const t = p.t.map((t, i) => k['t' + i] ? t : 0); if (k.home && S.goal.clues[2].includes(p.home) || k.job && S.goal.clues[1].includes(p.jc)) return f(/this is for you/); }
  if (S.told && f(new RegExp(`^“${S.told}`))) return f(new RegExp(`^“${S.told}`));
  // More than two comforts are behind one button, which says what's in there.
  const more = f(/^Ask a favour$/), within = re => more && re.test(more.s) && more;
  return f(/Is this yours/) || f(/truth/) || (S.me.neat < 60 && (f(/shower/) || within(/shower/))) || (S.me.bag.length < 5 && (f(/from the buffet/) || f(/going spare/) || within(/plate/))) || f(/at your table/) || f(/sofa/) || within(/dinner|sofa/) || f(/your key card\?/) || known || (R() < .35 && f(/Heard anything/)) || f(/Where’s home/) || f(/What do you do/) || f(/Which cabin/) || opts.find(o => o.topic) || f(/^“\d/) || f(/Heard anything/) || opts[opts.length - 1];
}

const go = (G, id) => { if (G.S.me.room === id) return false; if (G.S.me.goal !== id || !G.S.me.wp.length) { G.stuck = (G.S.me.at === id ? (G.stuck || 0) + 1 : 0); if (G.stuck > 1) { G.avoid = { ...(G.avoid || {}), [id]: G.S.t + 120 }; G.stuck = 0; return false; } goTo(G, id); } tick(G, .5); return true; };
const can = (G, id) => !(G.avoid?.[id] > G.S.t);
const doit = (G, id, arg) => { const a = actsHere(G).find(a => a.id === id && (arg === undefined || a.arg === arg) && !a.off); if (a) { start(G, id, a.arg); return true; } return false; };

function hideAway(G, R, style) {
  const S = G.S, me = S.me, h = hour(S);
  if (G.bed && G.bedDay !== dayOf(S) && style !== 'shy') G.bed = null;
  G.bedDay = dayOf(S);
  if (me.hidden) { if (me.rest < 80 && doit(G, 'sleep')) return; tick(G, 5); return; }
  const where = S.id ? 'c' + S.id.cabin : S.sofa ? 'c' + S.sofa.cabin : G.bed || (G.bed = ['bag', 'linen3', 'linen2', 'boat', 'stores'][Math.floor(R() * 5)]);
  if (go(G, where)) return;
  if (ROOMS[where].num) { if (me.rest < 86 && doit(G, 'sleep')) return; tick(G, 5); return; }
  if (watchers(G).length) { G.wait = (G.wait || 0) + 1; tick(G, 2); if (G.wait > 12) { G.wait = 0; G.bed = null; } return; }
  if (doit(G, 'hide')) return;
  tick(G, 1);
}
// Looks after themself, makes friends, gets a card if they can, goes for the goal when it's quiet, and walks off at the end.
function carefulBot(G, R, style) {
  const S = G.S, me = S.me, h = hour(S), day = today(S), bagFood = me.bag.findIndex(b => b.k === 'food');
  if (S.chase) { if (me.room && !watchers(G).length && doit(G, 'hide')) return; const opts = ['library', 'theatre', 'laundry', 'linen3', 'linen2', 'bag', 'spa'].filter(r => ROOMS[r].hide); if (me.wp.length) return tick(G, .5); return goTo(G, opts[Math.floor(R() * opts.length)]); }
  const rep = Object.keys(S.npc).find(id => S.npc[id].mode === 'report');
  if (rep && canTalk(G, rep) && !(S.npc[rep].talkedDown > 1)) { G.turns = 0; G.scene = talk(G, rep); return; }
  if (S.muster && S.t > S.muster.from - 40) return hideAway(G, R, style);
  if (day.last) {
    if (h < 8.5) return hideAway(G, R, style);
    if (go(G, 'lobby')) return;
    if (hour(S) < (G.notyet || 0)) return hideAway(G, R, style);
    if (S.id || h > 11.65 || Object.values(S.npc).some(n => n.ally) || h > 13) { if (doit(G, 'gangway')) return; }
    return hideAway(G, R, style);
  }
  if (me.food < 45 && bagFood >= 0 && !watchers(G).length) { start(G, 'eatitem', bagFood); return; }
  if (style !== 'shy' && S.goal.id === 'log' && !S.goal.shots.bridge && h > 4.7 && h < 5.9 && dayOf(S) >= 0 && S.t > 1440 && me.rest > 30) {
    if (me.hidden) { start(G, 'unhide'); return; }
    if (h < 5.02) { if (go(G, 'sun')) return; return tick(G, 1); }
    if (go(G, 'bridge')) return; if (watchers(G).length === 0 && doit(G, 'shoot')) return;
  }
  if (me.rest < 30 || h > 23 || h < 6.8) return hideAway(G, R, style);
  if (me.hidden) { start(G, 'unhide'); return; }
  // getting ready
  if (S.t < 1020) { if (doit(G, 'trunk')) return; }
  if (S.t < 1065 && !S.flags.passkey && style !== 'shy') { if (can(G, 'linen3')) { if (go(G, 'linen3')) return; if (doit(G, 'passkey')) return; } }
  if (me.neat < 45) { const w = h > 6.6 && h < 21 ? 'spa' : 'lobby'; if (can(G, w)) { if (go(G, w)) return; if (doit(G, 'shower') || doit(G, 'wash')) return; } }
  if (me.food < 62) {
    const m = h >= 7 && h < 9.9 ? 1 : h >= 12 && h < 14.4 ? 2 : h >= 22 && h < 23.5 ? 3 : 0;
    if (m && S.used['buffet' + [, 'breakfast', 'lunch', 'supper'][m]] === undefined) { if (go(G, 'lido')) return; if (doit(G, 'buffet')) return; }
    if (me.food < 40) { const t = Object.keys(S.trays)[0]; if (t) { if (S.me.at !== 'c' + t) { goTo(G, 'c' + t); while (S.me.wp.length && !G.scene) tick(G, .5); } if (doit(G, 'tray')) return; } if (can(G, 'stores') && S.used.tin === undefined) { if (go(G, 'stores')) return; if (doit(G, 'tin')) return; } if (S.used.mess === undefined) { if (go(G, 'mess')) return; if (doit(G, 'messmeal')) return; } }
  }
  if (S.table === dayOf(S) && h > 18.8 && h < 20 && S.used.dinner === undefined) { if (go(G, 'dining')) return; if (doit(G, 'dinner')) return; }
  if (S.flags.noshow && S.flags.nohome && !S.id && !S.flags.joined && h > 18.2 && h < 21.8 && S.npc.bea.warm >= 0) { if (go(G, 'lobby')) return; if (doit(G, 'desk')) return; }
  const g = S.goal;
  if (style !== 'shy' && g.id === 'log' && !g.done) {
    if (!g.shots.control && (h > 12.2 && h < 14.5 || h > 21.2)) { if (go(G, 'control')) return; if (!watchers(G).length && doit(G, 'shoot')) return; }
    if (!me.bag.some(b => b.k === 'keys') && !g.shots.capt && h > 17.05 && h < 17.8 && S.t > 1100) { if (go(G, 'spa')) return; if (doit(G, 'sauna')) return; }
    if (me.bag.some(b => b.k === 'keys') && !g.shots.capt && h > 9 && h < 21 && !inside(G, 'capt').length) { if (go(G, 'capt')) return; if (doit(G, 'shoot')) return; }
  }
  if (style !== 'shy' && g.id === 'ring' && !g.done && me.bag.some(b => b.k === 'passkey')) {
    const k = S.npc[g.who].know, p = G.P[g.who]; if ((k.home || k.t0) && !inside(G, 'c' + p.cabin).length && h > 9 && h < 21) { if (can(G, 'c' + p.cabin)) { if (go(G, 'c' + p.cabin)) return; if (doit(G, 'ransack')) return; } }
  }
  if (me.wp.length) return tick(G, .5);
  // Whatever's on, before anybody in particular.
  if (style !== 'shy' && doit(G, 'join')) return;
  const on = style !== 'shy' && today(S).events.find(e => e.room !== me.room && h >= e.h && h < e.h + .8 && S.used['join' + e.n] === undefined);
  if (on && me.went !== on.n + dayOf(S)) { me.went = on.n + dayOf(S); me.moved = S.t; return goTo(G, on.room); }
  // company
  const who = Object.keys(S.npc).filter(id => canTalk(G, id) && !G.P[id].crew && !G.P[id].kid && S.npc[id].sus < 60 && !(S.npc[id].lastTalk > S.t - 150)).sort((a, b) => S.npc[b].warm - S.npc[a].warm);
  if (who.length && (style !== 'shy' || R() < .1)) { S.npc[who[0]].lastTalk = S.t; G.turns = 0; G.scene = talk(G, who[0]); return; }
  if (style === 'shy') return hideAway(G, R, style);
  if (R() < .3 && doit(G, 'look')) return;
  // Back to wherever they last saw somebody the Notebook says it could be, once for each time they've seen them.
  const seek = (!me.moved || S.t > me.moved + 40) && ['letter', 'ring'].includes(g.id) && !g.done && Object.keys(S.npc).filter(id => { const n = S.npc[id]; return n.met && n.where && n.where !== me.room && n.sought !== n.when && n.when > S.t - 180 && groupOf(G, id)[0] === 'could'; }).sort((a, b) => S.npc[b].when - S.npc[a].when)[0];
  if (seek) { const n = S.npc[seek]; n.sought = n.when; me.moved = S.t; return goTo(G, n.where); }
  if (!me.moved || S.t > me.moved + 40) { me.moved = S.t; const rs = pub.filter(r => r !== 'dining').sort((a, b) => inside(G, b).filter(i => !G.P[i].crew).length - inside(G, a).filter(i => !G.P[i].crew).length); return goTo(G, rs[Math.floor(R() * 5)]); }
  tick(G, 3);
}

// Does what the yellow box says and nothing else, the way somebody playing for the first time might: goes where it sends
// them, presses what it names, and waits when it says to. log.misses counts the buttons that weren't there on arrival.
function boxBot(G, R, log) {
  const S = G.S, me = S.me, s = guide(G), on = me.room === s.room || me.at === s.room;
  if (s.who && canTalk(G, s.who)) { G.turns = 0; G.sent = s; G.scene = talk(G, s.who); return; }
  if (s.use !== undefined) { change(G, s.use); return tick(G, .5); }
  if (s.act === 'eatitem') return start(G, 'eatitem', s.arg);
  if (/^Press the ×/.test(s.do)) { drop(G, me.bag.findIndex(b => b.k !== 'letter' && b.k !== 'idcard')); return tick(G, .5); }
  if (s.tab === 'why') return searcher(G);
  if (s.tab) return reader(G);
  if (s.room && !on) { if (me.goal !== s.room || !me.wp.length) { goTo(G, s.room); G.sent = s; } return tick(G, .5); }
  if (me.wp.length) return tick(G, .5);
  if (s.act) {
    if (G.sent?.room === s.room && G.sent.act === s.act) { log.arrived++; } G.sent = null;
    if (doit(G, s.act, s.arg)) { G.said = s; return; }
    log.misses.push(`${s.id}/${s.act}`); return tick(G, 2);
  }
  // Waiting stops, as it does in the game, when somebody speaks, a bell goes, or the box has something for you to do.
  if (s.wait) { for (let n = 0; n < 12 && !G.scene && !S.over && guide(G).wait && !G.out.some(e => e.type === 'bells' || e.type === 'say' && /warn|bad/.test(e.tone)); n++) tick(G, 5); return; }
  tick(G, 3);
}
// "Check People against Why": whoever fits, going by what's written there, and for the ring, a cabin they've told you or you've seen them go into.
function reader(G) {
  const S = G.S, me = S.me, ids = fits(G);
  if (S.goal.id === 'letter') { const id = ids.find(id => S.npc[id].room !== 'ashore' && awake(S, S.npc[id]) && ROOMS[S.npc[id].room] && !ROOMS[S.npc[id].room].num); if (!id) return tick(G, 5); if (canTalk(G, id)) { G.turns = 0; G.scene = talk(G, id); return; } if (!me.wp.length || me.goal !== S.npc[id].room) { if (me.room === S.npc[id].room) return tick(G, 2); goTo(G, S.npc[id].room); } return tick(G, .5); }
  const ask = ids.find(id => !S.npc[id].know.cabin && S.npc[id].warm >= LIKES && canTalk(G, id) && !(S.npc[id].asked > S.t - 60)); if (ask) { S.npc[ask].asked = S.t; G.turns = 0; G.scene = talk(G, ask); return; }
  G.homes ||= {}; for (const id of ids) if (S.npc[id].know.cabin || S.npc[id].room === 'c' + G.P[id].cabin) G.homes[id] = 'c' + G.P[id].cabin;
  const room = ids.map(id => G.homes[id]).find(c => c && !inside(G, c).length && S.used['ransack' + ROOMS[c].num] === undefined && (me.room === c || hour(S) > 7.5 && hour(S) < 22));
  if (!room) return tick(G, 5);
  if (me.room !== room) { if (me.goal !== room || !me.wp.length) goTo(G, room); return tick(G, .5); }
  if (me.wp.length || !doit(G, 'ransack')) tick(G, .5);
}
// "Search a cabin that fits the receipt, while it's empty": whichever of them is nearest on the plan.
function searcher(G) {
  const S = G.S, me = S.me, ok = cabins(G), room = ok.includes(me.goal) ? me.goal : ok.includes(me.room) ? me.room : ok[0];
  if (me.room !== room) { if (me.goal !== room || !me.wp.length) goTo(G, room); return tick(G, .5); }
  if (me.wp.length || !doit(G, 'ransack')) tick(G, .5);
}
// Asks what the box says to ask: where home is, and what they do if that's a clue, and then one subject after another.
function boxOpt(G) {
  const { tense, who } = G.scene, opts = G.scene.opts.filter(o => !o.off), S = G.S, f = re => opts.find(o => re.test(o.t));
  G.turns = (G.turns || 0) + 1;
  if (S.aim === 'borrowed' && f(/borrow your key card/)) return f(/borrow your key card/);
  if (f(/^Not yet$/)) return opts.find(o => o.kind && o.kind === S.aim) || opts.filter(o => o.t !== 'Not yet').sort((a, b) => best(b) - best(a))[0] || opts[0];
  const named = opts.find(o => NAME.test(o.s || '')); if (named) return named;
  if (f(/this is for you/) && fits(G).includes(who)) return f(/this is for you/);
  if (S.goal.id === 'ring' && !goalDone(S) && f(/Which cabin/) && fits(G).includes(who)) return f(/Which cabin/);
  if (tense || opts.some(o => o.p && !/truth|ring from/.test(o.t))) return opts.filter(o => !/truth|ring from my/.test(o.t) || o.p > .8).sort((a, b) => best(b) - best(a))[0];
  if (S.told && f(new RegExp(`^“${S.told}`))) return f(new RegExp(`^“${S.told}`));
  return f(/^“\d/) || f(/Is this yours/) || opts.find(o => /truth/.test(o.t) && o.p > (['family', 'borrowed'].includes(S.aim) ? .69 : .8)) || opts.find(o => /^You know/.test(o.s || '')) || f(/Where’s home/) || S.goal.id === 'letter' && !goalDone(S) && f(/What do you do/) || opts.find(o => o.topic) || opts.find(o => o.bye) || opts[opts.length - 1];
}

// aim is the way off you've said you're going for. Two of them take something you'd have had to find out or be offered first.
export function play({ seed, voyage, goal, style, max = 15000, check, aim }) {
  const G = newGame({ seed, voyage, goal }), R = rng(seed * 77 + 5), log = { ch: 0, scenes: 0, found: 0, muster: 0, ids: 0, chase: 0, wins: 0, steps: 0, arrived: 0, misses: [] };
  let wasM = 0, wasC = 0, lastT = 0, still = 0; if (aim) G.S.aim = aim; if (aim === 'lunch') G.S.tips.push('gil'); if (aim === 'job') G.S.flags.job = 1;
  while (!G.S.over && log.steps++ < max) {
    const S = G.S; S.audit = false;
    if (S.t === lastT) { if (++still > 150) { log.loop = G.scene ? `${G.scene.who}: ${G.scene.text.slice(0, 60)} | ${G.scene.opts.map(o => o.t).join('; ')}` : JSON.stringify([S.me, actsHere(G).map(a => a.id)]); break; } } else { still = 0; lastT = S.t; }
    if (S.muster && !wasM) log.muster++; wasM = !!S.muster; if (S.chase && !wasC) log.chase++; wasC = !!S.chase;
    if (G.scene) { if (G.scene.tense) log.ch++; log.scenes++; const o = style === 'box' ? boxOpt(G) : pickOpt(G, R, style); const nx = o.f(); if (!G.S.over) G.scene = nx || null; else G.scene = null; }
    else if (S.me.asleep && aim === 'porter' && today(S).last && hour(S) >= 7.5 && hour(S) < 8) wake(G);      // “Be up by 7:30.”
    else if (S.me.asleep || S.me.busy) tick(G, 5);
    else if (style === 'box') boxBot(G, R, log);
    else (style === 'random' ? randomBot : carefulBot)(G, R, style);
    if (!check) { guide(G); goalSteps(G); actsHere(G); }
    if (check) check(G);
    G.out.length = 0;
  }
  if (G.S.over) endingText(G);
  return { G, log };
}

if (process.argv[1]?.endsWith('bots.mjs')) {
  const N = +process.argv[2] || 40, only = process.argv[3]?.split(','), styles = process.argv[4]?.split(',') || ['random', 'shy', 'social', 'box'];
  for (const voyage of only || Object.keys(VOYAGES)) for (const goal of Object.keys(GOALS)) for (const style of styles) {
    const ends = {}, sum = { win: 0, count: 0, ch: 0, close: 0, muster: 0, chase: 0, id: 0, ally: 0, days: 0, goal: 0, stuck: 0 };
    for (let i = 1; i <= N; i++) {
      const { G, log } = play({ seed: i * 13 + goal.length, voyage, goal, style }), S = G.S;
      const k = S.over?.kind || 'STUCK'; if (log.loop && process.argv[5]) console.log(i * 13 + goal.length, log.loop); ends[k] = (ends[k] || 0) + 1;
      sum.win += won(S) ? 1 : 0; sum.count += S.count; sum.ch += log.ch; sum.muster += log.muster; sum.chase += log.chase; sum.id += S.id ? 1 : 0; sum.ally += Object.values(S.npc).filter(n => n.ally).length; sum.goal += goalDone(S) ? 1 : 0; sum.days += S.t / 1440;
    }
    console.log(voyage.padEnd(8), goal.padEnd(8), style.padEnd(7), 'win', (sum.win / N * 100).toFixed(0).padStart(3) + '%', 'goal', (sum.goal / N * 100).toFixed(0).padStart(3) + '%', ...['count', 'ch', 'muster', 'chase', 'id', 'ally', 'days'].map(k => `${k} ${(sum[k] / N).toFixed(1)}`), JSON.stringify(ends));
  }
}
