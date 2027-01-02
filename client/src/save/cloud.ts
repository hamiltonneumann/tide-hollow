/* Progress kept online with your account, so a new phone or cleared browser data loses nothing. The device still keeps its own copy and the
   game plays from that; this sends it along every half minute, when you leave an island and when the game is put aside. On the title screen it's
   compared with the account's (core/cloudsave.ts has the rules). Photos and settings stay on the device. */
import { game } from '../core/state';
import { TEST } from '../core/onekit';
import { $, esc, uid } from '../core/util';
import { decide, markOf, played, sumOf, type Online, type Tie } from '../core/cloudsave';
import type { Profile } from '../core/types';
import { store } from './store';
import { DB } from './db';
import { WORLD_EPOCH, shownLv } from './profile';
import { NET } from '../net/room';
import { ApiError, apiCall } from '../net/http';
import { closeModals, openModal } from '../ui/modals';
import { toast } from '../entities/critters';

const EVERY = 30_000, KEEPALIVE_MAX = 60_000;
interface Isle { code: string; name: string; seed: number; owner?: string; created?: number; last?: number }
interface Saved { P: Profile; isles: Isle[] }
interface Aside extends Saved { tie: Tie }
interface Got { rev: number; at: number; dev: string; /** Saved, as text. Left out when the device already has this version */ p?: string }

const tie = (): Tie | null => store.get<Tie | null>('th_cloud', null);
const dev = (): string => { let d = store.get('th_dev', ''); if (!d) store.set('th_dev', d = uid()); return d; };
/** The islands on your list: enough to find them again. What's on them is kept by their own rooms. */
const isles = (): Isle[] => Object.values(DB.islands()).filter((i: any) => i.code !== 'DEMO' && !i.remote).sort((a: any, b: any) => (b.last || b.created || 0) - (a.last || a.created || 0)).slice(0, 60)
  .map((i: any) => ({ code: i.code, name: i.name, seed: i.seed, owner: i.owner, created: i.created, last: i.last }));
const pack = (): Saved => ({ P: game.P, isles: isles() });
/** What's worth sending again: not for health or a setting alone. */
const sumNow = (s: Saved): string => sumOf(JSON.stringify({ ...s, P: { ...s.P, hp: 0, set: 0, eq: 0 }, isles: s.isles.map(i => i.code + i.name) }));
/** Trying an area out in the world maker is done with things that aren't yours. */
const testing = (): boolean => game.P.kitCode === TEST;

/** May this device send? Not before it has been compared with the account, nor while the player still has to pick one. */
let ready = false, busy: Promise<void> | null = null, lastSync = 0, told = false, failed = false, leaving = false, before: Saved | null = null, lastSum = '', hiddenAt = 0;
const post = (path: string, b: object): Promise<any> => apiCall('/api/save/' + path, { token: NET.token, epoch: WORLD_EPOCH, dev: dev(), ...b });
function say(): void { const t = tie(), e = $('#cloudSay'); e.textContent = !NET.on || !NET.token ? '' : t && t.pid === NET.pid && ready && !failed ? 'Your progress is saved online with this account.' : 'Your progress is on this device and not online yet.'; }

const warn = (): void => { if (told || game.mode !== 'play') return; told = true; toast('You\'ve also played on another device. Go back to the menu to pick which progress to keep.'); };

/** Sends this device's progress. based: the version it follows on from. */
async function send(based: number, keep = false): Promise<void> {
  const s = pack(), sum = sumNow(s), mark = markOf(s.P), pid = NET.pid, r = await post('put', { base: based, at: Date.now(), keep, p: JSON.stringify(s) });
  if (pid !== NET.pid) return;
  if (r.clash) { ready = false; say(); warn(); return; }
  store.set('th_cloud', { pid, rev: r.rev, mark, sum, at: Date.now() } satisfies Tie); ready = true; failed = false; say();
}
function push(): void {
  const t = tie(); if (!ready || busy || !NET.on || !NET.token || testing() || !played(game.P) || (t && t.pid !== NET.pid) || sumNow(pack()) === t?.sum) return;
  busy = send(t?.rev || 0).catch(() => { failed = true; say(); }).finally(() => { busy = null; }); // no signal: the next one brings it
}
/** The game is being put aside, and may not get to hear the answer. Sending the same thing twice does no harm. */
function pushLast(): void {
  const t = tie(); if (!ready || !NET.on || !NET.token || testing() || !played(game.P) || (t && t.pid !== NET.pid)) return; const s = pack(), sum = sumNow(s); if (sum === t?.sum || sum === lastSum) return; lastSum = sum; // hidden and then closed: once is enough
  const body = JSON.stringify({ token: NET.token, epoch: WORLD_EPOCH, dev: dev(), base: t?.rev || 0, at: Date.now(), p: JSON.stringify(s) });
  fetch('/api/save/put', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: new Blob([body]).size < KEEPALIVE_MAX }).catch(() => {});
}

/** Another save becomes this device's, and the game opens again with it: loading is what puts a save in order. */
function wear(s: Saved, t: Tie | null, replace: boolean): boolean {
  if (leaving) return false; const was = game.P, P = { ...s.P, username: was.username || s.P.username, set: { ...(s.P.set || {}), ...was.set } } as Profile;
  if (!store.trySet('th_player', P)) { toast('There isn\'t enough room on this device to load your progress.'); return false; }
  store.hold('th_player'); // the game runs on with the old one for a moment, and mustn't save it over this
  const all: Record<string, any> = replace ? {} : DB.islands(); for (const i of s.isles || []) all[i.code] ||= { ...i, items: [] }; store.set('th_islands', all); store.hold('th_islands');
  if (replace) for (const k of ['th_town', 'th_towns']) { store.drop(k); store.hold(k); } // somebody else's
  if (t) store.set('th_cloud', t); else store.drop('th_cloud');
  ready = false; leaving = true; location.reload(); return true;
}
const tieFor = (s: Saved, rev: number): Tie => ({ pid: NET.pid, rev, mark: markOf(s.P), sum: '', at: Date.now() });

