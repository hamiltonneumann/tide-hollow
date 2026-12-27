// The bank: a building the mayor gets from New Constructions, with a counter that keeps everyone's lifetime achievements
// (core/deeds.ts). It holds no money. It stands on a 4 by 4 plot and is kept with the island's other homes, as
// game.civic.npc.bank, so placing it, its door and the shovel work the way they do for Thomas's house.
import * as THREE from 'three';
import { game } from '../core/state';
import { DEEDS, medals, nextMedal } from '../core/deeds';
import { lifeOf } from '../save/life';
import { addOutline, mesh, tm } from '../render/materials';
import { FB, FC, FURN, fCanvas, fPut } from '../render/furniture';
import { feltify } from '../render/felt';
import { detailed, nightMat, LAMPLIGHT } from '../render/night';
import { ROOM } from './terrain';
import { closeModals, openModal } from '../ui/modals';
import { tapSound } from '../audio/sound';

const GOLD = '#ffc93c', DARK = '#3a2342', CREAM = '#fff6e2', GREEN = '#3f9d6b', WOOD = '#8b5a3c', TOP = '#a8703f', STONE = '#e8dcc6', STEEL = '#c6cedb', IRON = '#8d97a8';
/** Where whoever works here stands, behind the counter and facing the door. Measured from the middle of the room. */
export const BANK_CLERK = { x: 0, z: -2.6, yaw: 0 };
const COUNTER_Z = -1.6;

/* ---------- outside ---------- */
export function bankMesh(ghost?: boolean): THREE.Group {
  const g = new THREE.Group(), M = (c: string) => { const m = tm(c); if (!ghost) return m; const q = m.clone(); q.transparent = true; q.opacity = .55; q.depthWrite = false; return q; };
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, line = true) => { const o = mesh(geo, m, line); o.position.set(x, y, z); g.add(o); return o; };
  const gable = (w: number, h: number, d: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
  put(new THREE.BoxGeometry(3.8, .24, 3.3), M(STONE), 0, .12, .1);
  put(new THREE.BoxGeometry(3.3, 2.7, 2.4), ghost ? M(CREAM) : detailed(CREAM, 'planks', 1.5, 2), 0, .24 + 1.35, -.2);
  const roof = put(gable(3.9, 1.15, 3.3), ghost ? M(GREEN) : detailed(GREEN, 'tiles', .62, .62), 0, 3.2, -1.65); roof.name = 'roof';
  put(new THREE.BoxGeometry(3.8, .3, .8), M(CREAM), 0, 3.06, 1.3); put(gable(3.7, 1.05, .12), M(CREAM), 0, 3.2, 1.62); // the beam over the porch, and the front of the gable
  const coin = put(new THREE.CylinderGeometry(.34, .34, .1, 24), M(GOLD), 0, 3.6, 1.76); coin.rotation.x = Math.PI / 2; put(new THREE.BoxGeometry(.09, .36, .05), M('#b97a12'), 0, 3.6, 1.83, false);
  for (const x of [-1.6, -.72, .72, 1.6]) { put(new THREE.CylinderGeometry(.13, .16, 2.55, 12), M('#ffffff'), x, .24 + 1.32, 1.42); for (const y of [.33, 2.84]) put(new THREE.BoxGeometry(.4, .16, .4), M(STONE), x, y, 1.42); }
  for (const e of [-1, 1]) for (const o of [put(new THREE.BoxGeometry(.5, 2.15, .08), M(WOOD), e * .25, .24 + 1.075, 1.02), put(new THREE.BoxGeometry(.02, 2.15, .1), M('#5e3a24'), e * .01, .24 + 1.075, 1.04, false), put(new THREE.SphereGeometry(.06, 8, 6), M(GOLD), e * .14, 1.3, 1.09, false)]) o.name = e < 0 ? 'leafL' : 'leafR';
  for (const e of [-1, 1]) { put(new THREE.BoxGeometry(.5, .95, .06), ghost ? M('#7fd3e6') : nightMat('#7fd3e6', LAMPLIGHT), e * 1.1, 1.75, 1.01); for (const dx of [-.12, .12]) put(new THREE.BoxGeometry(.035, .95, .04), M(IRON), e * 1.1 + dx, 1.75, 1.05, false); }
  put(new THREE.BoxGeometry(1.7, .12, .4), M('#d9b779'), 0, .06, 1.9);
  if (!ghost) { feltify(g); addOutline(g); } return g;
}

