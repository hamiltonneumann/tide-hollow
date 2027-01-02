// Everything you can put in your house (hamilton 2026-12-28): what each thing is, what opens it up, and how a furnished room is saved.
// Things are free once they're open, and stay open for good, on every island. Plain data and rules, shared with the tests.
import { BOSSES } from './unlocks';
import { RACES } from './races';

/** What opens a thing up, which is also the page of the menu it's on. */
export type By = 'lv' | 'boss' | 'world' | 'friends' | 'pets' | 'finds' | 'fish' | 'chests' | 'race' | 'races';
export interface Need { by: By; /** how many it takes */ n?: number; /** or which one: a world boss, a world or a race */ k?: string }
/** Where a thing goes: on the floor, flat under everything (rugs), on a wall, hanging from the ceiling, or small enough to stand on a table. */
export type On = 'floor' | 'flat' | 'wall' | 'ceil' | 'small';
export interface Ware {
  k: string; n: string; /** the model: a piece of furniture, or 'p:' and a thing from the world maker */ m: string; on: On; need?: Need;
  /** size, height on the wall, and how high small things stand on it */ s?: number; y?: number; top?: number;
  /** the option that takes your colour, and the colour it starts in */ dye?: string; c?: string; /** anything else the model is made with */ o?: Record<string, unknown>;
  /** there's always exactly one of it */ one?: true;
}
const lv = (n: number): Need => ({ by: 'lv', n }), of = (by: By, n: number): Need => ({ by, n }), boss = (k: string): Need => ({ by: 'boss', k }), world = (k: string): Need => ({ by: 'world', k });

/** The worlds that have things of their own. The key is the world's id. */
export const WORLDS: { k: string; n: string }[] = [{ k: 's2', n: 'Samurai World' }, { k: 'c2', n: 'Castle Kingdom' }, { k: 'w2', n: 'Wild West' }, { k: 'p2', n: 'Pirate Bay' }, { k: 'f2', n: 'Fisherman\'s Coast' }];

