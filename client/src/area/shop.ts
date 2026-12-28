// Doing business with someone in an area: buying and selling, a meal, a healing hand, a stronger blade, hired help.
import { game } from '../core/state';
import { store } from '../save/store';
import { COIN, ICON, INAME, POUCH_ICON, keyIcon } from '../ui/icons';
import { keyId } from '../core/locks';
import { addKey, keyNamed, keysHeld } from './keyring';
import { conditions, mend, mendPrice } from '../core/wear';
import { rankOf, rarityOf, upsOf } from '../core/rarity';
import { wearIcon } from '../entities/emotes';
import { OUTFITS, WEAR } from '../entities/appearance';
import { unlockOutfit, unlockWear } from '../entities/thomas';
import { gainCoins, healMe, hpFull, feast } from '../entities/combat';
import { bagOf as bag, equip, freeSlot, packStraightOn, pullWear, renderBag, takeItem } from '../ui/inventory';
import { isPack } from '../core/packs';
import { openModal, closeModals } from '../ui/modals';
import { onHold } from '../ui/hold';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { type LiveNpc } from './state';
import { DIGS } from '../core/wild';
import { DISHES, MERC_WK, buysFinds, forSale, UP_STEP, type Ware, type Work } from './jobs';
import { hire, isHired, myMerc } from './merc';
import { fishFood, fishIcon, fishName, fishOf } from '../core/fish';
import { addFish, takeFish } from '../entities/fishing';
import { FIND_WARES, findIcon, findName, findOf, findPrice } from '../core/finds';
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
export const wareName = (k: string): string => { const [t, a, b] = k.split(':'); if (fishOf(k)) return fishName(k); if (findOf(k)) return findName(k); if (keyId(k)) return keyNamed(k)!.n; return t === 'o' ? OUTFITS[a]?.name || k : t === 'w' ? WEAR[a]?.[b] || k : DISHES[k]?.n || INAME[k] || k; };
function icon(k: string): string { if (fishOf(k)) return fishIcon(k); if (findOf(k)) return findIcon(k); if (keyId(k)) return keyIcon(keyNamed(k)!.c); const [t, a, b] = k.split(':'); if (t === 'o') { const o = OUTFITS[a]; return o ? wearIcon('shirt', o.wear.shirt, o.cols.topC) : ''; } if (t === 'w') return wearIcon(a, b, '#4d9bff'); return FOOD[k] || ICON[k] || ''; }

/** Weapons you can have made stronger, and how many times yours has been. */
const WEAPONS = [...MERC_WK, 'bow'];
const upOf = (k: string): number => upsOf(game.P.up, k);
const pct = (u: number): string => '+' + Math.round(u * UP_STEP * 100) + '% damage';
/** What the next upgrade does for it. */
const nextUp = (u: number, full: boolean): string => full ? rarityOf(u).n + ', ' + pct(u) : rankOf(u + 1) > rankOf(u) ? 'Makes it ' + rarityOf(u + 1).n + ': ' + pct(u + 1) : rarityOf(u).n + ', next ' + pct(u + 1);
const save = () => store.set('th_player', game.P);
const coins = () => game.P.coins || 0;
function pay(p: number): boolean { if (coins() < p) { toast('You need ' + (p - coins()) + ' more coins'); sfx('tap', .8, .6); return false; } if (p) gainCoins(-p); sfx('tap', 1, 1.5); return true; }
const owned = (k: string): boolean => { if (keyId(k)) return keysHeld(keyId(k)) > 0; const [t, a, b] = k.split(':'), w = game.P.ward || {}; if (t === 'o') return !!OUTFITS[a] && Object.entries(OUTFITS[a].wear).every(([s, id]) => (w[s] || []).includes(id)); return t === 'w' && (w[a] || []).includes(b); };

