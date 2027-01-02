// The page in your animal's passport where you dress it up (hamilton 2027-01-02): hats, colors for its gear, and a knife or a badge
// (core/petwear.ts). What you pick goes straight on the animal in the picture. Locked ones are greyed out, and a tap says how to get them.
import * as THREE from 'three';
import { game } from '../core/state';
import { esc } from '../core/util';
import { hasThing, thingHow, type PetMine } from '../core/petopen';
import { isFree, PET_TINTS, thingKey, thingsFor, type Part } from '../core/petwear';
import type { Pet } from '../core/wild';
import { petsMade } from '../entities/wild';
import { petThing } from '../entities/petgear';
import { toast } from '../entities/critters';
import { tapSound } from '../audio/sound';
import { lifeOf } from '../save/life';
import { store } from '../save/store';
import { myStripes } from '../save/stripes';
import { NET } from '../net/room';
import { OL } from '../render/materials';
import { PADLOCK } from './icons';
import { passScene, PS } from './passport';

const at = (id: string) => document.getElementById(id)!, PARTS: Part[] = ['h', 't', 's'];
let part: Part = 'h', onPick: (p: Pet) => void = () => {}, drew: () => void = () => {}, wired = false, tell = 0;
const mine = (): Pet | null => game.P.pet || null;
const have = (): PetMine => { const { lv, beat, got } = myStripes(); return { lv, beat, got, life: lifeOf(), pets: petsMade() }; };
/** What's yours for this part that you haven't looked at yet. */
function fresh(p: Pet, q: Part): string[] { const m = have(), feral = p.j === 'feral', seen = game.P.petSeen || []; return Object.entries(thingsFor(q, feral)).filter(([id, t]) => !isFree(t) && hasThing(t, m) && !seen.includes(thingKey(q, feral, id))).map(([id]) => id); }
const dotOn = (e: HTMLElement, on: boolean) => { e.querySelector('.nb')?.remove(); if (on) e.insertAdjacentHTML('beforeend', '<b class="nb"></b>'); };
/** The dot on Customize, when there's something new in there. */
export function petWearDot(): void { const p = mine(); dotOn(at('ppWearGo'), !!p && PARTS.some(q => fresh(p, q).length > 0)); }

const pics = new Map<string, string>();
/** A hat, knife or badge by itself, drawn once with the passport's renderer. */
function picture(q: 'h' | 's', feral: boolean, id: string): string {
  const key = thingKey(q, feral, id), had = pics.get(key); if (had) return had; passScene();
  const g = petThing(q, feral, id), others = PS.scene.children.filter((o: THREE.Object3D) => (o as THREE.Group).isGroup && o.visible); for (const o of others) o.visible = false;
  PS.scene.add(g); g.updateMatrixWorld(true); const x = new THREE.Box3().setFromObject(g), c = x.getCenter(new THREE.Vector3()), s = x.getSize(new THREE.Vector3()); if (feral && q === 's') { g.rotation.z = .5; g.position.copy(c).sub(c.clone().applyEuler(g.rotation)); } const far = Math.max(s.x, s.y) / 2 / Math.tan(Math.PI / 12) * 1.06 + s.z / 2 * (q === 'h' ? .8 : 1), w = OL.w.value, a = OL.asp.value;
  PS.r.setSize(104, 104, false); PS.cam.aspect = 1; PS.cam.updateProjectionMatrix(); PS.cam.position.set(c.x, c.y + (q === 'h' ? far * .16 : 0), c.z + far); PS.cam.lookAt(c); OL.w.value = .035; OL.asp.value = 1; PS.r.render(PS.scene, PS.cam); const url = PS.r.domElement.toDataURL();
  OL.w.value = w; OL.asp.value = a; PS.w = 0; PS.scene.remove(g); for (const o of others) o.visible = true; drew(); pics.set(key, url); return url;
}
const NONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M6 18 18 6"/></svg>';
function draw(): void {
  const p = mine(); if (!p) return; const feral = p.j === 'feral', m = have(), all = Object.entries(thingsFor(part, feral)), news = fresh(p, part), now = p[part] || '';
  const pic = (id: string) => part === 't' ? `<span class="pwc">${PET_TINTS[id].c.map(c => `<b style="background:${c}"></b>`).join('')}</span>` : `<img alt="" src="${picture(part, feral, id)}">`;
  const cell = (id: string, n: string, inside: string, how = '') => `<button type="button" class="ccell${now === id && !how ? ' on' : ''}" data-id="${id}"${how ? ` data-lock aria-label="${esc(n)}, locked. ${esc(how)}"` : ` aria-pressed="${now === id}"`}><i class="cpic">${inside}${how ? `<b class="plk">${PADLOCK}</b>` : ''}</i><span>${esc(n)}</span>${news.includes(id) ? '<i class="nb"></i>' : ''}</button>`;
  const open = all.filter(([, t]) => hasThing(t, m)), shut = all.filter(([, t]) => !hasThing(t, m));
  at('pwGrid').innerHTML = cell('', part === 'h' ? 'No hat' : 'Original', NONE) + open.map(([id, t]) => cell(id, t.n, pic(id))).join('') + shut.map(([id, t]) => cell(id, t.n, pic(id), thingHow(t))).join('');
  if (news.length) { game.P.petSeen = [...(game.P.petSeen || []), ...news.map(id => thingKey(part, feral, id))]; store.set('th_player', game.P); }
  at('pwTabs').innerHTML = PARTS.map(q => `<button type="button" data-part="${q}" aria-pressed="${q === part}"${q === part ? ' class="on"' : ''}>${q === 'h' ? 'Hats' : q === 't' ? 'Colors' : feral ? 'Knives' : 'Badges'}${q !== part && fresh(p, q).length ? '<b class="nb"></b>' : ''}</button>`).join('');
}
function pick(id: string): void {
  const p = mine(); if (!p) return; const t = thingsFor(part, p.j === 'feral')[id]; tapSound(); if (id && !hasThing(t, have())) { toast(`${t.n}: ${thingHow(t).replace(/^./, c => c.toLowerCase())}`); return; }
  const q: Pet = { ...p }; if (id) q[part] = id; else delete q[part]; game.P.pet = q; game.P.app.pet = { ...q }; store.set('th_player', game.P); onPick(q);
  for (const b of at('pwGrid').querySelectorAll<HTMLElement>('.ccell')) { const on = b.dataset.id === id; b.classList.toggle('on', on); if (!b.hasAttribute('data-lock')) b.setAttribute('aria-pressed', String(on)); }
  clearTimeout(tell); tell = window.setTimeout(() => { if (game.me) NET.send({ t: 'look', app: game.P.app, name: game.P.username }); }, 700); // friends see it once you've stopped trying things on
}
/** Shows the page. `picked` puts it on the animal in the picture, and `redraw` is called when that picture has to be set up again. */
export function showPetWear(picked: (p: Pet) => void, redraw: () => void): void {
  onPick = picked; drew = redraw; if (!wired) { wired = true;
    at('pwTabs').onclick = e => { const q = (e.target as Element).closest<HTMLElement>('[data-part]')?.dataset.part as Part | undefined; if (q) { part = q; tapSound(); draw(); at('pwGrid').scrollTop = 0; } };
    at('pwGrid').onclick = e => { const b = (e.target as Element).closest<HTMLElement>('[data-id]'); if (b) pick(b.dataset.id!); };
  }
  draw(); at('pwGrid').scrollTop = 0;
}
