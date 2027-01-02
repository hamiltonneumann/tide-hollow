// Hats for your animal (core/petwear.ts). Each is drawn once, with 1 as the width it sits on and 0 as the top of the head, and then sized and
// placed to fit whoever wears it.
import * as THREE from 'three';
import { SPH } from '../render/materials';
import type { Kind } from '../core/wild';

export type Put = (g: THREE.BufferGeometry, col: string, at: [number, number, number], size: [number, number, number], turn?: [number, number, number], flat?: boolean) => void;
/** Where a hat goes on its head (height and length), and how big it is there. */
export const HAT_AT: Record<Kind, [number, number, number]> = { fox: [.174, .03, .104], raccoon: [.174, .03, .108], fawn: [.138, .02, .1], hedgehog: [.1, .02, .08], turtle: [.135, .05, .078], otter: [.143, .03, .098] };
const CYL = new THREE.CylinderGeometry(1, 1, 1, 18), SLOPE = new THREE.CylinderGeometry(.68, 1, 1, 18), CONE = new THREE.ConeGeometry(1, 1, 16), RING = new THREE.TorusGeometry(1, .14, 8, 22), FLAT: [number, number, number] = [Math.PI / 2, 0, 0];
const round = (n: number, f: (x: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f(Math.sin(a), Math.cos(a), i); } };

