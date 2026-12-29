// Runs the island's plants: the lawn, the bushes, the trees' level of detail, and the wind, sun and clouds they share.
import { PAINT } from '../core/look';
import { clearWakes } from '../render/wakes';
import { flyHide, flyTick, groundChanged, groundTick, paintGround, paintTick } from './paint';
import * as THREE from 'three';
import { game } from '../core/state';
import { scene, sun, cam } from '../render/scene';
import { camF } from '../camera/camera';
import { WX } from '../world/sky';
import { WXCS, WXU } from '../world/grid';
import { Grass } from './grass';
import { bushG, plantBushes, showBushes } from './bushes';
import { blocks } from './lawn';
import { FU } from './shader';
import { view } from '../camera/view';

const phone = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
/** From lightest to fullest: the share of blades drawn, how far the grass reaches, and how near a tree gets its detailed model. */
const LEVELS = [{ thin: .3, radius: 22, tree: 14 }, { thin: .45, radius: 27, tree: 18 }, { thin: .65, radius: 32, tree: 22 }, { thin: .85, radius: 36, tree: 26 }, { thin: 1, radius: 40, tree: 30 }];
const TOP = phone ? 3 : 4;
let level = phone ? 2 : 3, cap = TOP, raised = false;
/** Add ?plants=0 to 4 to the address to hold one level while testing. */
const fixed = /[?&]plants=([0-4])/.exec(location.search);
if (fixed) level = +fixed[1];
/** Lighter (-1) or fuller (+1) plants, as the frame rate allows. False when there's nothing left to change. */
export function floraStep(by: number): boolean {
  if (fixed) return false;
  const n = Math.max(0, Math.min(cap, level + by)); if (n === level) return false;
  if (by < 0 && raised) cap = n; // it was too much last time: don't try again and flicker between the two
  raised = by > 0; level = n; return true;
}

const grass = new Grass(phone ? 34 : 42), center = new THREE.Vector3();
scene.add(grass.group, bushG);
let seen = '', check = 0, fresh = 0;

/** A new island was just built. */
export function floraReset(seed: number): void { grass.clear(); plantBushes(seed); seen = ''; check = 0; fresh = 40; paintGround(seed); clearWakes(); }

/** Has anything been built, painted, planted or taken away? */
function signature(): string {
  let s = 0; for (const c of game.colliders) if (!c.cat && c.x < 900) s += c.x * 13.7 + c.z * 31.3 + (c.r || 0);
  return game.mapV + '|' + game.colliders.length + '|' + s.toFixed(2) + '|' + game.treeEd.rm.length;
}

export function floraTick(dt: number): void {
  paintTick();
  const on = !!game.island && !game.indoor && game.mode !== 'custom';
  grass.group.visible = bushG.visible = on;
  if (!on) { flyHide(); return; }
  if ((check -= dt) <= 0) { check = .25; const s = signature(); if (s !== seen) { seen = s; const b = blocks(); grass.refresh(b); showBushes(b); groundChanged(b); } }

  const q = LEVELS[level], title = game.mode === 'title' || !game.me && !view.focus;
  FU.uTime.value = game.T % 3600;
  const a = .7 + Math.sin(game.T * .011) * .5 + Math.sin(game.T * .037) * .2; // the wind wanders, and picks up in rain and storms
  FU.uWindDir.value.set(Math.cos(a), Math.sin(a));
  FU.uWind.value = .5 + Math.sin(game.T * .05) * .14 + Math.sin(game.T * .13 + 1) * .08 + WX.k.r * .25 + WX.k.s * .7;
  WXCS.forEach((v, i) => FU.uCS.value[i].copy(v)); if (PAINT && WXU) WXU.uCK.value = 0; /* no patches from clouds: one even shade everywhere */ FU.uCK.value = WXU ? WXU.uCK.value : 0;
  FU.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
  FU.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity);

  if (view.focus) center.set(view.focus.x, view.focus.y, view.focus.z);
  else if (title) center.set(0, 0, 0); else center.copy(game.me!.pos);
  FU.uCenter.value.copy(center);
  FU.uRadius.value = title ? q.radius + 6 : q.radius; FU.uThin.value = q.thin;
  FU.uTall.value = title ? 1 : 1 - .72 * (camF.top || 0); // it lies low while you place something, so the grid and outline show
  flyTick(dt, center, FU.uWindDir.value, FU.uWind.value, game.T, WX.k.r); groundTick(center);
  grass.update(center, fresh > 0 ? 2 : 1); if (fresh > 0) fresh--;

  for (const t of game.trees) if (t.lod) {
    const d = Math.hypot(t.x - cam.position.x, t.z - cam.position.z), near = d < q.tree + (t.near ? 2 : 0);
    if (near !== t.near) { t.near = near; const g = near ? t.lod.near : t.lod.far; t.trunkM.geometry = g.trunk; t.leafM.geometry = g.leaves; }
  }
}
