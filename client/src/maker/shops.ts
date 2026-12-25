// Shops in the world maker: a shop comes with its keeper, people with a trade can be given one, and every merchant already
// standing about in an area can be moved into one at once.
import { OUTFITS, randomApp } from '../entities/appearance';
import { toast } from '../entities/critters';
import { isSwim, landY } from '../world/terrain';
import { catalogue } from '../area/props';
import { newId, tidyNpc, type AreaDoc, type AreaNpc, type AreaObj } from '../area/doc';
import { hasDoor } from '../area/doorways';
import { JOBS, newWork } from '../area/jobs';
import { THEMES, type Theme } from '../area/plans';
import { clearOf, openShops, SHOPS, signFor, tradeOf, type Trade } from '../area/shops';
import { frontOf } from '../area/ways';
import { el, button, choose } from './ui';

interface Maker { doc: () => AreaDoc; max: () => { objs: number; npcs: number }; now: (f: () => void) => void; select: (s: { k: 'obj' | 'npc'; i: string }) => void }
const LINES: Record<Trade, [string[], string]> = { smith: [['Garrick', 'Tetsu', 'Hilda', 'Bram'], 'Mind the sparks. What can I mend?'], cook: [['Berta', 'Mochi', 'Basil', 'Pepper'], 'Sit down, it\'s nearly ready!'], shop: [['Odo', 'Aiko', 'Marlow', 'Juniper'], 'Have a look around!'], heal: [['Agnes', 'Yuki', 'Coral', 'Fern'], 'Let me see where it hurts.'], merc: [['Percival', 'Jiro', 'Molly', 'Quinn'], 'My blade is yours, for a fair wage.'] };
const WEARS: Record<Theme, string> = { cosy: '', samurai: 'ronin', castle: 'knight', cowboy: 'cowboy', pirate: 'pirate', fishing: 'fisher' };
const pick = <T>(l: T[]): T => l[Math.floor(Math.random() * l.length)];

/** Which pack this area mostly uses, for the look of a new shop. */
export function styleOf(d: AreaDoc): Theme {
  const n: Record<string, number> = {}, cat = catalogue(); for (const o of d.objs) { const c = o.v || cat[o.k]?.cat; if (THEMES.some(t => t.k === c)) n[c] = (n[c] || 0) + 1; }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return best && best[1] > 2 ? best[0] as Theme : 'cosy';
}
const inside = (d: AreaDoc, id: string) => d.npcs.filter(n => n.in === id);
/** Someone new to run a shop. */
function keeper(d: AreaDoc, o: AreaObj, t: Trade): AreaNpc {
  const [names, line] = LINES[t], name = pick(names.filter(n => !d.npcs.some(q => q.name.endsWith(n))).concat(names).slice(0, names.length)), fit = OUTFITS[WEARS[o.v || 'cosy']], app = randomApp();
  return tidyNpc({ i: newId(), x: o.x, z: o.z, name, app: t === 'merc' && fit ? { ...app, ...fit.wear, ...fit.cols } : app, say: [line], act: t === 'smith' ? 'smith' : t === 'cook' ? 'cook' : 'stand', safe: true, work: newWork(t), in: o.i });
}
/** A shop has just been put down: it gets its look, its sign and somebody to run it. */
export function openUp(M: Maker, o: AreaObj): void {
  const t = tradeOf(o.k); if (!t) return; const d = M.doc(); o.v = styleOf(d); o.t = SHOPS[t].sign; if (d.npcs.length >= M.max().npcs) { toast('This area is full of people, so the shop is empty for now'); return; }
  const n = keeper(d, o, t); d.npcs.push(n); o.t = signFor(t, n.name);
}
/** The same people again, for a copy of their shop. */
export function copyStaff(M: Maker, from: AreaObj, to: AreaObj): void { const d = M.doc(); for (const n of inside(d, from.i)) if (d.npcs.length < M.max().npcs) d.npcs.push({ ...JSON.parse(JSON.stringify(n)), i: newId(), in: to.i }); }
/** After any change: whoever works in a shop belongs on its doorstep, and steps outside there if it's taken away. */
export function keepStaff(d: AreaDoc): void {
  const at = new Map(d.objs.filter(o => hasDoor(o.k)).map(o => [o.i, o])); for (const n of d.npcs) {
    if (!n.in) continue; const o = at.get(n.in); if (!o || !n.work) { delete n.in; continue; }
    const f = (frontOf(o.k).stand + .5) * (o.s || 1), r = o.r || 0; n.x = Math.round((o.x + Math.sin(r) * f) * 100) / 100; n.z = Math.round((o.z + Math.cos(r) * f) * 100) / 100; n.r = r; delete n.y;
  }
}
/** Gives a shop to everyone in the list who has a trade and none yet. */
function settle(M: Maker, who: AreaNpc[]): void {
  const d = M.doc(), want = who.filter(n => n.work && !n.in).length; if (!want) return; let left = 0;
  M.now(() => { const some = d.npcs.filter(n => who.includes(n) || n.in); left = openShops(d.objs, some, { style: styleOf(d), id: newId, spare: M.max().objs - d.objs.length, free: (x, z, r, hw, hd) => {
    if (!clearOf(d.objs, x, z, r, hw, hd)) return false; const y = landY(x, z), c = Math.cos(r), s = Math.sin(r), e = d.n / 2 - 4; return Math.abs(x) < e && Math.abs(z) < e && [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, hd + 1.2]].every(([a, b]) => { const X = x + a * c + b * s, Z = z - a * s + b * c; return !isSwim(X, Z) && Math.abs(landY(X, Z) - y) < .5; });
  } }).length; });
  toast(left ? (left === 1 ? 'One of them has' : left + ' of them have') + ' no level, open ground nearby for a shop' : want === 1 ? 'They have their own shop now' : want + ' people have their own shops now');
}

