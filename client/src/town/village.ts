// Villagers' buildings (hamilton 2026-12-25): the shop a villager gets with a job, going in and finding them behind the
// counter, and the furnished houses they live in. Who has which job is in core/villagers.ts; the buildings and rooms are the
// ones areas use (area/shopprops.ts, area/shoproom.ts), and shops stand among the island's homes in game.civic.npc.
import * as THREE from 'three';
import { game } from '../core/state';
import { hash } from '../core/util';
import { scene } from '../render/scene';
import { catalogue, propMesh } from '../area/props';
import { STYLES } from '../area/shopprops';
import { SHOPS } from '../area/shops';
import { hideRoom, KEEPERS, roomMoves, showRoom, STEP } from '../area/shoproom';
import { frontOf } from '../area/ways';
import { DISHES } from '../core/dishes';
import { newWork, type Ware, type Work } from '../area/jobs';
import { handThem, workTick } from '../area/working';
import { isHired } from '../area/merc';
import { joinIn } from '../entities/joinin';
import { isOut, withWhom } from './tagalong';
import { openShop } from '../area/shop';
import { AREA, type LiveNpc } from '../area/state';
import type { AreaNpc } from '../area/doc';
import { animChar, buildChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { buildCat, turnTo } from '../entities/thomas';
import { toast } from '../entities/critters';
import { sayOver } from '../ui/chat';
import { groundY, HALLR, MUSR, ROOM, SHOPR } from '../world/terrain';
import { HALL_DESK } from '../world/rooms';
import { openTown } from '../world/permits';
import { deskTick } from '../ui/desk';
import { BANK_CLERK, bankUI } from '../world/bank';
import { SHELTER_DESK, shelterSpot } from '../world/shelter';
import { shelterAct } from '../ui/shelter';
import { MUSEUM_DESK, museumSpot } from '../world/museumroom';
import { openDesk } from '../ui/museum';
import { hasShop, JOB_NAME, POSTS, shopTrade, TRADES, shopKey, shopRank, skillBox, shopLook, tradeOf, WORK_LINES, type Post, type ShopLook, type Trade, type Villager } from '../core/villagers';
import { NEW_P } from '../core/trade';
import type { Building } from '../core/types';
import { myId, npcInfo } from './roles';

const folk = (): Record<string, Villager> => game.civic.folk || {};

/* ---------- the building ---------- */
/** Its colours, for the map. */
export const shopPaint = (t: Trade, v: ShopLook): { wall: string; roof: string } => ({ wall: STYLES[v].wall, roof: catalogue()[SHOPS[t].k].c! });
/** The shop itself, or a see-through one to place. */
export function shopBuilding(t: Trade, v: ShopLook, sign: string, ghost = false): THREE.Group {
  const g = propMesh({ i: 'vil' + t, k: SHOPS[t].k, x: 0, z: 0, v, t: sign })!; if (!ghost) return g;
  const thin = (m: THREE.Material) => { const q = m.clone(); q.transparent = true; q.opacity = Math.min(q.opacity, .6); q.depthWrite = false; return q; };
  g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (m.userData.isOl) m.visible = false; else m.material = Array.isArray(m.material) ? m.material.map(thin) : thin(m.material); }); return g;
}
/** Villagers with a job and nowhere to do it. */
export const shopsToBuild = (): Villager[] => Object.values(folk()).filter(v => tradeOf(v.job) && !(game.civic.npc || {})[shopKey(v.id)]);
/** Whose shop is in your pockets, or its trade if nobody works there yet. */
export const shopFor = (): string => {
  const l = shopsToBuild(), w = game.P.shopFor, t = tradeOf(w as Trade); if (!t) return (l.find(v => v.id === w) || l[0])?.id || '';
  return l.find(v => v.job === t)?.id || (emptyToBuild().includes(t) ? t : ''); // somebody got the job since you took it: it's theirs
};
/** Trades with no shop on the island and nobody waiting for one: these can be built empty, and filled later. */
export const emptyToBuild = (): Trade[] => TRADES.filter(t => !hasShop(game.civic, t) && !shopsToBuild().some(v => v.job === t));
/** Another look picked while placing it. */
export function restyle(): void {
  const h = game.hp, key = shopKey(shopFor()), t = shopTrade(folk(), key); if (!h || h.kind !== 'vilshop' || !t) return;
  const g = shopBuilding(t, shopLook(game.P.shopV), npcInfo(key).what, true); g.position.copy(h.g.position); g.rotation.copy(h.g.rotation); scene.remove(h.g); scene.add(g); h.g = g;
}

