// The garden beds on your own island (hamilton 2027-01-02): what grows in them, and the action button beside one. Planting opens a
// window of seeds, watering and picking happen at once. The numbers and rules are core/farm.ts; the room server has the last word
// (`farm` messages), and only once it has said yes do you pay for seeds or get the harvest.
import * as THREE from 'three';
import { game } from '../core/state';
import { AREA } from '../area/state';
import { BASKET } from '../core/fish';
import { CROPS, CROP_BY, XP_HARVEST, cropArt, growth, waitSays, type FarmNews, type Growth } from '../core/farm';
import { mesh, tm } from '../render/materials';
import { groundY } from '../world/terrain';
import { renderObjs } from '../world/objects';
import { saveLocalCivic } from '../world/permits';
import { isIslander } from '../world/townhall';
import { myId, srv } from '../town/roles';
import { NET } from '../net/room';
import { wNow } from './thomas';
import { addPart, puff, toast, V } from './critters';
import { fireNear, fireTop } from './campfire';
import { cam } from '../render/scene';
import { gW, gH } from '../core/screen';
import { isPermit } from '../core/papers';
import { earnXP, gainCoins } from './combat';
import { addFish, fishCount, fishing } from './fishing';
import { sfx, sfxVol } from '../audio/sound';
import { cardMenu, openCards, says } from '../ui/cards';
import { closeModals } from '../ui/modals';

/* ---------- what it looks like ---------- */
const BALL = new THREE.SphereGeometry(1, 12, 9), STICK = new THREE.CylinderGeometry(.7, 1, 1, 7), CONE = new THREE.ConeGeometry(1, 1, 10);
type V3 = [number, number, number];
function bit(g: THREE.Object3D, geo: THREE.BufferGeometry, c: string, at: V3, s: V3, rx = 0, rz = 0, ry = 0): void { const m = mesh(geo, tm(c)); m.position.set(...at); m.scale.set(...s); m.rotation.set(rx, ry, rz); g.add(m); }
/** One plant, full size. ripe: with what you pick on it. */
function plant(k: string, ripe: boolean): THREE.Group {
  const g = new THREE.Group(), [c, , leaf] = CROP_BY[k].c;
  if (k === 'carrot') { for (let i = 0; i < 5; i++) { const a = i * 1.257; bit(g, BALL, leaf, [Math.cos(a) * .07, .15, Math.sin(a) * .07], [.03, .16, .03], Math.sin(a) * .5, -Math.cos(a) * .5); } if (ripe) bit(g, BALL, c, [0, .02, 0], [.08, .07, .08]); }
  else if (k === 'tomato') { bit(g, STICK, '#a8703f', [0, .33, 0], [.02, .66, .02]); for (const [x, y, z, s] of [[0, .2, 0, .17], [.05, .38, .03, .15], [-.03, .54, -.02, .11]]) bit(g, BALL, leaf, [x, y, z], [s, s * .8, s]); if (ripe) for (const [x, y, z] of [[.15, .24, .07], [-.13, .32, .09], [.02, .46, .13], [-.06, .2, -.15]]) bit(g, BALL, c, [x, y, z], [.065, .06, .065]); }
  else if (k === 'corn') { bit(g, STICK, leaf, [0, .45, 0], [.03, .9, .03]); for (let i = 0; i < 4; i++) { const a = i * 1.7; bit(g, BALL, leaf, [Math.cos(a) * .12, .28 + i * .15, Math.sin(a) * .12], [.16, .02, .045], 0, .55, -a); } if (ripe) for (const e of [-1, 1]) bit(g, BALL, c, [e * .07, .5 + e * .07, .03], [.05, .13, .05], 0, -e * .3); }
  else { for (let i = 0; i < 6; i++) { const a = i * 1.047; bit(g, BALL, leaf, [Math.cos(a) * .3, .09, Math.sin(a) * .3], [.15, .035, .13], 0, .25, -a); } if (ripe) { for (let i = 0; i < 6; i++) { const a = i * 1.047; bit(g, BALL, c, [Math.cos(a) * .11, .17, Math.sin(a) * .11], [.13, .16, .13]); } bit(g, STICK, leaf, [0, .36, 0], [.03, .1, .03]); } }
  return g;
}
const SPOTS: Record<string, [number, number][]> = { pumpkin: [[-.33, 0], [.33, 0]], corn: [[-.42, -.3], [0, -.3], [.42, -.3], [-.42, .3], [0, .3], [.42, .3]] }, ROWS: [number, number][] = [-.3, .3].flatMap(z => [-.45, -.15, .15, .45].map((x): [number, number] => [x, z]));
/** How high the soil lies in a bed. */
const SOIL = .2;
/** What's in each bed now, and which drawing of it that is. */
interface Look { key: string; g: THREE.Group; drop: THREE.Group }
const looks = new WeakMap<THREE.Object3D, Look>();
function dropMesh(): THREE.Group { const g = new THREE.Group(); bit(g, BALL, '#5bb8ee', [0, 0, 0], [.11, .11, .11]); bit(g, CONE, '#5bb8ee', [0, .13, 0], [.095, .17, .095]); bit(g, BALL, '#ffffff', [-.04, .02, .085], [.025, .035, .02]); return g; }
const empty = (g: THREE.Object3D | null): void => { g?.parent?.remove(g); };
/** Every frame: the plants grow in small steps, a dry bed has a drop over it, and a ripe one sways. */
export function farmTick(): void {
  sign(); if (AREA.on || game.indoor) return; const now = wNow();
  for (const e of game.objList) {
    if (e.d.k !== 'plot') continue; const c = e.d.crop, s = c && CROP_BY[c.k] ? growth(c, now) : null, step = s ? Math.floor(s.grown * 8) : 0, key = s ? [c.k, step, s.ripe, s.thirsty].join() : ''; let l = looks.get(e.g);
    if (!l) { const d = dropMesh(); d.position.y = 1.15; e.g.add(d); looks.set(e.g, l = { key: '', g: new THREE.Group(), drop: d }); e.g.add(l.g); }
    if (l.key !== key) {
      empty(l.g); l.g = new THREE.Group(); l.key = key; l.g.position.y = SOIL; const wet = e.g.userData.soil as THREE.Mesh | undefined; if (wet) wet.material = tm(s && !s.thirsty ? '#5b3b28' : '#8a5f42');
      if (s) for (const [i, [x, z]] of (SPOTS[c.k] || ROWS).entries()) { const p = plant(c.k, s.ripe), k = .28 + .72 * step / 8; p.position.set(x, 0, z); p.rotation.y = i * 2.4; p.scale.setScalar(k * (.93 + (i * 37 % 10) * .014)); l.g.add(p); }
      e.g.add(l.g);
    }
    l.drop.visible = !!s?.thirsty; if (l.drop.visible) l.drop.position.y = 1.15 + Math.sin(game.T * 2.6 + e.d.x) * .06;
    l.g.rotation.z = s?.ripe ? Math.sin(game.T * 2.2 + e.d.x) * .025 : 0;
  }
}

