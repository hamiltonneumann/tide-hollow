// Giving coins to a friend, or putting them on the ground for whoever comes by (hamilton 2026-12-30). Tap your coins at the top,
// or "Give coins" in a friend's passport. The coins leave your purse right away; if they can't be handed over they come back.
import { game } from '../core/state';
import { $, esc, uid } from '../core/util';
import { coinsSay, giveable, stepOf } from '../core/money';
import { COIN_SVG } from '../net/party';
import { NET } from '../net/room';
import { closeModals, openModal } from './modals';
import { headPic } from './customizer';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { spawnDrop } from './inventory';
import { combat, purse, spawnCoins } from '../entities/combat';
import type { Member } from '../core/types';

let n = 10, only = '';
const have = (): number => game.P.coins || 0;
const others = (): Member[] => game.party.filter(p => !p.you && (!only || p.id === only));

/** to: only this friend (from their passport). */
export function openMoney(to = ''): void {
  if (game.mode !== 'play' || !game.me || combat.ME.ko > 0 || game.hall) return;
  only = to; n = giveable(Math.min(10, have()), have()); draw(); openModal('mMoney');
}
function draw(): void {
  $('#mnPurse').innerHTML = COIN_SVG + have().toLocaleString(); const none = !have();
  $('#mnSay').textContent = none ? 'You have no coins yet. Beat enemies, sell treasure or win races to earn some.' : others().length ? '' : 'Nobody else is here right now. Coins you drop stay on the ground for 5 minutes.';
  $('#mnTo').innerHTML = others().map(p => `<button class="btn sun" type="button" data-give="${esc(p.id)}"><span class="av pic"><img alt="" src="${headPic(p.app)}"></span><span>Give to ${esc(p.name)}</span></button>`).join('') + '<button class="btn alt" type="button" id="mnDrop"><span>Drop on the ground</span></button>';
  $('#mnTo').querySelectorAll('button').forEach(b => { b.disabled = none; });
  show();
}
function show(typing = false): void {
  const i = $<HTMLInputElement>('#mnN'); if (!typing) i.value = String(n); i.disabled = !have();
  $<HTMLButtonElement>('#mnLess').disabled = n <= 1; $<HTMLButtonElement>('#mnMore').disabled = n >= giveable(Infinity, have());
  document.querySelectorAll<HTMLButtonElement>('#mnQuick [data-n]').forEach(b => { const k = b.dataset.n === 'all' ? giveable(Infinity, have()) : +b.dataset.n!; b.disabled = !have() || k > have(); b.classList.toggle('on', !b.disabled && k === n); });
}
const set = (k: number, typing = false): void => { n = giveable(k, have()); show(typing); };

/* handed over, and waiting to hear that it arrived */
const sent = new Map<string, { n: number; t: number }>();
const back = (i: string, why: string): void => { const s = sent.get(i); if (!s) return; sent.delete(i); clearTimeout(s.t); purse(s.n); toast(why); };
function give(id: string): void {
  const p = game.party.find(q => q.id === id && !q.you), k = giveable(n, have()); if (!p || !k) return;
  if (!p.net) { purse(-k); toast(`You gave ${p.name} ${coinsSay(k)}`); sfx('buy'); closeModals(); return; } // a test friend
  if (!NET.live || !NET.ws || NET.ws.readyState !== 1) { toast('You\'re offline right now. Try again once you\'re back'); return; }
  const i = 'g_' + uid(); purse(-k); sent.set(i, { n: k, t: window.setTimeout(() => back(i, `Couldn't reach ${p.name}, so you kept your ${coinsSay(k)}`), 8000) });
  NET.send({ t: 'give', i, to: id, n: k }); sfx('buy'); closeModals();
}
/** The server's answer to a gift of ours. */
export function onGave(m: any): void {
  const s = sent.get(m.i); if (!m.ok) { back(m.i, `They've left, so you kept your ${coinsSay(s?.n || 0)}`); return; }
  if (s) { sent.delete(m.i); clearTimeout(s.t); } else purse(-Math.min(+m.n || 0, have())); // it did arrive after all, after we'd taken it back
  toast(`You gave ${m.name} ${coinsSay(m.n)}`);
}
/** A friend gave us some: they're ours at once, and the coins that hop about are only for show. */
export function onGive(m: any): void {
  const k = giveable(m.n, 1e9); if (!k || !(+m.n > 0)) return; purse(k); toast(`${m.name} gave you ${coinsSay(k)}!`);
  const me = game.me; if (me) spawnCoins(me.pos.x, me.pos.y + 1.6, me.pos.z, Math.min(10, k), true, true); if (!$('#mMoney').classList.contains('hide')) draw();
}
function drop(): void {
  const k = giveable(n, have()); if (!k || !game.me) return; if (game.indoor) { toast('Drop coins outside'); return; }
  purse(-k); spawnDrop('coins', { n: k }); sfx('buy'); closeModals(); toast(`You dropped ${coinsSay(k)}. Your friends pick them up by walking over them, you with action`);
}

$('#hud').addEventListener('click', e => { if ((e.target as Element).closest('.money')) openMoney(); });
$('#mnLess').onclick = () => set(n - stepOf(n - 1)); $('#mnMore').onclick = () => set(n + stepOf(n));
$('#mnQuick').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-n]'); if (b) set(b.dataset.n === 'all' ? Infinity : +b.dataset.n!); });
$('#mnN').addEventListener('input', () => { const i = $<HTMLInputElement>('#mnN'), v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v; if (v) set(+v, true); });
$('#mnN').addEventListener('blur', () => show());
$('#mnTo').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; if (b.dataset.give) give(b.dataset.give); else drop(); });
$('#pGive').onclick = () => { const id = $('#pGive').dataset.id; if (id) openMoney(id); };
