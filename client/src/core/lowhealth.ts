// How strongly the screen's edges warn you that you're nearly knocked out (drawn by ui/lowhealth.ts).
export const LOW = {
  /** the share of your health where it starts, and where it's at its strongest */ from: .3, worst: .08,
  /** how strong it is when it first comes on (1 is the strongest) */ least: .65,
  /** heartbeats a second, from first to worst: well under three, so it never flashes */ slow: .8, fast: 1.5,
  /** seconds after the danger has passed before it settles, and how strong and quick it is from then on: only eating brings health back, so it can last */ settle: 5, rest: .55, restBeat: .3,
};
/** Strength (0 is off) and heartbeats a second. `safe` is how many seconds nobody has been after you. */
export function lowHealth(hp: number, max: number, safe: number): { k: number; beat: number } {
  const s = max > 0 ? hp / max : 1; if (hp <= 0 || s > LOW.from) return { k: 0, beat: 0 };
  const t = Math.min(1, (LOW.from - s) / (LOW.from - LOW.worst)), k = LOW.least + (1 - LOW.least) * t;
  return safe >= LOW.settle ? { k: k * LOW.rest, beat: LOW.restBeat } : { k, beat: LOW.slow + (LOW.fast - LOW.slow) * t };
}
