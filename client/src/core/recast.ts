// Which enemies in the ready-made worlds became creatures. The worlds are built with this list, and the room server uses the same one to
// bring the maker's own copies up to date without touching anything else they changed (server/src/index.js, Atlas).
import { BEASTS, isBeast, type BeastKind } from './beasts';
type Swap = [x: number, z: number, k: BeastKind, n: number];
/** The second lot, and those after it: also where it goes, if it isn't where the old one stood, and the creature from the first lot it takes the place of. */
type Swap2 = [...Swap, to?: [x: number, z: number], was?: BeastKind];
interface Foe { i: string; k: string; x: number; z: number; n: number; rad: number; name?: string; fit?: string; race?: string; lv?: number }
interface Doc { name?: string; foes?: Foe[]; zones?: { i: string; k: string; x?: number; z?: number; rad?: number; text?: string }[]; objs?: { i: string; k: string; x: number; z: number }[] }
/** The ready-made worlds: the two letters their pieces' ids start with (now, and in the first version), and who stands where. */
export const RECAST: { k: string; ids: string[]; swaps: Swap[]; more: Swap2[] }[] = [
  { k: 'samurai', ids: ['s2', 'sa'], swaps: [[-84, 62, 'puddlet', 3], [-88, 118, 'puddlet', 3], [112, -14, 'puddlet', 4], [132, -52, 'grubbin', 3], [-90, -38, 'bones', 2], [-132, -42, 'bones', 2], [-34, -130, 'bones', 2]],
    more: [[100, 113, 'capling', 3], [134, 72, 'capling', 3], [-98, -58, 'stonewing', 1], [34, -140, 'hexcowl', 1], [112, -36, 'grumbolt', 1, [129, -56]], [-34, -130, 'silkmaw', 1, [-38, -124], 'bones'], [-98.93, 90.23, 'lantern', 1, [-76.93, 74.23]]] },
  { k: 'pirate', ids: ['p2', 'pb'], swaps: [[4, -14, 'puddlet', 3], [-17, -5, 'puddlet', 3], [-106, 111, 'puddlet', 4], [-100, 22, 'grubbin', 3], [144, 130, 'grubbin', 3], [112, -26, 'bones', 2], [-118, 104, 'bones', 2], [-34, -130, 'bones', 2]],
    more: [[-96, 2, 'capling', 3], [-130, 24, 'capling', 3], [-140, 110, 'stonewing', 1], [126, -14, 'hexcowl', 1], [-30, -106, 'hexcowl', 1], [96, 10, 'grubbin', 3], [108, 28, 'grumbolt', 1, [99, 13]], [30, -106, 'hollow', 1, [36, -116]], [-136, -8, 'inkbeard', 1]] },
  { k: 'castle', ids: ['c2', 'ck'], swaps: [[36, 106, 'grubbin', 3], [-126, 50, 'grubbin', 3], [-120, 8, 'puddlet', 3], [-122, 126, 'bones', 2], [-96, 134, 'bones', 1], [124, 2, 'grubbin', 4], [100, -114, 'bones', 2]],
    more: [[-102, 6, 'capling', 3], [-104, 54, 'capling', 4], [-131, 141, 'stonewing', 1], [-16, -71, 'stonewing', 1], [130, -88, 'hexcowl', 1], [23, -101, 'hexcowl', 1], [104, 12, 'grumbolt', 1, [120, 5]], [-23, -100, 'silkmaw', 1, [-28, -139]], [16, -71, 'clatter', 1], [106, -90, 'clatter', 1], [98, 34, 'klonk', 1], [-94, 28, 'knotroot', 1, [-102, 24]]] },
  { k: 'cowboy', ids: ['w2', 'ww'], swaps: [[32, 126, 'grubbin', 3], [100, 28, 'grubbin', 3], [104, -20, 'bones', 2], [24, 24, 'grubbin', 4], [-118, -118, 'bones', 2], [-52, -116, 'bones', 2]],
    more: [[146, 4, 'capling', 3], [-130, -34, 'stonewing', 1], [-92, -30, 'hexcowl', 1], [92, -144, 'hexcowl', 1], [20, 2, 'grumbolt', 1, [20, 23]], [-64, -142, 'silkmaw', 1, [-60, -132]], [-2, 6, 'dustail', 1], [60, -132, 'dustail', 1], [134, 26, 'klonk', 1]] },
  { k: 'fishing', ids: ['f2', 'fc'], swaps: [[-92, 88, 'puddlet', 3], [-146, 66, 'puddlet', 4], [92, 100, 'puddlet', 3], [-13, -44, 'puddlet', 3], [128, -62, 'grubbin', 3], [-22, -146, 'bones', 2], [-104, -56, 'bones', 2], [-88, -48, 'bones', 1]],
    more: [[-84, 52, 'capling', 3], [-104, 45, 'capling', 2], [-84, -24, 'stonewing', 1], [14, -114, 'hexcowl', 1], [88, -24, 'hexcowl', 1], [116, -40, 'grumbolt', 1, [125, -59]], [-118, -62, 'hollow', 1, [-122, -66]], [104, -8, 'duchess', 1], [130, 116, 'duchess', 1], [34, -118, 'marktwo', 1, [36, -122]]] },
];
/** Which ready-made world this came from, if any: most of its enemies still have that world's ids. */
export function madeFrom(d: Doc): (typeof RECAST)[number] | null { const f = Array.isArray(d?.foes) ? d.foes : []; return RECAST.find(w => f.filter(q => w.ids.includes(String(q?.i).slice(0, 2))).length > f.length / 2) || null; }
/** The enemy as a creature. The small ones are just as tough as whoever stood there; the big ones and bosses are as tough as they come. They have
 *  no clothes and bring their own weapon. */
