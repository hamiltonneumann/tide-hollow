// Ready-made builds (hamilton 2026-12-21): villages, castles, camps, markets, farms and gardens laid out by a seed, so every shuffle is
// different and the same seed is always the same. Only buildings and scenery, never people or enemies.
// Everything is planned around 0,0 with the way in at the front (+z). The first piece always faces the front: turning a build is measured by it.
import type { AreaObj } from './doc';

export type Theme = 'cosy' | 'samurai' | 'castle' | 'cowboy' | 'pirate' | 'fishing';
export type Layout = 'village' | 'street' | 'fort' | 'camp' | 'market' | 'farm' | 'garden' | 'mine';
export type PlanObj = Omit<AreaObj, 'i'>;
/** A path to paint: from one spot to another, w to each side. The same spot twice makes a round square. */
export interface PlanPath { x0: number; z0: number; x1: number; z1: number; w: number; /** a field: square ends, dug earth */ field?: boolean }
export interface Plan { objs: PlanObj[]; paths: PlanPath[]; /** the ground kind paths are painted with */ path: number; /** half its width and depth */ hw: number; hd: number }

export const THEMES: { k: Theme; n: string }[] = [{ k: 'cosy', n: 'Cosy' }, { k: 'samurai', n: 'Samurai' }, { k: 'castle', n: 'Castle' }, { k: 'cowboy', n: 'Cowboy' }, { k: 'pirate', n: 'Pirate' }, { k: 'fishing', n: 'Fishing' }];
export const LAYOUTS: Record<Theme, [Layout, string][]> = {
  cosy: [['village', 'Village'], ['market', 'Market square'], ['farm', 'Farm'], ['camp', 'Camp']],
  samurai: [['village', 'Village'], ['garden', 'Garden'], ['camp', 'War camp']],
  castle: [['fort', 'Castle courtyard'], ['village', 'Village'], ['camp', 'Knights\' camp']],
  cowboy: [['street', 'Main street'], ['farm', 'Ranch'], ['mine', 'Mine'], ['camp', 'Trail camp']],
  pirate: [['village', 'Village'], ['camp', 'Pirate camp']],
  fishing: [['village', 'Village'], ['market', 'Fish market'], ['camp', 'Camp']],
};

