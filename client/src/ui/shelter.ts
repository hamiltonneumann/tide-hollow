// The animal shelter from the inside (hamilton 2026-12-27): your boarded animals pottering about in their stalls, and the window
// where you board one, take one along or let one go. Everybody sees their own animals here, and nothing about them is sent. Who
// is boarded is kept with your companion (entities/wild.ts, P.boarded); the building and the room are in world/shelter.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { clamp } from '../core/util';
import { bagOn, BOARD, can, JOB_NAME, rareName, speciesOf, type Pet } from '../core/wild';
import { animAnimal, dropAnimal, makeAnimal, type Animal } from '../entities/animals';
import { dress } from '../entities/petgear';
import { toast } from '../entities/critters';
import { boardPet, call, love, myPet, PAW, release, releaseBoarded, stalls, takeOut } from '../entities/wild';
import { OL } from '../render/materials';
import { scene } from '../render/scene';
import { doorSound, tapSound } from '../audio/sound';
import { decorRoom } from '../world/rooms';
import { inShelter, STALL, writeSign } from '../world/shelter';
import { groundY, ROOM } from '../world/terrain';
import { answerRow } from './answers';
import { ICON } from './icons';
import { penShot } from '../camera/pencam';
import { cardMenu, openCards, says, type Card } from './cards';
import { onHold } from './hold';
import { closeModals } from './modals';
import { words } from './room';
import { passScene, PS } from './passport';