/** The striped awning over the window, in the colour of the shop's trade. */
const AWNING: Record<string, string> = { shop: '#4d9bff', cook: '#ff6b5b', heal: '#5fcf52', smith: '#8a94a3', merc: '#a06bff' };
const awning = (col: string): string => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="26" stroke="#3a2342" stroke-width="3"><path d="M0-3v14a16 12 0 0 0 32 0V-3z" fill="${col}"/><path d="M32-3v14a16 12 0 0 0 32 0V-3z" fill="#fffaf0"/></svg>`)}")`;
let box: HTMLElement | null = null, tab: 'buy' | 'sell' = 'buy';
/** What the big card on the left shows for each tile in the list, and the tile last tapped (by what it does, so it stays picked as things are bought). */
const cards = new WeakMap<Element, HTMLElement>(); let pick = '';
const priceTag = (n: number): HTMLElement => { const p = el('span', 'shp'); p.innerHTML = n ? COIN : ''; p.append(n ? n.toLocaleString() : 'Free'); return p; };
/** One thing on offer: a tile to tap, and a big card with the button that does it. */
function row(pic: string, name: string, about: string, price: number, label: string, fn: () => void, off = '', rank?: number): HTMLElement {
  const lack = off || label === 'Sell' ? 0 : Math.max(0, price - coins()), art = () => { const i = el('i'); i.innerHTML = pic; if (rank !== undefined) i.dataset.r = String(rank); return i; };
  const r = el('button', 'shrow'), big = el('div', 'shbig'), b = el('button', 'btn'); r.type = b.type = 'button'; r.dataset.key = label + ' ' + name; if (off || lack) r.dataset.no = '1';
  r.setAttribute('aria-label', name + (off ? ', ' + off.toLowerCase() : price ? ', ' + price + ' coins' : ', free') + (label === 'Buy' || label === 'Sell' ? '' : ', ' + label.toLowerCase())); r.append(art(), off ? el('small', '', off) : priceTag(price)); if (label === 'Upgrade' || label === 'Mend') r.prepend(el('em', '', label));
  big.append(art(), el('b', '', name)); if (about) big.append(el('small', '', about)); if (lack) big.append(priceTag(price));
  // short of coins: in place of the button is a bar that fills with what you have, and it can't be pressed
  b.disabled = !!off || lack > 0; b.setAttribute('aria-label', label + ' ' + name + (price ? ' for ' + price + ' coins' : '') + (lack ? '. ' + lack + ' to go' : '')); b.append(el('span', '', off || (lack ? lack.toLocaleString() + ' to go' : label))); if (!off && !lack) b.append(priceTag(price));
  if (lack) { for (const e of [r, big]) e.classList.add('poor'); b.style.setProperty('--have', Math.round(coins() / price * 100) + '%'); }
  onHold(b, fn, () => toast('Hold it down to ' + label.toLowerCase())); big.append(b); cards.set(r, big); return r;
}
export function openShop(n: LiveNpc): void {
  if (!n.d.work) return; if (!box) { box = el('div', 'modal hide'); box.id = 'mShop'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  tab = 'buy'; pick = ''; draw(n, n.d.work); openModal('mShop');
}
function draw(n: LiveNpc, w: Work, at = 0): void {
  const c = el('div', 'card'), x = el('button', 'x', '×'), h = el('h2', '', n.d.name), purse = el('div', 'shc'), list = el('div', 'shlist'), again = () => { const y = list.scrollTop; at = tiles().findIndex(t => t.dataset.key === pick); draw(n, w, at); const l = box!.querySelector('.shlist'); if (l) l.scrollTop = y; }, tiles = () => [...list.querySelectorAll<HTMLElement>('.shrow')];
  x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); purse.innerHTML = COIN; purse.append(coins().toLocaleString()); if (w.tag) { const t = el('span', 'skill', w.tag.n); if (w.tag.r !== undefined) t.dataset.r = String(w.tag.r); h.append(t); } const top = el('div', 'shtop'); top.style.backgroundImage = awning(AWNING[w.job] || AWNING.shop); c.append(top, x, h, purse);
  const sells = w.job === 'shop' || w.job === 'smith';
  const buys = w.job !== 'shop' ? [] : [...(w.buying ? w.buys : []), ...(buysFinds(w) ? FIND_WARES.filter(k => !w.buying || !w.buys.some(q => q.k === k)).map(k => ({ k, p: findPrice(k) })) : [])];
  if (buys.length) { const t = el('div', 'shtabs'); for (const [k, l] of [['buy', 'Buy'], ['sell', 'Sell']] as const) { const b = el('button', tab === k ? 'on' : '', l); b.type = 'button'; b.onclick = () => { if (tab !== k) pick = ''; tab = k; draw(n, w); }; t.append(b); } h.append(t); }
  if (buys.length && tab === 'sell') sellRows(list, buys, again);
  else {
    if (w.job === 'smith' && w.upMax > 0) for (const k of WEAPONS.filter(k => bag().includes(k))) { const u = upOf(k), full = u >= w.upMax; list.append(row(ICON[k] || ANVIL, 'Sharpen your ' + INAME[k].toLowerCase(), nextUp(u, full), w.up, 'Upgrade', () => { if (upOf(k) >= w.upMax || !pay(w.up)) return; const now = u + 1; game.P.up = { ...(game.P.up || {}), [k]: now }; save(); renderBag(); sfx('whack', 1, 1.9); toast('Your ' + INAME[k].toLowerCase() + (rankOf(now) > rankOf(u) ? ' is ' + rarityOf(now).n + ' now!' : ' hits harder now!')); again(); }, full ? 'Best' : '', rankOf(u))); }
    if (w.job === 'smith') for (const k of WEAPONS) {
      const n = bag().filter(q => q === k).length, c = n ? conditions(game.P.wear, k, n)[0] : 1; if (c >= 1) continue; const cost = mendPrice(game.P.wear, k, n, w.fix);
      list.prepend(row(ICON[k] || ANVIL, 'Mend your ' + INAME[k].toLowerCase(), c <= 0 ? 'Broken' : Math.max(1, Math.round(c * 100)) + '% left', cost, 'Mend', () => { if (!pay(cost)) return; game.P.wear = mend(game.P.wear, k); save(); renderBag(); sfx('whack', 1, 1.7); toast('Your ' + INAME[k].toLowerCase() + ' is as good as new!'); again(); }, '', rankOf(upOf(k))));
    }
    if (sells) for (const q of forSale(w)) list.append(row(icon(q.k), wareName(q.k), fishOf(q.k) ? '+' + fishFood(q.k).hp + ' health to eat' : q.k === 'spade' ? 'For the dig spots your animal finds. Breaks after ' + DIGS + ' digs' : '', q.p, 'Buy', () => buy(q, again), owned(q.k) ? 'Owned' : ''));
    if (w.job === 'cook') for (const q of w.wares) { const hp = q.hp || 0, en = q.en || 0; list.append(row(icon(q.k), wareName(q.k), [hp ? '+' + hp + ' health' : '', en ? en + ' s without tiring' : ''].filter(Boolean).join(', ') || 'Tasty', q.p, 'Eat', () => { if (!en && hp && hpFull()) { toast('You\'re already at full health'); return; } if (!pay(q.p)) return; if (hp) healMe(hp); if (en) feast(en); again(); })); }
    if (w.job === 'heal') list.append(row(HEART, 'Heal me', hpFull() ? 'You\'re already at full health' : 'All your health back' + (w.en ? ', and ' + w.en + ' s without tiring' : ''), w.fee, 'Heal', () => { if (hpFull() || !pay(w.fee)) return; healMe(1e5); if (w.en) feast(w.en); closeModals(); }, hpFull() ? 'Healthy' : ''));
    if (w.job === 'merc') { const m = myMerc(), mine = isHired(n.id); list.append(row(ICON[w.wk] || '', mine ? 'Hired already' : 'Hire ' + n.d.name, w.hp + ' health, ' + w.dmg + ' damage, ' + (w.mins ? 'stays ' + w.mins + ' minutes' : 'stays until you say goodbye'), w.fee, 'Hire', () => { if (!pay(w.fee)) return; hire(n, w); closeModals(); }, mine ? 'With you' : '')); if (m && !mine) list.append(el('p', '', m.name + ' will go home if you hire ' + n.d.name + '.')); }
  }
  if (!list.childNodes.length) list.append(el('p', '', tab === 'sell' ? 'You have nothing they want to buy.' : 'Nothing for sale right now.'));
  const all = tiles(), duo = el('div', 'shduo'), show = (t: HTMLElement) => { pick = t.dataset.key!; for (const q of all) { q.classList.toggle('on', q === t); q.setAttribute('aria-pressed', String(q === t)); } const old = duo.querySelector('.shbig'); if (old) old.replaceWith(cards.get(t)!); else duo.prepend(cards.get(t)!); };
  for (const t of all) t.onclick = () => { sfx('tap', .6, 1.3); show(t); };
  if (all.length) { duo.append(list); show(all.find(t => t.dataset.key === pick) || (pick ? all[Math.min(Math.max(at, 0), all.length - 1)] : all.find(t => !t.dataset.no)) || all[0]); if (all.length < 2) { duo.classList.add('one'); all[0].remove(); } c.append(duo); } else c.append(list);
  box!.replaceChildren(c);
}
function buy(q: Ware, again: () => void): void {
  const [t, a, b] = q.k.split(':');
  if (t === 'o' || t === 'w') { if (owned(q.k) || !pay(q.p)) return; if (t === 'o') unlockOutfit(a); else unlockWear(a, b); again(); return; }
  if (fishOf(q.k)) { if (coins() < q.p) { pay(q.p); return; } if (!addFish(q.k)) { toast('Your fish basket is full'); return; } pay(q.p); toast('You bought: ' + fishName(q.k)); again(); return; }
  if (findOf(q.k)) { if (coins() < q.p) { pay(q.p); return; } if (!addFind(q.k)) { toast('You can\'t carry any more of those'); return; } pay(q.p); toast('You bought: ' + findName(q.k)); again(); return; }
  if (keyId(q.k)) { if (!owned(q.k) && pay(q.p) && addKey(q.k)) { toast('You bought: ' + wareName(q.k)); again(); } return; }
  if (!INAME[q.k]) return; if (freeSlot() < 0 && !packStraightOn(q.k)) { toast(game.P.pack ? 'Your backpack is full' : 'Your pockets are full'); return; }
  if (!pay(q.p)) return; if (q.k === 'spade' && !bag().includes('spade')) (game.P as any).spade = 0; takeItem(q.k); toast('You bought: ' + INAME[q.k]); again();
}
/** What they'd buy that you're carrying. A worn backpack isn't for sale, and neither is one with things in it. */
function sellRows(list: HTMLElement, buys: Ware[], again: () => void): void {
  const given = (k: string) => buys.find(q => q.k === k)?.p || 0, all = findsHeld().reduce((s, k) => s + given(k) * findCount(k), 0);
  if (all && findsHeld().every(given) && findCount() > 1) list.append(row(POUCH_ICON, 'All your treasures', 'You have ' + findCount(), all, 'Sell', () => { sellFinds(given); sfx('tap', 1, 1.8); again(); }));
  for (const q of buys) {
    const fish = !!fishOf(q.k), found = !!findOf(q.k), have = found ? findCount(q.k) : fish ? game.P.fish?.[q.k] || 0 : q.k === 'fruit' ? (game.P.inv.includes('fruit') ? game.P.fruit || 0 : 0) : game.P.inv.filter(k => k === q.k).length; if (!have) continue;
    list.append(row(icon(q.k), wareName(q.k), have > 1 ? 'You have ' + have : '', q.p, 'Sell', () => {
      if (found) { if (!takeFind(q.k)) return again(); gainCoins(q.p); sfx('tap', 1, 1.8); again(); return; }
      if (fish) { if (!takeFish(q.k)) return again(); gainCoins(q.p); sfx('tap', 1, 1.8); again(); return; }
      const i = game.P.inv.indexOf(q.k); if (i < 0) return again(); const n = game.P.inv.filter(k => k === q.k).length, all = bag().filter(k => k === q.k).length, best = conditions(game.P.wear, q.k, all).at(-1) ?? 1; if (WEAPONS.includes(q.k) && best <= 0) { toast('It\'s broken. Have it mended first.'); return; }
      if (isPack(q.k) && (game.P.packInv || []).some(Boolean)) { toast('Empty it first'); return; }
      if (q.k === 'fruit' && (game.P.fruit || 0) > 1) game.P.fruit = (game.P.fruit || 0) - 1; else { if (game.P.eq === q.k && n < 2) equip(null); pullWear(q.k, all - 1); game.P.inv[i] = null; if (q.k === 'fruit') game.P.fruit = 0; if (WEAPONS.includes(q.k) && !bag().includes(q.k) && upOf(q.k)) { game.P.up = { ...game.P.up }; delete game.P.up[q.k]; } }
      save(); gainCoins(q.p); renderBag(); sfx('tap', 1, 1.8); again();
    }));
  }
}
