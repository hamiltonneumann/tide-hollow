// Your progress is yours on every island (hamilton 2026-12-30): level, money, everything you carry, clothes and unlocks go where you
// go, and what you earn on a friend's island comes home with you. Until then every island had a kit of its own, and joining a
// friend meant starting from nothing. What stays behind is what's part of an island: its permits and what's on it (ISLE).
// Plain rules, shared with the tests; the switching is flow/flow.ts and the one time everything is put together is save/profile.ts.
import { ARROWS, tidyShot } from './arrows';
import { BASKET, countOf, fishPrice } from './fish';
import { findPrice, POUCH } from './finds';
import { isPermit, tidyPapers } from './papers';
import { packByItem, packByWorn, slotsOf } from './packs';
import { upOut } from './rarity';
import { runeOut } from './runes';
import { taughtHere } from './sam';
import { takeOut, wears } from './wear';
import type { Painted } from './painted';
import type { Stored } from './chest';
import type { Kit } from './types';

/** What belongs to an island: how your house there is furnished, who lives there or is on the way, the ghost holding what you dropped on it, and the permits you had out. */
export const ISLE = ['home', 'shelter', 'lost', 'guests', 'folkIds', 'vilFor', 'shopFor', 'shopV', 'homeV', 'papers'] as const satisfies readonly (keyof Kit)[];
/** What you carry on as it was on the best of your islands. The rest is added up or put together. */
const MINE = ['inv', 'pack', 'packInv', 'petBag', 'thomasQ', 'gotSword', 'cls', 'fruit', 'up', 'rune', 'shot', 'bundles', 'tools', 'wear'] as const satisfies readonly (keyof Kit)[];
/** Things to build with. They never leave their island. */
export const staysHere = (k: unknown): k is string => isPermit(k) || k === 'townhall' || k === 'dock';
export const isleOf = (p: Kit): Kit => { const out: Record<string, unknown> = {}; for (const n of ISLE) out[n] = p[n] === undefined ? null : JSON.parse(JSON.stringify(p[n])); return out as Kit; };

/** Trying an area out in the world maker happens with a kit of its own, so nothing you find or lose there is real. */
export const TEST = 'MAKER';
const ALL = [...ISLE, ...MINE, 'eq', 'level', 'xp', 'tr', 'hp', 'hpMax', 'coins', 'chest', 'metThomas', 'gotKit', 'newI', 'fish', 'finds', 'quiver', 'keys', 'ward', 'wNew', 'gotSuit', 'stock', 'samDay', 'samPal', 'pals', 'beat'] as const satisfies readonly (keyof Kit)[];
export const wholeOf = (p: Kit): Kit => { const out: Record<string, unknown> = {}; for (const n of ALL) out[n] = p[n] === undefined ? null : JSON.parse(JSON.stringify(p[n])); return out as Kit; };
/** Everything in p becomes what's in k; what k doesn't have starts from nothing. */
export function putOn(p: Kit, k: Kit | undefined, slots: number): void {
  const bare: Kit = { level: 1, xp: 0, tr: {}, hpMax: 100, coins: 0, inv: Array(slots).fill(null), ward: {}, wNew: [], newI: [], keys: {}, fish: {}, finds: {}, wear: {}, up: {}, rune: {}, pals: {}, beat: [], guests: [], folkIds: [], thomasQ: [] };
  for (const n of ALL) (p as Record<string, unknown>)[n] = k?.[n] ?? bare[n]; // no hp: all of it
}

/** Done trying an area out (or the game was closed in the middle of it): your own things again. */
export function endTest(P: Kit & { kits?: Record<string, Kit>; kitCode?: string | null; mine?: { kit: Kit; at: string | null } | null }, slots: number): void {
  if (P.kitCode !== TEST || !P.mine) return; (P.kits ||= {})[TEST] = wholeOf(P); putOn(P, P.mine.kit, slots); P.kitCode = P.mine.at; P.mine = null;
}

/** Takes the permits out of a bag: what's left in it, and which ones there were. */
export function handBack(inv: readonly (string | null)[]): { inv: (string | null)[]; papers: string[] } { return { inv: inv.map(k => staysHere(k) ? null : k), papers: [...new Set(inv.filter(staysHere))] }; }