export const WARES: Ware[] = [
  { k: 'bed', n: 'Bed', m: 'bed', on: 'floor', dye: 'quilt', one: true },
  { k: 'chest', n: 'Chest', m: 'chest', on: 'floor', s: 1.15, one: true },
  // your level
  { k: 'rug', n: 'Rug', m: 'rugRect', on: 'flat', need: lv(2), dye: 'c1', c: '#f4a04f', o: { w: 2.6, d: 1.7 } },
  { k: 'nightstand', n: 'Nightstand', m: 'nightstand', on: 'floor', need: lv(2), top: .65 },
  { k: 'lamp', n: 'Table lamp', m: 'tableLamp', on: 'small', need: lv(3) },
  { k: 'plant', n: 'Potted plant', m: 'plant', on: 'floor', need: lv(3), s: .8, dye: 'pot', c: '#e8705b' },
  { k: 'sidetable', n: 'Side table', m: 'sideTable', on: 'floor', need: lv(4), top: .65 },
  { k: 'teacup', n: 'Teacup', m: 'teacup', on: 'small', need: lv(4), dye: 'color', c: '#ffd0dd' },
  { k: 'armchair', n: 'Armchair', m: 'armchair', on: 'floor', need: lv(5), dye: 'color', c: '#e8705b' },
  { k: 'window', n: 'Window', m: 'window', on: 'wall', need: lv(6), y: 2.1, s: .85 },
  { k: 'bookshelf', n: 'Bookshelf', m: 'bookshelf', on: 'floor', need: lv(7) },
  { k: 'floorlamp', n: 'Floor lamp', m: 'floorLamp', on: 'floor', need: lv(8) },
  { k: 'dresser', n: 'Dresser', m: 'dresser', on: 'floor', need: lv(10), top: 1.17 },
  { k: 'roundrug', n: 'Round rug', m: 'roundRug', on: 'flat', need: lv(12), dye: 'c1', c: '#7cc7c0', o: { r: 1.7 } },
  { k: 'pendant', n: 'Hanging lamp', m: 'pendantLamp', on: 'ceil', need: lv(15) },
  { k: 'clock', n: 'Tall clock', m: 'tallClock', on: 'floor', need: lv(20) },
  // world bosses beaten
  { k: 'armour', n: 'Takeda\'s armour', m: 'p:armour', on: 'floor', need: boss('takeda') },
  { k: 'wheel', n: 'Blackfin\'s wheel', m: 'p:shipwheel', on: 'floor', need: boss('blackfin') },
  { k: 'throne', n: 'Black King\'s throne', m: 'p:throne', on: 'floor', need: boss('king'), dye: 'c', c: '#c8323c' },
  { k: 'skull', n: 'El Diablo\'s skull', m: 'p:skull', on: 'floor', need: boss('diablo') },
  { k: 'poles', n: 'Saltbeard\'s poles', m: 'p:polerack', on: 'floor', need: boss('saltbeard') },
  { k: 'shroom', n: 'Silkmaw\'s mushroom', m: 'p:bigshroom', on: 'floor', need: boss('silkmaw'), s: .7 },
  { k: 'ghostlamp', n: 'The Hollow\'s lantern', m: 'p:lantern', on: 'floor', need: boss('hollow'), s: .8 },
  { k: 'dragondrum', n: 'Lantern Dragon\'s drum', m: 'p:taiko', on: 'floor', need: boss('lantern'), s: .8 },
  { k: 'inkanchor', n: 'Inkbeard\'s anchor', m: 'p:anchor', on: 'floor', need: boss('inkbeard'), s: .8 },
  { k: 'knotshrooms', n: 'Knotroot\'s mushrooms', m: 'p:mushroom', on: 'floor', need: boss('knotroot') },
  { k: 'robotanvil', n: 'Queen Mark Two\'s anvil', m: 'p:anvil', on: 'floor', need: boss('marktwo') },
  // worlds visited
  { k: 'screen', n: 'Paper screen', m: 'p:shoji', on: 'floor', need: world('s2'), s: .8 },
  { k: 'tatami', n: 'Tatami mats', m: 'p:tatami', on: 'flat', need: world('s2') },
  { k: 'bonsai', n: 'Bonsai', m: 'p:bonsai', on: 'floor', need: world('s2') },
  { k: 'banner', n: 'Castle banner', m: 'banner', on: 'wall', need: world('c2'), y: 2, s: .8, dye: 'color', c: '#c8323c' },
  { k: 'candles', n: 'Candle stand', m: 'p:candles', on: 'floor', need: world('c2') },
  { k: 'knight', n: 'Knight\'s armour', m: 'p:knightstand', on: 'floor', need: world('c2'), dye: 'c', c: '#2f6fd0' },
  { k: 'rocker', n: 'Rocking chair', m: 'p:rocker', on: 'floor', need: world('w2'), dye: 'c', c: '#a8703f' },
  { k: 'cactus', n: 'Little cactus', m: 'p:roundcactus', on: 'floor', need: world('w2'), s: .7 },
  { k: 'hammock', n: 'Hammock', m: 'p:hammock', on: 'floor', need: world('p2'), dye: 'c', c: '#4fb0b8' },
  { k: 'shiplamp', n: 'Ship lantern', m: 'p:shiplamp', on: 'floor', need: world('p2') },
  { k: 'parrot', n: 'Parrot perch', m: 'p:parrot', on: 'floor', need: world('p2'), dye: 'c', c: '#e8433f' },
  { k: 'fishcrate', n: 'Crate of fish', m: 'p:fishcrate', on: 'floor', need: world('f2') },
  { k: 'tacklebox', n: 'Tackle box', m: 'p:tacklebox', on: 'floor', need: world('f2'), dye: 'c', c: '#3fa06a' },
  // villagers brought home
  { k: 'bench', n: 'Bench', m: 'bench', on: 'floor', need: of('friends', 1), dye: 'color', c: '#c98d5a' },
  { k: 'teatable', n: 'Tea table', m: 'p:teatable', on: 'floor', need: of('friends', 3), top: .48 },
  { k: 'luckycat', n: 'Lucky cat', m: 'p:luckycat', on: 'floor', need: of('friends', 5) },
  { k: 'feast', n: 'Feast table', m: 'p:feast', on: 'floor', need: of('friends', 10), s: .85, dye: 'c', c: '#c8323c' },
  { k: 'statue', n: 'Hero statue', m: 'p:statue', on: 'floor', need: of('friends', 15), s: .8 },
  // animals befriended
  { k: 'petbed', n: 'Pet bed', m: 'petBed', on: 'floor', need: of('pets', 1), dye: 'color', c: '#e8705b' },
  { k: 'hay', n: 'Hay bed', m: 'p:hay', on: 'floor', need: of('pets', 1), s: .8 },
  { k: 'pumpkin', n: 'Pumpkin patch', m: 'p:pumpkin', on: 'floor', need: of('pets', 2) },
  { k: 'stump', n: 'Climbing stump', m: 'p:stump', on: 'floor', need: of('pets', 4), top: .5 },
  // treasures, fish and chests
  { k: 'flowers', n: 'Wild flowers', m: 'p:flowers', on: 'floor', need: of('finds', 5), dye: 'c', c: '#ff7ac6' },
  { k: 'crystal', n: 'Crystals', m: 'p:crystal', on: 'floor', need: of('finds', 25), s: .7, dye: 'c', c: '#8f6bff' },
  { k: 'treasure', n: 'Treasure pile', m: 'p:treasure', on: 'floor', need: of('finds', 100) },
  { k: 'fishpic', n: 'Fish painting', m: 'fishPainting', on: 'wall', need: of('fish', 5), y: 2.05 },
  { k: 'crabpot', n: 'Crab pots', m: 'p:crabpot', on: 'floor', need: of('fish', 25), s: .8 },
  { k: 'barrel', n: 'Barrel', m: 'p:barrel', on: 'floor', need: of('chests', 3) },
  // races won
  { k: 'modelboat', n: 'Model sailboat', m: 'p:sailboat', on: 'small', need: { by: 'race', k: 'lagoon' }, s: .19, dye: 'c', c: '#4d9bff' },
  { k: 'redlamp', n: 'Red lantern', m: 'p:redlamp', on: 'floor', need: { by: 'race', k: 'sakura' }, s: .8 },
  { k: 'trophy', n: 'Golden cup', m: 'p:trophy', on: 'small', need: of('races', 5), s: .7 },
  { k: 'podium', n: 'Winners\' podium', m: 'p:podium', on: 'floor', need: of('races', 20), dye: 'c', c: '#e8505b' },
  { k: 'loot', n: 'Overflowing chest', m: 'p:piratechest', on: 'floor', need: of('chests', 20) },
];
export const wareOf = (k: string): Ware | undefined => WARES.find(w => w.k === k);

