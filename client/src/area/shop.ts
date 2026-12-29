// Doing business with someone in an area: buying and selling, a meal, a healing hand, a stronger blade, hired help.
import { game } from '../core/state';
import { store } from '../save/store';
import { merge, RUNE_IDS, runeOf, runeOut, RUNES, runeWare, wareRune } from '../core/runes';
import { COIN, ICON, INAME, POUCH_ICON, runeBadge, keyIcon, stripeIcon } from '../ui/icons';
import { keyId } from '../core/locks';
import { addKey, keyNamed, keysHeld } from './keyring';
import { conditions, mend, mendPrice } from '../core/wear';
import { rankOf, RARITY, rarityOf, UP_COST, UP_GEM, UP_MOST, upOut, upsOf } from '../core/rarity';
import { wearIcon } from '../entities/emotes';
import { closet, OUTFITS, WEAR } from '../entities/appearance';
import { renderHUD } from '../net/party';
import { renderPassDot, unlockOutfit, unlockWear } from '../entities/thomas';
import { gainCoins, healMe, hpFull, feast } from '../entities/combat';
import { bagOf as bag, equip, bagFace, freeSlot, freeSlots, nthOf, packStraightOn, pullWear, renderBag, takeItem } from '../ui/inventory';
import { isPack } from '../core/packs';
import { openModal, closeModals } from '../ui/modals';
import { onHold } from '../ui/hold';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { AREA, type LiveNpc } from './state';
import { digsLeft } from '../entities/fetch';
import { DIGS } from '../core/wild';
import { ARROWS, PACK_OF, tidyShot } from '../core/arrows';
import { DISHES, MERC_WK, buyRank, buysFinds, buysFrom, forSale, UP_STEP, type Ware, type Work } from './jobs';
import { boughtOf, noteBought, perDay, rankFor, resale, restockIn } from '../core/trade';
import { STRIPES, stripeId, stripeKey, stripeToday } from '../core/stripes';
import { addStripe, haveStripe } from '../save/stripes';
import { cheer } from '../ui/cheer';
import { FRUIT } from '../entities/fruit';
import { hire, isHired, myMerc } from './merc';
import { BASKET, fishFood, fishIcon, fishName, fishOf } from '../core/fish';
import { addFish, fishCount, takeFish } from '../entities/fishing';
import { findIcon, findName, findOf, findPrice, POUCH } from '../core/finds';
import { addFind, findCount, findsHeld, sellFinds, takeFind } from './finds';

