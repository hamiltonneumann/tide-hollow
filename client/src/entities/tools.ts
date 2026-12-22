// Things for people to hold, and the work they do with them (hamilton 2026-12-21): fishing, cooking, hammering metal,
// chopping wood and more. A tool is modelled along +z from the grip, like everything else held (character.ts itemMesh).
import * as THREE from 'three';
import { mesh, tm } from '../render/materials';
import { POLES } from '../core/fish';

const WOOD = '#a8743f', IRON = '#8d939e';
const rod = (g: THREE.Group, r0: number, r1: number, z0: number, z1: number, c: string) => { const m = mesh(new THREE.CylinderGeometry(r1, r0, z1 - z0, 9), tm(c)); m.rotation.x = Math.PI / 2; m.position.z = (z0 + z1) / 2; g.add(m); return m; };
const box = (g: THREE.Group, w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = mesh(new THREE.BoxGeometry(w, h, d), tm(c)); m.position.set(x, y, z); g.add(m); return m; };
const ball = (g: THREE.Group, c: string, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => { const m = mesh(new THREE.SphereGeometry(1, 14, 10), tm(c)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m; };
const MAKE: Record<string, () => THREE.Group> = {
  mallet: () => { const g = new THREE.Group(); rod(g, .03, .026, -.08, .5, WOOD); box(g, .13, .3, .13, IRON, 0, 0, .52); return g; },
  hatchet: () => { const g = new THREE.Group(); rod(g, .034, .028, -.1, .62, WOOD); const b = box(g, .05, .24, .2, IRON, 0, -.13, .56); b.rotation.x = .12; box(g, .055, .04, .23, '#d9dee6', 0, -.26, .56); return g; },
  ladle: () => { const g = new THREE.Group(); rod(g, .022, .018, -.1, .6, WOOD); ball(g, '#c98d4e', 0, -.03, .64, .09, .06, .1); return g; },
  broom: () => { const g = new THREE.Group(); rod(g, .024, .024, -.28, .55, WOOD); rod(g, .06, .15, .5, .82, '#e8c06a'); rod(g, .068, .068, .5, .55, '#c8323c'); return g; },
  book: () => { const g = new THREE.Group(); for (const s of [-1, 1]) { const c = box(g, .24, .03, .32, '#c8323c', s * .12, 0, .1); c.rotation.z = s * .2; const p = box(g, .22, .035, .29, '#fff6e2', s * .115, .022, .1); p.rotation.z = s * .2; } return g; },
  mug: () => { const g = new THREE.Group(), m = mesh(new THREE.CylinderGeometry(.09, .08, .2, 14), tm('#b9803f')); m.position.set(0, .05, .1); g.add(m); const f = mesh(new THREE.CylinderGeometry(.08, .08, .04, 14), tm('#fff6e2')); f.position.set(0, .15, .1); g.add(f); const h = mesh(new THREE.TorusGeometry(.055, .016, 6, 14), tm('#8a5a34')); h.position.set(.11, .05, .1); g.add(h); return g; },
  handlamp: () => { const g = new THREE.Group(); box(g, .17, .03, .17, '#5b5f68', 0, -.33, .04); const l = new THREE.Mesh(new THREE.CylinderGeometry(.065, .07, .18, 12), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); l.position.set(0, -.22, .04); g.add(l); box(g, .18, .035, .18, '#5b5f68', 0, -.11, .04); const h = mesh(new THREE.TorusGeometry(.07, .012, 6, 14), tm('#5b5f68')); h.position.set(0, -.05, .04); g.add(h); return g; },
  spear: () => { const g = new THREE.Group(); rod(g, .027, .024, -.75, 1.05, WOOD); const t = mesh(new THREE.ConeGeometry(.07, .3, 6), tm('#d9dee6')); t.rotation.x = Math.PI / 2; t.position.z = 1.18; g.add(t); rod(g, .04, .04, .98, 1.05, '#c8323c'); return g; },
  posy: () => { const g = new THREE.Group(); for (const [i, c] of ['#ff7ac6', '#ffc93c', '#fffaf0', '#8f6bff', '#ff8a6b'].entries()) { const a = i * 1.257, s = rod(g, .01, .01, 0, .26, '#4fae4a'); s.position.x = Math.cos(a) * .03; s.position.y = Math.sin(a) * .03; ball(g, c, Math.cos(a) * .07, Math.sin(a) * .07, .29, .055); } rod(g, .03, .06, .02, .16, '#fff6e2'); return g; },
};
export const toolMesh = (k: string | null | undefined): THREE.Group | null => k && MAKE[k] ? MAKE[k]() : null;

/** Which way a tool points while it's carried (work: while it's used), turned down from level. Upright things sit level. */
const TILT: Record<string, [carry: number, work: number]> = { ladle: [.6, 1.35], broom: [-1, .8], shovel: [-1.2, .95], spear: [-.8, -1.05], mallet: [0, 0], hatchet: [-.5, 0], book: [0, -.35], mug: [0, 0], handlamp: [0, 0], posy: [-.7, -.7] };
/** What can be put in someone's hand, for the maker's menu. */
export const HOLDS: [string, string][] = [['', 'Whatever suits what they do'], ['none', 'Nothing'], ...POLES.map(p => [p.k, p.n] as [string, string]), ['mallet', 'Hammer'], ['hatchet', 'Hatchet'], ['ladle', 'Ladle'], ['broom', 'Broom'], ['shovel', 'Shovel'], ['book', 'Book'], ['mug', 'Mug'], ['handlamp', 'Lantern'], ['spear', 'Spear'], ['posy', 'Flowers'], ['bow', 'Bow'], ['fruit', 'Fruit'], ['sword', 'Sword'], ['katana', 'Katana'], ['greatsword', 'Greatsword'], ['cutlass', 'Cutlass']];

/** arms: how each arm is held [forward, round, out]; then lean, twist, bob and nod. */
export interface Pose { a0: [number, number, number]; a1: [number, number, number]; rx: number; ry: number; py: number; head: number }
const S = Math.sin, still = (a0: Pose['a0'], a1: Pose['a1'], o: Partial<Pose> = {}): Pose => ({ a0, a1, rx: 0, ry: 0, py: 0, head: 0, ...o });
const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
/** A blow every so many seconds: raised slowly, brought down fast, then a breath. 1 is up, 0 is down. */
const blow = (t: number, every: number) => { const u = t % every / every; return u < .45 ? ease(u / .45) : u < .55 ? 1 - ((u - .45) / .1) ** 2 : 0; };
export interface Job { k: string; n: string; tool: string; /** objects it's done at: they turn to the nearest one */ at?: string[]; /** seconds between blows, and when in that time it lands */ beat?: number; pose: (t: number) => Pose; tip?: string }
export const ACTS: Job[] = [
  { k: 'fish', n: 'Fishing', tool: 'pole', tip: 'Turn them to face deep water and they\'ll cast a line into it.', pose: t => still([-.62 + S(t * 1.1) * .03, 0, .12], [-.75 + S(t * 1.1) * .03, 0, -.38], { rx: .02, head: .1 }) },
  { k: 'cook', n: 'Cooking', tool: 'ladle', at: ['cookpot', 'campfire'], tip: 'Put them by a cooking pot or a campfire and they\'ll stir it.', pose: t => still([-1 + S(t * 2.6) * .14, 0, .15 + Math.cos(t * 2.6) * .2], [-.25, 0, .25], { rx: .1, ry: S(t * 2.6) * .05, head: .25 }) },
  { k: 'smith', n: 'Hammering metal', tool: 'mallet', at: ['anvil'], beat: 1.25, tip: 'Put them by an anvil and they\'ll work at it.', pose: t => { const b = blow(t, 1.25); return still([-.75 - b * 1.65, 0, -.05], [-.75, 0, -.2], { rx: .14 - b * .1, ry: b * -.12, head: .22 }); } },
  { k: 'chop', n: 'Chopping wood', tool: 'hatchet', at: ['chopblock'], beat: 1.9, tip: 'Put them by a chopping block and they\'ll split logs on it.', pose: t => { const b = blow(t, 1.9); return still([-.7 - b * 2.1, 0, .22], [-.7 - b * 2.1, 0, -.22], { rx: .2 - b * .25, py: b * .03, head: .15 }); } },
  { k: 'dig', n: 'Digging', tool: 'shovel', beat: 2.2, pose: t => { const b = blow(t, 2.2); return still([-.55 - b * .75, 0, .1], [-.85 - b * .75, 0, -.3], { rx: .28 - b * .2, ry: b * .3, head: .15 }); } },
  { k: 'sweep', n: 'Sweeping', tool: 'broom', pose: t => { const s = S(t * 2.8); return still([-.75 + s * .1, 0, .2 + s * .3], [-1, 0, -.15 + s * .3], { rx: .08, ry: s * .22, head: .18 }); } },
  { k: 'read', n: 'Reading', tool: 'book', pose: t => still([-1.12, 0, .32], [-1.12, 0, -.32], { head: .3 + S(t * .5) * .03, py: S(t * 1.6) * .006 }) },
  { k: 'drink', n: 'Having a drink', tool: 'mug', pose: t => { const u = t % 5.5, b = u < .7 ? ease(u / .7) : u < 1.7 ? 1 : 1 - ease((u - 1.7) / .7); return still([-.95 - b * 1.05, 0, .12 + b * .38], [0, 0, .06], { rx: -b * .05, head: -b * .12 }); } },
  { k: 'guard', n: 'Standing guard', tool: 'spear', pose: t => still([-.95, 0, -.2], [.05, 0, .06], { py: S(t * 1.5) * .008, head: 0 }) },
];
const BY = Object.fromEntries(ACTS.map(a => [a.k, a]));
export const jobOf = (k: string | undefined): Job | undefined => k ? BY[k] : undefined;
/** Did a blow land between these two moments? */
export const landed = (j: Job, t0: number, t1: number): boolean => { if (!j.beat) return false; const n = (t: number) => Math.floor(t / j.beat! - .55); return n(t1) > n(t0); };
/** What someone has in their hand: what was picked, or what goes with their work. */
export const holdOf = (d: { act: string; hold?: string }): string => d.hold === 'none' ? '' : d.hold || jobOf(d.act)?.tool || '';
/** Turns what's in their hand to suit: up and out of the way when it's only carried. */
export function tiltTool(c: any, k: string, act: string): void { const t = TILT[k], j = jobOf(act); if (c.held && t) c.held.rotation.x = j ? t[1] - j.pose(0).a0[0] : t[0]; }