interface Kit { homes: string[]; roofs?: string[]; hero: string; mid: string[]; near: string[]; yard: string[]; stalls: string[]; lamp: string[]; trees: string[]; low: string[]; path: number; gate?: string; tents: string[]; fire: string; seat: string[]; crops: string[]; barn: string }
const SAND = 1, DIRT = 3, COBBLE = 4;
const KITS: Record<Theme, Kit> = {
  cosy: { homes: ['house'], roofs: ['#e8705b', '#5b8def', '#ffc93c', '#5fcf52', '#ff8fb8'], hero: 'townhall', mid: ['well', 'o_fountain', 'statue'], near: ['barrel', 'crate', 'mailbox', 'hay', 'f_plant', 'flowers'], yard: ['f_bench', 'cart', 'stall'], stalls: ['stall'], lamp: ['o_lamp'], trees: ['oak', 'beech', 'birch'], low: ['flowers', 'bush', 'pebbles', 'flowers'], path: DIRT, tents: ['tent'], fire: 'campfire', seat: ['log', 'stump'], crops: ['pumpkin'], barn: 'house' },
  samurai: { homes: ['house', 'dojo', 'house'], roofs: ['#4a6b7c', '#3f6b4a', '#7a4a5c'], hero: 'pagoda', mid: ['taiko', 'luckycat', 'well'], near: ['bonsai', 'swordrack', 'armour', 'barrel', 'nobori', 'bonsai'], yard: ['teatable', 'parasol', 'zen', 'koi'], stalls: ['stall'], lamp: ['toro', 'redlamp'], trees: ['cherry', 'cherry', 'bamboo', 'pine'], low: ['flowers', 'pebbles', 'bush'], path: COBBLE, gate: 'torii', tents: ['tent'], fire: 'campfire', seat: ['tatami', 'log'], crops: ['bamboo'], barn: 'dojo' },
  castle: { homes: ['house'], roofs: ['#4d6fc0', '#8a5a44', '#c8323c'], hero: 'keep', mid: ['well', 'statue', 'dragon'], near: ['barrel', 'hay', 'weaponrack', 'crate', 'knightstand', 'heraldry'], yard: ['cart', 'feast', 'catapult', 'stall'], stalls: ['stall'], lamp: ['brazier', 'torch'], trees: ['oak', 'pine', 'beech'], low: ['bush', 'flowers', 'pebbles'], path: COBBLE, tents: ['tent'], fire: 'campfire', seat: ['log', 'stump'], crops: ['pumpkin'], barn: 'house' },
  cowboy: { homes: ['saloon', 'store', 'sheriff', 'store'], hero: 'watertower', mid: ['well'], near: ['barrel', 'crate', 'rocker', 'trough', 'hitching', 'wanted'], yard: ['wagon', 'hay', 'cart'], stalls: ['stall'], lamp: ['torch'], trees: ['cactus', 'cactus', 'roundcactus'], low: ['tumbleweed', 'skull', 'pebbles', 'roundcactus'], path: SAND, tents: ['wagon', 'tent'], fire: 'campfire', seat: ['log', 'hay'], crops: ['hay'], barn: 'store' },
  pirate: { homes: ['beachhut', 'dockhut'], hero: 'skullrock', mid: ['pirateflame', 'shipwheel', 'anchor'], near: ['barrels', 'pirateloot', 'swordbarrel', 'cannon', 'parrot', 'crate'], yard: ['hammock', 'piratechest', 'skullflag', 'cannon'], stalls: ['stall'], lamp: ['shiplamp'], trees: ['palm'], low: ['pebbles', 'reeds', 'flowers', 'pebbles', 'bones'], path: SAND, tents: ['hammock', 'beachhut'], fire: 'pirateflame', seat: ['log', 'barrel'], crops: ['pumpkin'], barn: 'dockhut' },
  fishing: { homes: ['house', 'baitshop', 'dockhut'], roofs: ['#4fb0b8', '#5b8def', '#ffc93c', '#e8705b'], hero: 'lighthouse', mid: ['well', 'anchor'], near: ['fishcrate', 'crabpot', 'polerack', 'barrel', 'lifering', 'wormbucket', 'tacklebox'], yard: ['netrack', 'dryrack', 'fishstall', 'boat', 'fishflag'], stalls: ['fishstall'], lamp: ['shiplamp'], trees: ['palm', 'beech'], low: ['reeds', 'flowers', 'pebbles'], path: SAND, tents: ['tent'], fire: 'campfire', seat: ['log', 'crate'], crops: ['pumpkin'], barn: 'baitshop' },
};
/** Half the width and depth each piece needs, measured from its model. Anything small that isn't listed gets half a metre. */
export const ROOM: Record<string, [number, number]> = {
  oak: [1.3, 1.3], beech: [1.1, 1.1], birch: [1.1, 1.1], pine: [1.1, 1.1], palm: [1.2, 1.2], cherry: [1.6, 1.6], bamboo: [.8, .9], log: [1.3, .4], stump: [.6, .6], pebbles: [.8, .8], bones: [.6, 1.2], house: [1.95, 1.95], townhall: [3.8, 2.5], tent: [1.2, 1.4], stall: [1.4, .9], well: [1, 1], statue: [.8, .7], cart: [1.8, .7], boat: [1.7, .8], flowers: [.6, .5], pumpkin: [.8, .5],
  torii: [2.7, .3], pagoda: [2.4, 2.4], dojo: [3.5, 2.5], toro: [.7, .8], shoji: [1.3, .3], tatami: [1.5, 1.5], zen: [1.8, 1.3], teatable: [.8, 1.3], parasol: [1.6, 1.6], koi: [1.6, .3], nobori: [.7, .2], luckycat: [.5, .6], redlamp: [.8, .3], taiko: [.6, .5],
  keep: [4.5, 3.7], castletower: [1.75, 1.75], castlewall: [2, .6], heraldry: [.7, .4], catapult: [2.2, .9], weaponrack: [1, .3], feast: [1.8, 1.2], dragon: [1.7, 1], saloon: [3.2, 3.6], sheriff: [3.2, 3.6], store: [3.2, 3.6], watertower: [1.5, 1.9], cactus: [.9, .4], roundcactus: [.8, .7], wagon: [2.8, 1], hitching: [1.2, .2], trough: [1.4, .5], wanted: [.8, .2], windpump: [1.2, 1.3], skull: [.7, .5], mine: [3.8, 3.5], minecart: [.8, .6], tumbleweed: [.4, .4],
  shop_smith: [1.95, 1.95], shop_cook: [1.95, 1.95], shop_goods: [1.95, 1.95], shop_heal: [1.95, 1.95], shop_merc: [1.95, 1.95],
  dockhut: [1.9, 1.8], beachhut: [2.3, 2.3], piratechest: [.9, .9], cannon: [1.1, 1.1], barrels: [.9, 1], skullflag: [1.4, .5], shipwheel: [.8, .4], anchor: [1, 1], shiplamp: [.6, .2], skullrock: [3.1, 3.2], hammock: [1.7, .5], pirateloot: [1, .8], pirateflame: [1.1, 1], baitshop: [2.2, 1.8], fishstall: [1.5, .8], dryrack: [1.4, .7], netrack: [1.5, .2], crabpot: [1, .7], lighthouse: [2, 2], fishflag: [1.4, .3], polerack: [.9, .3], o_fountain: [1.7, 1.7], f_bench: [1.3, .3], campfire: [.7, .7], bush: [.8, .8], rock: [.9, .9],
};
const room = (k: string): [number, number] => ROOM[k] || [.5, .5];

