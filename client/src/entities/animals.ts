// What the wild animals look like and how they move (hamilton 2026-12-25). They go on four legs and stand no higher than your
// waist, so nobody takes one for a villager or a player: those are all on two. Built from round pieces like everything else, then
// joined into one piece per moving part. The shapes are made once for each kind and coat, and every animal of that kind shares them.
import * as THREE from 'three';
import { mesh, olMat, SPH, tm } from '../render/materials';
import { grainCharMat } from '../render/grainmat';
import { join } from './slim';
import { furTail, type Fur } from './furtail';
import { speciesOf, type Coat, type Kind } from '../core/wild';
import { marks } from './coatmarks';

type Eye = [number, number, number, number]; let drawn: Eye | null = null;
export interface Animal {
  g: THREE.Group; /** everything above the ground, for bobbing and lying down */ body: THREE.Group; head: THREE.Group; tail: THREE.Group; legs: THREE.Group[];
  k: Kind; /** where in a stride it is */ ph: number; /** 0 standing, 1 sat down or curled up */ sit: number; /** 0 up, 1 head down to eat */ dip: number; tuck: number; legY: number; /** seconds of a happy hop left */ hop: number; /** where its eyes are on its head (x to either side), and how big */ eye: Eye | null;
}
export type Add = (part: 'body' | 'head' | 'tail' | 'leg', col: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, o?: { rx?: number; ry?: number; rz?: number; g?: THREE.BufferGeometry; /** a shape of its own for the ink line */ ink?: THREE.BufferGeometry; /** no ink line: eyes, cheeks and spots */ flat?: boolean }) => void;
interface Build { headAt: [number, number, number]; tailAt: [number, number, number]; legs: [number, number][]; legY: number }