export function creature<T extends Foe>(f: T, k: BeastKind, n: number, to?: [number, number]): T {
  const big = n === 1 && k !== 'bones', B = BEASTS[k], o = { ...f, k, n, rad: n > 2 ? 2.8 : n > 1 ? 2.2 : 0, race: 'human', ...(big ? { hp: B.start.hp, xp: B.start.xp, coin: B.start.coin, dmg: 1, spd: 1, size: 1 } : {}), ...(B.boss ? { walk: 0, see: 14, rs: 1800 } : {}), ...(to ? { x: to[0], z: to[1] } : {}) };
  delete o.fit; delete o.lv; return o;
}
/** How much room a boss needs, and what the area is called when you walk in. */
const DEN: Partial<Record<BeastKind, { r: number; n: string }>> = { silkmaw: { r: 9, n: 'The Queen\'s Web' }, hollow: { r: 14, n: 'The Hollow\'s Rest' }, knotroot: { r: 9, n: 'Knotroot\'s Clearing' }, marktwo: { r: 9, n: 'Queen Mark Two\'s Workshop' }, lantern: { r: 9, n: 'The Lantern Dragon\'s Lair' }, inkbeard: { r: 10, n: 'Old Inkbeard\'s Cove' } };
/** Plants, rocks and litter that came with the world: cleared where a boss needs the ground. */
const LOOSE = new Set('oak beech birch pine palm cherry bamboo bush flowers pebbles reeds cactus roundcactus tumbleweed rock boulder spire cliff stump log mushroom bigshroom skull bones crystal petals pumpkin hay crate barrel barrels fishcrate crabpot broken grave bonsai shiplamp pillar cannon tent lantern anchor netrack'.split(' '));
/** The world with its creatures in and its healing pools out, or null when there's nothing left to change. With only, just the later lots
 *  go in. An enemy that was moved, named or removed is left as it is, and so is a healing pool the maker placed. A creature that needs
 *  ground the maker has built on isn't placed. */
export function recast<T extends Doc>(d: T, only = false): T | null {
  const w = madeFrom(d); if (!w) return null; let hits = 0, objs = d.objs || []; const own = (i: string) => w.ids.includes(String(i).slice(0, 2)), dens: NonNullable<Doc['zones']> = []; let foes = d.foes!;
  for (const [x, z, k, n, to, was] of [...(only ? [] : w.swaps), ...w.more] as Swap2[]) {
    const f = foes.find(f => !f.name && own(f.i) && (was ? f.k === was : !isBeast(f.k)) && Math.hypot(x - f.x, z - f.z) < 3.5); if (!f) continue;
    const den = DEN[k], [X, Z] = to || [f.x, f.z], r = den ? den.r : to ? 2.5 : 0; if (r && objs.some(o => (!own(o.i) || (den && !LOOSE.has(o.k))) && Math.hypot(o.x - X, o.z - Z) < r)) continue;
    if (den) { objs = objs.filter(o => Math.hypot(o.x - X, o.z - Z) >= r); dens.push({ i: f.i + 'den', x: X, z: Z, k: 'title', rad: den.r, text: den.n }); }
    foes = foes.map(q => q === f ? creature(f, k, n, to) : q); hits++;
  }
  const zones = (d.zones || []).filter(z => only || !(z.k === 'heal' && own(z.i)));
  return hits || zones.length !== (d.zones || []).length ? { ...d, objs, foes, zones: [...zones, ...dens] } : null;
}