/* ---------- the action button ---------- */
/** A small sign over the bed or campfire beside you, like the ones out in the worlds: what the action button does there. */
let tag: HTMLElement | null = null;
function sign(): void {
  const on = !AREA.on && !game.indoor && game.mode === 'play' && !game.mapOpen && !game.paused && !game.hp && !game.hall && !isPermit(game.P.eq) && game.P.eq !== 'camera' && !fishing(), d = on ? near() : null, f = on && !d ? fireNear() : null;
  const at = d ? { x: d.x, y: groundY(d.x, d.z) + 1.45, z: d.z } : f && f.d < 3 ? { x: f.x, y: fireTop(f), z: f.z } : null; if (at) V.set(at.x, at.y, at.z).project(cam);
  if (!at || V.z > 1) { if (tag) tag.className = 'atag hide'; return; } if (!tag) { tag = document.createElement('div'); document.querySelector('#says')!.appendChild(tag); }
  const s = d?.crop ? growth(d.crop, wNow()) : null, text = !d ? 'Cook' : !s ? 'Plant' : s.thirsty ? 'Water' : s.ripe ? 'Pick' : waitSays(s.left);
  if (tag.textContent !== text) tag.textContent = text; tag.className = 'atag'; tag.style.left = (V.x * .5 + .5) * gW() + 'px'; tag.style.top = (-V.y * .5 + .5) * gH() + 'px';
}
const near = () => { const m = game.me; let best: any = null, bd = 1.9; if (!m) return null; for (const e of game.objList) if (e.d.k === 'plot') { const d = Math.hypot(e.d.x - m.pos.x, e.d.z - m.pos.z); if (d < bd) { bd = d; best = e.d; } } return best; };
const send = (o: object): void => { if (NET.away) { toast('The garden has to wait until you\'re back online'); return; } srv({ t: 'farm', ...o }); };
const room = (k: string): boolean => fishCount() + CROP_BY[k].gives <= BASKET;
/** What the button does at the garden bed beside you. */
export function farmTarget(): { area: true; nohit: true; label: string; act: () => void } | null {
  if (AREA.on || game.indoor || game.hp || game.placing) return null; const d = near(); if (!d) return null; const on = (label: string, act: () => void) => ({ area: true as const, nohit: true as const, label, act });
  const c = d.crop, q = c && CROP_BY[c.k]; if (!q) return on('plant something', () => { if (!isIslander()) toast('Only islanders can plant here'); else openSeeds(d.id); });
  const s: Growth = growth(c, wNow());
  if (s.thirsty) return on('water the ' + q.many, () => send({ op: 'water', id: d.id }));
  if (s.ripe) return on('pick the ' + q.many, () => { if (!isIslander()) toast('Only islanders can pick these'); else if (!room(q.k)) toast(`Your food basket needs room for ${q.gives} more`); else send({ op: 'pick', id: d.id }); });
  return on('look at the ' + q.many, () => toast(`The ${q.many} ${c.n < q.waters ? 'need water again' : 'are ripe'} in ${waitSays(s.left)}`));
}

