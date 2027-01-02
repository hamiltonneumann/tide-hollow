// The animal shelter (hamilton 2026-12-27): the mayor gets it from the construction permit's list, and it's kept with the island's homes as
// game.civic.npc.shelter, like the bank. This is what it looks like, outside and in. The rules for boarding are in core/wild.ts,
// and the animals in the stalls and the window are in ui/shelter.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { BOARD } from '../core/wild';
import { addOutline, mesh, SPH, tm } from '../render/materials';
import { FB, FC, FURN, fCanvas, fPut } from '../render/furniture';
import { feltify } from '../render/felt';
import { detailed, nightMat, LAMPLIGHT } from '../render/night';
import { ROOM } from './terrain';

const RED = '#e8705b', CREAM = '#fff6e2', WOOD = '#8b5a3c', TOP = '#c98d5a', TEAL = '#2ec4b6', STRAW = '#f2cf74', INK = '#3a2342';
/** The pads of a paw: across, up, and how big. */
const PADS: [number, number, number, number][] = [[0, -.28, .46, .36], [-.56, .16, .19, .25], [-.21, .5, .2, .28], [.21, .5, .2, .28], [.56, .16, .19, .25]];

/* ---------- outside ---------- */
export function shelterMesh(ghost?: boolean): THREE.Group {
  const g = new THREE.Group(), M = (c: string) => { const m = tm(c); if (!ghost) return m; const q = m.clone(); q.transparent = true; q.opacity = .55; q.depthWrite = false; return q; };
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, line = true) => { const o = mesh(geo, m, line); o.position.set(x, y, z); g.add(o); return o; };
  // a little barn: the roof bends halfway down
  const barn = (w: number, h: number, d: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w * .36, h * .62); s.lineTo(0, h); s.lineTo(w * .36, h * .62); s.lineTo(w / 2, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
  put(FB(3.5, .16, 3), M('#e6d3ad'), 0, .08, -.2);
  put(FB(3.2, 2.2, 2.6), ghost ? M(CREAM) : detailed(CREAM, 'planks', 1.5, 2), 0, .16 + 1.1, -.25);
  const roof = put(barn(3.8, 1.75, 3), ghost ? M(RED) : detailed(RED, 'tiles', .62, .62), 0, 2.3, -1.8); roof.name = 'roof';
  put(barn(3.2, 1.45, .12), M(CREAM), 0, 2.3, 1.12);
  for (const x of [-1.6, 1.6]) put(FB(.2, 2.2, .2), M(TEAL), x, .16 + 1.1, 1.08);
  put(FB(3.6, .2, .3), M(TEAL), 0, 2.34, 1.16);
  const badge = put(FC(.5, .5, .1, 28), M(TEAL), 0, 3.05, 1.3); badge.rotation.x = Math.PI / 2; // a paw on the gable
  for (const [x, y, w, h] of PADS) { const o = put(SPH, M('#ffffff'), x * .5, 3.05 + y * .5, 1.36, false); o.scale.set(w * .5, h * .5, .03); }
  const door = [put(FB(1, 1.95, .08), M(WOOD), 0, .16 + .975, 1.08), put(FB(.86, .07, .1), M(TOP), 0, 1.2, 1.1, false), put(FB(.07, 1.8, .1), M(TOP), 0, 1.13, 1.1, false), put(new THREE.SphereGeometry(.06, 8, 6), M('#ffc93c'), .36, 1.05, 1.16, false)]; for (const o of door) o.name = 'leaf';
  for (const e of [-1, 1]) { put(FB(.62, .62, .06), ghost ? M('#7fd3e6') : nightMat('#7fd3e6', LAMPLIGHT), e * 1.02, 1.5, 1.06); for (const [w, h] of [[.05, .62], [.62, .05]]) put(FB(w, h, .04), M('#ffffff'), e * 1.02, 1.5, 1.1, false); put(FB(.76, .16, .22), M(TEAL), e * 1.02, 1.1, 1.14); for (const d of [-.22, 0, .22]) { const f = put(SPH, M(d ? '#ff8fc7' : '#ffd45e'), e * 1.02 + d, 1.24, 1.16, false); f.scale.setScalar(.085); } }
  put(FB(1.4, .1, .5), M('#d9b779'), 0, .05, 1.55);
  put(FC(.2, .25, .12, 16), M('#5b8def'), -1.25, .06, 1.62); put(FC(.16, .16, .02, 16), M('#a8ecff'), -1.25, .125, .001 + 1.62, false); // water for whoever comes by
  if (!ghost) { feltify(g); addOutline(g); } return g;
}

