// The bank's counter: your lifetime achievements (core/deeds.ts), each with three tiers. A finished tier glows until you press
// it, and then it unlocks its reward (core/bankrewards.ts), which you can put on right there or later under Customize character.
import { DEEDS, MEDALS, nextMedal, type Deed } from '../core/deeds';
import { CLOTHS, COATS, COAT0, REWARDS, rewardName, tierKey, tierState, waiting, type Reward } from '../core/bankrewards';
import { game } from '../core/state';
import { lifeOf, onReached } from '../save/life';
import { store } from '../save/store';
import { save } from '../save/profile';
import { sfx, tapSound } from '../audio/sound';
import { raceOf } from '../entities/species';
import { fixApp, wearOf } from '../entities/appearance';
import { makeMe } from '../entities/player';
import { sendLook } from '../entities/combat';
import { toast } from '../entities/critters';
import { renderHUD } from '../net/party';
import { renderPassDot } from '../entities/thomas';
import { closeModals, openModal } from './modals';
import { bankUI } from '../world/bank';
import { lazyReward } from './customizer';
import { words } from './room';
import { BGS, deedBgs } from '../core/passbg';
import { newBgs } from '../save/passbg';

const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const won = (): string[] => game.P.won ||= [];
const human = (): boolean => raceOf(game.P.app.race).k === 'human';
const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/* ---------- putting a reward on ---------- */
function using(r: Reward): boolean {
  const a = game.P.app as any;
  if (r.kind === 'wear') return r.wear.every(([s, id]) => wearOf(a, s) === id);
  if (r.kind === 'cloth') { const c = CLOTHS[r.id].c; return a.topC === c[0] && a.botC === c[1] && a.shoeC === c[2]; }
  if (r.kind === 'coat') { const i = COATS.findIndex(c => c.id === r.id); return human() ? a.hairC === COATS[i].hair : a.pal === COAT0 + i; }
  return (r.kind === 'shovel' ? a.shovel : a.rod) === r.id;
}
/** A look with a reward on it. */
function dressed(look: any, r: Reward): any {
  const a = { ...look };
  if (r.kind === 'wear') for (const [s, id] of r.wear) a[s] = id;
  else if (r.kind === 'cloth') [a.topC, a.botC, a.shoeC] = CLOTHS[r.id].c;
  else if (r.kind === 'coat') { const i = COATS.findIndex(c => c.id === r.id); if (raceOf(a.race).k === 'human') a.hairC = COATS[i].hair; else a.pal = COAT0 + i; }
  else a[r.kind === 'shovel' ? 'shovel' : 'rod'] = r.id;
  return fixApp(a);
}
function use(r: Reward): void {
  game.P.app = dressed(game.P.app, r); if (r.kind === 'wear') game.P.wNew = game.P.wNew.filter(k => !r.wear.some(([s, id]) => k === s + ':' + id));
  makeMe(); sendLook(); save('bank reward', true); renderHUD(); renderPassDot();
}
/** What it is, in a few words. */
const about = (r: Reward): string => r.kind === 'wear' ? 'Clothes for your wardrobe' : r.kind === 'cloth' ? 'New colors for your outfit' : r.kind === 'coat' ? human() ? 'A new hair color' : 'A new palette for your ' + (raceOf(game.P.app.race).k === 'chicken' ? 'feathers' : raceOf(game.P.app.race).k === 'frog' ? 'skin' : 'fur') : r.kind === 'shovel' ? 'A new look for your shovels' : 'A new look for your fishing poles';
const where = (r: Reward): string => r.kind === 'shovel' || r.kind === 'pole' ? 'Tools' : r.kind === 'wear' ? 'your outfit' : 'the palettes';