const CONE = new THREE.ConeGeometry(1, 1, 9), INK = '#2a1d30', NOSE = '#3a2342';
/** Both sides at once. */
const two = (f: (s: number) => void) => { f(-1); f(1); };
function eyes(add: Add, x: number, y: number, z: number, r = .032): void { drawn = [x, y, z, r]; two(s => { add('head', INK, r, r * 1.2, r * .7, s * x, y, z, { flat: true }); add('head', '#ffffff', r * .35, r * .35, r * .3, s * x + r * .3, y + r * .5, z + r * .55, { flat: true }); }); }
function build(k: Kind, { c: [A, B, D], big }: Coat, add: Add): Build {
  const leg = (col: string, foot: string, r: number, h: number) => { add('leg', col, r, h * .6, r, 0, -h * .45, 0); add('leg', foot, r * 1.12, r * .75, r * 1.3, 0, -h + r * .7, r * .25); };
  const fur = (f: Fur) => add('tail', '#ffffff', 1, 1, 1, 0, 0, 0, furTail(f));
  if (k === 'fox' || k === 'raccoon') {
    const fox = k === 'fox';
    add('body', A, fox ? .16 : .19, fox ? .155 : .19, .29, 0, .34, 0); add('body', B, .12, .115, .12, 0, .32, .2);
    leg(fox ? D : A, D, .05, .25);
    add('head', A, .185, .16, .165, 0, .03, .03); two(s => add('head', B, .085, .07, .08, s * .085, -.035, .105, { flat: !fox }));
    add('head', fox ? B : '#f3f0ea', .07, .058, .12, 0, -.03, .17); add('head', NOSE, .028, .024, .024, 0, -.005, .285, { flat: true });
    if (!fox) { two(s => add('head', D, .078, .052, .05, s * .085, .035, .145, { rz: s * -.35, flat: true })); add('head', B, .16, .03, .05, 0, .105, .14, { flat: true }); }
    eyes(add, .078, .045, fox ? .172 : .19, .029);
    two(s => { if (fox && big) { add('head', A, .095, .3, .045, s * .15, .25, -.005, { rz: s * -.42, g: CONE }); add('head', '#ffc9b8', .055, .2, .03, s * .148, .235, .02, { rz: s * -.42, g: CONE, flat: true }); } else if (fox) { add('head', A, .068, .17, .04, s * .115, .2, -.005, { rz: s * -.18, g: CONE }); add('head', D, .034, .075, .03, s * .127, .262, .004, { rz: s * -.18, g: CONE, flat: true }); } else { add('head', A, .058, .062, .03, s * .13, .15, 0); add('head', B, .034, .038, .02, s * .13, .15, .022, { flat: true }); } });
    if (fox) fur({ pts: [[0, 0, .06], [0, .01, -.08], [0, .04, -.22], [0, .1, -.36], [0, .2, -.47]], r: t => .03 + .055 * Math.sin(Math.min(1, t * 1.1) * Math.PI * .85), col: t => t > .74 ? B : A, len: .1 });
    else fur({ pts: [[0, 0, .06], [0, .02, -.08], [0, .06, -.2], [0, .13, -.32], [0, .23, -.4]], r: t => .045 + .024 * Math.sin(Math.min(1, t * 1.1) * Math.PI * .85), col: t => t > .88 || [.24, .46, .68].some(s => Math.abs(t - s) < .055) ? D : A, len: .08 });
    return { headAt: [0, .53, .29], tailAt: [0, .37, -.25], legs: [[.09, .17], [-.09, .17], [.09, -.17], [-.09, -.17]], legY: .25 };
  }
  if (k === 'fawn') {
    add('body', A, .165, .165, .29, 0, .56, 0); add('body', B, .115, .07, .22, 0, .46, 0, { flat: true }); add('body', A, .085, .19, .09, 0, .7, .24, { rx: .45 });
    for (const [x, y, z] of [[.11, .67, .08], [.125, .64, -.06], [.09, .69, -.16], [.14, .57, -.14], [.14, .58, .02]]) two(s => add('body', B, .024, .024, .024, s * x, y, z, { flat: true }));
    leg(A, D, .042, .44);
    add('head', A, .13, .125, .14, 0, .03, .02); add('head', B, .075, .06, .1, 0, -.02, .13); add('head', NOSE, .032, .026, .024, 0, .005, .222, { flat: true });
    eyes(add, .095, .055, .115, .036); two(s => { add('head', A, .05, .115, .026, s * .165, .1, -.01, { rz: s * -1.05 }); add('head', B, .028, .075, .016, s * .168, .1, .012, { rz: s * -1.05, flat: true }); add('head', B, .018, .035, .018, s * .05, .165, 0); });
    fur({ pts: [[0, .02, .04], [0, .03, -.03], [0, .015, -.08], [0, -.03, -.12]], r: t => .034 - .014 * t, col: (_, up) => up < -.3 ? B : A, len: .042, rows: 8, round: 11 });
    return { headAt: [0, .88, .33], tailAt: [0, .63, -.27], legs: [[.085, .18], [-.085, .18], [.085, -.18], [-.085, -.18]], legY: .44 };
  }
  if (k === 'hedgehog') {
    add('body', A, .185, .175, .225, 0, .21, -.02); add('body', B, .15, .09, .19, 0, .13, .02);
    // rows of spikes over the back, each one leaning the way it grows
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
    for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
      const a = -1.25 + j * 2.5 / 6 + (i % 2 ? .2 : 0), b = -.75 + i * .4; if (Math.abs(a) > 1.35) continue;
      dir.set(Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)); const x = dir.x * .175, y = .21 + dir.y * .165, z = -.02 + dir.z * .215; dir.z -= .55; q.setFromUnitVectors(up, dir.normalize()); e.setFromQuaternion(q);
      add('body', j % 2 === i % 2 ? A : D, .036, .13, .036, x + dir.x * .04, y + dir.y * .04, z + dir.z * .04, { rx: e.x, ry: e.y, rz: e.z, g: CONE });
    }
    leg(B, B, .04, .1);
    add('head', B, .125, .115, .12, 0, 0, 0); add('head', B, .055, .048, .085, 0, -.02, .11); add('head', NOSE, .03, .028, .026, 0, .002, .19, { flat: true }); eyes(add, .062, .025, .098, .027);
    two(s => add('head', B, .042, .042, .02, s * .095, .095, -.02)); two(s => add('head', '#ffb3a8', .024, .016, .012, s * .092, -.028, .078, { flat: true }));
    add('tail', B, .025, .025, .035, 0, 0, 0);
    return { headAt: [0, .2, .2], tailAt: [0, .15, -.24], legs: [[.085, .1], [-.085, .1], [.085, -.11], [-.085, -.11]], legY: .1 };
  }
  if (k === 'turtle') {
    add('body', D, .27, .19, .3, 0, .19, 0); add('body', B, .285, .05, .315, 0, .155, 0);
    for (const [x, z, r] of [[0, 0, .1], [0, .165, .068], [0, -.165, .068], [.15, .075, .066], [-.15, .075, .066], [.15, -.085, .066], [-.15, -.085, .066]]) { const y = .19 + .19 * Math.sqrt(Math.max(0, 1 - (x / .27) ** 2 - (z / .3) ** 2)); add('body', A, r, .022, r, x, y - .004, z, { rx: z * 2.2, rz: -x * 2.7, flat: true }); }
    leg(A, A, .062, .12);
    add('head', A, .105, .1, .115, 0, .05, .05); add('head', A, .06, .065, .1, 0, -.02, -.04); add('head', B, .07, .035, .075, 0, .005, .085, { flat: true }); eyes(add, .072, .075, .118, .028); two(s => add('head', '#ff9d8a', .022, .015, .012, s * .08, .032, .132, { flat: true }));
    add('tail', A, .028, .025, .06, 0, 0, -.02);
    return { headAt: [0, .22, .32], tailAt: [0, .14, -.3], legs: [[.17, .17], [-.17, .17], [.17, -.17], [-.17, -.17]], legY: .12 };
  }
  // otter: long and low, with a rudder of a tail
  add('body', A, .15, .145, .36, 0, .25, 0); add('body', B, .11, .1, .15, 0, .245, .25);
  leg(A, D, .05, .15);
  add('head', A, .15, .13, .145, 0, .03, .03); add('head', B, .1, .07, .085, 0, -.03, .12); add('head', NOSE, .04, .028, .026, 0, .02, .198, { flat: true }); eyes(add, .078, .062, .14, .027);
  two(s => add('head', A, .034, .034, .022, s * .125, .115, -.01)); two(s => { for (const a of [-.25, .1]) add('head', INK, .055, .004, .004, s * .12, -.02 + a * .05, .16, { rz: s * a, flat: true }); });
  fur({ pts: [[0, .01, .08], [0, 0, -.08], [0, -.02, -.22], [0, -.01, -.36], [0, .03, -.46]], r: t => .078 - .058 * t, col: () => A, len: .055, lift: .16, rows: 20, round: 13 });
  return { headAt: [0, .4, .35], tailAt: [0, .24, -.32], legs: [[.09, .22], [-.09, .22], [.09, -.2], [-.09, -.2]], legY: .15 };
}