/** The parts of a saved profile that being on several islands left more than one of. */
export interface Old extends Kit { kits?: Record<string, Kit> | null; kitCode?: string | null; got?: string[]; maps?: Record<string, Painted>; samWas?: boolean }
/** One of these is plenty. A starter backpack is free from Thomas, so spare ones aren't kept at all. */
const ONE = ['camera', 'map'], FREE = 'backpack';

/** Everything in a kit, as things for the chest: weapons with their wear, upgrades and rune. */
function unpackKit(p: Kit): Stored[] {
  const all = [...(p.inv || []), ...(p.packInv || [])], out: Stored[] = []; let up = p.up, rune = p.rune, wear = p.wear, shot = tidyShot(p.shot);
  for (const [i, k] of all.entries()) {
    if (!k || staysHere(k) || k === FREE) continue; if (k === 'fruit') { if (p.fruit) out.push({ k, n: p.fruit }); continue; }
    if (k === ARROWS) { out.push({ k, ...((p.bundles || 0) > 1 ? { n: p.bundles } : {}), ...(shot ? { u: shot } : {}) }); shot = 0; continue; } if (!wears(k)) { out.push({ k }); continue; }
    const left = all.slice(i).filter(q => q === k).length, w = takeOut(wear, k, left, 0), first = all.indexOf(k) === i ? 0 : 1, u = upOut(up, k, first), r = runeOut(rune, k, first); wear = w.wear; up = u.up; rune = r.m;
    out.push({ k, ...(w.used ? { u: w.used } : {}), ...(u.lv ? { lv: u.lv } : {}), ...(r.r ? { rn: r.r } : {}) });
  }
  for (const b of [p.pack, p.petBag]) { const d = b ? packByWorn(b) : undefined; if (d && d.item !== FREE) out.push({ k: d.item }); }
  return out;
}
const sum = (all: Kit[], f: (p: Kit) => Record<string, number> | null | undefined): Record<string, number> => { const out: Record<string, number> = {}; for (const p of all) for (const [k, n] of Object.entries(f(p) || {})) if (n > 0) out[k] = (out[k] || 0) + n; return out; };
const every = <T>(l: (T[] | null | undefined)[]): T[] => [...new Set(l.flatMap(a => a || []))];

/** Puts the kits of all your islands together, once. You carry on as the best of them (its level, skill points and pockets), with the
    money of all of them added up. What you carried on the others goes in your chest, which holds more than usual until you've emptied it.
    Fish and treasures past what fits are sold. Gives back what to change in the profile. */