/* ---------- seeds ---------- */
const SEEDS = cropArt(CROPS[0]);
function openSeeds(bed: string): void {
  openCards(cardMenu('mSeeds', 'What will you plant?', SEEDS, CROPS.map((q, i) => ({ k: q.k, pic: cropArt(q), name: q.many[0].toUpperCase() + q.many.slice(1), c: ['#ffad5a', '#ff8a8f', '#ffd45e', '#ffc08a'][i] })), k => {
    const q = CROP_BY[k], b = document.createElement('button'), lack = q.seed - (game.P.coins || 0); b.className = 'btn sun'; b.type = 'button'; b.disabled = lack > 0; b.textContent = lack > 0 ? `You need ${lack} more coin${lack === 1 ? '' : 's'}` : `Plant for ${q.seed} coins`;
    b.onclick = () => { closeModals(); send({ op: 'plant', id: bed, k }); };
    const tell = (v: typeof q) => `Water ${v.waters} times, ${v.waters * v.mins} min in all. You pick ${v.gives}, worth ${v.p} coins each`;
    return [says(q.n, tell(q), CROPS.map(tell)), b];
  }, ''));
}

/** Somebody planted, watered or picked, and the island says it's so. */
export function onFarm(m: FarmNews): void {
  const o = (game.civic.objs || []).find((q: any) => q.id === m.id), q = CROP_BY[m.k]; if (!o || !q) return;
  if (m.crop) o.crop = m.crop; else delete o.crop; renderObjs(false); saveLocalCivic();
  const mine = m.by === myId(); if (AREA.on || game.indoor && !mine) return; const vol = mine ? 1 : sfxVol(o.x, o.z), y = groundY(o.x, o.z);
  if (m.op === 'plant') { puff(o.x, o.z, '#8a5f42', 8); sfx('pop', .7 * vol, .8); if (mine) gainCoins(-q.seed); }
  else if (m.op === 'water') { for (let i = 0; i < 22; i++) addPart(o.x + (Math.random() - .5) * 1.2, y + 1.1 + Math.random() * .5, o.z + (Math.random() - .5) * 1, 0, -.5 - Math.random(), 0, .5, '#7cc8f2'); sfx('step_water', .8 * vol, 1.2); }
  else { puff(o.x, o.z, q.c[0], 14); sfx('pop', vol, 1.2); if (mine) { let n = 0; while (n < q.gives && addFish('v:' + q.k)) n++; earnXP(XP_HARVEST); toast(`You picked ${n} ${n === 1 ? q.n.toLowerCase() : q.many}! Sell them to a merchant, or cook them at a campfire`); } }
}