interface Made extends Build { eye: Eye | null; geo: Record<string, { col: THREE.BufferGeometry; ink: THREE.BufferGeometry | null }> }
const made = new Map<string, Made>(); let mat: THREE.Material | null = null;
function shapes(k: Kind, c: number): Made {
  const id = k + c, had = made.get(id); if (had) return had; const s = speciesOf(k)!, ps: Record<string, { g: THREE.BufferGeometry; ink?: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color; flat: boolean }[]> = {}, o = new THREE.Object3D(); drawn = null;
  const coat = s.coats[c] || s.coats[0], add: Add = (part, col, sx, sy, sz, x, y, z, w = {}) => { o.position.set(x, y, z); o.rotation.set(w.rx || 0, w.ry || 0, w.rz || 0); o.scale.set(sx, sy, sz); o.updateMatrix(); (ps[part] ||= []).push({ g: w.g || SPH, ink: w.ink, M: o.matrix.clone(), c: tm(col).color, flat: !!w.flat }); }, b = build(k, coat, add); marks(k, coat, add);
  const geo: Made['geo'] = {};
  for (const [part, list] of Object.entries(ps)) { const lined = list.filter(p => !p.flat).map(p => ({ g: p.ink || p.g, M: p.M, c: null })); geo[part] = { col: join(list), ink: lined.length ? join(lined) : null }; }
  const m = { ...b, geo, eye: drawn }; made.set(id, m); return m;
}
export function makeAnimal(k: Kind, c: number): Animal {
  mat ||= grainCharMat(new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true })); const m = shapes(k, c), g = new THREE.Group(), body = new THREE.Group();
  const part = (n: string, at: [number, number, number], to: THREE.Object3D) => { const q = new THREE.Group(), G = m.geo[n]; q.position.set(...at); q.add(mesh(G.col, mat!)); if (G.ink) { const l = mesh(G.ink, olMat, false); l.receiveShadow = false; l.userData.isOl = true; q.add(l); } to.add(q); return q; };
  const s = speciesOf(k)!; g.scale.setScalar(s.size * (s.coats[c]?.z || 1)); g.add(body); part('body', [0, 0, 0], body); const head = part('head', m.headAt, body), tail = part('tail', m.tailAt, body), legs = m.legs.map(([x, z]) => part('leg', [x, m.legY, z], g));
  return { g, body, head, tail, legs, k, ph: Math.random() * 6, sit: 0, dip: 0, tuck: 0, legY: m.legY, hop: 0, eye: m.eye };
}
export function dropAnimal(a: Animal): void { a.g.parent?.remove(a.g); } // the shapes are shared, so there's nothing to free