/** For a building with a door: its look, and who's inside. */
export function shopPanel(M: Maker, b: HTMLElement, o: AreaObj): void {
  const d = M.doc(), t = tradeOf(o.k), who = inside(d, o.i); if (!t && !who.length) return; b.append(el('h4', '', 'Inside'));
  if (t || who.length) b.append(choose('Built like', THEMES.map(q => [q.k, q.n] as [string, string]), o.v || 'cosy', v => M.now(() => { o.v = v as Theme; })));
  for (const n of who) b.append(button(n.name + ', ' + (JOBS.find(j => j.k === n.work?.job)?.n || '').toLowerCase(), () => M.select({ k: 'npc', i: n.i }), 'sky'));
  if (t && !who.length) b.append(el('p', '', 'Nobody works here yet. Players can look around inside, but there\'s nothing to buy.'));
  if (t && who.length < 3) b.append(button(who.length ? 'Add someone else' : 'Add its ' + JOBS.find(j => j.k === t)!.n.toLowerCase(), () => { if (d.npcs.length >= M.max().npcs) { toast('That\'s the most people an area can hold (' + M.max().npcs + ')'); return; } M.now(() => { const n = keeper(d, o, t); d.npcs.push(n); if (!who.length && (!o.t || o.t === SHOPS[t].sign)) o.t = signFor(t, n.name); }); }));
  if (who.length) b.append(el('p', '', 'Players walk in through the door and trade with them inside. Tap a name to change what they sell and how they look.'));
}
/** For someone with a trade: where they do it. */
export function worksIn(M: Maker, b: HTMLElement, n: AreaNpc): void {
  if (!n.work) return; const d = M.doc(), far = (o: AreaObj) => Math.hypot(o.x - n.x, o.z - n.z), near = d.objs.filter(o => o.i === n.in || (hasDoor(o.k) && !o.to && far(o) < 40)).sort((p, q) => far(p) - far(q)).slice(0, 14);
  b.append(choose('Works in', [['', 'The open air, where you put them'], ...near.map(o => [o.i, (tradeOf(o.k) && o.t) || catalogue()[o.k]?.n + ', ' + Math.round(far(o)) + ' m away'] as [string, string])], n.in || '', v => M.now(() => { if (v) n.in = v; else delete n.in; })));
  if (!n.in) b.append(button('Give them a shop', () => settle(M, [n]), 'go'), el('p', '', 'The nearest ordinary home turns into their shop, or a new one goes up beside them. Players walk in to trade.'));
}
/** For the whole area. */
export function allShops(M: Maker, b: HTMLElement): void {
  const l = M.doc().npcs.filter(n => n.work && !n.in); if (!l.length) return;
  b.append(el('h4', '', 'Shops'), el('p', '', (l.length === 1 ? 'One person with a trade stands' : l.length + ' people with a trade stand') + ' out in the open. They can each have a building players walk into. Undo takes it back.'), button(l.length === 1 ? 'Give them a shop' : 'Give them all shops', () => settle(M, l), 'go'));
}
