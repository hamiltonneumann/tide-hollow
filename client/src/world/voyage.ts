// Adventuring out (hamilton 2026-12-22): someone aboard the pirate ship asks Sailor Sam for a trip, everyone on the island
// hears about it, and when the one who asked sets sail, only the players aboard go. The room server keeps the trip (its
// "sail" messages); this file is what you see of it. The ship itself is in ship.ts.
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { AREA } from '../area/state';
import type { AreaTarget } from '../area/play';
import { type AreaRow, places, loadPlaces, sailHome, travel, travelIsle, underWay } from '../area/explore';
import { NET } from '../net/room';
import { myId } from '../town/roles';
import { closeModals } from '../ui/modals';
import { ISLES, askIsles, mainIsle, whoIs, type Isle, type LiveIsle } from '../net/isles';
import { ICON, PADLOCK, WORLD_ICON } from '../ui/icons';
import { worldOpen } from '../core/worldlocks';
import { shownLv } from '../save/profile';
import { answerRow, answers } from '../ui/answers';
import { standDots } from './boatstand';
import { caveHint, caveTick } from './cave';
import { boatyardTick } from '../ui/boatyard';
import { toast, V } from '../entities/critters';
import { sfx } from '../audio/sound';
import { onDeck } from './moor';
import { backAshore, moored, sailOff, sam, samDist, shipLeaves } from './ship';
import { armCrew, duelTick, dueling, startDuel, stopDuel } from './duel';
import { hush, samSay, samTalkTick, talking, tooSoon, turnLabel, turnPage } from './samtalk';

/** A trip being called: who asked for it, where to, and the ids of everyone aboard. */
interface Voyage { by: string; name: string; area: string; title: string; who: string[] }
let trip: Voyage | null = null, told = false, drawn = '';
/** Players who just sailed: the island hears about them once, together, not one by one as they go. */
const sailed = new Set<string>();
export const sailing = (id: string): void => { sailed.add(id); };
export const justSailed = (id: string): boolean => sailed.delete(id);

/** "Ana", "Ana and Bo", "Ana, Bo and Cy". */
export const names = (l: string[]): string => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const nameOf = (id: string): string => id === myId() ? 'you' : game.party.find(p => p.id === id)?.name || 'a friend';
const aboard = (): boolean => !!game.me && onDeck(game.me.pos.x, game.me.pos.z);

/** Stepping onto an island: nothing is known yet. */
export function voyageReset(v: Voyage | null = null): void { trip = v; told = false; sailed.clear(); }
export function sailMsg(m: any): void {
  if (m.op === 'no') { toast(m.why === 'full' ? 'There isn\'t room for your crew on that island' : m.why === 'codes' ? 'Four islands are open already. Wait for one to close, or sail to one of those.' : m.why === 'level' ? 'You need a higher level to sail there' : m.why === 'busy' ? 'Someone is already planning a trip' : 'Sam can\'t find that place any more'); void loadPlaces(); return; }
  if (m.op === 'go') { trip = null; stopDuel(); hush(); closeModals(); toast('Setting sail for ' + m.title + '!' + armCrew()); sailOff(() => { if (m.isle) travelIsle(m.isle, m.title); else travel(m.area, '', true); if (!underWay()) backAshore(); }); return; }
  if (m.op === 'left') { trip = null; for (const id of m.who) sailed.add(id); toast(names(m.names) + ' set sail for ' + m.title); shipLeaves(); return; }
  const was = trip; trip = m.v;
  if (trip && !was) { sfx('blip3', 1); if (trip.by !== myId()) toast(trip.name + ' is off to ' + trip.title + '! Hop aboard the pirate ship to go too.'); }
  if (!trip && was && was.by !== myId()) toast('The trip to ' + was.title + ' is off');
}