/* ---------- in the stalls ---------- */
interface Guest { p: Pet; key: string; a: Animal; x: number; z: number; tx: number; tz: number; yaw: number; st: 'idle' | 'walk' | 'eat' | 'sit'; t: number }
const guests: (Guest | null)[] = Array(BOARD).fill(null), signs: string[] = []; let room: THREE.Group | null = null;
const keyOf = (p: Pet): string => [p.k + p.c + p.j, p.h, p.t, p.s].join('|');
const leave = (n: number): void => { const g = guests[n]; if (g) dropAnimal(g.a); guests[n] = null; };
function arrive(n: number, p: Pet): Guest {
  const a = makeAnimal(p.k, p.c); dress(a, p.j, bagOn(p) || '', p); scene.add(a.g); const x = STALL.x[n] + (n % 2 ? .3 : -.2), z = STALL.z + .15;
  return { p, key: keyOf(p), a, x, z, tx: x, tz: z, yaw: (n - 1.5) * -.3, st: 'idle', t: 1 + n * .8 };
}
/** What it gets up to, when you aren't at its fence: a few steps, a bite from the bowl, a sit down. */
function next(g: Guest, n: number): void {
  const r = Math.random(); if (r < .5) { g.st = 'walk'; g.t = 6; g.tx = STALL.x[n] + (Math.random() * 2 - 1) * STALL.half.x; g.tz = STALL.z + (Math.random() * 2 - 1) * STALL.half.z; }
  else if (r < .65) { g.st = 'eat'; g.t = 2.5 + Math.random() * 2; } else { g.st = r < .85 ? 'sit' : 'idle'; g.t = 3 + Math.random() * 5; }
}
function live(g: Guest, n: number, dt: number): void {
  const me = game.me!, met = pen?.n === n, wx = ROOM.x + g.x, wz = ROOM.z + g.z, dx = me.pos.x - wx, dz = me.pos.z - wz, near = Math.abs(dx) < 1.4 && dz < 3; let v = 0, look = 0; g.t -= dt;
  const face = (to: number, k: number) => { g.yaw += Math.atan2(Math.sin(to - g.yaw), Math.cos(to - g.yaw)) * Math.min(1, dt * k); };
  if (met && Math.hypot(STALL.x[n] - g.x, STALL.nose - g.z) > .06) { const ax = STALL.x[n] - g.x, az = STALL.nose - g.z, d = Math.hypot(ax, az), s = Math.min(d, 1.1 * dt); g.st = 'walk'; g.x += ax / d * s; g.z += az / d * s; v = 1.1; face(Math.atan2(ax, az), 8); } // over to the fence, to you
  else if (near || met) { g.st = 'idle'; g.t = 1.5; face(Math.atan2(dx, dz), 4); } // somebody's here!
  else if (g.st === 'walk') { const ax = g.tx - g.x, az = g.tz - g.z, d = Math.hypot(ax, az); if (d < .05 || g.t <= 0) { g.st = 'idle'; g.t = 1 + Math.random() * 2; } else { const s = Math.min(d, .55 * dt); g.x += ax / d * s; g.z += az / d * s; v = .55; face(Math.atan2(ax, az), 6); } }
  else if (g.t <= 0) next(g, n);
  if (!near && Math.hypot(dx, dz) < 6) look = clamp(Math.atan2(Math.sin(Math.atan2(dx, dz) - g.yaw), Math.cos(Math.atan2(dx, dz) - g.yaw)), -.8, .8);
  g.a.g.position.set(wx, groundY(ROOM.x, ROOM.z) + .05, wz); g.a.g.rotation.y = g.yaw; animAnimal(g.a, dt, game.T, v, { sit: g.st === 'sit', eat: g.st === 'eat', look: g.st === 'eat' ? 0 : look, wag: near ? 1 : .15 });
}
/** Each frame: whoever is boarded is in their stall while you're in the room, under a sign with their name. */
export function shelterTick(dt: number): void {
  const here = inShelter() && !!game.me && game.mode === 'play'; if (pen && (!here || game.hall || !stalls()[pen.n])) leavePen(); if (pen) meet(pen, dt); if (!here) { if (room) { room = null; for (let n = 0; n < BOARD; n++) leave(n); } return; }
  if (room !== decorRoom()) { room = decorRoom(); signs.length = 0; }
  stalls().forEach((p, n) => {
    if (guests[n] && (!p || guests[n]!.key !== keyOf(p))) leave(n); if (p) { const g = guests[n] ||= arrive(n, p); g.p = p; live(g, n, dt); }
    const name = p?.n || ''; if (signs[n] !== name) { const s = room?.getObjectByName('sign' + n) as THREE.Mesh | undefined; if (s) { writeSign((s.material as THREE.MeshBasicMaterial).map as THREE.CanvasTexture, name); signs[n] = name; } }
  });
}
/** The boarded animals you could tap on (npctap.ts): a tap makes a fuss of them. */
export function* penned(): Iterable<{ c: { g: THREE.Object3D; h: number }; x: number; z: number; talk: () => void }> {
  if (inShelter()) for (const g of guests) if (g) { const x = ROOM.x + g.x, z = ROOM.z + g.z, s = speciesOf(g.p.k)!; yield { c: { g: g.a.g, h: s.h }, x, z, talk: () => fuss(g) }; }
}
function fuss(g: Guest): void { if (g.a.hop > 0) return; const s = speciesOf(g.p.k)!, x = ROOM.x + g.x, z = ROOM.z + g.z; g.a.hop = .7; love(x, groundY(ROOM.x, ROOM.z) + s.h * .8, z, 7); call(s, x, z, 1.1); }
/** For the tests: who's in which stall, as drawn. */
export const shelterLook = () => guests.map((g, n) => g && { k: g.p.k, sign: signs[n], x: ROOM.x + g.x, z: ROOM.z + g.z });

/* ---------- at a stall or the desk ---------- */
/** What the action button says there. Nothing at an empty stall with nobody to put in it. */
export function shelterLabel(n: number): string { if (n < 0) return 'see your animals'; const p = stalls()[n], mine = myPet(); return p ? 'see ' + p.n : mine ? 'board ' + mine.n : ''; }
export function shelterAct(n: number): void { if (n < 0) openShelter(); else if (pen) { const g = guests[pen.n]; if (g) fuss(g); } else if (stalls()[n]) visit(n); else if (boardPet(n)) { doorSound(); visit(n); } }

/* ---------- up close at a pen ----------
   The camera comes in on the two of you (camera/pencam.ts), and what you can do is beside you, like in a talk. */
