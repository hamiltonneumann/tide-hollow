// What makes one fox look different from the next (hamilton 2027-01-02): the markings on a coat (Coat.m in core/wild.ts), laid over the
// plain animal before its pieces are joined (animals.ts), so they cost nothing extra to draw.
import * as THREE from 'three';
import type { Coat, Kind } from '../core/wild';
import type { Add } from './animals';

/** Its back and its head as the round shapes they are: the middle (height and length), and half the width, height and length. Then a leg: how thick and how long. */
const SHAPE: Record<Kind, { back: [number, number, number, number, number]; head: [number, number, number, number, number]; leg: [number, number] }> = {
  fox: { back: [.34, 0, .16, .155, .29], head: [.03, .03, .185, .16, .165], leg: [.05, .25] }, raccoon: { back: [.34, 0, .19, .19, .29], head: [.03, .03, .185, .16, .165], leg: [.05, .25] },
  fawn: { back: [.56, 0, .165, .165, .29], head: [.03, .02, .13, .125, .14], leg: [.042, .44] }, hedgehog: { back: [.21, -.02, .185, .175, .225], head: [0, 0, .125, .115, .12], leg: [.04, .1] },
  turtle: { back: [.19, 0, .27, .19, .3], head: [.05, .05, .105, .1, .115], leg: [.062, .12] }, otter: { back: [.25, 0, .15, .145, .36], head: [.03, .03, .15, .13, .145], leg: [.05, .15] },
};
const CONE = new THREE.ConeGeometry(1, 1, 7), two = (f: (s: number) => void) => { f(-1); f(1); };
/** Places on its back: how far round from the top, and how far along, both in radians. */
const DOTS: [number, number][] = [[.15, .75], [-.7, .5], [.85, .3], [-.1, .2], [-1.1, .05], [.55, -.15], [-.55, -.3], [1.15, -.35], [.1, -.6], [-.95, -.7], [.75, -.8]], BLOOMS: [number, number][] = [[.45, .45], [-.6, .15], [.7, -.3], [-.3, -.6]], BLOTS: [number, number, number][] = [[.6, .45, .1], [-.75, -.1, .12], [.5, -.75, .11]];

export function marks(k: Kind, coat: Coat, add: Add): void {
  const { back: [y, z, a, b, c], head: [hy, hz, ha, hb, hc], leg: [lr, lh] } = SHAPE[k];
  const on = (round: number, along: number, out = 0): [number, number, number] => { const q = Math.cos(along); return [Math.sin(round) * q * (a + out), y + Math.cos(round) * q * (b + out), z + Math.sin(along) * (c + out)]; };
  /** On its head, `up` from straight ahead and `side` to the side. */
  const brow = (up: number, side: number): [number, number, number] => [Math.sin(side) * Math.cos(up) * ha, hy + Math.sin(up) * hb, hz + Math.cos(side) * Math.cos(up) * hc];
  for (const [m, col] of coat.m || []) {
    if (m === 'spots') DOTS.forEach(([r, l], i) => { const s = i % 3 ? .019 : .028; add('body', col, s, s, s, ...on(r, l), { flat: true }); });
    else if (m === 'patches') BLOTS.forEach(([r, l, s]) => { const [px, py, pz] = on(r, l, -s * .72); add('body', col, s, s, s, px, py, pz, { flat: true }); });
    else if (m === 'stripes') for (const u of [-.72, -.42, -.1, .22, .52]) { const q = Math.sqrt(1 - u * u); add('body', col, a * q, b * q, .024, 0, y + .013, z + u * c, { flat: true }); } // thin discs, a little high, so they only show on top
    else if (m === 'stripe') { add('body', col, a * .6, b * 1.07, c * .97, 0, y + .004, z, { flat: true }); add('head', col, ha * .32, hb * 1.06, hc * .9, 0, hy + .005, hz - .012, { flat: true }); }
    else if (m === 'cloak') { add('body', col, a * .985, b * .985, c * .97, 0, y + .022, z - .008, { flat: true }); add('head', col, ha * .97, hb * .97, hc * .93, 0, hy + .016, hz - .018, { flat: true }); }
    else if (m === 'socks') add('leg', col, lr * 1.14, lh * .3, lr * 1.16, 0, -lh * .72, 0, { flat: true });
    else if (m === 'blaze') { const [, py, pz] = brow(.72, 0); add('head', col, ha * .15, hb * .42, .02, 0, py, pz - .004, { rx: -.72, flat: true }); }
    else if (m === 'patch') { const [px, py, pz] = brow(.22, .5); add('head', col, ha * .36, hb * .42, .03, px, py, pz - .014, { ry: .5, flat: true }); }
    else if (m === 'antlers') two(s => { const x = s * ha * .42, t = hy + hb * .8; add('head', col, .017, .17, .017, x + s * .025, t + .07, hz - .04, { rz: s * -.35, g: CONE }); add('head', col, .012, .08, .012, x + s * .065, t + .08, hz - .03, { rz: s * -1.05, g: CONE }); });
    else if (m === 'flowers') BLOOMS.forEach(([r, l]) => { const out = k === 'hedgehog' ? .1 : .016, [px, py, pz] = on(r, l, out); for (let i = 0; i < 5; i++) { const t = i * Math.PI * 2 / 5; add('body', col, .026, .018, .026, px + Math.cos(t) * .033, py, pz + Math.sin(t) * .033, { flat: true }); } add('body', '#ffc93c', .021, .024, .021, px, py + .006, pz, { flat: true }); });
    else if (m === 'shrooms') ([[.5, .4, 1], [-.35, .05, 1.35], [.3, -.55, .9]] as const).forEach(([r, l, s]) => { const [px, py, pz] = on(r, l); add('body', '#fff3dc', .02 * s, .05 * s, .02 * s, px, py + .025 * s, pz); add('body', col, .052 * s, .034 * s, .052 * s, px, py + .07 * s, pz); two(q => add('body', '#ffffff', .011 * s, .008 * s, .011 * s, px + q * .022 * s, py + .1 * s, pz + q * .01 * s, { flat: true })); });
  }
}