/* ---------- the keeper ---------- */
const ware = (k: string) => ({ k, p: NEW_P[k] }), dish = (k: string) => ({ k, p: DISHES[k].p, hp: DISHES[k].hp, en: DISHES[k].en });
/** What each trade offers at home. r: how rare the villager is at it, 0 to 3 (shopRank). Everyone has the first lot; each step up adds to it. */
const GOODS: Record<'shop' | 'cook' | 'smith', Ware[][]> = {
  shop: [['backpack', 'bigpack', 'pole', 'dagger', 'bow'], ['finepole', 'trailpack'], ['giantpack'], ['masterpole', 'titanpack']].map(l => l.map(ware)),
  cook: [['bread', 'soup', 'pie', 'stew', 'tea', 'roast'].map(dish), ['sushi', 'cake'].map(dish), ['ramen', 'chowder'].map(dish), [dish('feast')]],
  smith: [['sword', 'cutlass', 'katana', 'dual', 'greatsword'], ['dagger'], ['bow'], []].map(l => l.map(ware)),
};
/** By rarity: a blacksmith's price of mending, a healer's price and boost, and a mercenary's fee, minutes, health, damage and blade. */
const SMITH = [20, 15, 10, 0], HEALER = [[5, 0], [4, 15], [2, 30], [0, 60]];
const MERC: [number, number, number, number, string][] = [[40, 30, 120, 12, 'sword'], [50, 35, 160, 15, 'katana'], [65, 45, 210, 19, 'greatsword'], [80, 60, 280, 24, 'dual']];
export function homeWork(t: Trade, r = 0): Work {
  const w = newWork(t);
  if (t === 'shop' || t === 'cook' || t === 'smith') w.wares = GOODS[t].slice(0, r + 1).flat();
  if (t === 'smith') { w.fix = SMITH[r]; w.rank = r; }
  if (t === 'heal') [w.fee, w.en] = HEALER[r];
  if (t === 'merc') [w.fee, w.mins, w.hp, w.dmg, w.wk] = MERC[r];
  return w;
}
let keeper: LiveNpc | null = null;
export const keeperHere = (): LiveNpc | null => keeper;
const atDesk = (): boolean => { const p = postHere(), h = p && POST[p].here; return !h || h(); };
/** Close enough across the counter to do business. */
export const keeperNear = (): LiveNpc | null => keeper && game.me && !game.me.sit && atDesk() && Math.hypot(keeper.pos.x - game.me.pos.x, keeper.pos.z - game.me.pos.z) < 2.9 ? keeper : null;
export function serve(): void { if (!keeper || !game.me) return; game.me.yaw = Math.atan2(keeper.pos.x - game.me.pos.x, keeper.pos.z - game.me.pos.z); const p = postHere(); if (p) POST[p].act(); else openShop(keeper); }
/** The posts: where the worker stands in their room, what the action button says, and what they do for you. */
const POST: Record<Post, { at: () => { x: number; z: number; yaw: number }; label: string; act: () => void; /** you're at the desk, where there's more to do close by */ here?: () => boolean }> = {
  hall: { at: () => ({ x: HALLR.x + HALL_DESK.x, z: HALLR.z + HALL_DESK.z - 1.1, yaw: 0 }), label: 'ask {n} about permits', act: () => openTown() },
  bank: { at: () => ({ x: ROOM.x + BANK_CLERK.x, z: ROOM.z + BANK_CLERK.z, yaw: BANK_CLERK.yaw }), label: 'ask {n} for your records', act: () => bankUI.open() },
  shelter: { at: () => ({ x: ROOM.x + SHELTER_DESK.x, z: ROOM.z + SHELTER_DESK.z - .95, yaw: 0 }), label: 'ask {n} about your animals', act: () => shelterAct(-1), here: () => shelterSpot() === -1 },
  museum: { at: () => ({ x: MUSR.x + MUSEUM_DESK.x, z: MUSR.z + MUSEUM_DESK.z - 1, yaw: 0 }), label: 'donate to the museum with {n}', act: () => openDesk(), here: () => museumSpot() === 'desk' },
};
/** The post that belongs to the building you're in, if it has one. None during a town meeting: whoever works there has a seat at it. */
const postHere = (): Post | null => { const h = game.indoor?.h; return !h || game.hall?.phase === 'meet' ? null : h.townhall ? 'hall' : POSTS.find(p => p !== 'hall' && p === h.npc) || null; };
/** Can someone be given this post? Only once its building stands. */
export const postOpen = (p: Post): boolean => p === 'hall' ? !!game.townhall : !!(game.civic.npc || {})[p];
export const postsOpen = (): Post[] => POSTS.filter(postOpen);
/** What the action button says at the counter. */
export const keeperLabel = (): string => { const p = postHere(); return (p ? POST[p].label : 'trade with {n}').replace('{n}', keeper?.d.name || ''); };
const voice = (n: LiveNpc) => ({ id: n.id, name: n.d.name, app: n.d.app, c: n.c, pos: n.pos });
/** Thomas minds the town hall until somebody has the job, and while they're out with you (hamilton 2026-12-27). He's still about the
 *  island for everyone else: this one is only at the desk while you're in. Not during a meeting: he has a seat there. */
