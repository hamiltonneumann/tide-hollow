// Lays out one floor of The Shifting Dungeon (core/delve.ts) from its id: rooms on a 5 by 5 grid, carved out of high rock and joined by
// passes. Plain numbers and a seed, no scene, so every player gets the same floor and the tests can walk through hundreds of them.
// What happens in it while you're there is delving.ts.
import { BEASTS, type BeastKind } from '../core/beasts';
import { DEEPEST, DELVE, delveId, readDelve } from '../core/delve';
import { hash, mulberry } from '../core/util';
import { noise, packHeights, packKinds, packWater, tidyDoc, type AreaDoc, type EnemyKind } from './doc';

const N = 192, HALF = N / 2, W = N + 1, TAU = Math.PI * 2;
/** From the middle of one room to the next, half the width of a pass, and how far above its floor the rock stands. */
const CELL = 36, PASS = 3.4, WALL = 18.5;
const SAND = 1, GRASS = 2, COBBLE = 4, ROCK = 5, SNOW = 6, MUD = 7;
interface Look { n: string; floor: number; patch: number; /** stands about in the rooms, lies about, and lights them */ big: string[]; small: string[]; lamp: string; c?: string; haze: string }
const LOOKS: Look[] = [
  { n: 'The Old Crypt', floor: COBBLE, patch: ROCK, big: ['pillar', 'broken', 'grave', 'grave'], small: ['bones', 'pebbles'], lamp: 'torch', haze: '#a77bff' },
  { n: 'Glowcap Grotto', floor: MUD, patch: GRASS, big: ['bigshroom', 'bigshroom', 'crystal', 'stump'], small: ['mushroom', 'pebbles'], lamp: 'torch', haze: '#5fd38a' },
  { n: 'The Buried Temple', floor: SAND, patch: COBBLE, big: ['pillar', 'broken', 'statue', 'barrel', 'crate'], small: ['pebbles', 'bones'], lamp: 'torch', haze: '#ff9f43' },
  { n: 'The Frozen Vaults', floor: SNOW, patch: ROCK, big: ['spire', 'crystal', 'rock', 'broken'], small: ['pebbles', 'bones'], lamp: 'torch', c: '#7fdcff', haze: '#7cc0ff' },
];

/* ---------- who waits in the rooms ---------- */
/** from: how hard a room has to be before they turn up (1 is the first room of the first floor). */
const FOES: { k: EnemyKind; n: number; hp: number; from: number; xp: number; coin: number }[] = [
  { k: 'puddlet', n: 3, hp: 35, from: 1, xp: 8, coin: 3 }, { k: 'grubbin', n: 3, hp: 30, from: 1, xp: 8, coin: 4 }, { k: 'bones', n: 2, hp: 45, from: 1, xp: 15, coin: 5 }, { k: 'sword', n: 2, hp: 45, from: 1, xp: 12, coin: 4 },
  { k: 'capling', n: 3, hp: 40, from: 2, xp: 10, coin: 3 }, { k: 'dagger', n: 2, hp: 50, from: 3, xp: 15, coin: 5 }, { k: 'dual', n: 2, hp: 60, from: 3, xp: 15, coin: 6 }, { k: 'bow', n: 2, hp: 50, from: 4, xp: 15, coin: 6 },
  { k: 'hexcowl', n: 1, hp: 90, from: 4, xp: 30, coin: 12 }, { k: 'stonewing', n: 1, hp: 150, from: 5, xp: 45, coin: 18 }, { k: 'katana', n: 1, hp: 130, from: 5, xp: 35, coin: 15 }, { k: 'greatsword', n: 1, hp: 150, from: 7, xp: 45, coin: 18 }, { k: 'grumbolt', n: 1, hp: 350, from: 8, xp: 110, coin: 40 },
];
/** From the second floor on, one of these guards the room before the boss. */
const GUARDS: BeastKind[] = ['dustail', 'clatter', 'duchess', 'klonk'];
const LORDS: BeastKind[] = ['silkmaw', 'knotroot', 'lantern', 'inkbeard', 'marktwo'];
/** Every fifth floor belongs to The Hollow. The others take turns, so you don't meet the same one twice running. */
export const lordOf = (seed: string, floor: number): BeastKind => floor % 5 ? LORDS[(hash(seed + 'lord') + floor) % LORDS.length] : 'hollow';
/** What a chest can hold besides coins, and never food (hamilton 2027-01-02: you live off what you bring): everyday things, and what only the boss's own has. */
const PRIZES = ['arrows', 'arrows', 'dagger', 'sword', 'bow', 't:coin', 't:crystal', 't:goblet'], BEST = ['t:ruby', 't:nugget', 't:jade', 't:pearl', 't:runefire', 't:runeice', 't:runewind', 't:runeearth'];

