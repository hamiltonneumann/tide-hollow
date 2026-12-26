// Which enemies in the ready-made worlds became creatures. The worlds are built with this list, and the room server uses the same one to
// bring the maker's own copies up to date without touching anything else they changed (server/src/index.js, Atlas).
type Swap = [x: number, z: number, k: 'puddlet' | 'bones' | 'grubbin', n: number];
interface Foe { i: string; k: string; x: number; z: number; n: number; rad: number; name?: string; fit?: string; race?: string; lv?: number }
interface Doc { name?: string; foes?: Foe[]; zones?: { i: string; k: string }[] }
/** The ready-made worlds: the two letters their pieces' ids start with (now, and in the first version), and who stands where. */
export const RECAST: { k: string; ids: string[]; swaps: Swap[] }[] = [
  { k: 'samurai', ids: ['s2', 'sa'], swaps: [[-84, 62, 'puddlet', 3], [-88, 118, 'puddlet', 3], [112, -14, 'puddlet', 4], [132, -52, 'grubbin', 3], [-90, -38, 'bones', 2], [-132, -42, 'bones', 2], [-34, -130, 'bones', 2]] },
  { k: 'pirate', ids: ['p2', 'pb'], swaps: [[4, -14, 'puddlet', 3], [-17, -5, 'puddlet', 3], [-106, 111, 'puddlet', 4], [-100, 22, 'grubbin', 3], [144, 130, 'grubbin', 3], [112, -26, 'bones', 2], [-118, 104, 'bones', 2], [-34, -130, 'bones', 2]] },
  { k: 'castle', ids: ['c2', 'ck'], swaps: [[36, 106, 'grubbin', 3], [-126, 50, 'grubbin', 3], [-120, 8, 'puddlet', 3], [-122, 126, 'bones', 2], [-96, 134, 'bones', 1], [124, 2, 'grubbin', 4], [100, -114, 'bones', 2]] },
  { k: 'cowboy', ids: ['w2', 'ww'], swaps: [[32, 126, 'grubbin', 3], [100, 28, 'grubbin', 3], [104, -20, 'bones', 2], [24, 24, 'grubbin', 4], [-118, -118, 'bones', 2], [-52, -116, 'bones', 2]] },
  { k: 'fishing', ids: ['f2', 'fc'], swaps: [[-92, 88, 'puddlet', 3], [-146, 66, 'puddlet', 4], [92, 100, 'puddlet', 3], [-13, -44, 'puddlet', 3], [128, -62, 'grubbin', 3], [-22, -146, 'bones', 2], [-104, -56, 'bones', 2], [-88, -48, 'bones', 1]] },
];
/** Which ready-made world this came from, if any: most of its enemies still have that world's ids. */
export function madeFrom(d: Doc): (typeof RECAST)[number] | null { const f = Array.isArray(d?.foes) ? d.foes : []; return RECAST.find(w => f.filter(q => w.ids.includes(String(q?.i).slice(0, 2))).length > f.length / 2) || null; }
/** The enemy as a creature, in the same spot and just as tough. They have no clothes and bring their own weapon. */
export function creature<T extends Foe>(f: T, k: Swap[2], n: number): T { const o = { ...f, k, n, rad: n > 2 ? 2.8 : n > 1 ? 2.2 : 0, race: 'human' }; delete o.fit; delete o.lv; return o; }
/** The world with its creatures in and its healing pools out, or null when there's nothing left to change. An enemy that was moved, named or
 *  removed is left as it is, and so is a healing pool the maker placed. */
export function recast<T extends Doc>(d: T): T | null {
  const w = madeFrom(d); if (!w) return null; let hits = 0; const own = (i: string) => w.ids.includes(String(i).slice(0, 2)), left = [...w.swaps];
  const foes = d.foes!.map(f => { const j = !f.name && own(f.i) && !['puddlet', 'bones', 'grubbin'].includes(f.k) ? left.findIndex(s => Math.hypot(s[0] - f.x, s[1] - f.z) < 3.5) : -1; if (j < 0) return f; const [s] = left.splice(j, 1); hits++; return creature(f, s[2], s[3]); });
  const zones = (d.zones || []).filter(z => !(z.k === 'heal' && own(z.i)));
  return hits || zones.length !== (d.zones || []).length ? { ...d, foes, zones } : null;
}