/* ---------- the counter ---------- */
let box: HTMLElement | null = null, order: Deed[] = [], open: { d: Deed; t: number; fresh: boolean } | null = null;
function openBank(): void {
  if (!box) { box = el('div', 'modal hide'); box.id = 'mBank'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  // what's waiting for you comes first, and stays where it is while you press
  const life = lifeOf(), ready = (d: Deed) => (REWARDS[d.k] || []).some((_, t) => tierState(d, t, life, won()) === 'ready'); order = [...DEEDS.filter(ready), ...DEEDS.filter(d => !ready(d))]; open = null;
  draw(); openModal('mBank'); tapSound();
}
function press(d: Deed, t: number): void {
  const st = tierState(d, t, lifeOf(), won()), r = REWARDS[d.k][t];
  if (st === 'ready') { won().push(tierKey(d.k, t)); if (r.kind === 'wear') for (const [s, id] of r.wear) game.P.wNew.push(s + ':' + id); store.set('th_player', game.P); renderHUD(); renderPassDot(); bankDot(); sfx('yaybig', 1); } else tapSound();
  open = { d, t, fresh: st === 'ready' }; draw();
}
function draw(): void {
  const life = lifeOf(), c = el('div', 'card'), x = el('button', 'x', '×'), top = box!.querySelector('.bklist')?.scrollTop || 0;
  x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); c.append(x);
  if (open) { c.append(...sheet(open.d, open.t, open.fresh)); box!.replaceChildren(c); (c.querySelector('.bkacts .btn') as HTMLElement | null)?.focus({ preventScroll: true }); return; }
  const n = waiting(life, won()), list = el('div', 'bklist'), all = Object.keys(REWARDS).length * 3;
  c.append(el('h2', '', 'Lifetime achievements'), el('p', 'muted', n ? `${n} reward${n === 1 ? ' is' : 's are'} ready. Press the glowing one${n === 1 ? '' : 's'} to unlock ${n === 1 ? 'it' : 'them'}!` : `Every tier you finish unlocks a reward. ${won().length} of ${all} unlocked.`));
  for (const d of order) {
    const total = life[d.k] || 0, next = nextMedal(d, total), row = el('div', 'bkrow'), t = el('div', 'bkt'), head = el('div', 'bkh'); row.dataset.deed = d.k; const line = el('div', 'bkn'); line.append(el('b', '', total.toLocaleString())); head.append(el('span', '', d.n), line); t.append(head);
    if (next) { const bar = el('div', 'bkbar'), f = el('i'); f.style.width = next.k * 100 + '%'; bar.append(f); line.append(el('small', '', `${next.name} at ${next.at.toLocaleString()}`)); t.append(bar); } else if (d.at) line.append(el('small', '', 'All tiers finished!'));
    row.append(t);
    if (REWARDS[d.k]) { const tiers = el('div', 'bktiers'); REWARDS[d.k].forEach((r, i) => tiers.append(tile(d, i, r))); row.append(tiers); }
    list.append(row);
  }
  c.append(list); box!.replaceChildren(c); list.scrollTop = keep || top; keep = 0;
}
let keep = 0;
function tile(d: Deed, t: number, r: Reward): HTMLElement {
  const st = tierState(d, t, lifeOf(), won()), b = el('button', `bktile t${t} ${st}`); b.type = 'button'; b.dataset.tier = String(t);
  b.setAttribute('aria-label', `${MEDALS[t]}: ${rewardName(r)}, ${st === 'won' ? 'unlocked' : st === 'ready' ? 'ready to unlock' : 'locked'}`); b.innerHTML = pic(r);
  b.append(el('span', 'bkmark', st === 'won' ? '✓' : st === 'ready' ? '!' : '')); b.onclick = () => { keep = box!.querySelector('.bklist')?.scrollTop || 0; press(d, t); }; return b;
}
/** The picture for a reward: three strips for outfit colours, and everything else drawn from its real model, on you. */
const pic = (r: Reward): string => r.kind === 'cloth' ? `<span class="bkpal">${CLOTHS[r.id].c.map(c => `<i style="background:${c}"></i>`).join('')}</span>` : `<img alt="" ${lazyReward(dressed(game.P.app, r), r)}>`;
function sheet(d: Deed, t: number, fresh: boolean): HTMLElement[] {
  const r = REWARDS[d.k][t], st = tierState(d, t, lifeOf(), won()), total = lifeOf()[d.k] || 0, at = d.at![t], wrap = el('div', 'bksheet' + (fresh ? ' fresh' : '')), show = el('div', `bkshow t${t} ${st}`), txt = el('div', 'bkinfo'), acts = el('div', 'bkacts');
  show.innerHTML = (fresh ? '<i class="bkrays" aria-hidden="true"></i>' : '') + (r.kind === 'cloth' ? `<img alt="" ${lazyReward(dressed(game.P.app, r), r)}>` : pic(r));
  txt.append(el('small', '', `${d.n}, ${small(MEDALS[t])} tier`), el('h2', '', fresh ? 'Unlocked: ' + small(rewardName(r)) + '!' : rewardName(r)), el('p', '', about(r) + '.'));
  const back = el('button', 'btn ghost', 'Back'); back.type = 'button'; back.onclick = () => { open = null; tapSound(); draw(); }; acts.append(back);
  if (st === 'locked') { const bar = el('div', 'bkbar'), f = el('i'); f.style.width = Math.min(1, total / at) * 100 + '%'; bar.append(f); txt.append(bar, el('p', 'muted', `${total.toLocaleString()} of ${at.toLocaleString()}`)); }
  else {
    const on = using(r), go = el('button', 'btn'), can = r.kind === 'wear' ? 'Wear it now' : 'Use it now', used = 'You\'re using it'; go.innerHTML = words(on ? used : can, [can, used]); go.type = 'button'; go.disabled = on; go.onclick = () => { use(r); sfx('blip3', .8); draw(); }; acts.append(go);
    txt.append(el('p', 'muted', `It's yours on every island. Change it any time under Customize character, in ${where(r)}.`));
  }
  txt.append(acts); wrap.append(show, txt); return [wrap];
}

/* ---------- letting you know ---------- */
/** A dot on the bank's sign while something is waiting inside. */
function bankDot(): void {
  const lab = (game.npcHouses as any)?.bank?.lab as HTMLElement | undefined; if (!lab) return; const n = waiting(lifeOf(), won()), dot = lab.querySelector('.nb');
  if (n && !dot) lab.append(el('i', 'nb')); else if (!n && dot) dot.remove();
}
bankUI.open = openBank; bankUI.dot = bankDot;
onReached((k, names) => { const d = DEEDS.find(q => q.k === k)!; toast(`${d.n}: ${small(names[names.length - 1])} tier finished! A reward is waiting at the bank.`); bankDot(); const bg = deedBgs(k, names); if (bg.length) { newBgs(bg); toast(`New passport background: ${bg.map(b => BGS[b].n).join(' and ')}`); renderHUD(); renderPassDot(); } });
