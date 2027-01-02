// The cave on your island (hamilton 2027-01-02): the way down into The Shifting Dungeon, where Sailor Sam used to take you. Anyone who lives here
// builds it from the construction permit, one to an island. At its mouth you're asked if you want to go in, yes or no. Friends who go in after you
// land in the same rooms (`delve` messages, delveInto in server/src/index.js). The chest beside it has what you found (ui/haul.ts).
import { game } from '../core/state';
import { esc } from '../core/util';
import { DELVE } from '../core/delve';
import { haulCount } from '../core/haul';
import { AREA } from '../area/state';
import type { AreaTarget } from '../area/play';
import { travel } from '../area/explore';
import { hazeTick } from '../area/ways';
import { PROPS } from '../area/props';
import { NET } from '../net/room';
import { cam } from '../render/scene';
import { gH, gW } from '../core/screen';
import { toast, V } from '../entities/critters';
import { sfx } from '../audio/sound';
import { inTalk } from '../camera/talkcam';
import { answerRow } from '../ui/answers';
import { closeModals, openModal } from '../ui/modals';
import { openHaul } from '../ui/haul';
import { WORLD_ICON } from '../ui/icons';
import { CAVE } from '../core/cave';
import { groundY } from './terrain';
import { sailing } from './voyage';

const cave = (): any => AREA.on ? null : game.objList.find(e => e.d.k === 'cave') || null;
/** A spot of it, out on the island. */
function spot(d: any, q: { x: number; z: number }): { x: number; z: number } { const c = Math.cos(d.rot || 0), s = Math.sin(d.rot || 0); return { x: d.x + q.x * c + q.z * s, z: d.z - q.x * s + q.z * c }; }
const far = (q: { x: number; z: number }): number => Math.hypot(q.x - game.me!.pos.x, q.z - game.me!.pos.z);
const free = (): boolean => !!game.me && game.mode === 'play' && !game.me.sit && !game.indoor && !game.hp && !game.placing && !game.hall;

/** Coming back up, you step out of its mouth instead of off the ship. */
export function stepOut(): void {
  if (!AREA.fromCave) return; AREA.fromCave = false; const e = cave(), me = game.me; if (!e || !me) return;
  const p = spot(e.d, { x: CAVE.mouth.x, z: CAVE.mouth.z + 1.6 }); me.pos.set(p.x, groundY(p.x, p.z), p.z); me.yaw = e.d.rot || 0;
}

/* ---------- going in ---------- */
const NO = '<svg viewBox="0 0 32 32" stroke="#cf5fa3" stroke-width="4.500" stroke-linecap="round"><path d="M9 9l14 14M23 9 9 23"/></svg>';
function ask(): void {
  let box = document.getElementById('mCave');
  if (!box) {
    box = document.createElement('div'); box.id = 'mCave'; box.className = 'modal hide';
    box.innerHTML = `<div class="card"><h2>Enter ${esc(DELVE.name)}?</h2><p class="muted">New rooms every time. There's no food or health down there, so bring your own. What you find waits in the chest outside.</p><div class="answers">${answerRow({ icon: WORLD_ICON.delve, title: 'Yes, go in', color: 'leaf', attrs: 'data-cave="1"' })}${answerRow({ icon: NO, title: 'No, stay here', color: 'pink', attrs: 'data-cave=""' })}</div></div>`;
    document.getElementById('mShare')!.after(box);
    box.addEventListener('click', e => { if (e.target === box) { closeModals(); return; } const b = (e.target as Element).closest<HTMLElement>('[data-cave]'); if (!b) return; closeModals(); if (b.dataset.cave) enter(); });
  }
  openModal('mCave');
}
let askedT = -1e4;
function enter(): void {
  if (!NET.on || NET.away) { toast('The dungeon needs the online game'); return; } const e = cave(), now = performance.now(); if (!e || now - askedT < 4000) return; askedT = now;
  // friends waiting beside you count towards how hard it is: they're coming too
  const crew = 1 + game.bots.filter(b => b.net && !b.inside && Math.hypot(b.pos.x - e.d.x, b.pos.z - e.d.z) < 9).length; NET.send({ t: 'delve', crew });
}
/** The room server's answer, or that a friend went in. */
export function delveMsg(m: any): void {
  if (m.id) { sfx('swish', .8, .7); travel(m.id, '#8f6bff'); return; }
  if (m.name) { sailing(m.by); toast(m.name + ' went into the dungeon. Enter the cave to join in!'); }
}

/* ---------- the action button, and a small sign over each part ---------- */
export function caveTarget(): AreaTarget | null {
  const e = free() && cave(); if (!e) return null; const box = far(spot(e.d, CAVE.chest)), way = far(spot(e.d, CAVE.mouth));
  if (box < 1.7 && box < way) return { area: true, nohit: true, label: 'open the dungeon chest', act: () => openHaul(e.g) };
  return way < 1.9 ? { area: true, nohit: true, label: 'enter the cave', act: ask } : null;
}
const tags: HTMLElement[] = [];
export function caveTick(): void {
  const e = cave(); if (e) { hazeTick(game.T); for (const t of e.g.userData.torches || []) PROPS.torch.tick?.(t, game.T); }
  const on = !!e && free() && !game.paused && !game.mapOpen && !inTalk() && game.P.eq !== 'camera', n = haulCount(game.P.haul);
  [{ at: CAVE.mouth, y: 3.1, text: 'Dungeon' }, { at: CAVE.chest, y: 1.5, text: n ? `Chest: ${n}` : 'Chest' }].forEach((q, i) => {
    const p = on ? spot(e.d, q.at) : null, show = !!p && far(p) < 5; if (!show && !tags[i]) return; const t = tags[i] ||= document.getElementById('says')!.appendChild(document.createElement('div'));
    if (show) V.set(p!.x, groundY(e.d.x, e.d.z) + q.y, p!.z).project(cam); if (!show || V.z > 1) { t.className = 'atag hide'; return; }
    if (t.textContent !== q.text) t.textContent = q.text; t.className = 'atag'; t.style.left = (V.x * .5 + .5) * gW() + 'px'; t.style.top = (-V.y * .5 + .5) * gH() + 'px';
  });
}

/* ---------- a word about it, until there is one ---------- */
const HINTS = ['They say there are endless rooms under these islands. Build a _cave_ with the _construction permit_, and you could go and look!', 'I heard growling under my feet last night. Somebody ought to build a _cave_ and see what\'s down there.', 'Looking for a fight? There\'s a _Dungeon cave_ on the _construction permit_ at the town hall.', 'If you build that dungeon cave, pack plenty of food first. There\'s none down there!'];
/** What islanders say to get you to build one, or null once it stands. */
export const caveHint = (): string | null => AREA.on || !game.civic.th || (game.civic.objs || []).some(o => o.k === 'cave') ? null : HINTS[Math.floor(Math.random() * HINTS.length)];
