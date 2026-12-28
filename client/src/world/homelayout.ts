// Your furnished house as a list of pieces the room is built from, in the same form as the other rooms (NPC_ROOMS in rooms.ts).
import * as THREE from 'three';
import { game } from '../core/state';
import { heightOf, starter, wareOf, type Home, type Put, type Size, type Ware } from '../core/homewares';
import { FURN } from '../render/furniture';
import { propMesh } from '../area/props';
import { myId } from '../town/roles';

/** How your house is now: as you left it, or as every house starts. */
export const myHome = (): Home => game.P.home || starter();
const isProp = (w: Ware) => w.m.startsWith('p:');
/** The options its model is made with. The bed's quilt starts in the colour of your roof. */
const made = (w: Ware, c: string | undefined, roof?: string): Record<string, unknown> => {
  const dye = c || (w.k === 'bed' ? roof || '#7cc7c0' : w.c); return { ...w.o, ...(w.k === 'bed' ? { accent: '#fffaf0' } : {}), ...(w.dye && dye ? { [w.dye]: dye } : {}), ...(w.s ? { s: w.s } : {}), sit: true };
};
/** Half its size across and deep, measured off the model once. */
const known = new Map<string, Size>();
export function sizeOf(k: string): Size {
  const had = known.get(k), w = wareOf(k); if (had || !w) return had || [.3, .3];
  const m = isProp(w) ? propMesh({ i: 'size' + k, k: w.m.slice(2), x: 0, z: 0 }) : FURN[w.m].make(made(w, undefined)) as THREE.Object3D, b = new THREE.Box3(); if (m) { m.updateMatrixWorld(true); b.setFromObject(m); }
  const s = w.s || 1, half = (a: number, c: number) => Math.min(2.4, Math.max(.12, Math.max(-a, c) * s)), out: Size = [half(b.min.x, b.max.x), half(b.min.z, b.max.z)]; known.set(k, out); return out;
}
/** One thing, as the room's layout has it. before: what was put down earlier, which it may stand on. */
export function pieceOf(p: Put, others: readonly Put[], roof?: string): [string, number, number, number, Record<string, unknown>] {
  const w = wareOf(p.k)!; return [w.m, p.x, p.z, p.r * Math.PI / 2, { ...made(w, p.c, roof), y: heightOf(p, others, sizeOf) }];
}
/** Your own house as you furnished it. Everybody else's has the bed and the chest, for now. */
export function homeLayout(h: { roof?: string }): unknown[][] {
  const own = h === game.houses[myId()], put = (own ? myHome() : starter()).put; return put.map((p, i) => pieceOf(p, wareOf(p.k)?.on === 'small' ? put : put.slice(0, i), h.roof));
}
