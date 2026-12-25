// Seeded random numbers. The state lives in the save, so a voyage carries on exactly where it was.
export function next(S) {
  S.r = (S.r + 0x6D2B79F5) | 0;
  let t = Math.imul(S.r ^ S.r >>> 15, 1 | S.r);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
export const chance = (S, p) => next(S) < p;
export const between = (S, a, b) => a + next(S) * (b - a);
export const int = (S, a, b) => a + Math.floor(next(S) * (b - a + 1));
export const pick = (S, a) => a[Math.floor(next(S) * a.length)];
// One you haven't had, until you've had them all, and then not the last one again. The save remembers which, by name.
export function deal(S, name, a) {
  const had = (S.had ||= {})[name] ||= []; if (had.length >= a.length) had.splice(0, had.length - 1);
  const left = a.filter((_, i) => !had.includes(i)), it = left.length ? pick(S, left) : pick(S, a); had.push(a.indexOf(it)); return it;
}
export function shuffle(S, a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