export function oneKit(P: Old): Partial<Old> & { extra: number } {
  const others = Object.entries(P.kits || {}).filter(([c, k]) => c !== P.kitCode && c !== TEST && k).map(([, k]) => k), all: Kit[] = P.kitCode === TEST && others.length ? others : [P, ...others]; // the island you were on last has an older copy among the kits
  const best = all.reduce((a, b) => (b.level || 1) > (a.level || 1) || ((b.level || 1) === (a.level || 1) && (b.xp || 0) > (a.xp || 0)) ? b : a), rest = all.filter(p => p !== best);
  // what stays with each island
  const kits: Record<string, Kit> = {}; for (const [c, k] of [...Object.entries(P.kits || {}), ...(P.kitCode ? [[P.kitCode, P] as [string, Kit]] : [])]) if (k) kits[c] = c === TEST ? wholeOf(k) : { ...isleOf(k), papers: handBack(tidyPapers(k.inv || [])).papers };
  // your bag, with the biggest backpack you had anywhere (unless there are still things in one you took off)
  const out: Partial<Old> = { ...Object.fromEntries(MINE.map(n => [n, best[n] ?? null])), level: best.level || 1, xp: best.xp || 0, tr: best.tr || {}, hp: best.hp ?? undefined, hpMax: best.hpMax || 100, kits }, chest: (Stored | null)[] = [...(best.chest || [])], more: Stored[] = rest.flatMap(p => [...(p.chest || []).filter((s): s is Stored => !!s), ...unpackKit({ ...p, inv: tidyPapers(p.inv || []) })]);
  out.inv = handBack(tidyPapers(best.inv || [])).inv;
  const slots = (s: Stored) => slotsOf(packByItem(s.k)?.worn), big = more.filter(s => packByItem(s.k)).sort((a, b) => slots(b) - slots(a))[0];
  if (big && !best.packInv?.some(Boolean) && slots(big) > slotsOf(best.pack)) { more.splice(more.indexOf(big), 1); const old = packByWorn(best.pack); if (old && old.item !== FREE) more.push({ k: old.item }); out.pack = packByItem(big.k)!.worn; }
  const have = new Set([...out.inv, ...(best.packInv || []), ...chest.map(s => s?.k)]), extra = more.filter(s => { if (!ONE.includes(s.k)) return true; if (have.has(s.k)) return false; have.add(s.k); return true; });
  for (const s of extra) { const i = chest.indexOf(null); if (i >= 0) chest[i] = s; else chest.push(s); } out.chest = chest;
  // money, and what's kept by the kind
  let coins = all.reduce((n, p) => n + Math.max(0, p.coins || 0), 0); const fish = sum(all, p => p.fish), finds = sum(all, p => p.finds);
  for (const k of Object.keys(fish).sort((a, b) => fishPrice(a) - fishPrice(b))) { const over = Math.min(fish[k], countOf(fish) - BASKET); if (over > 0) { coins += over * fishPrice(k); fish[k] -= over; if (!fish[k]) delete fish[k]; } } // the cheapest go first
  for (const k in finds) if (finds[k] > POUCH) { coins += (finds[k] - POUCH) * findPrice(k); finds[k] = POUCH; }
  Object.assign(out, { coins, fish, finds });
  const keys: NonNullable<Kit['keys']> = {}; for (const p of all) for (const [k, q] of Object.entries(p.keys || {})) keys[k] = { ...q, q: Math.min(99, (keys[k]?.q || 0) + q.q) }; out.keys = keys;
  // what you've unlocked, and who you know
  const ward: Record<string, string[]> = {}; for (const p of all) for (const [s, l] of Object.entries(p.ward || {})) ward[s] = every([ward[s], l]);
  const pals: NonNullable<Kit['pals']> = {}; for (const p of all) for (const [id, q] of Object.entries(p.pals || {})) { const w = pals[id]; pals[id] = !w ? { ...q } : { ...(q.h > w.h ? q : w), top: Math.max(w.top || 0, q.top || 0, w.h, q.h) }; }
  const day = Math.max(0, ...all.map(p => p.stock?.d || 0)), got: Record<string, Record<string, number>> = {}; for (const p of all) if (p.stock?.d === day) for (const [s, l] of Object.entries(p.stock.got || {})) for (const [k, n] of Object.entries(l)) (got[s] ||= {})[k] = Math.max(got[s][k] || 0, n);
  const any = (n: 'metThomas' | 'gotKit' | 'gotSuit' | 'quiver') => all.some(p => !!p[n]);
  Object.assign(out, { ward, wNew: every(all.map(p => p.wNew)), beat: every(all.map(p => p.beat)), pals, stock: day ? { d: day, got } : null, samDay: Math.max(0, ...all.map(p => p.samDay || 0)),
    samPal: all.some(p => p.samPal === undefined ? !!P.samWas && taughtHere(p) : !!p.samPal), metThomas: any('metThomas'), gotKit: any('gotKit'), gotSuit: any('gotSuit'), quiver: any('quiver'), newI: every(all.map(p => p.newI)), eq: null });
  // each island starts from its own again when you land on it
  for (const n of ISLE) (out as Record<string, unknown>)[n] = null; out.kitCode = null;
  // chests and gates you've opened, and the maps you've painted, were kept with an island's code in front
  const bare = (s: string) => s.replace(/^[A-Z0-9]{4}-[A-Z0-9]{4}\//, ''); out.got = every([(P.got || []).map(bare)]);
  const maps: Record<string, Painted> = {}; for (const [k, m] of Object.entries(P.maps || {})) { const at = bare(k), was = maps[at]; delete maps[at]; maps[at] = was && was.n === m.n ? { n: m.n, b: both(was.b, m.b) } : m; } out.maps = maps;
  return { ...out, extra: extra.length };
}
/** Two painted maps of one place, laid over each other. */
function both(a: string, b: string): string { try { const x = atob(a), y = atob(b); if (x.length !== y.length) return b; let s = ''; for (let i = 0; i < x.length; i++) s += String.fromCharCode(x.charCodeAt(i) | y.charCodeAt(i)); return btoa(s); } catch { return b; } }
