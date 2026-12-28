// Your furnished house as a list of pieces the room is built from, in the same form as the other rooms (NPC_ROOMS in rooms.ts).
import * as THREE from 'three';
import { game } from '../core/state';
import { heightOf, starter, tidyHome, wareOf, type Home, type Put, type Size, type Ware } from '../core/homewares';
import { FURN } from '../render/furniture';
import { propMesh } from '../area/props';
import { myId, srv } from '../town/roles';
import { saveLocalCivic } from './permits';
import { roomDecor, standUp } from './rooms';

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
/** How this house is furnished: yours as you left it, anybody else's as the island heard it from them. */
export function homeIn(h: unknown): Home { if (h === game.houses[myId()]) return myHome(); const id = Object.keys(game.houses).find(k => game.houses[k] === h), r = id && game.civic.rooms?.[id]; return r ? tidyHome(r) : starter(); }
export function homeLayout(h: { roof?: string }): unknown[][] { const put = homeIn(h).put; return put.map((p, i) => pieceOf(p, wareOf(p.k)?.on === 'small' ? put : put.slice(0, i), h.roof)); }

/** Tells the island how your house looks now, if it doesn't know yet (you may have done it up while you were offline). */
export function tellHome(): void { const h = game.P.home; if (h && game.P.kitCode === game.island?.code && JSON.stringify(h) !== JSON.stringify(game.civic.rooms?.[myId()] || null)) srv({ t: 'room', h }); }
/** Somebody did up their house. If you're standing in it, it changes around you. */
export function roomSent(id: string, h: Home | null): void {
  const all = game.civic.rooms ||= {}; if (h) all[id] = h; else delete all[id]; saveLocalCivic(); const at = game.indoor?.h; if (id === myId() || !at || at !== game.houses[id]) return;
  if (game.me?.sit) standUp(); roomDecor(at);
}