const THOMAS: Villager = { id: 'thomas', name: 'Thomas', app: { topC: '#2ec4b6' }, s: 1, pers: '', by: '', h: 0, idle: 0, met: {} };
const THOMAS_HELLO = ['Welcome to the town hall! I only napped on a few of the permits.', 'Need something built? You\'ve come to the right cat.'];
/** Whoever has the post comes to the counter while you're in, and goes if they lose it, move away or are out with you. */
function staffPost(dt: number): void {
  const p = postHere(), v = p && Object.values(folk()).find(q => q.job === p && !q.go && !isHired(q.id) && !isOut(q.id)) || (p === 'hall' && !game.hall ? THOMAS : null);
  if (keeper && keeper.id !== v?.id) shutOff(keeper); if (!p || !v) return;
  if (!keeper) { const s = POST[p].at(); stand(v, { i: v.id, x: s.x, z: s.z, r: 0, y: .42 / v.s, name: v.name, app: v.app, say: [], act: 'stand', rad: 0, gift: '', size: v.s }); // on a step, so you can see them over the counter
    keeper!.yaw = s.yaw; if (!game.hall) greet(v === THOMAS ? THOMAS_HELLO : WORK_LINES[p].hello); }
  const n = keeper!, me = game.me!, near = !game.hall && Math.hypot(n.pos.x - me.pos.x, n.pos.z - me.pos.z) < 5;
  n.yaw = turnTo(n.yaw, near ? Math.atan2(me.pos.x - n.pos.x, me.pos.z - n.pos.z) : POST[p].at().yaw, dt * 6); n.c.g.rotation.y = n.yaw; joinIn(n.id, n.c, n.pos, true); animChar(n.c, dt, false, 0);
}
const away = (v: Villager): string => v.name + (v.go ? ' is packing to leave, by Sam\'s dock' : isHired(v.id) || withWhom.get(v.id) === myId() ? ' is out with you' : ' is out with a friend') + ', so nobody\'s behind the counter';
/** What an empty counter tells you. */
export const nobody = (j: Trade | Post): string => `Nobody works here yet. The mayor can make a villager the ${JOB_NAME[j].toLowerCase()} at a town meeting`;
/** At the bank's counter with nobody behind it. */
export function noBanker(): void { const v = Object.values(folk()).find(q => q.job === 'bank'); toast(v ? away(v) : nobody('bank')); }
/** Puts up the room behind a shop's door, with its keeper in it. world/rooms.ts brings you in. */
export function openUp(h: Building): void {
  const v = folk()[h.shop!], t = h.trade!; showRoom(t, h.v || 'cosy'); h.out = frontOf(SHOPS[t].k).stand; h.left = shut; if (!v) { setTimeout(() => toast(nobody(t)), 700); return; }
  if (v.go || isHired(v.id) || isOut(v.id)) { setTimeout(() => toast(away(v)), 700); return; }
  const [x, z] = KEEPERS[0], d: AreaNpc = { i: v.id, x: SHOPR.x + x, z: SHOPR.z + z, r: 0, y: STEP[t], name: v.name, app: v.app, say: [], act: t === 'cook' || t === 'smith' ? t : 'stand', rad: 0, gift: '', size: v.s, work: { ...homeWork(t, shopRank(v)), tag: v.sk && skillBox(v.sk, v) }, in: h.npc };
  stand(v, d); greet(WORK_LINES[t].hello);
}
/** Puts a worker behind their counter. */
function stand(v: Villager, d: AreaNpc): void {
  const c = v === THOMAS ? buildCat() : slimChar(buildChar(v.app, v.name)), pos = new THREE.Vector3(d.x, groundY(d.x, d.z) + (d.y || 0), d.z); c.g.scale.setScalar(v.s); c.g.position.copy(pos); scene.add(c.g); handThem(c, d);
  const pose = () => { if (d.act !== 'stand') c.emote = { k: d.act, t: 0 }; }; pose();
  const col = { x: d.x, z: d.z, r: .32 * v.s, cat: true }; game.colliders.push(col);
  keeper = { id: v.id, sig: '', kind: 'npc', g: c.g, x: d.x, z: d.z, r: 9, d, c, pos, yaw: 0, sit: null, talk: 0, col, pose, seat: () => {}, gone: () => { dropChar(c); const i = game.colliders.indexOf(col); if (i >= 0) game.colliders.splice(i, 1); } };
}
function greet(hello: string[]): void { const me = keeper; setTimeout(() => { if (me && keeper === me) sayOver(voice(me), hello[Math.floor(Math.random() * hello.length)], 100); }, 900); }
function shut(): void { if (keeper) { workTick(keeper, 0, false, 99); keeper.gone(); keeper = null; } hideRoom(); }
/** Each frame: smoke from the chimneys outside, and whoever is behind the counter. */
export function villageTick(dt: number): void {
  if (AREA.on) return; const me = game.me;
  if (!game.indoor) { if (keeper) shutOff(keeper); for (const id in game.npcHouses) { const h = game.npcHouses[id]; if (h.shop && me && Math.hypot(h.x - me.pos.x, h.z - me.pos.z) < 40) catalogue()[SHOPS[h.trade!].k].tick?.(h.g, game.T); } return; }
  if (!game.indoor.h?.shop) { staffPost(dt); deskTick(); return; } roomMoves(game.T); const n = keeper; if (!n || !me) return;
  if (folk()[n.id]?.go || isHired(n.id) || isOut(n.id)) { shutOff(n); return; }
  const d = Math.hypot(n.pos.x - me.pos.x, n.pos.z - me.pos.z), fan = joinIn(n.id, n.c, n.pos, true), busy = !fan && n.d.act !== 'stand' && d > 3.2;
  if (!busy) n.c.emote = null; else if (!n.c.emote) n.pose(); // they look up from their work when you come to the counter
  n.yaw = turnTo(n.yaw, busy ? 0 : Math.atan2(me.pos.x - n.pos.x, me.pos.z - n.pos.z), dt * 6); n.c.g.rotation.y = n.yaw; animChar(n.c, dt, false, 0); workTick(n, dt, busy, d);
}
/** Hired from behind their own counter: off they come. */
function shutOff(n: LiveNpc): void { n.gone(); keeper = null; }