/* ---------- Sailor Sam ---------- */
const LINES = ['Ahoy! Where shall we sail?', 'The wind is just right. Pick a place!', 'Climb aboard! Where to today?'];
const CAVE_LINE = 'The Shifting Dungeon? No ship goes there. Build a cave with the construction permit! Now, where to?';
/** The places he'll take you, picked from beside him while he talks (hamilton 2026-12-27), and the way to stay where you are. */
const picks = answers('sailList'), { list, none: stay } = picks, COLORS = ['alt', 'leaf', '', 'pink'];
let listed = '';
/** Its world's own icon. A locked one goes grey with a small padlock, so you can still see what's waiting. */
const picture = (a: AreaRow): string => WORLD_ICON[a.k || ''] || ICON.map, shutPicture = (a: AreaRow): string => WORLD_ICON[a.k || ''] ? WORLD_ICON[a.k!] + PADLOCK : PADLOCK;
const lv = (): number => shownLv(game.P.level);
/** His list has three parts: worlds, the islands that are open now, and friends' islands with nobody home (hamilton 2027-01-02). */
type Part = 'worlds' | 'live' | 'friends'; let part: Part = 'worlds', asking = false;
const NOTE = (s: string): string => `<p class="sailNote">${esc(s)}</p>`;
/** The open islands other than the one you're on, and friends' that aren't open. Your own is always at the top of his list instead. */
const openIsles = (): LiveIsle[] => ISLES.live.filter(i => i.code !== NET.code && i.code !== mainIsle()?.code);
const quietIsles = (): Isle[] => ISLES.friends.filter(i => i.code !== NET.code && !ISLES.live.some(q => q.code === i.code));
const friendName = (id: string): string => (game.P.friends || []).find((f: any) => f.id === id)?.name || 'A friend';
function worldRows(): string {
  return places().filter(a => !AREA.on || a.id !== AREA.id).map((a, i) => worldOpen(a, lv()) ? answerRow({ icon: picture(a), title: a.name, sub: a.blurb, color: COLORS[i % COLORS.length], attrs: `data-sail="${esc(a.id)}"` })
    : answerRow({ icon: shutPicture(a), title: a.name, sub: `Unlocks at level ${a.lv}`, cls: 'shut', attrs: `data-shut="${esc(a.id)}" aria-label="${esc(a.name)}, locked until level ${a.lv}"` })).join('') || NOTE('No places on my map yet. Check back soon!');
}
function liveRows(): string {
  return openIsles().map((i, n) => answerRow({ icon: ICON.house, title: i.name, sub: `${i.n}/${ISLES.max} · ${whoIs(i)}`, color: COLORS[n % COLORS.length], cls: i.n >= ISLES.max ? 'shut' : '', attrs: `data-isle="${esc(i.code)}"` })).join('')
    || NOTE(asking ? 'Let me look through my spyglass…' : 'No other islands are open right now. I\'ll shout when I spot one!');
}
function friendRows(): string {
  return quietIsles().map((i, n) => answerRow({ icon: ICON.house, title: i.name, sub: `${friendName(i.owner)}'s island. Nobody's home.`, color: COLORS[n % COLORS.length], attrs: `data-isle="${esc(i.code)}"` })).join('')
    || NOTE(asking ? 'Let me look through my spyglass…' : (game.P.friends || []).length ? 'None of your friends\' islands are quiet just now.' : 'Add a friend from their passport, and I can take you to their island even when they\'re away.');
}
/** The ones you're not ready for have a padlock (core/worldlocks.ts). Out in a world, the island you came from is first; on a friend's island, your own is. */
function showPlaces(): void {
  stay.ariaLabel = AREA.on ? 'Stay here' : 'Not now'; const own = mainIsle(), n = openIsles().length;
  const home = (AREA.on ? answerRow({ icon: ICON.house, title: game.island?.name || 'Your island', sub: 'Sail home. You keep all you\'ve found.', color: 'sun', cls: 'home', attrs: 'data-sail=""' }) : '')
    + (own && own.code !== NET.code ? answerRow({ icon: ICON.house, title: own.name, sub: 'Your own island', color: 'sun', cls: 'home', attrs: `data-isle="${esc(own.code)}"` }) : '');
  const tab = (k: Part, t: string) => `<button type="button" role="tab" data-part="${k}" aria-selected="${part === k}">${t}</button>`;
  const html = `<div class="sailTabs" role="tablist">${tab('worlds', 'Worlds')}${tab('live', 'Live islands' + (n ? ` <i>${n}</i>` : ''))}${tab('friends', 'Friends')}</div>` + home + (part === 'worlds' ? worldRows() : part === 'live' ? liveRows() : friendRows());
  if (html !== listed) list.innerHTML = listed = html; // the same again leaves it scrolled where it is
}
function ask(text: string): void {
  part = 'worlds'; asking = true; showPlaces(); samSay([{ text, pick: picks }]); void loadPlaces().then(showPlaces);
  void askIsles(true).catch(() => {}).then(() => { asking = false; showPlaces(); });
}
/** The room server heard that another island opened. */
export function isleNews(m: any): void {
  if (!game.island || game.mode === 'title' || m.code === NET.code || m.code === mainIsle()?.code) return;
  toast(`Sam has discovered a new island he can sail to: ${m.name}!`); void askIsles().catch(() => {}).then(showPlaces);
}
function talk(): void {
  if (AREA.test) { samSay([{ text: 'That\'s the test sail done. Back to the maker?', btn: 'back to the maker' }], sailHome); return; }
  if (!AREA.on && !trip && !game.hall && !game.P.samPal) { startDuel(() => ask('Where to first?')); return; } // first he makes sure you can fight
  if (!NET.on || NET.away) { samSay([{ text: 'The sea is too quiet for a trip. Adventures need the online game.' }]); return; }
  if (game.hall) { samSay([{ text: 'Let\'s wait until the town meeting is over.' }]); return; }
  if (AREA.on && !trip) { ask('Where to next? There\'s no rush.'); return; }
  if (!trip) { ask((Math.random() < .35 && caveHint() ? CAVE_LINE : LINES[Math.floor(Math.random() * LINES.length)]) + (game.party.length > 1 ? ' Your friends can hop aboard too.' : '')); return; }
  if (trip.by === myId()) { setSail(); return; }
  samSay([{ text: `We're off to ${trip.title}! Stay aboard, and ${trip.name} will tell me when to go.` }]);
}
function setSail(): void { if (aboard()) NET.send({ t: 'sail', op: 'go' }); else toast('Hop back aboard to set sail'); }
export function samTarget(): AreaTarget | null {
  if (talking()) return game.paused ? null : { area: true, nohit: true, label: turnLabel(), act: turnPage };
  if (dueling()) return game.paused ? null : { area: true, nohit: true, label: 'attack', act: () => {} };
  return game.me && !game.me.sit && !game.indoor && !game.hp && samDist() < 2.6 ? { area: true, nohit: true, label: trip && trip.by === myId() ? 'set sail' : 'talk to Sailor Sam', act: talk } : null;
}
list.addEventListener('click', e => {
  const t = (e.target as Element).closest<HTMLElement>('[data-part]'); if (t) { part = t.dataset.part as Part; showPlaces(); list.scrollTop = 0; return; }
  const s = (e.target as Element).closest<HTMLElement>('[data-isle]'); if (s) { if (tooSoon()) return; if (s.classList.contains('shut')) { toast('That island is full right now'); return; } hush(); NET.send({ t: 'sail', op: 'call', isle: s.dataset.isle }); return; }
  const no = (e.target as Element).closest<HTMLElement>('[data-shut]'), shut = no && places().find(a => a.id === no.dataset.shut); if (shut) { if (!tooSoon()) ask(`${shut.name} is too dangerous for you yet. Come back at level ${shut.lv}!`); return; }
  const b = (e.target as Element).closest<HTMLElement>('[data-sail]'); if (!b || tooSoon()) return; hush(); if (!b.dataset.sail) sailHome(); else NET.send({ t: 'sail', op: 'call', area: b.dataset.sail });
});
stay.onclick = () => { if (!tooSoon()) hush(); };
$('#sailGo').onclick = () => setSail();
$('#sailOff').onclick = () => NET.send({ t: 'sail', op: 'off' });

