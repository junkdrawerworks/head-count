// What somebody has against you, in words: how it is now, how it was afterwards, and what to do about it next time.
// An odd is { k, at, out }. k is one of the keys below (oddness() in world.js gives the biggest), at is the room it
// happened in, or nothing for a passage, and out is what you had on.
import { inThe } from './ship.js';
import { OUTFITS } from './world.js';

const both = (s, next) => [s, s, next];                                    // some things are as true afterwards
const ODD = {
  // Where you are, and what you've got on.
  zone: c => both(`Passengers aren’t allowed ${c.in}.`, 'wear the right uniform there, or stay out'),
  theirs: ['You’re in their cabin.', 'You were in their cabin.', 'go in while they’re out'],
  cabin: ['You’re in a cabin that isn’t yours.', 'You were in a cabin that wasn’t yours.', 'be gone before the stewards come round'],
  placed: ['They keep seeing you, and can’t place you.', 'They kept seeing you, and couldn’t place you.', 'move on before the bubble fills'],
  night: ['Nobody should be up at this hour.', 'Nobody should have been up at that hour.', 'be out of sight by one in the morning'],
  dress: ['Everyone else is in evening clothes.', 'Everyone else was in evening clothes.', 'wear evening clothes to dinner'],
  formal: ['It’s formal night, and you aren’t dressed for it.', 'It was formal night, and you weren’t dressed for it.', 'wear evening clothes on formal night'],
  early: ['You’re in evening clothes in the daytime.', 'You were in evening clothes in the daytime.', 'change before breakfast'],
  swim: ['You’re in a swimsuit indoors.', 'You were in a swimsuit indoors.', 'change before you come inside'],
  boat: both('Passengers don’t climb into lifeboats.', 'get under the cover while nobody’s looking'),
  neat: ['You look slept-in.', 'You looked slept-in.', 'have a wash first'],
  asleep: ['You’re asleep in a public room.', 'You were asleep in a public room.', 'sleep where nobody can see you'],
  uniform: ['You’re wearing their uniform, and they know everyone who has one.', 'You were wearing their uniform, and they know everyone who has one.', 'keep away from the people who really wear it'],
  misfit: c => both(`Nobody in ${c.a} belongs ${c.in}.`, 'keep to the rooms where that uniform fits in'),
  crew: ['They know the crew, and they don’t know you.', 'They knew the crew, and they didn’t know you.', 'make yourself useful, or keep moving'],
  sec: both('Security knows who works here.', 'keep away from Security, even in a uniform'),
  wanted: c => [`The crew are looking for someone in ${c.a}.`, `The crew were looking for someone in ${c.a}.`, 'change your clothes as soon as you’ve been reported'],
  // What they've seen you do, or heard you say.
  swap: c => [`They’ve seen you dressed as ${c.crew ? 'a passenger' : 'crew'}.`, `They’d seen you dressed as ${c.crew ? 'a passenger' : 'crew'}.`, 'don’t let the same person see you dressed as both'],
  took: both('They saw you take something.', 'wait until nobody’s watching'),
  camera: both('They heard your camera.', 'wait until the room’s empty'),
  papers: both('They saw you at the purser’s papers.', 'wait until the office is empty'),
  cart: both('They caught you at their cart.', 'try it while the count looks right'),
  locker: both('They caught you at the locker.', 'wait until there’s nobody else in the Spa'),
  search: ['They’re searching the room you’re in.', 'They were searching the room you were in.', 'be hidden before they get there'],
  found: both('They found you hiding.', 'hide somewhere different each time'),
  notes: ['You’ve told people two different cabins.', 'You’d told people two different cabins.', 'pick one cabin number and stick to it'],
  next: ['You’ve said you’re in the cabin next to theirs.', 'You’d said you were in the cabin next to theirs.', 'stick to a number that’s worked before'],
  own: both('You said you were in their cabin.', 'stick to a number that’s worked before'),
  letter: both('You gave them somebody else’s letter.', 'check all three clues first'),
  desk: both('You gave a name that didn’t hold up.', 'find out more about it before you use it'),
  truth: both('You told them you haven’t got a ticket.', 'wait for better odds'),
  ring: both('You asked for the ring back.', 'look in their cabin while they’re out'),
  gate: both('You tried to get off, and they didn’t believe you.', 'have a card, or a friend to walk down with'),
  buffet: ['They’re checking cards at the buffet today.', 'They were checking cards at the buffet.', 'take something away with you instead of sitting down'],
  dinner: ['The waiter knows every table, and you aren’t at one.', 'The waiter knew every table, and you weren’t at one.', 'get yourself invited first'],
  muster: ['Everyone’s being counted.', 'Everyone was being counted.', 'be hidden before the muster starts'],
  porter: both('The bosun knows who his porters are.', 'do it while the count looks right'),
};
export const KEYS = Object.keys(ODD);
const words = (o, then) => { const w = ODD[o?.k] || ODD.placed, f = OUTFITS[o?.out] || OUTFITS.casual; return typeof w === 'function' ? w({ in: o.at ? inThe(o.at) : `in ${then ? 'that' : 'this'} passage`, a: f.a, crew: f.k === 'crew' }) : w; };
export const reason = o => words(o)[0], was = o => words(o, 1)[1], next = o => words(o)[2];
