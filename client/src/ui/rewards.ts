// The level rewards window (hamilton 2026-12-27): a track of what every fifth level gives you, with the next one lit up. Tapping
// one shows it along the bottom, and that's where you put on your cape, color your weapon's trail or turn your gold name on.
import { game } from '../core/state';
import { $ } from '../core/util';
import { store } from '../save/store';
import { bestLv, save, shownLv } from '../save/profile';
import { hasReward, nextReward, REWARD_COLS, REWARD_EVERY, rewardOf, REWARDS } from '../core/rewards';
import { tapSound } from '../audio/sound';
import { renderHUD } from '../net/party';
import { makeMe } from '../entities/player';
import { sendLook } from '../entities/combat';
import { openModal } from './modals';
import { openTraits, renderTraitDot } from './traits';

const S = '<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">';
export const REWARD_PIC: Record<string, string> = {
  emotes: S + '<circle cx="16" cy="9" r="4.5" fill="#ffd2a8"/><path d="M12 27v-8l-6-8M20 27v-8l6-8M12 19c2-3 6-3 8 0" fill="#ff7ac6"/><path d="M4 5l1 2M28 5l-1 2"/></svg>',
  cape: S + '<path d="M11 6h10l5 20c-3 2-5-1-7 1-2 1-4 1-6 0-2-2-4 1-7-1z" fill="#e8505b"/><path d="M11 6c2 3 8 3 10 0" /><circle cx="16" cy="8.500" r="2" fill="#ffd84a"/></svg>',
  trail: S + '<path d="M5 25C3 14 12 5 25 6 15 9 9 15 9 26z" fill="#4d9bff"/><path d="M12 26L26 12" stroke-width="4.500"/><path d="M12 26L26 12" stroke="#e6edf7" stroke-width="1.800"/><path d="M11 21l6 6"/></svg>',
  fireworks: S + '<path d="M16 13V4M16 19v9M13 16H4M19 16h9M14 14L8 8M18 14l6-6M14 18l-6 6M18 18l6 6" stroke="#3a2342" stroke-width="4.600"/><path d="M16 13V4M16 19v9M13 16H4M19 16h9" stroke="#ff5d6c" stroke-width="2"/><path d="M14 14L8 8M18 14l6-6M14 18l-6 6M18 18l6 6" stroke="#ffd84a" stroke-width="2"/></svg>',
  plate: S + '<rect x="3" y="9" width="26" height="14" rx="5" fill="#ffd84a"/><path d="M8 16h16" stroke-width="3"/></svg>',
  statue: S + '<circle cx="16" cy="7" r="4" fill="#ffd84a"/><path d="M11 22v-7c0-4 10-4 10 0v7z" fill="#ffd84a"/><path d="M8 22h16v6H8z" fill="#cfc6bb"/></svg>',
};
let sel = 'emotes';
/** Rewards go by the best level you've had on any island. */
const lv = bestLv;
/** Rewards you have and haven't looked at yet. */
export const rewardsNew = (): boolean => REWARDS.some(r => r.at <= lv() && r.at > (game.P.rwSeen || 0));
const levels = (n: number) => `${n} level${n === 1 ? '' : 's'} to go`;

function controls(k: string): string {
  const a = game.P.app;
  if (k === 'cape' || k === 'trail') return `<div class="rwCols" role="group" aria-label="${rewardOf(k).n} color"><button type="button" class="off${a[k] ? '' : ' on'}" data-rwc="" aria-label="None" aria-pressed="${!a[k]}"></button>${REWARD_COLS.map((c, i) => `<button type="button" class="${a[k] === c ? 'on' : ''}" data-rwc="${c}" style="background:${c}" aria-label="${['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'][i]}" aria-pressed="${a[k] === c}"></button>`).join('')}</div>`;
  if (k === 'plate') return `<button class="btn ${a.plate ? 'ghost' : 'sun'}" type="button" data-rwp>${a.plate ? 'Turn off' : 'Turn on'}</button>`;
  return '';
}
function render(): void {
  const L = lv(), nx = nextReward(L), r = rewardOf(sel), have = hasReward(sel, L), N = REWARDS.length;
  // the bar reaches from one round number to the next, which sit in the middle of their columns
  const at = Math.min(N * REWARD_EVERY, L) / REWARD_EVERY, fill = Math.max(0, Math.min(100, at < 1 ? at * .5 / N * 100 : (at - .5) / N * 100));
  $('#rwCard').innerHTML = `<h2>Level rewards</h2><div class="rwTrack"><span class="rwBar"><i style="width:${L >= N * REWARD_EVERY ? 100 : fill}%"></i></span>` +
    REWARDS.map(q => { const got = q.at <= L, next = q === nx; return `<button type="button" class="rwOne${got ? ' got' : ''}${next ? ' next' : ''}${q.k === sel ? ' on' : ''}" data-rw="${q.k}" aria-pressed="${q.k === sel}" aria-label="Level ${q.at}: ${q.n}${got ? ', yours' : ''}"><u>${q.at}</u><span>${REWARD_PIC[q.k]}<b>${q.n}</b></span></button>`; }).join('') +
    `</div><div class="rwFoot"><div><b>${r.d}</b><p>${have ? r.how : `Level ${r.at}, ${levels(r.at - shownLv(game.P.level))}`}</p></div>${have ? controls(sel) : ''}<button class="btn ghost" type="button" data-rwback>Back</button></div>`;
}
export function openRewards(k?: string): void {
  if (game.mode !== 'play') return; const L = lv(), mine = REWARDS.filter(r => r.at <= L);
  sel = k || (rewardsNew() ? mine[mine.length - 1].k : (nextReward(L) || mine[mine.length - 1]).k);
  game.P.rwSeen = Math.max(game.P.rwSeen || 0, ...mine.map(r => r.at)); store.set('th_player', game.P); render(); openModal('mRewards'); renderTraitDot(); renderHUD();
}
/** Puts it on you here, and on everyone else's screen. */
function wear(k: string, v: string | number | undefined): void { const a = game.P.app; if (v) a[k] = v; else delete a[k]; makeMe(); sendLook(); save('reward', true); renderHUD(); tapSound(); render(); }
$('#mRewards').addEventListener('click', e => {
  const t = (e.target as Element).closest<HTMLElement>('button'); if (!t) return;
  if (t.dataset.rw) { sel = t.dataset.rw; tapSound(); render(); }
  else if (t.dataset.rwc !== undefined && hasReward(sel, lv())) wear(sel, t.dataset.rwc);
  else if (t.dataset.rwp !== undefined && hasReward('plate', lv())) wear('plate', game.P.app.plate ? undefined : 1);
  else if (t.dataset.rwback !== undefined) openTraits();
});