/* ---------- the rooms ---------- */
export type RoomKind = 'start' | 'fight' | 'guard' | 'boss' | 'vault' | 'treasure' | 'rest';
export interface Room { kind: RoomKind; x: number; z: number; /** how far its floor reaches */ r: number; square: boolean; y: number; /** the rooms it's joined to, by number */ to: number[] }
/** A gate that stays shut until every enemy in a room is beaten. */
export interface Seal { gate: string; x: number; z: number; boss: boolean }
export interface Floor { doc: AreaDoc; rooms: Room[]; seals: Seal[] }

/** The way through: rooms in a row that never cross, then one or two off to the side of it. Cells are numbered 0 to 24. */
function route(rnd: () => number, long: number): { way: number[]; side: [cell: number, from: number][] } {
  const next = (c: number): number[] => { const i = c % 5, j = (c - i) / 5; return [i > 0 ? c - 1 : -1, i < 4 ? c + 1 : -1, j > 0 ? c - 5 : -1, j < 4 ? c + 5 : -1].filter(q => q >= 0); };
  for (;;) {
    const way = [Math.floor(rnd() * 25)];
    while (way.length < long) { const open = next(way[way.length - 1]).filter(c => !way.includes(c)); if (!open.length) break; way.push(open[Math.floor(rnd() * open.length)]); }
    if (way.length < long) continue;
    const used = new Set(way), side: [number, number][] = [];
    for (let t = 0; t < 30 && side.length < 3; t++) { const from = 1 + Math.floor(rnd() * (long - 3)), open = next(way[from]).filter(c => !used.has(c)); if (!open.length || side.some(s => s[1] === from)) continue; const c = open[Math.floor(rnd() * open.length)]; used.add(c); side.push([c, from]); }
    if (side.length >= 2) return { way, side };
  }
}