interface Box { x: number; z: number; r: number; hw: number; hd: number }
/** Whether two turned boxes come closer than gap: they don't if some side of either one separates them. */
export function overlaps(a: Box, b: Box, gap = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const t of [a.r, a.r + Math.PI / 2, b.r, b.r + Math.PI / 2]) {
    const ux = Math.cos(t), uz = -Math.sin(t), span = (q: Box) => q.hw * Math.abs(Math.cos(q.r) * ux - Math.sin(q.r) * uz) + q.hd * Math.abs(Math.sin(q.r) * ux + Math.cos(q.r) * uz);
    if (Math.abs(dx * ux + dz * uz) > span(a) + span(b) + gap) return false;
  }
  return true;
}
export const boxOf = (o: PlanObj): Box => { const [w, d] = room(o.k), s = o.s || 1; return { x: o.x, z: o.z, r: o.r || 0, hw: w * s, hd: d * s }; };
const random = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const r2 = (v: number) => Math.round(v * 100) / 100, TAU = Math.PI * 2;

/** Lays one out. size is 0 small, 1 medium or 2 large. */
export function makePlan(theme: Theme, layout: Layout, size: 0 | 1 | 2, seed: number): Plan {
  const K = KITS[theme], rnd = random(seed * 7919 + 13), objs: PlanObj[] = [], paths: PlanPath[] = [], roads: Box[] = [];
  const pick = <T>(l: T[]): T => l[Math.floor(rnd() * l.length)], jit = (v: number) => (rnd() - .5) * 2 * v, chance = (p: number) => rnd() < p;
  const put = (k: string, x: number, z: number, r = 0, more: Partial<PlanObj> = {}) => { const o: PlanObj = { k, x: r2(x), z: r2(z), ...(k === 'wanted' ? { t: 'WANTED' } : {}), ...more }; const t = r2(((r % TAU) + TAU) % TAU); if (t) o.r = t; objs.push(o); return o; };
  /** Puts it there only if nothing is in the way. Small things may stand on a path's edge, big ones may not. */
  const fit = (k: string, x: number, z: number, r = 0, gap = .35, more: Partial<PlanObj> = {}, onRoad = false): PlanObj | null => {
    const b = boxOf({ k, x, z, r, s: more.s }); if (objs.some(o => overlaps(boxOf(o), b, gap)) || (!onRoad && roads.some(q => overlaps(q, b, .1)))) return null; return put(k, x, z, r, more);
  };
  const road = (x0: number, z0: number, x1: number, z1: number, w: number) => { paths.push({ x0, z0, x1, z1, w }); const L = Math.hypot(x1 - x0, z1 - z0); roads.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: L ? Math.atan2(x1 - x0, z1 - z0) : 0, hw: w, hd: L / 2 + (L ? 0 : w) }); };
  const face = (x: number, z: number, tx = 0, tz = 0) => Math.atan2(tx - x, tz - z);
  const home = (k: string): Partial<PlanObj> => k === 'house' && K.roofs ? { c: pick(K.roofs) } : {};
  const bounds = () => { let w = 3, d = 3; for (const o of objs) { const b = boxOf(o), m = Math.max(b.hw, b.hd); w = Math.max(w, Math.abs(o.x) + m); d = Math.max(d, Math.abs(o.z) + m); } for (const p of paths) { w = Math.max(w, Math.abs(p.x0) + p.w, Math.abs(p.x1) + p.w); d = Math.max(d, Math.abs(p.z0) + p.w, Math.abs(p.z1) + p.w); } return { w, d }; };
  /** Bits and pieces beside a building, by its front corners. */
  const dress = (o: PlanObj, n: number) => { const b = boxOf(o), used = new Set<string>(); for (let i = 0; i < n * 3 && n > 0; i++) { const k = pick(K.near); if (used.has(k)) continue; const [w, d] = room(k), e = chance(.5) ? 1 : -1, u = e * (b.hw + w + .3 + rnd() * .5), v = b.hd - d - rnd() * b.hd * 1.1, c = Math.cos(b.r), s = Math.sin(b.r); if (fit(k, o.x + u * c + v * s, o.z - u * s + v * c, b.r + jit(.2), .15)) { used.add(k); n--; } } };
  /** Trees around the outside and in the gaps, then flowers and stones. */
  const green = (trees: number, low: number, out = 3, inside = false) => {
    const { w, d } = bounds(), W = w + out, D = d + out;
    for (let i = 0, n = 0; i < trees * 12 && n < trees; i++) { const x = jit(W), z = jit(D), edge = Math.max(Math.abs(x) / W, Math.abs(z) / D); if (!inside && edge < .62 && !chance(.2)) continue; const k = pick(K.trees); if (fit(k, x, z, rnd() * TAU, .7, chance(.6) ? { s: r2(.85 + rnd() * .35) } : {})) n++; }
    for (let i = 0, n = 0; i < low * 8 && n < low; i++) if (fit(pick(K.low), jit(W), jit(D), rnd() * TAU, .15)) n++;
  };
  const lamps = (x0: number, z0: number, x1: number, z1: number, w: number, every: number) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, k = pick(K.lamp), m = Math.min(...room(k)); for (let t = every * .5, e = chance(.5) ? 1 : -1; t < L; t += every, e = -e) { const q = e * (w + m + .3), x = x0 + ux * t + uz * q, z = z0 + uz * t - ux * q; fit(k, x, z, face(x, z, x0 + ux * t, z0 + uz * t), .1); } };

  if (layout === 'village' || layout === 'street') {
    const town = layout === 'street', w = town ? 2.6 : 1.3, P = town ? 0 : 4.6 + size * .9, homes = [3, 6, 11][size], len = town ? [17, 25, 33][size] : [13, 15, 22][size];
    // the biggest building looks down the main road
    const hr = room(K.hero), hz = town ? -len / 2 - hr[1] - 1.2 : -P - hr[1] - .6; put(K.hero, 0, hz, 0, K.hero === 'townhall' ? { c: pick(K.roofs!) } : {});
    const arms: [number, number, number, number][] = [];
    if (town) arms.push([0, -len / 2, 0, len / 2]);
    else {
      road(0, 0, 0, 0, P); const bend = jit(2.5); arms.push([0, P, bend, P + len]); const side = chance(.5) ? 1 : -1;
      if (size > 0) arms.push([side * P, 0, side * (P + len * .8), jit(3)]); if (size > 1 || (size && chance(.35))) arms.push([-side * P, 0, -side * (P + len * .8), jit(3)]);
      road(0, hz + hr[1], 0, -P + 1, w);
    }
    for (const a of arms) road(...a, w);
    if (K.gate && !town) { const [, , x, z] = arms[0]; put(K.gate, x, z + .6, 0); }
    // plots down both sides of every road, taken in a random order
    const plots = arms.flatMap(([x0, z0, x1, z1]) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, out: { x: number; z: number; nx: number; nz: number }[] = []; for (const e of [-1, 1]) for (let t = town ? 3.4 : 2; t < L - (town ? 2 : 0); t += .7) out.push({ x: x0 + ux * t, z: z0 + uz * t, nx: uz * e, nz: -ux * e }); return out; }); if (town) { const half = plots.length / 2; plots.splice(0, plots.length, ...plots.slice(0, half).flatMap((p, i) => [p, plots[half + i]])); } // a street fills up from one end, both sides together
    if (!town) for (const e of [-1, 1]) for (let a = .7; a < 2.5; a += .2) plots.push({ x: Math.sin(a * e) * (P - w), z: Math.cos(a * e) * (P - w), nx: Math.sin(a * e), nz: Math.cos(a * e) }); // and round the square
    const built: PlanObj[] = []; let last = '';
    for (let i = 0; i < 500 && built.length < homes; i++) {
      const p = town ? plots[i] : pick(plots); if (!p) break; if (town && chance(.12)) continue; let k = K.homes[built.length % K.homes.length]; if (k === last && chance(.5)) k = pick(K.homes); if (i > 220) k = K.homes[0]; /* running out of room: the one that takes least */ const [, hd] = room(k), off = w + hd + (town ? .3 : .9 + rnd() * .9), x = p.x + p.nx * off, z = p.z + p.nz * off;
      const o = fit(k, x, z, face(x, z, p.x, p.z) + (town ? 0 : jit(.1)), town ? .7 : 1.6, home(k)); if (!o) continue; last = k; built.push(o); if (!town) paths.push({ x0: x - p.nx * hd * .8, z0: z - p.nz * hd * .8, x1: p.x, z1: p.z, w: .7 });
    }
    if (!town) { put(pick(K.mid), 0, 0); const n = 3 + size * 2, a0 = rnd() * TAU; for (let i = 0; i < n; i++) { const k = pick(chance(.4) ? K.stalls : K.yard), a = a0 + i / n * TAU + jit(.2), R = P + room(k)[1] + .1, x = Math.sin(a) * R, z = Math.cos(a) * R; if (Math.abs(x) > w + .8 || z < 0) fit(k, x, z, face(x, z), .4, {}, true); } }
    else for (const e of [-1, 1]) if (chance(.8)) { const k = pick(K.yard); fit(k, e * (w + room(k)[0] + 1), len / 2 + 1.5, jit(.4), .4); }
    for (const a of arms) lamps(...a, w, 6.5);
    for (const o of built) dress(o, 1 + Math.floor(rnd() * 2.5)); green([7, 13, 22][size], [10, 18, 30][size]);
  } else if (layout === 'fort') {
    // a ring of walls on a four-metre rhythm: the grand gate is exactly two walls wide, so every side closes
    const g = 1.31, m = size + 1, nx = 2 * m + 2, nz = nx + (chance(.5) ? 0 : 1), X = 1.2 + nx * 2, Z = 1.2 + nz * 2, roof = pick(['#4d6fc0', '#c8323c', '#5fa05a', '#8f6bff']);
    put('castlegate', 0, Z, 0, { s: g }); put('drawbridge', 0, Z + (.6 + 2.6) * g, -Math.PI / 2, { s: g });
    for (const x of [-X, X]) for (const z of [-Z, Z]) put('castletower', x, z, 0, { c: roof });
    for (let i = 0; i < nx; i++) { const x = -X + 1.2 + 2 + i * 4; put('castlewall', x, -Z, Math.PI); if (Math.abs(x) > 4) put('castlewall', x, Z); }
    for (let i = 0; i < nz; i++) for (const e of [-1, 1]) put('castlewall', e * X, -Z + 1.2 + 2 + i * 4, e * Math.PI / 2);
    const kz = -Z + 5.4; road(0, Z, 0, kz + 3.5, 1.7); road(0, Z, 0, Z + 7, 1.7); if (size) road(-X + 4, 1, X - 4, 1, 1.2); put('keep', 0, kz, 0, { c: roof });
    for (const e of [-1, 1]) { fit('heraldry', e * 2.6, kz + 4.8, 0, .1, { c: roof }); fit('brazier', e * 2.5, Z - 3.2, 0, .1); if (chance(.6)) fit('knightstand', e * 3.6, kz + 4.6, 0, .1, { c: roof }); }
    const sides = [...Array([10, 20, 30][size])].map(() => chance(.5) ? 1 : -1); // along the inside of the walls, looking in
    sides.forEach((e, i) => { const k = i < size * 2 + 1 ? 'house' : pick(['weaponrack', 'tent', 'stall', 'feast', 'cart', 'barrel', 'hay', 'crate', 'well', 'catapult', 'knightstand']), d = room(k)[1], x = e * (X - 1.2 - d - rnd() * .5), z = -Z + 3.5 + rnd() * (2 * Z - 7); fit(k, x, z, -e * Math.PI / 2, .5, k === 'house' ? { c: roof } : {}); });
    if (size) { fit(pick(['well', 'statue', 'dragon']), (chance(.5) ? 1 : -1) * 4.2, Z * .45, 0, .5); for (let i = 0; i < size * 5; i++) fit(pick(['barrel', 'hay', 'crate', 'weaponrack', 'feast', 'tent']), jit(X - 3), jit(Z - 4), Math.floor(rnd() * 4) * Math.PI / 2, .5); }
    green([5, 8, 12][size], [8, 14, 22][size], 4);
  } else if (layout === 'camp' || layout === 'mine') {
    const mine = layout === 'mine', n = [3, 5, 8][size], R = 4 + size * 1.5; road(0, 0, 0, 0, 2.6 + size * .6); road(0, 0, jit(1.5), R + 4, 1);
    if (mine) { put('mine', 0, -R - 3.2); road(0, -R, 0, 0, 1.1); fit('minecart', .2, -R + 1.4, Math.PI / 2, 0, {}, true); }
    else { const k = K.tents[0], t = put(k, 0, -R - room(k)[1] * .5); dress(t, 1); }
    put(K.fire, 0, 0);
    for (let i = 1; i < n; i++) { const a = Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (4.2 / n) + jit(.12), k = mine ? 'tent' : pick(K.tents), q = R + room(k)[1] * .5 + rnd() * .8, x = Math.sin(a) * q, z = Math.cos(a) * q, o = fit(k, x, z, face(x, z), .6); if (o) dress(o, chance(.6) ? 1 : 0); }
    for (let i = 0, a0 = rnd() * TAU; i < 4; i++) { const a = a0 + i * TAU / 4 + jit(.2), x = Math.sin(a) * 2.3, z = Math.cos(a) * 2.3; if (chance(.8)) fit(pick(K.seat.filter(k => k !== 'tatami')), x, z, face(x, z), .2, {}, true); }
    const extra = mine ? ['minecart', 'crate', 'barrel', 'cart', 'torch', 'rock'] : theme === 'castle' ? ['catapult', 'weaponrack', 'heraldry', 'knightstand', 'heraldry'] : theme === 'samurai' ? ['nobori', 'armour', 'swordrack', 'nobori', 'taiko'] : [...K.yard, ...K.near];
    for (let i = 0; i < 3 + size * 3; i++) { const a = rnd() * TAU, q = R * (.8 + rnd() * .8), x = Math.sin(a) * q, z = Math.cos(a) * q; fit(pick(extra), x, z, face(x, z), .4); }
    green([5, 8, 12][size], [6, 10, 16][size]);
  } else if (layout === 'market') {
    const n = [6, 10, 15][size], R = 4.2 + size * 1.9; road(0, 0, 0, 0, R - .3); road(0, 0, 0, R + 5, 1.4); if (size) road(-R - 5, 0, R + 5, 0, 1.3);
    const c = ['#e8705b', '#ffc93c', '#5b8def', '#5fcf52', '#ff8fb8'], a0 = Math.PI; let first = true;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, k = pick(K.stalls), q = R + .9, x = Math.sin(a) * q, z = Math.cos(a) * q; if (first) { put(k, 0, -q, 0, { c: pick(c) }); first = false; } else if ((Math.abs(x) > 2.9 || z < 0) && (!size || Math.abs(z) > 2.4)) fit(k, x, z, face(x, z), .25, { c: pick(c) }, true); } // leaving the ways in clear
    put(pick(K.mid), 0, 0); for (const o of [...objs]) if (K.stalls.includes(o.k)) dress(o, 1 + Math.floor(rnd() * 2)); if (size) for (let i = 0; i < size * 3; i++) { const a = rnd() * TAU, q = R * .55; fit(pick(['f_bench', 'barrel', ...K.near]), Math.sin(a) * q, Math.cos(a) * q, a, .5, {}, true); }
    lamps(0, R + 1, 0, R + 5, 1.4, 3); if (size > 1) for (const e of [-1, 1]) { const k = pick(K.homes), q = R + 5.5; fit(k, e * q * .8, -q * .8, face(e * q, -q), .8, home(k)); } green([5, 9, 14][size], [8, 14, 22][size]);
  } else if (layout === 'farm') {
    const ranch = theme === 'cowboy', plots = [1, 2, 3][size], pw = 7, pd = 6; const h = put(K.barn, 0, -6, 0, home(K.barn)); road(0, -6 + room(K.barn)[1], 0, 8, 1); dress(h, 3);
    fit(ranch ? 'windpump' : 'well', room(K.barn)[0] + 3, -5.5, 0, .4); if (ranch || size) fit(ranch ? 'watertower' : 'cart', -room(K.barn)[0] - 3, -6, 0, .4);
    for (let p = 0; p < plots; p++) { // a fenced field with a way in from the path
      const e = p % 2 ? -1 : 1, x = e * (1.8 + pw / 2), z = 1.5 + Math.floor(p / 2) * (pd + 1.5); roads.push({ x: x - e * pw / 2, z, r: 0, hw: 1, hd: 1.4 });
      for (const s of [-1, 1]) for (const u of [-1, 1]) put('netfence', x + u * pw / 4, z + s * pd / 2, 0, { s: r2(pw / 6) }); for (const s of [-1, 1]) put('netfence', x + e * pw / 2, z + s * pd / 4, Math.PI / 2, { s: 1 });
      if (ranch) { fit('trough', x + jit(1), z - 1.6, 0, .3); for (let i = 0; i < 4; i++) fit('hay', x + jit(2.6), z + jit(2.2), rnd() * TAU, .3); }
      else { for (let i = 0; i < 4; i++) for (let q = 0; q < 3; q++) if (chance(.9)) put(pick(K.crops), x + e * .25 + (i - 1.5) * 1.65, z + (q - 1) * 1.6, jit(.06)); paths.push({ x0: x - pw / 2 + 1, z0: z, x1: x + pw / 2 - 1, z1: z, w: pd / 2 - .7, field: true }); fit('scarecrow', x + e * .25, z + .8, -e * .6, -.4); }
    }
    for (let i = 0; i < 3 + size; i++) fit(pick(['hay', 'barrel', 'cart', 'crate']), jit(8), -8 + jit(5), rnd() * TAU, .4); green([5, 8, 11][size], [6, 10, 15][size]);
  } else { // a walled garden to sit in
    const nx = [3, 4, 5][size], X = nx * 1.27, Z = X * .85; put('torii', 0, Z + .3); road(0, Z + 3, 0, -Z + 3, .9); const wall = Math.round(Z * 2 / 2.54);
    for (let i = 0; i < nx; i++) put('shoji', (i - (nx - 1) / 2) * 2.54, -Z); for (let i = 0; i < wall; i++) for (const e of [-1, 1]) put('shoji', e * X, -Z + 1.27 + i * 2.54, -e * Math.PI / 2);
    fit('teatable', 0, -Z + 2, 0, .2, {}, true); const e = chance(.5) ? 1 : -1; fit('zen', e * (X * .55), -Z * .1, Math.PI / 2, .2); fit('cherry', -e * X * .55, -Z * .35, rnd() * TAU, .2); if (size) { fit('parasol', -e * X * .6, Z * .45, 0, .3); fit('luckycat', e * X * .65, Z * .7, -e * .6, .3); }
    for (const q of [-1, 1]) fit('toro', q * 1.9, Z - .9, 0, .1); for (let i = 0; i < 2 + size * 2; i++) fit(pick(['bonsai', 'bonsai', 'redlamp', 'swordrack', 'flowers', 'pebbles']), jit(X - 1), jit(Z - 1), jit(.5), .3); green([5, 8, 11][size], [6, 9, 14][size]);
  }
  const { w, d } = bounds(); return { objs, paths, path: K.path, hw: Math.ceil(w), hd: Math.ceil(d) };
}
/** The way a turned build's own spot lies on the map. */
export const onMap = (x: number, z: number, at: { x: number; z: number; r: number }) => { const c = Math.cos(at.r), s = Math.sin(at.r); return { x: at.x + x * c + z * s, z: at.z - x * s + z * c }; };