/* ---------- wallpaper and floors ---------- */
export interface Paper { k: string; n: string; need?: Need }
/** How each one is drawn is in world/papers.ts. */
export const WALLS: Paper[] = [
  { k: 'cottage', n: 'Cottage' }, { k: 'stripes', n: 'Sunny stripes', need: lv(3) }, { k: 'sky', n: 'Blue sky', need: lv(9) }, { k: 'stars', n: 'Night sky', need: lv(18) },
  { k: 'shoji', n: 'Rice paper', need: world('s2') }, { k: 'stone', n: 'Castle stone', need: world('c2') }, { k: 'planks', n: 'Saloon planks', need: world('w2') }, { k: 'waves', n: 'Ocean waves', need: world('f2') },
];
export const FLOORS: Paper[] = [
  { k: 'oak', n: 'Oak boards' }, { k: 'pale', n: 'Pale boards', need: lv(4) }, { k: 'checks', n: 'Checkers', need: lv(11) }, { k: 'carpet', n: 'Soft carpet', need: of('friends', 2) },
  { k: 'straw', n: 'Straw mats', need: world('s2') }, { k: 'slabs', n: 'Stone slabs', need: world('c2') }, { k: 'deck', n: 'Ship\'s deck', need: world('p2') },
];
/** The key a paper is remembered by once it's open, so a wall and a chair can't be mixed up. */
export const paperKey = (what: 'wall' | 'floor', k: string): string => what + ':' + k;