export function delveFloor(id: string): Floor {
  const { seed, crew, floor } = readDelve(id) || { seed: 'aaaaaa', crew: 1, floor: 1 }, rnd = mulberry(hash(seed + ':' + floor)), pick = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
  const look = LOOKS[(hash(seed + 'look') + floor) % LOOKS.length], lord = lordOf(seed, floor), long = 7 + Math.min(2, Math.floor((floor - 1) / 2)), { way, side } = route(rnd, long);
  const at = (c: number) => ({ x: (c % 5 - 2) * CELL, z: (Math.floor(c / 5) - 2) * CELL });
  // each room lies lower than the one before it
  const rooms: Room[] = way.map((c, i) => {
    const kind: RoomKind = i === 0 ? 'start' : i === long - 1 ? 'vault' : i === long - 2 ? 'boss' : i === long - 3 && floor > 1 ? 'guard' : 'fight';
    return { kind, ...at(c), r: kind === 'boss' ? 15.5 : kind === 'guard' ? 13 : kind === 'start' || kind === 'vault' ? 8.5 : 10.5 + rnd() * 2, square: kind !== 'boss' && rnd() < .5, y: 10 - i * 1.15, to: [i - 1, i + 1].filter(q => q >= 0 && q < long) };
  });
  side.forEach(([c, from], n) => { rooms[from].to.push(rooms.length); rooms.push({ kind: n === 1 ? 'rest' : 'treasure', ...at(c), r: 7, square: rnd() < .5, y: rooms[from].y, to: [from] }); });

  /* the land */
  const passes = rooms.flatMap((a, i) => a.to.filter(j => j > i).map(j => ({ a, b: rooms[j], ux: Math.sign(rooms[j].x - a.x), uz: Math.sign(rooms[j].z - a.z) })));
  const inRoom = (q: Room, x: number, z: number): number => { const u = Math.abs(x - q.x), v = Math.abs(z - q.z); return (q.square ? Math.hypot(Math.max(0, u - q.r + 3), Math.max(0, v - q.r + 3)) + Math.min(0, Math.max(u, v) - q.r + 3) - 3 : Math.hypot(u, v) - q.r) + (noise(x * .22 + q.x, z * .22) - .5) * (q.kind === 'boss' ? .6 : 1.6); };
  /** How far a spot is from open ground (below 0 inside), and the height of the floor there. */
  const ground = (x: number, z: number): [number, number, boolean] => {
    let d = 99, y = 0, pass = false;
    for (const q of rooms) { const e = inRoom(q, x, z); if (e < d) { d = e; y = q.y; pass = false; } }
    for (const p of passes) {
      const t = (x - p.a.x) * p.ux + (z - p.a.z) * p.uz, off = Math.abs((x - p.a.x) * p.uz) + Math.abs((z - p.a.z) * p.ux), e = Math.hypot(Math.max(0, off - PASS), Math.max(0, -t, t - CELL)) + Math.min(0, off - PASS);
      if (e < d) { const k = Math.max(0, Math.min(1, (t - p.a.r - 1) / (CELL - p.a.r - p.b.r - 2))); d = e; y = p.a.y + (p.b.y - p.a.y) * k; pass = true; }
    }
    return [d, y, pass];
  };
  const h = new Float32Array(W * W), g = new Uint8Array(N * N);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = i - HALF, z = j - HALF, [d, y] = ground(x, z); h[j * W + i] = d <= 0 ? y : y + (Math.min(29.5, y + WALL + noise(x * .12, z * .12) * 3) - y) * Math.min(1, d / 3.4); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i, c = [h[a], h[a + 1], h[a + W], h[a + W + 1]], x = i - HALF + .5, z = j - HALF + .5; g[j * N + i] = Math.max(...c) - Math.min(...c) > 1.05 || c[0] > 15 ? ROCK : noise(x * .16 + 40, z * .16) > .66 ? look.patch : look.floor; }

  /* what's in it */
  let count = 0; const nid = () => seed + two36(floor) + (count++).toString(36).padStart(3, '0');
  const objs: object[] = [], foes: object[] = [], doors: object[] = [], chests: object[] = [], zones: object[] = [], seals: Seal[] = [], full: { x: number; z: number; r: number }[] = [];
  /** Is there room here, off the way through? */
  const open = (q: Room, x: number, z: number, r: number): boolean => inRoom(q, x, z) < -r - .3 && !full.some(f => Math.hypot(f.x - x, f.z - z) < f.r + r)
    && !q.to.some(n => { const o = rooms[n], ux = Math.sign(o.x - q.x), uz = Math.sign(o.z - q.z), t = (x - q.x) * ux + (z - q.z) * uz; return t > 0 && Math.abs((x - q.x) * uz) + Math.abs((z - q.z) * ux) < 2.2 + r; });
  const put = (k: string, x: number, z: number, r: number, o: object = {}) => { objs.push({ i: nid(), k, x, z, r: rnd() * TAU, ...o }); full.push({ x, z, r }); };
  const keep = (x: number, z: number, r: number) => full.push({ x, z, r });
  /** A spot somewhere in the room with this much space round it. */
  const spot = (q: Room, r: number): { x: number; z: number } | null => { for (let t = 0; t < 60; t++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * q.r, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (open(q, x, z, r)) return { x, z }; } return null; };
  const foe = (k: EnemyKind, n: number, x: number, z: number, o: object) => foes.push({ i: nid(), k, n, x, z, rad: n > 1 ? 1.8 : 0, rs: 0, see: 11, walk: 2, race: 'human', ...o });
  /** The far side of a room from the one it's joined to: which way, and where. */
  const back = (q: Room) => { const o = rooms[q.to[0]], ux = Math.sign(q.x - o.x), uz = Math.sign(q.z - o.z); return { ux, uz, r: Math.atan2(-ux, -uz) }; };
  const chest = (q: Room, along: number, across: number, coins: number, item: string) => { const b = back(q), x = q.x + b.ux * along + b.uz * across, z = q.z + b.uz * along + b.ux * across; chests.push({ i: nid(), x, z, r: b.r, coins, item }); keep(x, z, 1.3); };
  /** One lot of enemies for a room this hard. */
  const lot = (q: Room, hard: number, step: number) => { const f = pick(FOES.filter(f => f.from <= hard)), p = spot(q, 2.4) || q, n = f.n + (f.n > 1 ? Math.floor(crew / 2) : 0); foe(f.k, n, p.x, p.z, { hp: f.hp * (1 + .05 * step) * (1 + .2 * (crew - 1)), dmg: .85 + .05 * step, xp: f.xp, coin: f.coin, name: '' }); keep(p.x, p.z, 1.6); };

  rooms.forEach((q, i) => {
    const step = Math.min(i, long), hard = i + (floor - 1) * 3;
    if (q.kind === 'start') {
      const b = back(q); doors.push({ i: nid(), x: q.x + b.ux * 5.6, z: q.z + b.uz * 5.6, r: b.r, to: 'home', name: 'Back to your island', look: 'arch', col: '#dfe6ff' }); keep(q.x + b.ux * 5.6, q.z + b.uz * 5.6, 2.2); keep(q.x, q.z, 1.6);
    }
    if (q.kind === 'boss') {
      const big = BEASTS[lord], part = Math.min(1, .5 + .13 * floor); foe(lord, 1, q.x, q.z, { hp: big.start.hp * part * (1 + .55 * (crew - 1)), dmg: Math.min(1, .65 + .1 * floor), xp: big.start.xp * part, coin: big.start.coin * part, see: 14, walk: 0, name: '' });
      zones.push({ i: nid(), x: q.x, z: q.z, rad: 13, k: 'title', text: big.n }); keep(q.x, q.z, q.r - 2); // nothing in the way of the fight
    }
    if (q.kind === 'guard') { const k = pick(GUARDS), s = BEASTS[k].start; foe(k, 1, q.x, q.z, { hp: s.hp * .8 * (1 + .45 * (crew - 1)), dmg: .9, xp: s.xp, coin: s.coin, name: '' }); keep(q.x, q.z, q.r - 2); }
    if (q.kind === 'fight') for (let n = 0; n < 1 + +(hard >= 3) + +(hard >= 8) + +(crew >= 3); n++) lot(q, hard, step);
    if (q.kind === 'vault') {
      const b = back(q); chest(q, 1, -5.2, 40 + 20 * floor, pick(BEST)); chest(q, 1, 5.2, 30 + 15 * floor, pick(PRIZES));
      const door = (across: number, to: string, name: string, lookAs: string, col: string) => { const x = q.x + b.ux * 5.6 + b.uz * across, z = q.z + b.uz * 5.6 + b.ux * across; doors.push({ i: nid(), x, z, r: b.r, to, name, look: lookAs, col }); keep(x, z, 1.9); };
      if (floor < DEEPEST) door(-3, delveId(seed, crew, floor + 1), `Down to floor ${floor + 1}`, 'cave', look.haze); door(3, 'home', 'Back to your island', 'arch', '#dfe6ff');
    }
    if (q.kind === 'treasure') { chest(q, 3.4, 0, 12 + 6 * floor, pick(PRIZES)); if (hard > 2) lot(q, Math.max(1, hard - long), step); }
    if (q.kind === 'rest') { put('campfire', q.x, q.z, 1.6); chest(q, 4, 0, 5, 't:coin'); for (const e of [-1, 1]) { const b = back(q); put('log', q.x + b.uz * 2.6 * e, q.z + b.ux * 2.6 * e, 1.3, { r: b.r + Math.PI / 2 }); } }
    // lights round the walls, then whatever the place is full of
    for (let n = 0, all = q.r > 12 ? 8 : 6; n < all; n++) { const a = (n + .5) / all * TAU, c = Math.cos(a), s = Math.sin(a); for (let d = q.r * 1.3; d > 3; d -= .3) if (inRoom(q, q.x + c * d, q.z + s * d) < -.9) { const x = q.x + c * d, z = q.z + s * d; if (!q.to.some(m => { const o = rooms[m], ux = Math.sign(o.x - q.x), uz = Math.sign(o.z - q.z); return (x - q.x) * ux + (z - q.z) * uz > 0 && Math.abs((x - q.x) * uz) + Math.abs((z - q.z) * ux) < PASS; }) && !chests.some((f: any) => Math.hypot(f.x - x, f.z - z) < 1.4) && !doors.some((f: any) => Math.hypot(f.x - x, f.z - z) < 2)) put(look.lamp, x, z, .4, { r: 0 }); break; } }
    if (q.kind === 'fight') for (let n = 0; n < 7; n++) { const p = spot(q, 1.1); if (p) put(pick(look.big), p.x, p.z, 1.1, { s: .9 + rnd() * .3, ...(look.c ? { c: look.c } : {}) }); }
    for (let n = 0; n < 5; n++) { const p = spot(q, .6); if (p) put(pick(look.small), p.x, p.z, .6); }
    // the way on is shut until the room is quiet. Halfway along the pass, with rocks on the cliffs beside it
    if (i < long - 1 && ['fight', 'guard', 'boss'].includes(q.kind)) {
      const o = rooms[i + 1], ux = Math.sign(o.x - q.x), uz = Math.sign(o.z - q.z), d = (q.r + CELL - o.r) / 2, x = q.x + ux * d, z = q.z + uz * d, r = Math.atan2(-ux, -uz), gate = nid();
      objs.push({ i: gate, k: 'gate', x, z, r, s: 2.05, l: { k: 'foes', n: 1 } }); seals.push({ gate, x: q.x, z: q.z, boss: q.kind === 'boss' });
    }
  });
  const s = rooms[0], n = rooms[1];
  const doc = tidyDoc({ n: N, name: DELVE.name, blurb: `Floor ${floor}: ${look.n}`, listed: false, sea: false, rocky: false, peaks: true, time: 1230, sky: 'sunny', lv: Math.min(20, (floor - 1) * 3), h: packHeights(h), g: packKinds(g), w: packWater(new Float32Array(N * N).fill(-99)), start: { x: s.x, z: s.z, r: Math.atan2(n.x - s.x, n.z - s.z) }, objs, foes, doors, chests, zones });
  return { doc, rooms, seals };
}
const two36 = (n: number) => n.toString(36).padStart(2, '0');
let last: { id: string; f: Floor } | null = null;
/** The floor you're on, laid out once. */
export const floorOf = (id: string): Floor => (last?.id === id ? last : last = { id, f: delveFloor(id) }).f;