/* ---------- the notice everyone sees while a trip is being called ---------- */
function notice(): void {
  const on = !!trip && game.mode === 'play' && !game.hall && !game.mapOpen && !dueling(), box = $('#sailBar'); let sig = '';
  if (on && trip) {
    const mine = trip.by === myId(), here = aboard(), crew = names([...trip.who].sort((a, b) => +(b === myId()) - +(a === myId())).map(nameOf)).replace(/^you/, 'You');
    const line = mine ? here ? 'Aboard: ' + crew : 'Hop back aboard to set sail' : here ? `You're aboard! ${trip.name} sets sail when everyone is ready.` : `${trip.name} is going on an adventure. Board the ship to go too!`;
    sig = [trip.title, line, mine, here].join('|');
    if (sig !== drawn) { $('#sailTo').textContent = 'Sailing to ' + trip.title; $('#sailTxt').textContent = line; $('#sailBtns').classList.toggle('hide', !mine); $<HTMLButtonElement>('#sailGo').disabled = !here; }
  }
  drawn = sig; box.classList.toggle('hide', !on);
}
/** Tapping Sam himself does what the action button would. */
export function tapSam(): (() => void) | null { const t = dueling() && !talking() ? null : samTarget(); return t ? t.act! : null; }
/** Three dots over Sam when you come near, like anyone else worth talking to. */
function dots(): void {
  const e = $('#samTag'), d = samDist(), on = d < 5 && !dueling() && !talking() && game.mode === 'play' && !game.paused && !game.mapOpen && game.P.eq !== 'camera'; if (on && sam) V.set(sam.pos.x, sam.pos.y + 2.15, sam.pos.z).project(cam);
  e.classList.toggle('hide', !on || V.z > 1 || V.y > .8 /* not under the boxes at the top */); if (!on) return;
  e.style.left = (V.x * .5 + .5) * gW() + 'px'; e.style.top = (-V.y * .5 + .5) * gH() + 'px';
}
export function voyageTick(dt: number): void {
  if (!AREA.test && game.island && game.mode !== 'title' && NET.on) { const on = moored() && aboard(); if (on !== told) { told = on; NET.send({ t: 'sail', op: 'aboard', on }); } }
  duelTick(dt); samTalkTick(); notice(); dots(); standDots(); caveTick(); boatyardTick();
}