export const HATS: Record<string, (add: Put) => void> = {
  bow: add => { for (const s of [-1, 1]) { add(SPH, '#ff7eb0', [s * .72, .42, 0], [.72, .56, .28], [0, 0, s * .35]); add(SPH, '#e0457b', [s * .62, .39, .2], [.34, .2, .12], [0, 0, s * .25], true); } add(SPH, '#e0457b', [0, .33, .05], [.27, .3, .3]); },
  straw: add => { add(CYL, '#f0cf7a', [0, .02, 0], [1.7, .1, 1.7]); add(SLOPE, '#f6da8f', [0, .4, 0], [1, .75, 1]); add(SLOPE, '#e8505b', [0, .2, 0], [1.06, .26, 1.06], undefined, true); },
  party: add => { add(CONE, '#5fb0ff', [0, .72, 0], [.78, 1.7, .78]); for (const [y, r, c] of [[.25, .62, '#ffd84a'], [.68, .42, '#ff7eb0'], [1.08, .23, '#ffd84a']] as const) add(RING, c, [0, y, 0], [r, r, .5], FLAT, true); add(SPH, '#ffffff', [0, 1.6, 0], [.26, .26, .26]); },
  beanie: add => { add(SPH, '#e8505b', [0, .12, 0], [1.08, 1, 1.08]); add(CYL, '#fff4dc', [0, .1, 0], [1.16, .34, 1.16]); add(SPH, '#fff4dc', [0, 1.25, 0], [.36, .36, .36]); },
  froggy: add => { add(SPH, '#6cc84f', [0, .05, 0], [1.2, .92, 1.2]); for (const s of [-1, 1]) { add(SPH, '#6cc84f', [s * .58, .86, .25], [.36, .36, .34]); add(SPH, '#ffffff', [s * .58, .9, .44], [.25, .25, .18], undefined, true); add(SPH, '#2a1d30', [s * .56, .9, .58], [.12, .15, .08], undefined, true); add(SPH, '#ffb3a8', [s * .72, .36, .87], [.17, .11, .08], undefined, true); } },
  daisies: add => { add(RING, '#4f9a4a', [0, .12, 0], [1, 1, 1], FLAT); round(7, (x, z) => { for (let j = 0; j < 5; j++) { const t = j / 5 * Math.PI * 2; add(SPH, '#ffffff', [x + Math.cos(t) * .2 * z, .24 + Math.sin(t) * .2, z - Math.cos(t) * .2 * x], [.15, .15, .15], undefined, true); } add(SPH, '#ffc93c', [x * 1.08, .24, z * 1.08], [.14, .14, .14], undefined, true); }); },
  bucket: add => { add(SLOPE, '#8fae6a', [0, .08, 0], [1.65, .34, 1.65]); add(SLOPE, '#a5c27e', [0, .5, 0], [1.08, .8, 1.08]); add(CYL, '#5a7a44', [0, .3, 0], [1.02, .16, 1.02], undefined, true); add(SPH, '#ff7f6b', [.72, .42, .68], [.14, .26, .14]); },
  sailor: add => { add(CYL, '#fffaf0', [0, .22, 0], [1.12, .42, 1.12]); add(SPH, '#fffaf0', [0, .42, 0], [1.05, .36, 1.05]); add(CYL, '#2f5fb0', [0, .14, 0], [1.16, .13, 1.16], undefined, true); add(SPH, '#e8505b', [0, .82, 0], [.2, .2, .2]); },
  shroom: add => { add(CYL, '#fff3dc', [0, .05, 0], [1, .3, 1]); add(SPH, '#e5483a', [0, .25, 0], [1.5, .95, 1.5]); add(SPH, '#ffffff', [0, 1.13, .1], [.32, .1, .32], undefined, true); round(6, (x, z, i) => { const r = i % 2 ? .24 : .32; add(SPH, '#ffffff', [x * 1.14, .78 - (i % 2) * .2, z * 1.14], [r, r * .75, r], undefined, true); }); },
  tophat: add => { add(CYL, '#33303f', [0, .04, 0], [1.5, .11, 1.5]); add(CYL, '#33303f', [0, .72, 0], [.92, 1.3, .92]); add(CYL, '#e8505b', [0, .25, 0], [.97, .26, .97], undefined, true); },
  wizard: add => { add(CYL, '#5a3fa8', [0, .04, 0], [1.65, .1, 1.65]); add(CONE, '#6f52c8', [0, 1.05, 0], [1, 2.1, 1]); add(CYL, '#ffc93c', [0, .2, 0], [.96, .2, .96], undefined, true); for (const [x, y, z] of [[.3, .75, .55], [-.45, .6, .52], [0, 1.3, .36], [-.5, .9, -.25], [.4, .7, -.55]]) add(SPH, '#ffe98a', [x, y, z], [.12, .12, .12], undefined, true); },
  cowboy: add => { add(SPH, '#9a6338', [0, .08, 0], [1.25, .12, 1.75]); for (const s of [-1, 1]) add(SPH, '#9a6338', [s * 1.25, .24, 0], [.42, .1, 1.35], [0, 0, s * .65]); add(SPH, '#a87044', [0, .42, 0], [.88, .72, 1]); add(CYL, '#4a2c20', [0, .24, 0], [.9, .17, 1.02], undefined, true); add(SPH, '#ffd45e', [0, .25, 1.02], [.15, .15, .06], undefined, true); },
  pirate: add => { add(SPH, '#33303f', [0, .25, 0], [.98, .6, .98]); add(SPH, '#ffc93c', [0, .47, .47], [1.72, .8, .17], [-.2, 0, 0]); add(SPH, '#3d394c', [0, .4, .55], [1.58, .7, .2], [-.2, 0, 0]); add(SPH, '#2a2733', [0, .42, -.5], [1.6, .72, .22], [.2, 0, 0]); add(SPH, '#fff4dc', [0, .55, .74], [.34, .3, .1], undefined, true); add(SPH, '#fff4dc', [0, .28, .78], [.2, .15, .08], undefined, true); for (const s of [-1, 1]) add(SPH, '#2a1d30', [s * .13, .56, .83], [.08, .1, .04], undefined, true); },
  halo: add => { add(RING, '#ffe98a', [0, 1.05, 0], [.95, .95, .9], FLAT); },
  crown: add => { add(CYL, '#ffc93c', [0, .25, 0], [.95, .5, .95]); round(6, (x, z, i) => { add(CONE, '#ffc93c', [x * .78, .68, z * .78], [.26, .6, .26]); add(SPH, '#fff6cf', [x * .78, 1, z * .78], [.11, .11, .11], undefined, true); add(SPH, i % 2 ? '#59c8f0' : '#ff3f55', [x * .95, .25, z * .95], [.13, .15, .13], undefined, true); }); },
};