/* ---------- inside ---------- */
/** The stalls stand along the back wall. Measured from the middle of the room: the middle of each, and where its fence is. */
export const STALL = { x: Array.from({ length: BOARD }, (_, i) => (i - (BOARD - 1) / 2) * 2.45), z: -3.65, half: { x: .72, z: .62 }, front: -2.5, /** face to face over the fence: where the animal stands, and where you do */ nose: -3.1, you: -1.88 };
/** The desk, and where you stand at it. */
export const SHELTER_DESK = { x: -3.2, z: .5 };
const paws = (x: CanvasRenderingContext2D, cx: number, cy: number, s: number, c: string, turn = 0) => { x.save(); x.translate(cx, cy); x.rotate(turn); x.fillStyle = c; for (const [a, b, w, h] of PADS) { x.beginPath(); x.ellipse(a * s, -b * s, w * s, h * s, 0, 0, 7); x.fill(); } x.restore(); };
/** Writes a stall's sign: who lives there, or nobody yet. */
export function writeSign(t: THREE.CanvasTexture, name: string): void {
  const x = t.image.getContext('2d') as CanvasRenderingContext2D, w = t.image.width, h = t.image.height; x.fillStyle = name ? CREAM : '#ecdcbc'; x.fillRect(0, 0, w, h); x.fillStyle = name ? TEAL : '#c9b48c'; x.fillRect(0, h - 12, w, 12); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (!name) paws(x, w / 2, h / 2 - 6, 26, '#c9b48c'); else { let s = 50; x.fillStyle = INK; do x.font = `800 ${s}px "Baloo 2", system-ui, sans-serif`; while (x.measureText(name).width > w - 24 && --s > 20); x.fillText(name, w / 2, h / 2 - 3); } t.needsUpdate = true;
}
Object.assign(FURN, {
  shelterShell: { name: 'Shelter floor and walls', cat: 'build', foot: [], make() {
    const q = new THREE.Group(), t = fCanvas(512, 512, (x: CanvasRenderingContext2D, w: number) => { const s = w / 8; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#fdf0d6' : '#bfe6df'; x.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); } }, .5);
    fPut(q, FB(9.96, .02, 9.96), new THREE.MeshToonMaterial({ map: t }), 0, .012, 5, { cast: false });
    fPut(q, FB(10, 3.1, .1), '#8fd8cd', 0, 1.55, .08, { cast: false }); fPut(q, FB(10, .16, .2), CREAM, 0, 2.98, .16); return q; } },
  stall: { name: 'Animal stall', cat: 'civic', foot: [-1, -.33, .33, 1].map(x => [x, STALL.front - STALL.z, .4]), make(o: any = {}) { // straw, a cushion, a bowl, and low fences to see over
    const q = new THREE.Group(), f = STALL.front - STALL.z, c = ['#ff8fc7', '#ffc93c', '#5b8def', '#9b6bd6'][o.n % 4];
    fPut(q, FB(2.38, .04, 2.4), STRAW, 0, .03, 0, { cast: false }); for (let i = 0; i < 16; i++) fPut(q, FB(.26, .015, .03), i % 2 ? '#fbe39a' : '#dcb253', Math.sin(i * 7.3) * 1, .058, Math.cos(i * 4.1) * 1, { ry: i * 1.7, cast: false });
    for (const y of [.2, .46]) fPut(q, FB(2.4, .09, .07), CREAM, 0, y, f); for (const x of [-1.2, -.6, 0, .6, 1.2]) fPut(q, FB(.12, .66, .12), Math.abs(x) > 1 ? TEAL : CREAM, x, .33, f);
    if (o.n < BOARD - 1) fPut(q, FB(.1, .42, 2.3), CREAM, 1.225, .21, 0); fPut(q, FB(.12, .1, 2.34), TEAL, 1.225, .46, 0);
    fPut(q, FC(.46, .5, .14, 20), c, -.62, .1, -.72); fPut(q, FC(.36, .36, .06, 20), '#fffaf0', -.62, .17, -.72, { cast: false });
    fPut(q, FC(.17, .22, .12, 16), '#5b8def', .78, .1, .6); fPut(q, FC(.14, .14, .02, 16), '#c98d5a', .78, .165, .6, { cast: false });
    const t = fCanvas(300, 96, () => {}, 0); writeSign(t, ''); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .54), new THREE.MeshBasicMaterial({ map: t })); s.name = 'sign' + o.n; s.position.set(0, 1.75, -1.17); q.add(s); fPut(q, FB(1.84, .68, .06), WOOD, 0, 1.75, -1.215); return q; } },
  shelterDesk: { name: 'Shelter desk', cat: 'civic', foot: [[-.8, 0, .5], [0, 0, .5], [.8, 0, .5]], make() {
    const q = new THREE.Group(); fPut(q, FB(2.4, .92, .8), TOP, 0, .46, 0); fPut(q, FB(2.6, .1, 1), CREAM, 0, .97, 0); fPut(q, FB(2.45, .14, .85), WOOD, 0, .07, 0);
    fPut(q, FC(.3, .3, .04, 24), TEAL, 0, .52, .41, { rx: Math.PI / 2, cast: false }); for (const [x, y, w, h] of PADS) fPut(q, SPH, '#ffffff', x * .3, .52 + y * .3, .44, { cast: false }).scale.set(w * .3, h * .3, .012);
    q.add(FURN.deskBell.make().translateX(-.8).translateY(1.02).translateZ(.12)); q.add(FURN.paperStack.make().translateX(.1).translateY(1.02)); fPut(q, FC(.14, .14, .3, 14), '#ff8fc7', .85, 1.17, 0); fPut(q, FC(.15, .15, .05, 14), CREAM, .85, 1.34, 0); return q; } },
  feedSacks: { name: 'Sacks of food', cat: 'decor', foot: [[0, 0, .5]], make() {
    const q = new THREE.Group(); for (const [x, y, z, c] of [[-.26, .3, 0, '#d9b779'], [.3, .3, .05, '#c9a36a'], [0, .3, .46, '#e6cc94']] as [number, number, number, string][]) { fPut(q, FB(.5, .6, .34), c, x, y, z, { ry: x }); fPut(q, FB(.42, .08, .1), WOOD, x, y + .33, z, { ry: x }); fPut(q, FC(.11, .11, .02, 14), RED, x + x * .3, y, z + .18, { rx: Math.PI / 2, cast: false }); } return q; } },
  petBasket: { name: 'Basket and ball', cat: 'decor', foot: [[0, 0, .5]], make() {
    const q = new THREE.Group(); fPut(q, FC(.6, .52, .24, 20), TOP, 0, .12, 0); fPut(q, FC(.5, .5, .06, 20), RED, 0, .24, 0); fPut(q, new THREE.SphereGeometry(.17, 14, 10), '#ffc93c', .72, .17, .42); fPut(q, FC(.172, .172, .05, 16), TEAL, .72, .17, .42, { cast: false }); return q; } },
  pawRug: { name: 'Paw rug', cat: 'floor', foot: [], make() {
    const q = new THREE.Group(), t = fCanvas(256, 256, (x: CanvasRenderingContext2D, w: number) => { for (const [r, c] of [[126, INK], [120, RED], [102, CREAM]] as [number, string][]) { x.fillStyle = c; x.beginPath(); x.arc(w / 2, w / 2, r, 0, 7); x.fill(); } paws(x, w / 2, w / 2 + 6, 74, TEAL); }, 1);
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.45, 40), new THREE.MeshToonMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.y = .035; m.receiveShadow = true; q.add(m); return q; } },
});
/** The room's layout, in the same form as the other rooms (NPC_ROOMS in rooms.ts). */
export const SHELTER_ROOM: any[][] = [
  ['shelterShell', 0, -5], ...STALL.x.map((x, n) => ['stall', x, STALL.z, 0, { n }]), ['shelterDesk', SHELTER_DESK.x, SHELTER_DESK.z], ['pawRug', .6, 1.1],
  ['feedSacks', 4.2, -.6, -.3], ['petBasket', 3.9, 2.2], ['bench', -4.3, 3, -Math.PI / 2], ['plant', 4.3, 4.2, 0, { s: .85 }], ['window', -4.98, .6, Math.PI / 2, { y: 2.05 }], ['window', 4.98, .6, -Math.PI / 2, { y: 2.05 }],
  ['pendantLamp', -1.9, 1.6, 0, { y: 3.1, drop: .6, shade: RED }], ['pendantLamp', 1.9, 1.6, 0, { y: 3.1, drop: .6, shade: RED }],
];
export const inShelter = (): boolean => !!game.indoor && game.indoor.h.npc === 'shelter';
/** What you're standing at: a stall, by its number, the desk (-1), or nothing. */
export function shelterSpot(): number | null {
  if (!inShelter() || !game.me) return null; const x = game.me.pos.x - ROOM.x, z = game.me.pos.z - ROOM.z;
  if (Math.abs(x - SHELTER_DESK.x) < 1.5 && Math.abs(z - SHELTER_DESK.z - 1.1) < .8) return -1;
  if (z > STALL.front + 1.5) return null; const n = STALL.x.findIndex(q => Math.abs(q - x) < 1.225); return n < 0 ? null : n;
}
