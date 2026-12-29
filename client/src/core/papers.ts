// The two permits you check out at the town hall (hamilton 2026-12-29): one for the ground and what grows or stands on it, one for
// buildings and decorations. A leaf module: no imports, safe to use at load from anywhere.
export const BUILDING = 'pbuild', CONSTRUCTION = 'pcons';
export const PAPERS: Record<string, string> = { [BUILDING]: 'Building permit', [CONSTRUCTION]: 'Construction permit' };
export const isPermit = (k: unknown): boolean => k === BUILDING || k === CONSTRUCTION;
/** Before these there was a permit for every single thing. The town hall and the dock are still things of their own: Thomas hands them over. */
const OLD_GROUND = ['shovel', 'path', 'cobble', 'grass', 'sand', 'water', 'tree', 'palm', 'fence', 'lamp'];
const OLD_BUILDS = ['house', 'npchome', 'vilhome', 'vilshop', 'bank', 'shelter'];
/** Trades the old single permits in someone's pockets for the new ones, one of each kind at most. */
export function tidyPapers(inv: (string | null)[]): (string | null)[] {
  const had = new Set<string>();
  return inv.map(k => {
    const now = !k ? null : OLD_GROUND.includes(k) ? BUILDING : OLD_BUILDS.includes(k) || k.startsWith('o_') ? CONSTRUCTION : k;
    if (!now || !isPermit(now)) return now; if (had.has(now)) return null; had.add(now); return now;
  });
}