/* ---------- inside: pieces of furniture, laid out in the plain 10 by 10 room ---------- */
const sign = (t: string, w: number, h: number) => fCanvas(w, h, (x: CanvasRenderingContext2D) => { x.fillStyle = '#2f7a53'; x.fillRect(0, 0, w, h); x.strokeStyle = GOLD; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = CREAM; x.font = `800 ${Math.round(h * .5)}px Fredoka, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 3); }, .4);
const stack = (q: THREE.Group, x: number, y: number, z: number, n: number) => { for (let i = 0; i < n; i++) fPut(q, FC(.1, .1, .045, 14), i % 2 ? '#f2b52e' : GOLD, x + (i % 3 - 1) * .008, y + .022 + i * .048, z, { cast: false }); };
Object.assign(FURN, {
  bankShell: { name: 'Bank panelling', cat: 'build', foot: [], make() { // marble tiles, and green panels over the back wall
    const q = new THREE.Group(), t = fCanvas(512, 512, (x: CanvasRenderingContext2D, w: number) => { const s = w / 8; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#f1e6d2' : '#a9cdb9'; x.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); } }, .5);
    fPut(q, FB(9.96, .02, 9.96), new THREE.MeshToonMaterial({ map: t }), 0, .012, 5, { cast: false });
    fPut(q, FB(10, 3.1, .1), '#6cc398', 0, 1.55, .08, { cast: false }); fPut(q, FB(10, .16, .2), CREAM, 0, 2.98, .16); fPut(q, FB(10, .3, .16), WOOD, 0, .15, .16);
    for (const x of [-4.7, -2.1, 2.1, 4.7]) { fPut(q, FB(.42, 2.7, .16), CREAM, x, 1.5, .18); fPut(q, FB(.56, .16, .24), GOLD, x, 2.8, .2); } return q; } },
  bankCounter: { name: 'Bank counter', cat: 'civic', foot: [-2.2, -1.1, 0, 1.1, 2.2].map(x => [x, 0, .6]), make() {
    const q = new THREE.Group(); fPut(q, FB(5.4, 1, .85), TOP, 0, .5, 0); fPut(q, FB(5.6, .1, 1.05), CREAM, 0, 1.05, 0); fPut(q, FB(5.45, .14, .9), WOOD, 0, .07, 0); for (let i = -2; i <= 2; i++) fPut(q, FB(.86, .62, .04), GREEN, i * 1.05, .55, .44, { cast: false });
    for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) fPut(q, FC(.022, .022, .8, 8), GOLD, e * (1.2 + i * .26), 1.5, 0); fPut(q, FB(1.6, .08, .12), WOOD, e * 1.85, 1.93, 0); } // brass bars either side of an open middle
    const book = fPut(q, FB(.7, .05, .46), CREAM, 0, 1.13, .1, { rx: .12 }); book.name = 'book'; fPut(q, FB(.03, .06, .46), '#c8505a', 0, 1.14, .1, { rx: .12, cast: false }); stack(q, -.72, 1.1, .1, 6); stack(q, -.92, 1.1, .22, 3); stack(q, .76, 1.1, .2, 4);
    return q; } },
  bankSign: { name: 'Bank sign', cat: 'wall', wall: true, foot: [], make() { const q = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .62), new THREE.MeshBasicMaterial({ map: sign('Achievements', 512, 100) })); m.position.z = .28; q.add(m); return q; } },
  vault: { name: 'Vault door', cat: 'civic', foot: [[0, .2, .9]], make() {
    const q = new THREE.Group(), y = 1.3; fPut(q, FB(2.5, 2.5, .3), IRON, 0, 1.27, .2); const disc = (r: number, d: number, c: string, z: number) => fPut(q, FC(r, r, d, 32), c, 0, y, z, { rx: Math.PI / 2 }); disc(1.08, .2, '#6b7280', .4); disc(.96, .2, STEEL, .5); disc(.58, .06, '#e3e8ef', .63);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; fPut(q, FC(.06, .06, .08, 10), GOLD, Math.cos(a) * .78, y + Math.sin(a) * .78, .62, { rx: Math.PI / 2, cast: false }); }
    fPut(q, new THREE.TorusGeometry(.36, .045, 8, 24), GOLD, 0, y, .78); for (let i = 0; i < 3; i++) fPut(q, FB(.8, .06, .06), GOLD, 0, y, .76, { rz: i * Math.PI / 3 }); return q; } },
  coinSacks: { name: 'Sacks of coins', cat: 'decor', foot: [[0, 0, .55]], make() {
    const q = new THREE.Group(); for (const [x, z, s] of [[-.3, 0, 1], [.32, .08, .85], [0, .42, .7]]) { const b = fPut(q, new THREE.SphereGeometry(.36 * s, 14, 10), '#d9b779', x, .32 * s, z); b.scale.y = .95; fPut(q, FC(.17 * s, .09 * s, .2 * s, 10), '#d9b779', x, .74 * s, z); fPut(q, FC(.11 * s, .11 * s, .05, 10), '#c8505a', x, .66 * s, z); fPut(q, FC(.13 * s, .13 * s, .02, 16), GOLD, x, .36 * s, z + .35 * s, { rx: Math.PI / 2, cast: false }); }
    stack(q, .55, 0, .55, 4); stack(q, -.5, 0, .5, 2); return q; } },
  ropePosts: { name: 'Rope and posts', cat: 'decor', foot: [[-.8, 0, .2], [0, 0, .2], [.8, 0, .2]], make() {
    const q = new THREE.Group(); for (const e of [-.8, .8]) { fPut(q, FC(.17, .2, .06), GOLD, e, .03, 0); fPut(q, FC(.035, .035, .9, 8), GOLD, e, .48, 0); fPut(q, new THREE.SphereGeometry(.075, 10, 8), GOLD, e, .96, 0); }
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0); fPut(q, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-.8, .84), v(-.4, .66), v(0, .6), v(.4, .66), v(.8, .84)]), 20, .04, 7, false), '#c8505a', 0, 0, 0); return q; } },
});
/** The room's layout, in the same form as the other rooms (NPC_ROOMS in rooms.ts). */
export const BANK_ROOM: any[][] = [
  ['bankShell', 0, -5], ['vault', 0, -4.85], ['coinSacks', -2.9, -4.1], ['coinSacks', 3.1, -4.1, .4], ['bankCounter', 0, COUNTER_Z], ['bankSign', 0, -4.98, 0, { y: 2.9 }],
  ['ropePosts', -1.5, 1.2, Math.PI / 2], ['ropePosts', 1.5, 1.2, Math.PI / 2], ['bench', -4.2, 1.6, -Math.PI / 2], ['bench', 4.2, 1.6, Math.PI / 2], ['plant', -4.3, 4.2, 0, { s: .85 }], ['plant', 4.3, 4.2, 0, { s: .85 }], ['window', -4.98, -1.4, Math.PI / 2, { y: 2.05 }], ['window', 4.98, -1.4, -Math.PI / 2, { y: 2.05 }],
  ['pendantLamp', -2.2, .4, 0, { y: 3.1 }], ['pendantLamp', 2.2, .4, 0, { y: 3.1 }],
];
export const inBank = (): boolean => !!game.indoor && game.indoor.h.npc === 'bank';
/** Standing at the counter? */
export const atCounter = (): boolean => inBank() && !!game.me && Math.abs(game.me.pos.x - ROOM.x) < 2.6 && Math.abs(game.me.pos.z - (ROOM.z + COUNTER_Z + 1.2)) < 1;

/* ---------- your lifetime achievements ---------- */
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const COLS = ['#d8d2c8', '#d08a4e', '#c3ccd8', GOLD];
const medal = (n: number) => `<svg viewBox="0 0 32 32" stroke="${DARK}" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l3 9h-6zM23 3h-6l-3 9h6z" fill="${n ? '#4d9bff' : '#eee8dd'}"/><circle cx="16" cy="20" r="9" fill="${COLS[n]}"/><path d="M16 15l1.600 3.200 3.500.500-2.500 2.500.600 3.500L16 23l-3.200 1.700.600-3.500-2.500-2.500 3.500-.500z" fill="${n ? '#fffaf0' : 'none'}" stroke-width="1.300"/></svg>`;
let box: HTMLElement | null = null;
export function openBank(): void {
  if (!box) { box = el('div', 'modal hide'); box.id = 'mBank'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  const life = lifeOf(), c = el('div', 'card'), x = el('button', 'x', '×'), list = el('div', 'bklist'), feats = DEEDS.filter(d => d.at), won = feats.reduce((s, d) => s + medals(d, life[d.k] || 0), 0);
  x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); c.append(x, el('h2', '', 'Lifetime achievements'), el('p', 'muted', `Everything you've done, on all your islands. ${won} of ${feats.length * 3} medals.`));
  for (const d of DEEDS) {
    const n = life[d.k] || 0, m = medals(d, n), next = nextMedal(d, n), r = el('div', 'bkrow'), i = el('i'), t = el('div', 'bkt'), b = el('b', '', n.toLocaleString()); r.dataset.deed = d.k;
    if (d.at) i.innerHTML = medal(m); t.append(el('span', '', d.n));
    if (next) { const bar = el('div', 'bkbar'), f = el('i'); f.style.width = next.k * 100 + '%'; bar.append(f); t.append(bar, el('small', '', `${next.name} at ${next.at.toLocaleString()}`)); } else if (d.at) t.append(el('small', '', 'All three medals won!'));
    r.append(i, t, b); list.append(r);
  }
  c.append(list); box.replaceChildren(c); openModal('mBank'); tapSound();
}