/* ---------- a furnished house ---------- */
/** A thing from the world maker's catalogue, put in a room like a piece of furniture. */
export function placeProp(room: THREE.Group, k: string, x: number, z: number, ry: number, o: { y?: number; c?: string; sit?: boolean }): { obj: THREE.Object3D; cols: { x: number; z: number; r: number }[] } {
  const g = propMesh({ i: 'home' + k, k, x: 0, z: 0, ...(o.c ? { c: o.c } : {}) }) || new THREE.Group(), c = Math.cos(ry), s = Math.sin(ry); g.position.set(x, o.y || 0, z); g.rotation.y = ry; g.userData.noFelt = true; g.userData.furn = 'p:' + k; room.add(g);
  if (o.sit) for (const q of catalogue()[k]?.seats || []) game.seatSpots.push({ x: room.position.x + x + q.x * c + q.z * s, z: room.position.z + z - q.x * s + q.z * c, y: (o.y || 0) + q.y, yaw: ry + q.yaw, room, furn: k, lie: q.lie });
  return { obj: g, cols: (catalogue()[k]?.cols || []).map(([a, b, r]) => ({ x: room.position.x + x + a * c + b * s, z: room.position.z + z - a * s + b * c, r })) };
}
type Piece = [string, number, number, number?, object?];
const COLOURS = [['#7cc7c0', '#e8705b', '#f4a04f'], ['#ff8fc7', '#9b6bd6', '#ffd0dd'], ['#5b8def', '#ffc93c', '#c9f0e6'], ['#7bd389', '#c98d5a', '#fff2a8'], ['#e8505b', '#5d6472', '#ffe0b0'], ['#9b6bd6', '#2ec4b6', '#d8e6ff']];
/** What gives away whose house it is. Kept to the back right corner and the left wall, so there's always a way through. */
const TOUCH: Record<string, Piece[]> = {
  sunny: [['p:flowers', 3.9, -4.2], ['p:flowers', -4.3, 1.6], ['plant', 4.3, 3.7]],
  grump: [['tallClock', 3.9, -4.6], ['p:barrel', -4.3, 1.6]],
  sleepy: [['rugRect', 2.6, -3.3, 0, { w: 2.6, d: 1.8 }], ['p:hammock', 3, -3.9], ['tableLamp', -4.4, 1.6]],
  sporty: [['p:weaponrack', 3.6, -4.3], ['p:hay', -4.2, 1.8]],
  posh: [['p:statue', 3.8, -3.9, 0, { s: .8 }], ['banner', 1.9, -4.98, 0, { y: 2.2 }], ['tallClock', -4.6, 1.8, Math.PI / 2]],
  shy: [['bookshelf', 3.6, -4.55], ['p:luckycat', -4.3, 1.7, Math.PI / 2]],
  foodie: [['p:cookpot', 3.7, -3.9], ['p:pumpkin', -4.2, 1.7], ['p:fishcrate', 4.3, 3.6]],
  dreamer: [['p:crystal', 3.9, -4, 0, { s: .7 }], ['p:shiplamp', -4.2, 1.8]],
};
/** Someone's room: always the same one for the same villager. */
export function homeRoom(id: string, pers: string): Piece[] {
  const h = hash('room' + id), [a, b, c] = COLOURS[h % COLOURS.length], wood = ['#c98d5a', '#8b5a3c', '#a8703f'][(h >> 3) % 3], side = (h >> 5) % 2;
  return [
    ['bed', -2.9, -3.6, 0, { quilt: a, accent: '#fffaf0', wood }], ['nightstand', -1.55, -4.4, 0, { wood }], [(h >> 6) % 2 ? 'tableLamp' : 'teacup', -1.55, -4.4, 0, { y: .65, color: c }], ['window', .6, -4.98, 0, { y: 2.1 }],
    ['rugRect', -2.9, -1.4, 0, { w: 2.6, d: 1.7 }], ['roundRug', 1.1, .8, 0, { r: 1.7, c1: a, c2: c, c3: '#fffaf0' }], ['dresser', -4.6, -.6, Math.PI / 2, { wood }],
    ['armchair', 3, side ? -.6 : .3, -.7, { color: b }], ['sideTable', 4.1, side ? -1.6 : -.8, 0, { wood }], ['teacup', 4.1, side ? -1.6 : -.8, 0, { y: .65, color: a }], ['floorLamp', 4.4, side ? .7 : 1.6], ['plant', -4.3, 3.7, 0, { s: .8, pot: b }],
    ...(TOUCH[pers] || TOUCH.sunny),
  ];
}
/** Where someone who's in is to be found: in the armchair, or up and about. n picks which. */
export function roomPlace(room: THREE.Group, n: number): { x: number; z: number; yaw: number; seat: any } {
  const chair = game.seatSpots.find(p => p.room === room && !p.lie); return n % 3 && chair ? { x: chair.x, z: chair.z, yaw: chair.yaw, seat: chair } : { x: room.position.x + .3, z: room.position.z - .6, yaw: 0, seat: null };
}
