// The moment you level up (hamilton 2026-12-28: "Close-up, like talking"): the camera comes in on you cheering, the way it does when you talk to
// somebody, and beside you it says your new level and everything it opens. It stays until you tap, walk off or press a key. It never gets in the way:
// it waits until the fight, talk or catch you're in is over and you're standing still on dry land, and being hit ends it.
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { shownLv } from '../save/profile';
import { view } from '../camera/view';
import { inTalk } from '../camera/talkcam';
import { frameCatch } from '../camera/catchcam';
import { stage } from '../render/stage';
import { sfx } from '../audio/sound';
import { NET } from '../net/room';
import { inFight, ME } from '../entities/combat';
import { EMOTES } from '../entities/actions';
import { stopEmote } from '../entities/emotes';
import { showing } from '../entities/catch';
import { fishing } from '../entities/fishing';
import { toast } from '../entities/critters';
import { riding } from '../area/boats';
import { openTraits, spFree } from './traits';
import { openRewards, REWARD_PIC } from './rewards';
import { ICON, INAME, PADLOCK, WORLD_ICON, stripeIcon } from './icons';
import { levelPlaces } from '../town/unlocks';
import { places } from '../area/explore';
import { worldsOpened } from '../core/worldlocks';
import { boatsOpened } from '../core/boatshop';
import { isIslander } from '../world/townhall';
import { levelWares } from '../core/homewares';
import { levelStripes, STRIPES } from '../core/stripes';
import { BGS, levelBgs } from '../core/passbg';
import { bgSvg } from './passart';
import { levelPetWear } from '../core/petwear';
import { PAW } from '../entities/wild';
import type { Reward } from '../core/rewards';

/** One thing a level opens: its picture, and a line on what to do with it or what it still waits for. */
export interface Unlock { n: string; pic: string; d: string; shut?: boolean }
/** best: the highest level you'd had before.
 *  Everything going from one level to another opens besides the level rewards. Anything new that a level opens gets its line here, and shows up by itself. */
export const opensBetween = (from: number, to: number, best = from): Unlock[] => [
  ...levelPlaces(from, to).map(p => ({ n: p.n, pic: p.p === 'bank' || p.p === 'shelter' || p.p === 'museum' ? ICON[p.p] : ICON.house, d: p.wait ? `Needs ${p.wait}` : 'You can build it now', shut: !!p.wait })),
  ...worldsOpened(places(), from, to).map(w => ({ n: w.name, pic: WORLD_ICON[w.k || ''] || ICON.map, d: 'Sam can sail you there now' })),
  ...(isIslander() ? boatsOpened(from, to) : []).map(b => ({ n: INAME['o_' + b.k], pic: ICON['o_' + b.k], d: 'For sale at the boat stand on a fishing dock' })),
  ...levelWares(from, to).map(w => ({ n: w.n, pic: ICON.house, d: 'You can decorate with it now' })),
  ...levelStripes(Math.max(from, best), to).map(k => ({ n: STRIPES[k].n + ' stripes', pic: stripeIcon(STRIPES[k].c), d: 'New colors for your outfit' })), // yours for good, so only the first time you get there
  ...levelBgs(Math.max(from, best), to).map(k => ({ n: BGS[k].n, pic: bgSvg(k), d: 'New background for your passport' })),
  ...levelPetWear(Math.max(from, best), to).map(n => ({ n, pic: PAW, d: 'For your animal: Customize in its passport' })),
];
/** Seconds you have to be standing free before it starts, how long it waits for you to stop walking, and how long before it can be tapped away. */
const CALM = .5, PATIENT = 3, LEAST = .7;
const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** What you've earned that hasn't been shown yet. */
interface Due { won: Reward[]; open: Unlock[]; calm: number; wait: number; told: boolean }
let due: Due | null = null;
let on: null | { el: HTMLElement; t: number; face: number; hp: number; free: boolean; last: Due } = null, push = 0;

