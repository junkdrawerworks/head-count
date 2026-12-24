// Why you're aboard, how each voyage can end, and what's worth doing next.
import { pick } from './rng.js';
import { TOPIC_CLUE, TOPICS } from './cast.js';
import { ROOMS } from './ship.js';
import { OUTFITS, hour, level, today, docked, clock } from './world.js';

// how: what it takes, in the order you'd do it, for the sheet where you choose.
export const GOALS = {
  passage: { n: 'Just get there', d: 'You need to be where the ship is going, and a ticket costs more than you have.', how: 'Stay fed, rested and unnoticed, then find a way down the last gangway. Start with this one.' },
  letter: { n: 'The letter', d: 'It’s forty years late and it’s for someone aboard. The envelope only says “Birdie”. The letter says a little more than that.', how: 'Talk to passengers until one fits the letter’s three clues, and hand it over. Then get off.' },
  ring: { n: 'What’s yours', d: 'Someone aboard talked your grandmother out of her ring for a tenth of what it was worth. She remembered three things about them.', how: 'Find who fits, search their cabin while they’re out, and get off with the ring.' },
  log: { n: 'The wrong logbook', d: 'The Second Wind pumps her bilges out at night and writes down that she doesn’t. Three pages would prove it.', how: 'Photograph a page in the Control Room, on the Bridge and in the Captain’s Cabin, each when nobody’s looking. Then get off. The hardest one.' },
};
export const SHOTS = {
  control: { n: 'the oil record book', where: 'Control Room', tip: 'The Control Room is empty from noon until three, and again after nine.' },
  bridge: { n: 'the bridge log', where: 'Bridge', tip: 'There’s always someone on the bridge. Old Pell has the watch from four, and he shuts his eyes about five.' },
  capt: { n: 'the company’s letter', where: 'Captain’s Cabin', tip: 'It’s locked, and the pass key won’t open it. The Staff Captain has an officer’s key ring.' },
};
export function setGoal(G, id) {
  const S = G.S, P = Object.values(G.P), g = S.goal = { id, done: false };
  if (id === 'letter') {
    const p = G.P[g.who = pick(S, P.filter(p => !p.crew && p.a >= 55)).id];
    const t = pick(S, p.t);
    g.clues = [TOPIC_CLUE[t], `I still picture you ${p.jc}.`, `I’ve kept the photograph from ${p.home}.`];
    S.me.bag.push({ k: 'letter', n: 'The letter' });
  }
  if (id === 'ring') {
    const p = G.P[g.who = pick(S, P.filter(p => p.shady)).id];
    g.clues = [`They were from ${p.home}, or said they were.`, `They went on and on about ${TOPICS[p.t[0]].toLowerCase()}.`, p.cabin > 400 ? 'The receipt has a cabin number on it. All you can read is the 4 at the front.' : `The receipt has a cabin number on it. All you can read is the ${p.cabin % 10} at the end.`];
  }
  if (id === 'log') g.shots = { control: 0, bridge: 0, capt: 0 };
}
export const goalDone = S => S.goal.id === 'passage' || !!S.goal.done;
// Something to show the bosun: a card, or a friend who'd walk you off.
export const pastBosun = G => { const S = G.S; return !!S.id || S.me.bag.some(b => b.k === 'card') || Object.keys(S.npc).some(id => !G.P[id].crew && !G.P[id].kid && (S.npc[id].ally || S.npc[id].warm >= 60)); };
export function goalSteps(G) {
  const S = G.S, g = S.goal, end = S.days.length, port = `${S.days[end - 1].port}, day ${end}, 8:30 to 16:00`;
  const off = [{ t: 'Find a way past the bosun: a card, or a friend’s arm', done: pastBosun(G) }, { t: g.id !== 'passage' && g.done ? `Get off the ship, at any port. The last is ${port}` : `Get off the ship: ${port}`, done: false }];
  if (g.id === 'passage') return [{ t: `Stay aboard until ${S.days[end - 1].port}`, done: !!today(S).last }, ...off];
  if (g.id === 'letter') return [{ t: 'Match somebody to the letter’s three clues', done: g.done }, { t: 'Give them the letter', done: g.done }, ...off];
  if (g.id === 'ring') return [{ t: 'Work out who has the ring', done: !!g.found || g.done }, { t: 'Get it back', done: g.done }, ...off];
  return [...Object.keys(SHOTS).map(k => ({ t: `Photograph ${SHOTS[k].n} (${SHOTS[k].where})`, done: !!g.shots[k] })), ...off];
}
// The line that's always there: what you're doing, where it ends and by when. It has to fit on one line of a small phone.
export function goalLine(G) {
  const S = G.S, g = S.goal, end = S.days.length, done = goalDone(S);
  const todo = done ? '' : { letter: () => 'Give Birdie the letter', ring: () => 'Get the ring back', log: () => `Photograph 3 pages (${Object.values(g.shots).filter(Boolean).length} done)` }[g.id]();
  if (today(S).last) return done ? 'Get off today. She sails at 16:00' : `${todo}, ${g.id === 'log' ? '' : 'and be '}off by 16:00`;
  if (g.id === 'passage') return `Get off at ${S.days[end - 1].port} on day ${end}, by 16:00`;
  if (done) return docked(S) ? `Done. Get off here, or by day ${end}` : 'Done. Now get off, at any port';
  return g.id === 'log' ? `${todo}, then get off` : `${todo}, then get off by day ${end}`;
}

