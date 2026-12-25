// The town hall's plot, whichever way it faces: 8 by 4 cells, turned in quarter turns (hamilton 2026-12-24). Its front, with
// the steps and the door, looks along +z until it's turned.
export interface Plot { x: number; z: number; rot?: number }
/** It stands sideways: long from front to back of the island instead of from side to side. */
export const sideways = (rot = 0): boolean => Math.abs(Math.sin(rot)) > .7;
/** Is a spot within hw along the hall and hd across it, measured from its middle? */
export const onPlot = (h: Plot, x: number, z: number, hw: number, hd: number): boolean => { const dx = Math.abs(h.x - x), dz = Math.abs(h.z - z); return sideways(h.rot) ? dz < hw && dx < hd : dx < hw && dz < hd; };
/** The spot `out` metres in front of its middle and `along` to the side. */
export const inFront = (h: Plot, out: number, along = 0): { x: number; z: number } => { const c = Math.cos(h.rot || 0), s = Math.sin(h.rot || 0); return { x: h.x + along * c + out * s, z: h.z - along * s + out * c }; };