/** Moves its legs, head and tail for this frame. `v` is how fast it's going, in metres a second. */
export function animAnimal(a: Animal, dt: number, T: number, v: number, w: { sit?: boolean; eat?: boolean; swim?: boolean; /** turn of the head, to look at someone */ look?: number; wag?: number } = {}): void {
  const go = v > .15, ease = (x: number, to: number, k = 7) => x + (to - x) * Math.min(1, dt * k), low = a.k === 'turtle' || a.k === 'hedgehog', reach = low ? .55 : .75;
  a.sit = ease(a.sit, w.sit && !go && !w.swim ? 1 : 0, 5); a.dip = ease(a.dip, w.eat ? 1 : 0, 6); a.tuck = ease(a.tuck, w.swim ? 1 : 0, 6); a.hop = Math.max(0, a.hop - dt);
  if (go) a.ph += dt * (w.swim ? 7 : Math.min(low ? 24 : 17, 4 + v * (low ? 4.5 : 2.3)));
  const run = Math.min(1, v / 5), swing = go ? Math.sin(a.ph) * reach * (.5 + run * .5) : 0, front = a.sit * (low ? 0 : .12), air = a.hop > 0 ? Math.abs(Math.sin(a.hop * 9)) * .22 : 0;
  // a trot moves the legs in crossed pairs; at a run front and back pairs go together, in a bound
  const L = a.legs, bound = go && !low && v > 4.5 ? Math.sin(a.ph) * .9 : null, back = go && !low && v > 4.5 ? Math.sin(a.ph + 2.4) * .9 : null;
  L.forEach((l, i) => { const hind = i > 1, sw = bound !== null ? (hind ? back! : bound) : (i === 0 || i === 3 ? swing : -swing); l.rotation.x = hind ? sw * (1 - a.sit) - a.sit * (low ? 1.2 : 1.35) : sw * (1 - a.sit) + (low ? a.sit * 1.2 : 0); l.position.y = a.legY * (1 - (hind || low ? a.sit * .6 : 0)) + air; });
  a.body.position.y = (go ? Math.abs(Math.sin(a.ph)) * (low ? .012 : .035 + run * .03) : Math.sin(T * 2.2 + a.ph) * .006) - a.sit * (low ? .05 : a.legY * .28) + air;
  a.body.rotation.x = (bound !== null ? Math.sin(a.ph + .6) * .09 : 0) - front * 2.2 + a.dip * .06; a.body.rotation.z = go && low ? Math.sin(a.ph) * .05 : 0;
  a.head.rotation.x = a.dip * (.75 + Math.sin(T * 11) * .13) + front * 2 - (go ? Math.sin(a.ph * 2) * .04 : 0); a.head.rotation.y = ease(a.head.rotation.y, w.look || 0, 6); a.head.rotation.z = Math.sin(T * .7 + a.ph * .1) * .05 * (go ? 0 : 1);
  a.tail.rotation.y = Math.sin(T * (w.wag ? 13 : 2.4) + 1) * (w.wag ? .5 * w.wag : .16); a.tail.rotation.x = (go ? -.12 * run : 0) + a.sit * .35;
}