const HEART = '<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><path d="M16 27C7 20 4 16 4 11.5a6 6 0 0 1 12-1.5 6 6 0 0 1 12 1.5C28 16 25 20 16 27z" fill="#ff6b8f"/></svg>';
interface Pen { n: number; box: HTMLElement; free: boolean; t: number }
let pen: Pen | null = null;
function leavePen(): void { if (!pen) return; pen.box.remove(); pen = null; penShot(null); }
/** You step up to the fence and look at each other. */
function meet(q: Pen, dt: number): void {
  const m = game.me!, e = 1 - Math.exp(-dt * 7), to = Math.atan2(ROOM.x + STALL.x[q.n] - m.pos.x, ROOM.z + STALL.nose - m.pos.z); q.t += dt; m.pos.x += (ROOM.x + STALL.x[q.n] - m.pos.x) * e; m.pos.z += (ROOM.z + STALL.you - m.pos.z) * e; m.yaw += Math.atan2(Math.sin(to - m.yaw), Math.cos(to - m.yaw)) * e;
}
/** Your stick or keys while you're there (push: how hard). True: you stay. Letting go and pushing again walks away. */
export function penStay(push: number): boolean { if (!pen) return false; if (push < .15) { pen.free = true; return true; } if (!pen.free || pen.t < .4) return true; leavePen(); return false; }
/** Goes up to the animal in stall n. */
function visit(n: number): void {
  const p = stalls()[n]; if (!p) return; leavePen(); const mine = myPet(), box = document.createElement('div'), x = document.createElement('button'), name = document.createElement('h2'), say = document.createElement('p'), list = document.createElement('div');
  box.id = 'penBox'; x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Close'); x.onclick = leavePen; name.className = 'snm'; name.textContent = p.n; say.textContent = about(p); say.setAttribute('aria-live', 'polite'); list.className = 'answers';
  list.innerHTML = answerRow({ icon: PAW, title: mine ? 'Swap with ' + mine.n : 'Take along', color: 'leaf', attrs: 'id="penTake"' }) + answerRow({ icon: HEART, title: 'Pet ' + p.n, color: 'pink', attrs: 'id="penPet"' }) + answerRow({ icon: ICON.tree, title: 'Release', sub: 'Hold down', attrs: 'id="penFree"' });
  const at = (id: string) => list.querySelector<HTMLButtonElement>('#' + id)!; at('penTake').onclick = () => { if (fetchFrom(n)) { leavePen(); doorSound(); } }; at('penPet').onclick = () => { const g = guests[n]; if (g) fuss(g); };
  onHold(at('penFree'), () => { leavePen(); releaseBoarded(n); }, () => toast(`Hold it down to release ${p.n}`)); box.append(x, name, say, list); document.getElementById('mTown')!.before(box);
  pen = { n, box, free: false, t: 0 }; penShot({ x: ROOM.x + STALL.x[n], y: groundY(ROOM.x, ROOM.z) + .72, z: ROOM.z + (STALL.nose + STALL.you) / 2 }, STALL.x[n] > 0 ? -1 : 1); tapSound();
}
/** The one in stall n comes out to you, just this side of its fence. */
const fetchFrom = (n: number): boolean => takeOut(n, { x: ROOM.x + STALL.x[n], z: ROOM.z + STALL.front + .75 });
const about = (p: Pet): string => `${rareName(p.r)} ${JOB_NAME[p.j].toLowerCase()} ${speciesOf(p.k)!.n.toLowerCase()}. ${can(p)}`;

