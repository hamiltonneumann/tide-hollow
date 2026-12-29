// Shields (hamilton 2026-12-29): three blows break one, yours or an enemy's, and whoever was behind it is exhausted.
// Yours costs a third of your energy per blow, so with less than a full ring it breaks sooner. Plain rules, shared with the tests.
export const GUARD = {
  /** blows it takes to break one */ hits: 3,
  /** how likely an enemy is to raise its shield after your first, second, third... hit in a row, and how close together those have to be (seconds) */ odds: [.04, .1, .2], win: 2.5,
  /** and how likely as you start a swing at it, before you've landed anything */ ready: .04,
  /** caught by surprise: this many seconds of being this much less likely to */ daze: 5, dazed: .35,
  /** how long it holds it up, and how much longer at least after each blow on it, so there's time to break it */ up: 2.4, more: 1.4,
  /** seconds after lowering it before it can raise it again */ rest: 4,
  /** a broken one: seconds it reels, wide open. It's out of energy as well */ reel: 1.1,
};
/** What a blow leaves of your energy, and whether that broke your shield. */
export function guardBlow(en: number, max: number): { en: number; broke: boolean } { const left = en - max / GUARD.hits; return left < .5 ? { en: 0, broke: true } : { en: left, broke: false }; }
/** The chance that an enemy raises its shield, `n` hits into a row of them (0: you're only starting to swing). */
export const guardOdds = (n: number, dazed: boolean): number => (n < 1 ? GUARD.ready : GUARD.odds[Math.min(n, GUARD.odds.length) - 1]) * (dazed ? GUARD.dazed : 1);
/** How worn a shield is, for its color: 0 whole, 1 when two more blows break it, 2 when the next one does. */
export const guardWear = (en: number, max: number): number => { const left = Math.ceil(en / (max / GUARD.hits) - .02); return left >= GUARD.hits ? 0 : left === GUARD.hits - 1 ? 1 : 2; };