export const TIPS = {
  trays: () => 'People leave breakfast trays outside their doors by eight, and the stewards clear them at nine. The same again from ten at night.',
  sauna: () => 'Staff Captain Vane takes a sauna at five every day and leaves his key ring in a locker in the Spa.',
  passkey: () => 'When the stewards are off, their pass key hangs on a nail in the A Deck linen locker.',
  noshow: S => `${S.noshow.n} booked cabin ${S.noshow.cabin} and never boarded.`,
  nohome: S => `${S.noshow.n}, who never boarded, is from ${S.noshow.home} and ${S.noshow.job}.`,
  leak: S => `Cabin ${S.leak} is shut up with a leaking pipe. Nobody goes in, not even the stewards.`,
  empty: () => 'Nobody’s booked in 306. The stewards don’t like it. They look in every other morning.',
  wardrobe: () => 'There’s a rail of evening clothes backstage, and nobody counts them.',
  mess: () => 'The Crew Mess is open all night. If you’re dressed for it, nobody looks up.',
  bea: () => 'Bea has the front desk from six in the evening until ten. She’ll print a key card for anyone who looks tired enough.',
  boat: S => { const D = S.days.findIndex((d, i) => d.boats && i * 1440 > S.t - 600); return D > 0 ? `The bosun looks in the lifeboat at half past eight on day ${D + 1}.` : 'The bosun won’t look in the lifeboat again this trip.'; },
  finch: () => 'Mr. Finch does the count in his office after nine every night. The ledger’s in there. The door locks behind him.',
  pell: () => 'Old Pell has the bridge from four in the morning, and from five to six he does his thinking with his eyes shut.',
  gil: S => `On the last morning the bosun has the gangway. He goes for his lunch at twenty to twelve and nobody covers.`,
  trunk: () => 'The bags in the hold go ashore first on the last morning. Climb into a trunk the night before, any time from nine: the bosun’s in there from six.',
  mint: () => 'Odette in the laundry stops at noon for lunch, and for the day at half past four.',
  dolphins: () => 'First thing in the morning, before anyone’s up, there are sometimes dolphins off the bow.',
};
export const tipText = (S, id) => TIPS[id](S);