/* ---------- the window ---------- */
const pics = new Map<string, string>();
/** Its picture, drawn once with the passport's renderer. */
function picture(p: Pet): string {
  const b = bagOn(p) || '', id = keyOf(p) + b, had = pics.get(id); if (had) return had; passScene();
  const a = makeAnimal(p.k, p.c); dress(a, p.j, b, p); a.g.rotation.y = .6; animAnimal(a, 0, 0, 0); const others = PS.scene.children.filter((o: THREE.Object3D) => (o as THREE.Group).isGroup && o.visible); for (const o of others) o.visible = false;
  PS.scene.add(a.g); a.g.updateMatrixWorld(true); const x = new THREE.Box3().setFromObject(a.g), c = x.getCenter(new THREE.Vector3()), r = x.getSize(new THREE.Vector3()).length() / 2, far = r / Math.sin(Math.PI / 12) * .93, w = OL.w.value, s = OL.asp.value;
  PS.w = 0; PS.r.setSize(120, 120, false); PS.cam.aspect = 1; PS.cam.updateProjectionMatrix(); PS.cam.position.set(c.x, c.y + far * .2, c.z + far); PS.cam.lookAt(c); OL.w.value = .03; OL.asp.value = 1; PS.r.render(PS.scene, PS.cam); const url = PS.r.domElement.toDataURL();
  OL.w.value = w; OL.asp.value = s; dropAnimal(a); for (const o of others) o.visible = true; const pic = `<img alt="" src="${url}">`; pics.set(id, pic); return pic;
}
const button = (text: string, cls: string, go?: () => void, all: string[] = []): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.insertAdjacentHTML('beforeend', words(text, all)); if (go) b.onclick = go; return b; };
/** Your five animals: the one that's with you first, and then the stalls. */
export function openShelter(): void {
  const mine = myPet(), all = stalls(), HUE = ['#fff4dc', '#8fb0ff', '#c39bff', '#ffd45e'], free = '#e9dcc3';
  const card = (k: string, p: Pet | null, none: string): Card => ({ k, pic: p ? picture(p) : PAW, name: p ? p.n : none, c: p ? HUE[p.r] : free });
  const gone = (p: Pet, go: () => void) => { const b = button('Release', 'ghost trGo'); b.id = 'shFree'; onHold(b, () => { go(); openShelter(); }, () => toast(`Hold it down to release ${p.n}`)); return b; };
  // both buttons keep their places whichever card is picked: the same width whatever they say, and an empty spot where there's nothing to do
  const does = mine ? ['Board ' + mine.n, 'Swap with ' + mine.n] : ['Take along'], gap = (b: HTMLButtonElement) => { b.classList.add('gap'); b.disabled = true; b.setAttribute('aria-hidden', 'true'); return b; };
  const noGone = () => gap(button('', 'ghost', undefined, ['Release'])), noDoes = () => gap(button('', 'leaf', undefined, does));
  const lone = all.some(Boolean) ? 'Pick one of your animals to take it along.' : 'Win over a wild animal with food, and it comes with you.', free1 = mine ? `${mine.n} could stay here. You can come and visit any time.` : 'Room for another animal.';
  const every = [...all.map(p => p ? about(p) : free1), mine ? about(mine) : lone], tell = (name: string, text: string) => says(name, text, every);
  const boardIt = (n?: number) => { const b = button('Board ' + mine!.n, 'leaf', () => { if (boardPet(n)) { closeModals(); doorSound(); } }, does); b.id = 'shBoard'; return b; };
  const box = cardMenu('mShelter', 'Animal shelter', PAW, [card('me', mine, 'Nobody'), ...all.map((p, n) => card(String(n), p, 'Free stall'))], k => {
    if (k === 'me') return mine ? [tell(mine.n + ' is with you', about(mine)), gone(mine, release), all.some(p => !p) ? boardIt() : noDoes()] : [tell('Nobody is with you', lone), noGone(), noDoes()];
    const n = +k, p = all[n]; if (!p) return [tell('A free stall', free1), noGone(), mine ? boardIt(n) : noDoes()];
    const b = button(mine ? 'Swap with ' + mine.n : 'Take along', 'leaf', () => { if (fetchFrom(n)) { closeModals(); doorSound(); } }, does); b.id = 'shTake'; return [tell(p.n, about(p)), gone(p, () => releaseBoarded(n)), b];
  }, '');
  box.querySelector('[data-card="me"]')?.insertAdjacentHTML('beforeend', '<small class="shme">With you</small>'); openCards(box); tapSound();
}