/** rewards: what these levels gave you for the first time. more: everything else they open. */
export function levelUpShow(rewards: Reward[], more: Unlock[] = []): void {
  if (on) end(); // another level while it's up: that one gets its own turn
  due = { won: [...(due?.won || []), ...rewards], open: [...(due?.open || []), ...more], calm: 0, wait: 0, told: due?.told || false }; sfx('yay', 1);
}
/** Free to look into the camera: nobody after you, nothing in your hands, feet on the ground. */
export function ready(): boolean {
  const m = game.me!; return !game.paused && !game.indoor && !game.mapOpen && !game.hall && !game.hp && !m.sit && m.hang == null && !m.cl && !(m.jy > 0) && !(m.vy > 0) && !m.c.swim && !m.c.act && ME.ko <= 0 && !(ME.wrap > 0)
    && game.P.eq !== 'camera' && !riding() && !fishing() && !showing() && !view.show && !view.pen && !view.film && !inTalk() && !inFight();
}
function start(): void {
  const d = due!, m = game.me!, L = shownLv(game.P.level), last = d.won[d.won.length - 1], free = spFree(); due = null;
  const rows: Unlock[] = [...d.won.map(r => ({ n: r.n, pic: REWARD_PIC[r.k], d: r.d })), ...d.open];
  const el = document.createElement('div'); el.id = 'lvUp'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="lvSay"><span class="snm">Level up!</span><h2>You're level ${L}!</h2>${rows.length ? `<ul>${rows.map(u => `<li${u.shut ? ' class="shut"' : ''}><i>${u.pic}${u.shut ? PADLOCK : ''}</i><span>${esc(u.n)}<small>${esc(u.d)}</small></span></li>`).join('')}</ul>` : ''}
<p>${free > 0 ? `<button class="btn sun" type="button" data-lv="spend">Spend ${free === 1 ? 'your point' : free + ' points'}</button>` : ''}${last ? '<button class="btn ghost" type="button" data-lv="reward">See your reward</button>' : ''}</p></div>`;
  el.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-lv]')?.dataset.lv; if (!b && on && on.t < LEAST) return; end(); if (b === 'spend') openTraits(); else if (b && last) openRewards(last.k); });
  $('#app').append(el); m.wx = m.wz = 0; m.c.emote = { k: 'cheer', t: 0 }; NET.fx(6, EMOTES.indexOf('cheer') + 1); sfx('yaybig', 1);
  on = { el, t: 0, face: frameCatch(m.pos, stage.cam.position), hp: game.P.hp ?? 1e9, free: push < .15, last: d }; aim(); document.documentElement.classList.add('catching', 'lvling');
}
/** The camera goes where it goes for a catch, with you on the left of the picture. */
function aim(): void { const p = game.me!.pos; view.show = { x: p.x, y: p.y, z: p.z, side: .36 }; }
function end(again = false): void {
  if (!on) return; const { el, last } = on; on = null; view.show = null; document.documentElement.classList.remove('catching', 'lvling'); if (game.me?.c.emote?.k === 'cheer') stopEmote();
  el.classList.add('out'); setTimeout(() => el.remove(), 300); if (again && last) due = { ...last, calm: 0, wait: 0 };
}
/** Your stick or keys (how hard). True: you stay where you are. Letting go and pushing again walks off. */
export function levelStay(p: number): boolean {
  push = p; if (!on) return false; if (p < .15) { on.free = true; return true; } if (!on.free || on.t < LEAST) return true; end(); return false;
}
/** A key while it's up closes it, and does nothing else. */
addEventListener('keydown', e => { if (!on || !['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code) || (e.target as Element).closest?.('#lvUp button')) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && on.t >= LEAST) end(); }, true);
export function levelUpTick(dt: number): void {
  const m = game.me; if (!m || game.mode !== 'play') { end(); due = null; return; }
  if (on) {
    const hp = game.P.hp ?? 1e9; if (hp < on.hp || inFight() || m.c.swim || m.jy > 0 || game.paused || game.indoor || game.hall || inTalk()) { end(on.t < 1.5); return; } // cut off before you could read it: it comes back later
    on.hp = hp; on.t += dt; aim(); m.yaw += angle(on.face - m.yaw) * (1 - Math.exp(-dt * 9)); if (!m.c.emote) m.c.emote = { k: 'cheer', t: 0 }; return;
  }
  if (!due) return; if (!ready()) { due.calm = 0; if (!due.told && inFight()) { due.told = true; toast(`Level ${shownLv(game.P.level)}!`); } return; }
  due.wait += dt; due.calm = push < .15 ? due.calm + dt : 0; if (due.calm > CALM || due.wait > PATIENT) start();
}
