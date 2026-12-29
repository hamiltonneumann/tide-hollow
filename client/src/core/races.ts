// Races against the people who live in a world: the courses, and the sums behind them. Nothing here draws anything
// (area/race.ts does), so it can all be tested on its own.
import { clamp } from './util';

export type Spot = readonly [number, number];
/** Someone to race: a person who already lives in that world, how quick they are (1 is as fast as you can go), and what they say about it. */
export interface Rival { who: string; pace: number; c: string; brag: string }
/** Something on the course: how far along it is (0 to 1 of a lap), and how far to its right, in metres. */
export type Along = readonly [number, number];
export interface Race {
  id: string; world: string; name: string; kind: 'boat' | 'foot'; laps: number; /** the finish is back at the start */ loop: boolean;
  /** The middle of the course. The start is at the first point. */
  pts: Spot[]; /** how far off it you can go before you have to come back */ wide: number;
  /** Where Speedy Sal waits for you, and how they put it. */ host: { x: number; z: number; r: number; say: string };
  boat?: string; rivals: Rival[]; /** arrows that speed you up */ fast: Along[]; /** barrels to steer round, or fences to jump */ block: Along[];
  /** Coins for first, second and third place. */ coins: [number, number, number];
  /** The first win also gives a weapon that's already Rare, and something for your house (core/homewares.ts). */ prize: { k: string; ware: string };
  /** A treasure from that world, now and then, for winning again. */ luck: string;
}

export const RACES: Race[] = [
  {
    id: 'lagoon', world: 'Pirate Bay', name: 'Blue Lagoon Regatta', kind: 'boat', laps: 3, loop: true, wide: 10, boat: 'sailboat',
    pts: [[-3, 12], [3, 6], [4, -1], [-1.7, -7.6], [-8, -15], [-19.8, -16.5], [-28, -11], [-31.6, -3.5], [-29.2, 3], [-18.5, 8], [-11, 11]],
    host: { x: -2, z: 29, r: 0, say: 'Three laps of the lagoon! Steer round the barrels, and catch the pink arrows for a burst of speed.' },
    rivals: [
      { who: 'Ferryman Skip', pace: .95, c: '#ff5d6c', brag: 'I know every ripple in this lagoon.' },
      { who: 'Mad Molly', pace: .92, c: '#a06bff', brag: 'Out of my way or into the water!' },
      { who: 'Pip', pace: .88, c: '#5fcf52', brag: 'I can barely see over the side. Wheee!' },
    ],
    fast: [[.13, 1.5], [.45, -2], [.72, 1]], block: [[.25, -1.5], [.36, 2], [.58, 0], [.85, -1.5], [.9, 2.5]], coins: [30, 15, 8], prize: { k: 'cutlass', ware: 'modelboat' }, luck: 't:pearl',
  },
  {
    id: 'sakura', world: 'Samurai World', name: 'Sakura Village Dash', kind: 'foot', laps: 1, loop: false, wide: 8,
    pts: [[3, 117], [2.5, 108], [-1, 101], [-1.2, 88], [4, 79.5], [14, 78.3], [22, 78], [25, 70], [30.5, 64], [28.5, 56], [21, 52], [11, 57], [3, 63.5], [-7.5, 62], [-8.5, 70], [-10, 77.5], [-21, 77.5], [-29, 81], [-34, 86], [-28, 91.5], [-15, 92.5], [-6, 86.5], [-1.2, 90], [-1, 101], [2.5, 108], [3, 117]],
    host: { x: 5, z: 120, r: Math.PI, say: 'Once round the village, quick as you can! Jump the fences, and catch the pink arrows for a burst of speed.' },
    rivals: [
      { who: 'Ronin Jiro', pace: .96, c: '#4d9bff', brag: 'My feet are as quick as my blade.' },
      { who: 'Hana', pace: .93, c: '#ff7ac6', brag: 'Rabbits don\'t lose foot races. Ask a tortoise.' },
      { who: 'Kiko', pace: .89, c: '#ffc93c', brag: 'Small steps, but so many of them!' },
    ],
    fast: [[.2, 0], [.5, 0], [.68, 0], [.86, 0]], block: [[.12, 0], [.3, 0], [.43, 0], [.6, 0], [.76, 0]], coins: [30, 15, 8], prize: { k: 'katana', ware: 'redlamp' }, luck: 't:jade',
  },
];
/** How many upgrades the prize weapon has: Rare (core/rarity.ts). */
export const PRIZE_LV = 2;
/** How often winning again gives a treasure. */
export const LUCK = .2;
/** Who you talk to for a race, the same in every world. Sal isn't one of the world's own people: they only talk about racing, so there's no making friends with them. */
export const SAL = 'Speedy Sal', SAL_ID = 'speedysal';
const SAL_APP = { race: 'cat', eyes: 5, mouth: 2, ears: 0, pattern: 1, pal: 0, hat: 'headband', shirt: 'tee', pants: 'pants', shoes: 'sneakers', topC: '#ff4f9a', botC: '#2b2a4a', shoeC: '#ffd93d' };
/** Sal, as one of the people of a world with a race in it (area/build.ts). */
export const salIn = (world: string) => { const h = raceIn(world)?.host; return h ? [{ i: SAL_ID, x: h.x, z: h.z, r: h.r, name: SAL, app: SAL_APP, say: [], act: 'stand' as const, talk: 'none' as const, rad: 0, gift: '', size: 1, safe: true }] : []; };
export const raceIn = (world?: string): Race | undefined => RACES.find(r => r.world === world);