// One plain suggestion for the strip at the bottom: whatever matters most right now.
export function advice(G) {
  const S = G.S, me = S.me, h = hour(S), day = today(S), bag = k => me.bag.some(b => b.k === k), lv = level(S);
  const food = bag('food');
  if (S.chase) return 'Run. Get out of sight and hide.';
  if (S.muster && S.t >= S.muster.from) return 'Every room is being searched. Watch where they go, and be somewhere they’ve been.';
  if (S.muster) return `There’s a full muster at ${clock(S.muster.from)}. They’ll count everyone, then search every room. Think where you’ll be.`;
  const rep = Object.keys(S.npc).find(id => S.npc[id].mode === 'report');
  if (rep) return `${G.P[rep].crew ? G.P[rep].role : 'Someone'} is on the way to report you. Catch them and talk.`;
  if (day.last && docked(S)) {
    if (h < 8.5) return 'This is the last port. The gangway opens at half past eight, in the Lobby. The hold’s where the bags go off.';
    return 'Get off. The gangway’s in the Lobby.';
  }
  if (docked(S) && goalDone(S) && S.goal.id !== 'passage') return 'You have what you came for, and there’s a gangway in the Lobby.';
  if (me.food < 25) return food ? 'You’re starving. Eat what’s in your bag.' : S.trays && Object.keys(S.trays).length ? 'You’re starving. There are trays outside some of the cabins.' : h > 7 && h < 10 || h > 12 && h < 14.5 ? 'You’re starving. The Lido’s open.' : 'You’re starving. The Stores on Crew Deck always have something, and so does the Galley at night.';
  if (me.rest < 22) return 'You’re dead on your feet. Find somewhere to sleep: the lifeboat, the hold, a linen locker, an empty cabin.';
  if (S.t < 1020) return S.flags.trunk ? 'Drill’s at five. Everyone goes out on deck, so the lower decks will be empty.' : 'You’re behind the trunks in the Baggage Hold. One of them might have better clothes than yours in it.';
  if (S.t < 1066) return 'The passengers are all on deck for the drill. It’s a good time to look round the Laundry, or the linen lockers.';
  if (me.neat < 32) return 'You look slept-in, and people notice. The Spa has showers. The washroom in the Lobby will do.';
  if (S.wanted?.out === me.out && lv >= 2) return `They’re looking for someone in ${OUTFITS[me.out].n.toLowerCase()}. Wear something else.`;
  if (OUTFITS[me.out].k === 'pax' && day.formal && h > 17 && h < 23 && me.out !== 'formal') return 'It’s formal night. Everyone’s dressed up, and you aren’t. There are clothes backstage.';
  if (!S.stats.met && h > 8 && h < 22) return 'Talk to someone. Friends bring food, lend showers and vouch for you.';
  if (h > 22 && me.rest < 60) return 'It’s late. The night guard asks questions of anyone still up. Get some sleep.';
  if (me.food < 50 && food) return 'You could eat what’s in your bag.';
  if (S.goal.id === 'letter' && !S.goal.done) return 'Somebody aboard is Birdie. Ask people where they’re from, what they did, and what they like, and check it against the letter.';
  if (S.goal.id === 'ring' && !S.goal.done) return 'Find out who fits what your grandmother remembered, then get into their cabin while they’re out.';
  if (S.goal.id === 'log' && !S.goal.done) { const k = Object.keys(SHOTS).find(k => !S.goal.shots[k]); return SHOTS[k].tip; }
  if (!S.id && !S.flags.noshow) return 'Someone booked a cabin and never came. If you knew their name, you could be them.';
  if (!S.id && S.flags.noshow) return `${S.noshow.n} never boarded. The front desk prints new cards for people who’ve lost theirs.`;
  return 'Keep out of the way of people who’ve looked at you twice.';
}