const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const bowl = (inside: string, rim = '#e8505b') => `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 15h24c0 7-5 12-12 12S4 22 4 15z" fill="${rim}"/><ellipse cx="16" cy="15" rx="12" ry="4" fill="${inside}"/><path d="M12 8c-1-2 1-2 0-4M17 8c-1-2 1-2 0-4" fill="none" stroke-width="1.6"/></svg>`;
const art = (d: string) => `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const FOOD: Record<string, string> = {
  bread: art('<path d="M5 19c-2-6 3-10 11-10s13 4 11 10c0 3-1 5-3 5H8c-2 0-3-2-3-5z" fill="#d9a05a"/><path d="M11 13l2 4M16 12l2 4M21 13l1 4" fill="none" stroke="#fbe3b5"/>'), soup: bowl('#ff9f43', '#4d9bff'), stew: bowl('#8a5a34'), ramen: bowl('#ffe08a', '#c8323c'), beans: bowl('#a8452e', '#8a94a3'), chowder: bowl('#fff1d0', '#2fa79a'),
  roast: art('<ellipse cx="16" cy="24" rx="13" ry="4" fill="#c3ccd8"/><path d="M8 20c-1-7 4-11 9-10 6 0 9 5 7 10-3 3-13 3-16 0z" fill="#c8742c"/><path d="M24 13l4-4" stroke-width="4"/><circle cx="28" cy="8" r="2" fill="#fff6e2"/>'),
  sushi: art('<rect x="5" y="15" width="22" height="9" rx="4" fill="#fffaf0"/><path d="M4 15c2-6 22-6 24 0-2 3-22 3-24 0z" fill="#ff8a5c"/><path d="M10 11l2 5M16 10l2 6M22 11l1 4" stroke="#ffd9c7" stroke-width="1.6"/><path d="M14 16h5v8h-5z" fill="#2f5d3a"/>'),
  tea: art('<path d="M7 11h17v8c0 5-3 8-8 8s-9-3-9-8z" fill="#7fb35a"/><path d="M24 13c5-1 5 7 0 7" fill="none"/><ellipse cx="15.5" cy="11" rx="8.5" ry="2.6" fill="#c9e59a"/><path d="M12 6c-1-2 1-2 0-3M17 6c-1-2 1-2 0-3" fill="none" stroke-width="1.6"/>'),
  feast: art('<ellipse cx="16" cy="25" rx="14" ry="4" fill="#ffc93c"/><path d="M7 23c-1-8 3-13 9-13s10 5 9 13c-4 3-14 3-18 0z" fill="#e8505b"/><path d="M11 18c1-3 2-4 4-5" fill="none" stroke="#ffd9c7"/><circle cx="6" cy="22" r="3" fill="#7bd389"/><circle cx="26" cy="22" r="3" fill="#ff9f43"/><path d="M16 10V6M13 4l3 2 3-2" fill="none"/>'),
  pie: art('<path d="M5 18h22l-3 8H8z" fill="#d9a05a"/><path d="M4 18c0-6 5-9 12-9s12 3 12 9z" fill="#f2c987"/><path d="M11 13l2 2M16 12v3M21 13l-2 2" stroke="#8f2f6b"/>'),
  cake: art('<path d="M5 15h22v11H5z" fill="#ffe08a"/><path d="M5 15c0-5 22-5 22 0v2c-2 3-4 0-6 1s-3 2-5 0-3 1-5 0-4 1-6-1z" fill="#fffaf0"/><circle cx="16" cy="8" r="2.6" fill="#e8505b"/>'),
};
const HEART = art('<path d="M16 27C6 20 4 15 5 11c2-5 8-5 11 0 3-5 9-5 11 0 1 4-1 9-11 16z" fill="#ff5d6c"/>'), ANVIL = art('<path d="M4 10h24c-1 5-5 6-8 6v5l4 4H9l4-4v-5c-4 0-8-2-9-6z" fill="#8a94a3"/><path d="M8 10h20" stroke="#dfe6ef"/>');
export const wareName = (k: string): string => { const [t, a, b] = k.split(':'); if (fishOf(k)) return fishName(k); if (findOf(k)) return findName(k); if (keyId(k)) return keyNamed(k)!.n; if (stripeId(k)) return STRIPES[a].n + ' stripes'; return t === 'o' ? OUTFITS[a]?.name || k : t === 'w' ? WEAR[a]?.[b] || k : DISHES[k]?.n || INAME[k] || k; };
function icon(k: string): string { if (fishOf(k)) return fishIcon(k); if (findOf(k)) return findIcon(k); if (keyId(k)) return keyIcon(keyNamed(k)!.c); if (stripeId(k)) return stripeIcon(STRIPES[stripeId(k)].c); const [t, a, b] = k.split(':'); if (t === 'o') { const o = OUTFITS[a]; return o ? wearIcon('shirt', o.wear.shirt, o.cols.topC) : ''; } if (t === 'w') return wearIcon(a, b, '#4d9bff'); return FOOD[k] || ICON[k] || ''; }

/** Weapons you can have made stronger, and how many times yours has been. */
const WEAPONS = [...MERC_WK, 'bow'];
const upOf = (k: string): number => upsOf(game.P.up, k);
const pct = (u: number): string => '+' + Math.round(u * UP_STEP * 100) + '% damage';
/** What the next upgrade does for it. */
const nextUp = (u: number, full: boolean): string => full ? rarityOf(u).n + ', ' + pct(u) + (u === UP_MOST ? '. Legendary ones only come from bosses' : '') : rankOf(u + 1) > rankOf(u) ? 'Makes it ' + rarityOf(u + 1).n + ': ' + pct(u + 1) : rarityOf(u).n + ', next ' + pct(u + 1);
const save = () => store.set('th_player', game.P);
const coins = () => game.P.coins || 0;
function pay(p: number): boolean { if (coins() < p) { toast('You need ' + (p - coins()) + ' more coins'); sfx('tap', .8, .6); return false; } if (p) gainCoins(-p); sfx('buy'); return true; }
const owned = (k: string): boolean => { if (keyId(k)) return keysHeld(keyId(k)) > 0; if (stripeId(k)) return haveStripe(stripeId(k)); const [t, a, b] = k.split(':'), has = (s: string, id: string) => !!WEAR[s] && closet(game.P, s).includes(id); if (t === 'o') return !!OUTFITS[a] && Object.entries(OUTFITS[a].wear).every(([s, id]) => has(s, id)); return t === 'w' && has(a, b); };

/* ---------- the day's stock (core/trade.ts): yours alone, kept with the island you're from. Trying an area out in the world maker has shelves of its own ---------- */
const tried = new WeakMap<LiveNpc, Record<string, number>>(), shelf = (n: LiveNpc): string => (AREA.on ? AREA.id : 'home') + '/' + n.id;
const leftOf = (n: LiveNpc, q: Ware): number => Math.max(0, perDay(q.k, q.p, n.d.work?.job === 'cook') - (AREA.test ? tried.get(n)?.[q.k] || 0 : boughtOf(game.P.stock, shelf(n), q.k, new Date())));
function took(n: LiveNpc, q: Ware, many = 1): void {
  if (perDay(q.k, q.p) === Infinity) return; if (AREA.test) { const t = tried.get(n) || {}; t[q.k] = (t[q.k] || 0) + many; tried.set(n, t); return; }
  for (let i = 0; i < many; i++) game.P.stock = noteBought(game.P.stock, shelf(n), q.k, new Date()); save();
}

/** What they have today: their usual things, and on some days a set of color stripes, first on the shelf. Not while trying an area out in the world maker. */
function shelves(n: LiveNpc, w: Work): Ware[] { const id = w.job === 'shop' && !AREA.test ? stripeToday(shelf(n), new Date(), haveStripe, game.P.stock) : ''; return id ? [{ k: stripeKey(id), p: STRIPES[id].p! }, ...forSale(w)] : forSale(w); }

/** The striped awning over the window, in the colour of the shop's trade. */
const AWNING: Record<string, string> = { shop: '#4d9bff', cook: '#ff6b5b', heal: '#5fcf52', smith: '#8a94a3', merc: '#a06bff' };
const awning = (col: string): string => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="26" stroke="#3a2342" stroke-width="3"><path d="M0-3v14a16 12 0 0 0 32 0V-3z" fill="${col}"/><path d="M32-3v14a16 12 0 0 0 32 0V-3z" fill="#fffaf0"/></svg>`)}")`;
/** Celebrates a deal: the word on the card ('' for only a tick), its picture, name, a line about it, your coins before, and how rare it is (the card's glow). */
type Yay = (word: string, pic: string, name: string, note: string, was: number, rank?: number) => void;
let box: HTMLElement | null = null, tab: 'buy' | 'sell' = 'buy';
/** What the big card on the left shows for each tile in the list, and the tile last tapped (by what it does, so it stays picked as things are bought). */
const cards = new WeakMap<Element, HTMLElement>(); let pick = '';
const priceTag = (n: number): HTMLElement => { const p = el('span', 'shp'); p.innerHTML = n ? COIN : ''; p.append(n ? n.toLocaleString() : 'Free'); return p; };
/** What it costs in crystals, and how many of those you have. */
const gemTag = (n: number): HTMLElement => { const p = el('span', 'shp'); p.innerHTML = findIcon(UP_GEM); p.append(Math.min(n, findCount(UP_GEM)) + ' of ' + n + ' crystals'); return p; };
/** key: tells it from another of the same name. face: badges on its picture. max: how many of it you can pick, with - and +. cost: what that many come to. */
interface More { key?: string; face?: string; max?: number; cost?: (n: number) => number }
/** One thing on offer: a tile to tap, and a big card with the button that does it. full: you have no room for it, and this is what the button says. gems: the crystals it takes besides the price. */
function row(pic: string, name: string, about: string, price: number, label: string, fn: (n: number) => void, off = '', rank?: number, left = Infinity, full = '', gems = 0, o: More = {}): HTMLElement {
  if (!off && left <= 0) off = 'Sold out'; if (off) full = ''; const lack = off || label === 'Sell' ? 0 : Math.max(0, price - coins()), few = !off && findCount(UP_GEM) < gems, art = () => { const i = el('i'); i.innerHTML = pic + (o.face || ''); if (rank !== undefined) i.dataset.r = String(rank); return i; };
  const r = el('button', 'shrow'), big = el('div', 'shbig'), b = el('button', 'btn'); r.type = b.type = 'button'; r.dataset.key = label + ' ' + name + (o.key || ''); if (off || full || lack || few) r.dataset.no = '1'; if (left <= 0) for (const e of [r, big]) e.classList.add('gone');
  r.setAttribute('aria-label', name + (off ? ', ' + off.toLowerCase() : price ? ', ' + price + ' coins' + (gems ? ' and ' + gems + ' crystals' : '') : ', free') + (label === 'Buy' || label === 'Sell' ? '' : ', ' + label.toLowerCase()) + (left > 0 && left < Infinity ? ', ' + left + ' left' : '') + (full ? ', ' + full.toLowerCase() : '')); r.append(art(), off ? el('small', '', off) : priceTag(price)); if (label === 'Upgrade' || label === 'Mend' || label === 'Merge') r.prepend(el('em', '', label)); else if (left > 0 && left < Infinity) r.prepend(el('em', 'left', left + ' left')); else if (o.max! > 1) r.prepend(el('em', 'left', '×' + o.max));
  big.append(art(), el('b', '', name)); big.append(el('small', '', about)); /* its lines are always there, words or not, so nothing moves from one thing to the next */ const line = el('div', 'shline'); line.setAttribute('role', 'status'); if (left < Infinity) line.append(el('small', 'left', left > 0 ? left + ' left today' : 'New stock in ' + restockIn(new Date()))); if (gems && !off) line.append(gemTag(gems)); big.append(line);
  // short of coins, or nowhere to put it: you can still look at it, but it's greyed out and so is its button (hamilton 2026-12-28)
  b.disabled = !!off || !!full || lack > 0 || few; b.setAttribute('aria-label', label + ' ' + name + (price ? ' for ' + price + ' coins' + (gems ? ' and ' + gems + ' crystals' : '') : '') + (full ? '. ' + full : lack ? '. Not enough coins' : few ? '. Not enough crystals' : '')); b.append(el('span', '', off || full || label)); if (!off && !full) b.append(priceTag(price));
  if (full || lack || few) for (const e of [r, big]) e.classList.add('poor');
  let n = 1; const all = left < Infinity ? left : o.max!; if (o.max && all > 1 && !b.disabled) big.append(...amount(o.max, name, k => { n = k; line.replaceChildren(el('small', 'left', n + ' of ' + all + (left < Infinity ? ' left today' : ''))); b.querySelector('.shp')!.replaceWith(priceTag(o.cost!(n))); b.setAttribute('aria-label', label + ' ' + n + ' ' + name + ' for ' + o.cost!(n) + ' coins'); }));
  onHold(b, () => fn(n), () => toast('Hold it down to ' + label.toLowerCase())); big.append(b); cards.set(r, big); return r;
}
/** How many: - and + on either side of the picture, which go on counting while you hold them. */
function amount(max: number, name: string, to: (n: number) => void): HTMLElement[] {
  let n = 1; const less = el('button', 'shqty less', '\u2212'), more = el('button', 'shqty', '+');
  const set = (k: number) => { k = Math.max(1, Math.min(max, k)); if (k !== n) { n = k; sfx('tap', .5, 1.2); } to(n); less.disabled = n <= 1; more.disabled = n >= max; };
  for (const [b, d, say] of [[less, -1, 'One less '], [more, 1, 'One more ']] as const) {
    let t = 0, went = false; const stop = () => clearTimeout(t), go = (wait: number) => { t = window.setTimeout(() => { if (!b.isConnected || b.disabled) return; went = true; set(n + d); go(Math.max(45, wait * .85)); }, wait); };
    b.type = 'button'; b.setAttribute('aria-label', say + name); b.addEventListener('pointerdown', e => { if (!e.button) { stop(); went = false; go(380); } }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(ev, stop);
    b.addEventListener('contextmenu', e => e.preventDefault()); b.onclick = () => { stop(); if (!went) set(n + d); went = false; };
  }
  set(1); return [less, more];
}
export function openShop(n: LiveNpc): void {
  if (!n.d.work) return; if (!box) { box = el('div', 'modal hide'); box.id = 'mShop'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  tab = 'buy'; pick = ''; draw(n, n.d.work); openModal('mShop');
}
function draw(n: LiveNpc, w: Work, at = 0): void {
  const c = el('div', 'card'), x = el('button', 'x', '×'), h = el('h2', '', n.d.name), purse = el('div', 'shc'), list = el('div', 'shlist'), again = () => { const y = list.scrollTop; at = tiles().findIndex(t => t.dataset.key === pick); draw(n, w, at); const l = box!.querySelector('.shlist'); if (l) l.scrollTop = y; }, yay: Yay = (word, pic, name, note, was, rank) => cheer(box!, { word, pic, name, note, was, rank, now: coins() }), tiles = () => [...list.querySelectorAll<HTMLElement>('.shrow')];
  x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); purse.innerHTML = COIN; purse.append(coins().toLocaleString()); if (w.tag) h.insertAdjacentHTML('beforeend', w.tag); const top = el('div', 'shtop'); top.style.backgroundImage = awning(AWNING[w.job] || AWNING.shop); c.append(top, x, h, purse);
  const sells = w.job === 'shop' || w.job === 'smith';
  const buys = sells && (w.job === 'shop' && w.buying && w.buys.length > 0 || buysFinds(w));
  if (buys) { const t = el('div', 'shtabs'); for (const [k, l] of [['buy', w.job === 'smith' ? 'Forge' : 'Buy'], ['sell', 'Sell']] as const) { const b = el('button', tab === k ? 'on' : '', l); b.type = 'button'; b.onclick = () => { if (tab !== k) pick = ''; tab = k; draw(n, w); }; t.append(b); } h.append(t); }
  if (buys && tab === 'sell') sellRows(list, w, again, yay);
  else {
    if (w.job === 'smith' && w.upMax > 0) for (const k of WEAPONS.filter(k => bag().includes(k))) {
      const u = upOf(k), full = u >= Math.min(w.upMax, UP_MOST), cost = UP_COST[u] || { coins: 0, gems: 0 };
      list.append(row(ICON[k] || ANVIL, 'Sharpen your ' + INAME[k].toLowerCase(), nextUp(u, full), cost.coins, 'Upgrade', () => {
        const was = coins(); if (upOf(k) !== u || full || findCount(UP_GEM) < cost.gems || !pay(cost.coins)) return; takeFind(UP_GEM, cost.gems); const now = u + 1;
        game.P.up = { ...(game.P.up || {}), [k]: now }; save(); renderBag(); sfx('whack', 1, 1.9); again(); yay('Upgraded', ICON[k] || ANVIL, INAME[k], rarityOf(now).n + ' now', was, rankOf(now));
      }, full ? 'Best' : '', rankOf(u), Infinity, '', full ? 0 : cost.gems));
    }
    if (w.job === 'smith') for (const k of WEAPONS) {
      const many = bag().filter(q => q === k).length, c = many ? conditions(game.P.wear, k, many)[0] : 1; if (c >= 1) continue; const cost = mendPrice(game.P.wear, k, many, w.fix);
      list.prepend(row(ICON[k] || ANVIL, 'Mend your ' + INAME[k].toLowerCase(), c <= 0 ? 'Broken' : Math.max(1, Math.round(c * 100)) + '% left', cost, 'Mend', () => { const was = coins(); if (!pay(cost)) return; game.P.wear = mend(game.P.wear, k); save(); renderBag(); sfx('whack', 1, 1.7); again(); yay('Mended', ICON[k] || ANVIL, INAME[k], 'As good as new', was, rankOf(upOf(k))); }, '', rankOf(upOf(k))));
    }
    // a rune you've found goes into a weapon, for good (core/runes.ts)
    if (w.job === 'smith') for (const r of RUNE_IDS.filter(r => findCount(runeWare(r)))) for (const k of WEAPONS.filter(k => bag().includes(k) && !runeOf(game.P.rune, k))) {
      const R = RUNES[r], pic = (ICON[k] || ANVIL) + runeBadge(r);
      list.prepend(row(pic, R.n + ' ' + INAME[k].toLowerCase(), R.d + '. Stays in for good', 0, 'Merge', () => {
        const m = merge(game.P.rune, k, r), was = coins(); if (!m || !bag().includes(k) || !takeFind(runeWare(r))) return again(); game.P.rune = m; save(); renderBag(); sfx('whack', 1, 1.7); sfx('rn_' + r, 1, .8); again(); yay('Merged', pic, R.n + ' ' + INAME[k].toLowerCase(), R.d, was, rankOf(upOf(k)));
      }, '', rankOf(upOf(k))));
    }
    if (sells) for (const q of shelves(n, w)) list.append(row(icon(q.k), wareName(q.k), fishOf(q.k) ? '+' + fishFood(q.k).hp + ' health to eat' : stripeId(q.k) ? 'New colors for your outfit, on every island. Only here today' : q.k === 'spade' ? 'For the dig spots your animal finds. Breaks after ' + DIGS + ' digs' : q.k === ARROWS ? PACK_OF + ' arrows for your bow' : '', q.p, 'Buy', many => { if (!leftOf(n, q)) return again(); const was = coins(), got = buy(q, Math.min(many, leftOf(n, q))); if (!got) return; took(n, q, got.n); again(); yay('Purchased', icon(q.k), wareName(q.k) + (got.n > 1 ? ' ×' + got.n : ''), got.to, was, rankFor(q.k)); }, owned(q.k) ? 'Owned' : '', undefined, leftOf(n, q), noRoom(q.k), 0, { max: Math.min(leftOf(n, q), roomFor(q.k), q.p ? Math.floor(coins() / q.p) : Infinity), cost: m => m * q.p }));
    if (w.job === 'cook') for (const q of w.wares) { const hp = q.hp || 0, en = q.en || 0; list.append(row(icon(q.k), wareName(q.k), [hp ? '+' + hp + ' health' : '', en ? en + ' s without tiring' : ''].filter(Boolean).join(', ') || 'Tasty', q.p, 'Eat', () => { if (!leftOf(n, q)) return again(); const was = coins(); if (!en && hp && hpFull()) { toast('You\'re already at full health'); return; } if (!pay(q.p)) return; if (hp) healMe(hp); if (en) feast(en); took(n, q); sfx('munch', .8, 1, .25); again(); yay('Purchased', icon(q.k), wareName(q.k), [hp ? '+' + hp + ' health' : '', en ? en + ' s without tiring' : ''].filter(Boolean).join(', ') || 'Tasty', was); }, '', undefined, leftOf(n, q))); }
    if (w.job === 'heal') list.append(row(HEART, 'Heal me', hpFull() ? 'You\'re already at full health' : 'All your health back' + (w.en ? ', and ' + w.en + ' s without tiring' : ''), w.fee, 'Heal', () => { if (hpFull() || !pay(w.fee)) return; healMe(1e5); if (w.en) feast(w.en); closeModals(); }, hpFull() ? 'Healthy' : ''));
    if (w.job === 'merc') { const m = myMerc(), mine = isHired(n.id); list.append(row(ICON[w.wk] || '', mine ? 'Hired already' : 'Hire ' + n.d.name, w.hp + ' health, ' + w.dmg + ' damage, ' + (w.mins ? 'stays ' + w.mins + ' minutes' : 'stays until you say goodbye'), w.fee, 'Hire', () => { if (!pay(w.fee)) return; hire(n, w); closeModals(); }, mine ? 'With you' : '')); if (m && !mine) list.append(el('p', '', m.name + ' will go home if you hire ' + n.d.name + '.')); }
  }
  if (!list.childNodes.length) list.append(el('p', '', tab === 'sell' ? w.job === 'smith' ? 'Blacksmiths buy weapons, arrows, shovels, crystals and runes.' : 'You have nothing they want to buy.' : 'Nothing for sale right now.'));
  const all = tiles(), duo = el('div', 'shduo'), show = (t: HTMLElement) => { pick = t.dataset.key!; for (const q of all) { q.classList.toggle('on', q === t); q.setAttribute('aria-pressed', String(q === t)); } const old = duo.querySelector('.shbig'); if (old) old.replaceWith(cards.get(t)!); else duo.prepend(cards.get(t)!); };
  for (const t of all) t.onclick = () => { sfx('tap', .6, 1.3); show(t); };
  if (all.length) { duo.append(list); show(all.find(t => t.dataset.key === pick) || (pick ? all[Math.min(Math.max(at, 0), all.length - 1)] : all.find(t => !t.dataset.no)) || all[0]); if (all.length < 2) { duo.classList.add('one'); all[0].remove(); } c.append(duo); } else c.append(list);
  box!.replaceChildren(c);
}
/** What's full, if there's no room for one more of these. Clothes and keys always fit, and a backpack goes straight on your back if it can. */
function noRoom(k: string): string {
  if (fishOf(k)) return fishCount() >= BASKET ? 'Basket full' : ''; if (findOf(k)) return findCount(k) >= POUCH ? 'Pouch full' : ''; if (!INAME[k] || keyId(k)) return '';
  return (k === 'fruit' ? roomFor(k) > 0 : freeSlot() >= 0) || packStraightOn(k) ? '' : game.P.pack ? 'Backpack full' : 'Pockets full';
}
/** How many more of these you have room for. Clothes, keys and what goes straight on your back come one at a time. */
const roomFor = (k: string): number => fishOf(k) ? BASKET - fishCount() : findOf(k) ? POUCH - findCount(k) : k === 'fruit' ? bag().includes(k) ? FRUIT.max - (game.P.fruit || 0) : freeSlot() < 0 ? 0 : FRUIT.max : !INAME[k] || keyId(k) || isPack(k) ? 1 : freeSlots();
/** Into your bag. Fruit all goes in one place there, with a count on it. */
function give(k: string): void { if (k !== 'fruit') takeItem(k); else if (bag().includes(k)) game.P.fruit = (game.P.fruit || 0) + 1; else { game.P.fruit = 1; takeItem(k); } }
/** Pays for this many and hands them over. How many it came to and where they went, or null if there was no deal. */
function buy(q: Ware, many: number): { n: number; to: string } | null {
  const n = Math.max(1, Math.min(many, roomFor(q.k))); if (n < 2) { const to = buyOne(q); return to ? { n: 1, to } : null; }
  if (!pay(q.p * n)) return null; if (q.k === 'spade' && !bag().includes('spade')) (game.P as any).spade = 0;
  for (let i = 0; i < n; i++) if (fishOf(q.k)) addFish(q.k); else if (findOf(q.k)) addFind(q.k); else give(q.k);
  return { n, to: fishOf(q.k) ? 'In your basket' : findOf(q.k) ? 'In your pouch' : game.P.pack ? 'In your backpack' : 'In your pocket' };
}
/** The same for a single one. */
function buyOne(q: Ware): string {
  const [t, a, b] = q.k.split(':'), dye = stripeId(q.k);
  if (dye) { if (owned(q.k) || !pay(q.p)) return ''; addStripe(dye); renderHUD(); renderPassDot(); return 'In your wardrobe'; }
  if (t === 'o' || t === 'w') { if (owned(q.k) || !pay(q.p)) return ''; if (t === 'o') unlockOutfit(a); else unlockWear(a, b); return 'In your wardrobe'; }
  if (fishOf(q.k)) { if (coins() < q.p) { pay(q.p); return ''; } if (!addFish(q.k)) { toast('Your fish basket is full'); return ''; } pay(q.p); return 'In your basket'; }
  if (findOf(q.k)) { if (coins() < q.p) { pay(q.p); return ''; } if (!addFind(q.k)) { toast('You can\'t carry any more of those'); return ''; } pay(q.p); return 'In your pouch'; }
  if (keyId(q.k)) return !owned(q.k) && pay(q.p) && addKey(q.k) ? 'On your key ring' : '';
  const on = packStraightOn(q.k); if (!INAME[q.k]) return ''; if (noRoom(q.k)) { toast(game.P.pack ? 'Your backpack is full' : 'Your pockets are full'); return ''; }
  if (!pay(q.p)) return ''; if (q.k === 'spade' && !bag().includes('spade')) (game.P as any).spade = 0; give(q.k); return on ? 'On your back' : game.P.pack ? 'In your backpack' : 'In your pocket';
}
/** Everything you're carrying that could be sold: gear, fish and treasures. Clothes are yours for good, and so is a worn backpack until you take it off. at: a weapon's place in your bag, since no two need be alike. */
const goods = (): { k: string; at?: number }[] => {
  const out: { k: string; at?: number }[] = []; game.P.inv.forEach((k, at) => { if (k && WEAPONS.includes(k)) out.push({ k, at }); else if (k && !out.some(q => q.k === k)) out.push({ k }); });
  return [...out, ...[...Object.keys(game.P.fish || {}), ...findsHeld()].map(k => ({ k }))].filter(q => !/^[owd]:/.test(q.k));
};
/** What they'd buy that you're carrying, and what's too rare for them. A price of their own (w.buys) goes before the usual one, and they take that thing however rare it is. */
function sellRows(list: HTMLElement, w: Work, again: () => void, yay: Yay): void {
  const mine = w.job === 'shop' && w.buying ? w.buys : [], any = (k: string) => buysFrom(w, k), rank = buyRank(w), sold = (pic: string, was: number, n = 1) => { sfx('sold'); again(); yay('', pic, n > 1 ? 'Sold ' + n : 'Sold', '', was); };
  const given = (k: string) => mine.find(q => q.k === k)?.p ?? (any(k) ? findPrice(k) : 0), lot = findsHeld().filter(k => k !== UP_GEM && !wareRune(k)) /* a blacksmith wants those: they're only sold one by one */, many = lot.reduce((s, k) => s + findCount(k), 0), all = lot.reduce((s, k) => s + given(k) * findCount(k), 0);
  if (all && lot.every(given) && many > 1) list.append(row(POUCH_ICON, 'All your treasures', 'You have ' + many + (findCount(UP_GEM) || findsHeld().some(wareRune) ? '. Keeps your crystals and runes for the blacksmith' : ''), all, 'Sell', () => { const was = coins(); sellFinds(given, lot); sold(POUCH_ICON, was); }));
  const rows: { no: boolean; e: HTMLElement }[] = [];
  for (const { k, at } of goods()) {
    const fish = !!fishOf(k), found = !!findOf(k), arm = at !== undefined, held = game.P.inv.filter(q => q === k).length, total = bag().filter(q => q === k).length, nth = arm ? nthOf(k, at) : 0;
    const have = arm ? 1 : found ? findCount(k) : fish ? game.P.fish?.[k] || 0 : k === 'fruit' ? game.P.fruit || 0 : held; if (!have) continue;
    // the first of its kind in your bag is the one with the upgrades and the rune (core/rarity.ts)
    const up = arm && !nth ? upOf(k) : 0, own = mine.find(q => q.k === k), each = own ? own.p + up * 20 : any(k) ? resale(k, up, forSale(w).find(q => q.k === k)?.p) : 0, gone = tidyShot(game.P.shot), cost = (n: number) => k === 'spade' && !own && n >= total ? each * (n - 1) + Math.floor(each * digsLeft() / DIGS) : k === ARROWS && n >= total ? each * (n - 1) + Math.floor(each * (1 - gone / PACK_OF)) : each * n; // of your shovels, the used one goes last, and so does an open pack of arrows
    if (!cost(1)) continue; const need = own ? 0 : rankFor(k, up), broken = arm && (conditions(game.P.wear, k, total)[nth] ?? 1) <= 0, rune = arm && !nth ? runeOf(game.P.rune, k) : null, face = arm ? bagFace(at)! : null, pic = face ? face.html : icon(k);
    const off = need > rank ? RARITY[need].n + ' store' : broken ? 'Broken' : '', about = need > rank ? 'Too rare for this store. ' + (need > 2 ? 'Only a ' + RARITY[need].n + ' one buys it' : RARITY[need].n + ' ones and up buy it') : broken ? 'Have it mended first' : arm ? [rarityOf(up).n, rune && RUNES[rune].n.toLowerCase() + ' rune', game.P.eq === k && !nth && 'in your hand'].filter(Boolean).join(', ') : '';
    rows.push({ no: !!off, e: row(pic, (up ? rarityOf(up).n + ' ' : '') + wareName(k), about, cost(1), 'Sell', n => {
      const was = coins(); n = Math.min(n, have);
      if (found || fish) { let got = 0; while (got < n && (found ? takeFind(k) : takeFish(k))) got++; if (!got) return again(); n = got; }
      else if (arm) {
        if (game.P.inv[at] !== k) return again(); if (game.P.eq === k && (!nth || held < 2)) equip(null);
        pullWear(k, nth); game.P.up = upOut(game.P.up, k, nth).up; game.P.rune = runeOut(game.P.rune, k, nth).m; game.P.inv[at] = null;
      } else {
        if (isPack(k) && (game.P.packInv || []).some(Boolean)) { toast('Empty it first'); return; }
        if (k === 'fruit' && (game.P.fruit || 0) > n) game.P.fruit = (game.P.fruit || 0) - n;
        else { if (game.P.eq === k && (k === 'fruit' || held <= n)) equip(null); for (let i = game.P.inv.length - 1, left = k === 'fruit' ? held : n; i >= 0 && left; i--) if (game.P.inv[i] === k) { if (k === ARROWS) pullWear(k, 0); game.P.inv[i] = null; left--; } if (k === 'fruit') game.P.fruit = 0; }
      }
      save(); gainCoins(cost(n)); renderBag(); sold(pic, was, n);
    }, off, arm ? rankOf(up) : undefined, Infinity, '', 0, arm ? { key: ' ' + at } : { max: have, cost }) });
  }
  for (const r of [...rows.filter(r => !r.no), ...rows.filter(r => r.no)]) list.append(r.e);
}