/* ---------- is it open? ---------- */
export interface Done { lv: number; boss: readonly string[]; world: readonly string[]; friends: number; pets: number; finds: number; fish: number; chests: number; /** the races you've won, and how many times in all */ race: readonly string[]; races: number; /** everything that has ever been open to you */ had: readonly string[] }
const have = (n: Need, d: Done): number => (n.k ? +(d[n.by] as readonly string[]).includes(n.k) : d[n.by] as number);
export const met = (n: Need | undefined, d: Done): boolean => !n || have(n, d) >= (n.n || 1);
export const isOpen = (k: string, n: Need | undefined, d: Done): boolean => d.had.includes(k) || met(n, d);
const SAYS: Record<By, [string, string]> = {
  lv: ['', ''], boss: ['', ''], world: ['', ''], friends: ['Bring 1 villager home', 'Bring # villagers home'], pets: ['Befriend an animal', 'Befriend # animals'],
  finds: ['Find a treasure', 'Find # treasures'], fish: ['Catch a fish', 'Catch # fish'], chests: ['Open a treasure chest', 'Open # treasure chests'], race: ['', ''], races: ['Win a race', 'Win # races'],
};
/** What a thing asks for, in words, and how far along you are when it's a number. */
export function asks(n: Need, d: Done): { t: string; got: number; of: number } {
  const of = n.n || 1, got = Math.min(of, have(n, d));
  const t = n.by === 'lv' ? `Reach level ${of}` : n.by === 'boss' ? `Beat ${BOSSES.find(b => b.k === n.k)?.n}` : n.by === 'race' ? `Win the ${RACES.find(r => r.id === n.k)?.name}` : n.by === 'world' ? `Visit ${WORLDS.find(w => w.k === n.k)?.n}` : SAYS[n.by][+(of > 1)].replace('#', String(of));
  return { t, got, of };
}
/** What's open now that never was before. */
export function fresh(d: Done): string[] {
  return [...WARES.map(w => [w.k, w.need] as const), ...WALLS.map(p => [paperKey('wall', p.k), p.need] as const), ...FLOORS.map(p => [paperKey('floor', p.k), p.need] as const)]
    .filter(([k, n]) => n && !d.had.includes(k) && met(n, d)).map(([k]) => k);
}

/** What going from one level to another opens for your house, for the level-up screen: the names, or how many when there are more than two. */
export function levelWares(from: number, to: number): { n: string }[] {
  const by = (n?: Need) => n?.by === 'lv' && n.n! > from && n.n! <= to, all = [...WARES.filter(w => by(w.need)).map(w => w.n), ...WALLS.filter(p => by(p.need)).map(p => p.n + ' wallpaper'), ...FLOORS.filter(p => by(p.need)).map(p => p.n + ' floor')];
  return all.length > 2 ? [{ n: `${all.length} new things for your house` }] : all.map(n => ({ n }));
}

/* ---------- a furnished room ---------- */
/** One thing in the room: which, where (from the middle), quarter turns, and a colour if you picked one. */
export interface Put { k: string; x: number; z: number; r: number; c?: string }
export interface Home { put: Put[]; wall?: string; floor?: string }
/** The room is 10 by 10. */
export const HALF = 5, MOST = 40;
export const DYES = ['#e8705b', '#f4a04f', '#ffc93c', '#7bd389', '#3fb3a6', '#5b8def', '#9b6bd6', '#ff8fc7', '#fffaf0', '#6b4f3a'];
/** What every islander's house has in it from the start: a bed and a chest. */
export const starter = (): Home => ({ put: [{ k: 'bed', x: -3.2, z: -3.6, r: 0 }, { k: 'chest', x: -1.2, z: -4.35, r: 0 }] });

/** Which wall a thing on the wall is on: 0 the back, 1 the left, 3 the right (its quarter turns). */
export function onWall(x: number, z: number): { x: number; z: number; r: number } {
  const back = z + HALF, left = x + HALF, right = HALF - x, m = Math.min(back, left, right), at = HALF - .02;
  return m === back ? { x, z: -at, r: 0 } : m === left ? { x: -at, z, r: 1 } : { x: at, z, r: 3 };
}
/** A room as saved, made safe: only things we know, inside the room, one bed and one chest, and not too many. */
export function tidyHome(v: unknown): Home {
  const h = (v && typeof v === 'object' ? v : {}) as Partial<Home>, out: Put[] = [], num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(-HALF, Math.min(HALF, Math.round(n * 100) / 100)) : 0);
  if (!Array.isArray(h.put)) return starter();
  for (const p of h.put) {
    const w = p && wareOf(p.k); if (!w || out.length >= MOST || w.one && out.some(q => q.k === w.k)) continue;
    const at = { x: num(p.x), z: num(p.z), r: ((Math.round(+p.r) || 0) % 4 + 4) % 4 }; out.push({ k: w.k, ...(w.on === 'wall' ? onWall(at.x, at.z) : at), ...(w.dye && typeof p.c === 'string' && DYES.includes(p.c) ? { c: p.c } : {}) });
  }
  for (const p of starter().put) if (!out.some(q => q.k === p.k)) out.unshift(p);
  return { put: out, ...(WALLS.some(p => p.k === h.wall) ? { wall: h.wall } : {}), ...(FLOORS.some(p => p.k === h.floor) ? { floor: h.floor } : {}) };
}