/* ---------- the course as a line ---------- */
export interface Point { x: number; z: number; /** which way the course runs here */ yaw: number }
export class Track {
  private xs: number[] = []; private zs: number[] = []; /** how long one lap is */ len = 0; private step = .5;
  constructor(pts: readonly Spot[], readonly loop: boolean) {
    const n = pts.length, P = (i: number): Spot => loop ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], raw: [number, number][] = [];
    for (let i = 0; i < (loop ? n : n - 1); i++) for (let k = 0; k < 24; k++) { const t = k / 24, f = (q: 0 | 1) => { const a = P(i - 1)[q], b = P(i)[q], c = P(i + 1)[q], d = P(i + 2)[q]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }; raw.push([f(0), f(1)]); }
    raw.push([...P(loop ? 0 : n - 1)]);
    // the same line again, with its points evenly spaced
    let total = 0; for (let i = 1; i < raw.length; i++) total += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    const m = Math.round(total / .5); this.len = total; this.step = total / m; let i = 1, gone = 0;
    for (let k = 0; k <= m; k++) { const want = Math.min(total, k * this.step); for (;;) { const d = Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]); if (gone + d >= want || i === raw.length - 1) { const t = d ? Math.min(1, (want - gone) / d) : 0; this.xs.push(raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * t); this.zs.push(raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * t); break; } gone += d; i++; } }
  }
  private wrap(s: number): number { return this.loop ? ((s % this.len) + this.len) % this.len : clamp(s, 0, this.len); }
  /** The spot this far along, moved `off` metres to the right. Before the start and past the end of an open course it runs straight on. */
  at(s: number, off = 0): Point {
    const w = this.wrap(s), n = this.xs.length - 1, f = w / this.step, i = Math.min(n - 1, Math.floor(f)), t = f - i, a = Math.max(0, i - 1), b = Math.min(n, i + 2);
    const yaw = Math.atan2(this.xs[b] - this.xs[a], this.zs[b] - this.zs[a]), past = this.loop ? 0 : s - w;
    return { x: this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t - Math.cos(yaw) * off + Math.sin(yaw) * past, z: this.zs[i] + (this.zs[i + 1] - this.zs[i]) * t + Math.sin(yaw) * off + Math.cos(yaw) * past, yaw };
  }
  /** Where along the course someone is. Only looks near where they last were, so nobody gets round by cutting across, and a
      course that comes back along its own road doesn't confuse the two ways. */
  near(x: number, z: number, was: number, back = 8, ahead = 10): { s: number; off: number } {
    let best = was, bd = 1e9; const lo = this.loop ? was - back : Math.max(0, was - back), hi = this.loop ? was + ahead : Math.min(this.len, was + ahead);
    for (let s = lo; s <= hi + 1e-6; s += .5) { const p = this.at(s), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }
    return { s: best, off: bd };
  }
}
/** How much a rival eases off when they're well ahead of you, or digs in when they're behind, so it stays close to the end. */
export const chase = (gap: number): number => 1 - clamp(gap / 20, -1, 1) * (gap > 0 ? .13 : .07);
/** Who's where: finished first by their time, then whoever has gone furthest. */
export const standings = <T extends { s: number; done: number }>(all: readonly T[]): T[] => [...all].sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.s - a.s);
export const nth = (n: number): string => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
export const clockOf = (t: number): string => Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (Math.floor(t * 10) / 10 % 60).toFixed(1);

/** The race you're in, as far as moving about is concerned: whether one is on, whether you have to wait for the start, and how fast you go. */
export const RACING = { on: false, hold: false, k: 1 };