// ---------- endings ----------
export const ENDINGS = {
  card: { n: 'Under another name', d: 'Walk off on the missing passenger’s card.' },
  family: { n: 'Arm in arm', d: 'Walk off with a friend.' },
  borrowed: { n: 'Somebody else’s card', d: 'Walk off on a borrowed key card.' },
  porter: { n: 'The help', d: 'Carry the bags off, and keep walking.' },
  trunk: { n: 'Not wanted on voyage', d: 'Leave the way you came: as luggage.' },
  lunch: { n: 'Gone to lunch', d: 'Walk off while nobody’s on the gangway.' },
  bluff: { n: 'Bare-faced', d: 'Talk your way down the gangway with nothing at all.' },
  job: { n: 'Signed on', d: 'Get taken on as crew.' },
  paid: { n: 'Paid in full', d: 'Get caught, and have a friend pay your fare.' },
  early: { n: 'This’ll do', d: 'Get off before the last port.' },
  again: { n: 'Still aboard', d: 'Miss the last gangway, and sail on with her.' },
  caught: { n: 'Handed over', d: 'Get caught.' },
};
export function endingText(G) {
  const S = G.S, o = S.over, last = S.days[S.days.length - 1].port, who = o.who && G.P[o.who], first = who?.n.split(' ')[0] === 'Sister' || who?.n.split(' ')[0] === 'Colonel' ? who.n : who?.n.split(' ')[0];
  const where = o.port || last, out = [];
  out.push({
    card: () => `The bosun reads your card, reads your face, and says “Thank you, ${S.noshow.n.split(' ')[0]}, mind the step.” You mind it. It’s ${where}, and it’s solid.`,
    family: () => `${first} takes your arm and talks about nothing in particular the whole way down, a little too loudly. At the bottom ${who?.p === 'she' ? 'she' : 'he'} lets go and says, “Well. I never saw you.”`,
    borrowed: () => `The card says ${who?.n}. You are not. But the machine beeps the right beep, and that’s all anyone was listening for.`,
    porter: () => `You carry somebody’s suitcase down the ramp, set it with the others, straighten up, and keep on going. Nobody looks at the person carrying the bags.`,
    trunk: () => `It’s dark and it smells of cedar. You’re lifted, tilted, dropped, wheeled and dropped again. When it’s been quiet for a long time you push up the lid. ${where}.`,
    lunch: () => `There’s a gangway, a clipboard, and an empty stool with half a sandwich on it. You leave the sandwich. You’re not an animal.`,
    bluff: () => 'You say you’ll only be a minute. It’s a terrible thing to say. It works, because he’s tired, and because you’re already past him.',
    job: () => `Mr. Santos needs a steward. He doesn’t ask where you’ve been working, because he’s seen you do it. There’s a form. Under “date of joining” you write today’s, and he looks at it a while, and stamps it.`,
    paid: () => `${who?.n} puts a chequebook on Mr. Finch’s desk and asks what a week costs. “They’re with me,” ${who?.p === 'she' ? 'she' : 'he'} says. “I should have said.” Mr. Finch writes 55, in ink. You’ve never seen a man so happy.`,
    again: () => `You meant to get off at ${last}. But you fell asleep, or you lost track, or you liked it. At four o’clock the engines start, and there are fifty new people aboard with their hats on, all going somewhere else. The manifest says 54.`,
    caught: () => `They’re polite about it. You sit in the Brig with a blanket and a plate of something hot until ${where}, where two policemen are waiting on the quay, trying to look as if they do this all the time.`,
  }[o.kind]?.() ?? `You walk off at ${where} with everyone else who’s walking off, and at five o’clock you watch her go without you.`);
  if (S.goal.id !== 'passage' && o.kind !== 'caught') out.push({
    letter: [`Birdie read it twice, standing up. Then ${G.P[S.goal.who]?.p === 'she' ? 'she' : 'he'} asked you to read it aloud.`, 'The letter’s still in your pocket. Whoever Birdie was, they’re walking down that gangway too, and they don’t know.'],
    ring: ['Your grandmother’s ring is on your thumb. It’s the only finger it fits.', 'You didn’t get the ring. You know what they look like now, though.'],
    log: ['Three photographs, slightly blurred. By the end of the month the Second Wind is in dry dock, and there’s a man with a clipboard who isn’t Mr. Finch.', 'You haven’t got all three pages. Without them it’s only a story you tell.'],
  }[S.goal.id][S.goal.done ? 0 : 1]);
  return out;
}
export const won = S => S.over && !['caught', 'again', 'early'].includes(S.over.kind) && goalDone(S);