/* ---------- does it fit? ---------- */
/** Half sizes of a thing across (x) and deep (z), before turning. */
export type Size = [number, number];
export const turned = ([w, d]: Size, r: number): Size => (r % 2 ? [d, w] : [w, d]);
/** The spot by the door has to stay clear, so you can always get in and out. */
const DOOR = { x: 1.2, z: 3 };
/** Small steps, for when you've zoomed in to get it just right. */
export const FINE = 20;
/** Moves a thing back inside the room, on a grid of a quarter of a step (per: how many to a step). On the wall it goes to the nearest one. */
export function settle(p: Put, size: Size, per = 4): Put {
  const on = wareOf(p.k)?.on, g = (n: number) => Math.round(n * per) / per, keep = (n: number, half: number) => { const m = Math.max(0, HALF - half); return Math.max(-m, Math.min(m, g(n))); };
  if (on === 'wall') { const q = onWall(p.x, p.z), [w] = size; return { ...p, ...(q.r ? { ...q, z: keep(q.z, w) } : { ...q, x: keep(q.x, w) }) }; }
  const [w, d] = turned(size, p.r); return { ...p, x: keep(p.x, w), z: keep(p.z, d) };
}
/** Why a thing can't stand there, or '' if it can. sizes gives the half sizes of anything. */
export function clash(p: Put, others: readonly Put[], sizes: (k: string) => Size): string {
  const me = wareOf(p.k); if (!me || me.on === 'flat' || me.on === 'ceil') return '';
  const [w, d] = turned(sizes(p.k), p.r); if (me.on !== 'wall' && Math.abs(p.x) - w < DOOR.x && p.z + d > DOOR.z) return 'Keep the doorway clear';
  for (const q of others) {
    const it = wareOf(q.k); if (!it) continue; const both = me.on === 'wall' || it.on === 'wall'; if (both ? me.on !== it.on || p.r !== q.r : it.on === 'flat' || it.on === 'ceil') continue;
    if (me.on === 'small' && it.top || it.on === 'small' && me.top) continue; // it stands on top
    const [a, b] = turned(sizes(q.k), q.r), dx = w + a - Math.abs(p.x - q.x), dz = d + b - Math.abs(p.z - q.z);
    if (both ? (p.r ? dz : dx) > .02 : dx > .02 && dz > .02) return 'Something is already there';
  }
  return '';
}
/** How high a thing sits: on the wall, from the ceiling, on the table under it, or on the floor. Rugs lie a hair above one another. */
export function heightOf(p: Put, others: readonly Put[], sizes: (k: string) => Size): number {
  const w = wareOf(p.k); if (!w) return 0; if (w.on === 'wall') return w.y || 2; if (w.on === 'ceil') return 3.1; if (w.on === 'flat') return .006 * (1 + others.filter(q => wareOf(q.k)?.on === 'flat').length);
  if (w.on === 'small') for (const q of others) { const t = wareOf(q.k); if (!t?.top) continue; const [a, b] = turned(sizes(q.k), q.r); if (Math.abs(p.x - q.x) < a && Math.abs(p.z - q.z) < b) return t.top * (t.s || 1); }
  return 0;
}
/** The nearest free spot for a thing, starting from where you want it. Null when the room is full. */
export function spotFor(p: Put, others: readonly Put[], sizes: (k: string) => Size, per = 4): Put | null {
  const size = sizes(p.k); for (let r = 0; r <= 9; r += .5) for (let i = 0, n = r ? Math.ceil(r * 8) : 1; i < n; i++) {
    const a = i / n * Math.PI * 2, q = settle({ ...p, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, size, per); if (!clash(q, others, sizes)) return q;
  }
  return null;
}