/** Just before someone signs in: what's on the device, before their account's looks and level are put on it. */
export function beforeSignIn(): void { before = JSON.parse(JSON.stringify(pack())); ready = false; }

async function compare(): Promise<void> {
  if (leaving) return;
  const pid = NET.pid, t = tie(), other = !!t && t.pid !== pid, mine = t && !other ? t : null, got: Got | null = await post('get', { rev: mine?.rev || 0 });
  if (pid !== NET.pid || testing()) return;
  const cloud: Saved | null = got?.p ? JSON.parse(got.p) : null;
  const online: Online | null = got ? { rev: got.rev, dev: got.dev, P: cloud ? cloud.P : game.P } : null; // no text: it's the version this device has
  if (other) { // someone else played here last. Theirs is put aside if it isn't all online, and what this one had put aside comes back
    const asides = store.get<Record<string, Aside>>('th_aside', {}), left = before || pack();
    if (sumNow(left) !== t.sum) { asides[t.pid] = { ...left, tie: t }; if (!store.trySet('th_aside', asides)) { toast('There isn\'t enough room on this device to switch accounts.'); return; } }
    const back = asides[pid]; if (back) { delete asides[pid]; if (wear(back, back.tie, true)) store.set('th_aside', asides); return; } // it's compared with what's online once the game is open again
    if (cloud) { wear(cloud, tieFor(cloud, got!.rev), true); return; }
    wear({ P: { id: uid(), username: '', app: { ...game.P.app }, level: 1, xp: 0, visited: {}, created: Date.now(), invV: 4 } as unknown as Profile, isles: [] }, null, true); return;
  }
  const v = decide(game.P, mine, pid, dev(), online);
  if (v === 'take' && cloud) { wear(cloud, tieFor(cloud, got!.rev), false); return; }
  if (v === 'ask' && cloud) { if (game.mode !== 'play') ask(cloud, got!); else { ready = false; warn(); } return; }
  if (v === 'send') { await send(got?.rev || 0, !!got && !mine); return; }
  if (got) store.set('th_cloud', { ...tieFor(pack(), got.rev), sum: mine?.sum || sumNow(pack()) }); ready = true;
}
/** Compares this device with the account. Gives up waiting after a while, but not trying. */
export function cloudSync(wait = 5000): Promise<void> {
  if (!NET.on || !NET.token || testing() || Date.now() - lastSync < 3000) { say(); return Promise.resolve(); } lastSync = Date.now();
  const run = (busy || Promise.resolve()).then(compare).catch(e => { if (e instanceof ApiError && e.signedOut && game.mode !== 'play') NET.signOut(); }).finally(() => { if (busy === run) busy = null; before = null; say(); }); busy = run;
  return Promise.race([run, new Promise<void>(r => setTimeout(r, wait))]);
}
/** Signing out: what's left to send goes first, if there's a connection. */
export async function cloudBye(): Promise<void> { push(); if (busy) await Promise.race([busy, new Promise(r => setTimeout(r, 2500))]); ready = false; }

/* ---------- both have moved on: the player picks ---------- */
const ago = (at: number): string => { const m = Math.round((Date.now() - at) / 60e3); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 120 ? 'an hour ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
const about = (P: Profile): string => { const n = (P.chest || []).filter(Boolean).length, c = P.coins || 0, pets = [P.pet, ...Object.values(P.boarded || {})].filter(Boolean).length;
  return [`Level ${shownLv(P.level)}`, `${c.toLocaleString()} coin${c === 1 ? '' : 's'}`, `${n} thing${n === 1 ? '' : 's'} in the chest`, `${pets} animal${pets === 1 ? '' : 's'}`].map(s => `<span>${esc(s)}</span>`).join(''); };
function ask(cloud: Saved, got: Got): void {
  ready = false; $('#clHere').innerHTML = about(game.P); $('#clThere').innerHTML = about(cloud.P); $('#clWhen').textContent = 'Saved ' + ago(got.at); $('#clErr').textContent = '';
  const btns = [$<HTMLButtonElement>('#clKeep'), $<HTMLButtonElement>('#clTake')], pick = (fn: () => Promise<void>) => async () => {
    for (const b of btns) b.disabled = true; try { await fn(); } catch { $('#clErr').textContent = 'That didn\'t work. Check your connection and try again.'; } for (const b of btns) b.disabled = false; };
  btns[0].onclick = pick(async () => { await send(got.rev, true); if (ready) { closeModals(); toast('Kept what\'s on this device'); } else { lastSync = 0; void cloudSync(); } }); // it changed again in the meantime: look again
  btns[1].onclick = pick(async () => { await post('spare', { p: JSON.stringify(pack()) }); wear(cloud, tieFor(cloud, got.rev), false); });
  openModal('mClash');
}

setInterval(push, EVERY);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); pushLast(); } else if (hiddenAt && Date.now() - hiddenAt > 60_000) void cloudSync(); // it may have been played on something else since
});
addEventListener('pagehide', pushLast);
