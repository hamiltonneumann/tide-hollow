// Adventuring out (hamilton 2026-12-22): someone aboard the pirate ship asks Sailor Sam for a trip, everyone on the island
// hears about it, and when the one who asked sets sail, only the players aboard go. The room server keeps the trip (its
// "sail" messages); this file is what you see of it. The ship itself is in ship.ts.
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { AREA } from '../area/state';
import type { AreaTarget } from '../area/play';
import { type AreaRow, places, loadPlaces, sailHome, travel, underWay } from '../area/explore';
import { NET } from '../net/room';
import { myId } from '../town/roles';
import { closeModals } from '../ui/modals';
import { ICON, PADLOCK, WORLD_ICON } from '../ui/icons';
import { worldOpen } from '../core/worldlocks';
import { shownLv } from '../save/profile';
import { answerRow, answers } from '../ui/answers';
import { boatsForSale, boatyardTick, openBoatyard } from '../ui/boatyard';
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
export const justSailed = (id: string): boolean => sailed.delete(id);

/** "Ana", "Ana and Bo", "Ana, Bo and Cy". */
export const names = (l: string[]): string => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const nameOf = (id: string): string => id === myId() ? 'you' : game.party.find(p => p.id === id)?.name || 'a friend';
const aboard = (): boolean => !!game.me && onDeck(game.me.pos.x, game.me.pos.z);

/** Stepping onto an island: nothing is known yet. */
export function voyageReset(v: Voyage | null = null): void { trip = v; told = false; sailed.clear(); }
export function sailMsg(m: any): void {
  if (m.op === 'no') { toast(m.why === 'level' ? 'You need a higher level to sail there' : m.why === 'busy' ? 'Someone is already planning a trip' : 'Sam can\'t find that place any more'); void loadPlaces(); return; }
  if (m.op === 'go') { trip = null; stopDuel(); hush(); closeModals(); toast('Setting sail for ' + m.title + '!' + armCrew()); sailOff(() => { travel(m.area, '', true); if (!underWay()) backAshore(); }); return; }
  if (m.op === 'left') { trip = null; for (const id of m.who) sailed.add(id); toast(names(m.names) + ' set sail for ' + m.title); shipLeaves(); return; }
  const was = trip; trip = m.v;
  if (trip && !was) { sfx('blip3', 1); if (trip.by !== myId()) toast(trip.name + ' is off to ' + trip.title + '! Hop aboard the pirate ship to go too.'); }
  if (!trip && was && was.by !== myId()) toast('The trip to ' + was.title + ' is off');
}

/* ---------- Sailor Sam ---------- */
const LINES = ['Ahoy! Where shall we sail?', 'The wind is just right. Pick a place!', 'Climb aboard! Where to today?'];
/** The places he'll take you, picked from beside him while he talks (hamilton 2026-12-27), and the way to stay where you are. */
const picks = answers('sailList'), { list, none: stay } = picks, COLORS = ['alt', 'leaf', '', 'pink'];
let listed = '';
/** Its world's own icon. A locked one goes grey with a small padlock, so you can still see what's waiting. */
const picture = (a: AreaRow): string => WORLD_ICON[a.k || ''] || ICON.map, shutPicture = (a: AreaRow): string => WORLD_ICON[a.k || ''] ? WORLD_ICON[a.k!] + PADLOCK : PADLOCK;
const lv = (): number => shownLv(game.P.level);
/** Every world but the one you're in, the ones you're not ready for with a padlock (core/worldlocks.ts). Out in a world, your own island comes first. */
function showPlaces(): void {
  stay.ariaLabel = AREA.on ? 'Stay here' : 'Not now'; const home = AREA.on ? answerRow({ icon: ICON.house, title: game.island?.name || 'Your island', sub: 'Sail home. You keep all you\'ve found.', color: 'sun', cls: 'home', attrs: 'data-sail=""' }) : '';
  const yard = !AREA.on && boatsForSale() ? answerRow({ icon: ICON.o_motorboat, title: 'Buy a boat', sub: 'Sail and fish round your own island', color: 'sun', attrs: 'data-yard' }) : '';
  const html = yard + home + places().filter(a => !AREA.on || a.id !== AREA.id).map((a, i) => worldOpen(a, lv()) ? answerRow({ icon: picture(a), title: a.name, sub: a.blurb, color: COLORS[i % COLORS.length], attrs: `data-sail="${esc(a.id)}"` })
    : answerRow({ icon: shutPicture(a), title: a.name, sub: `Unlocks at level ${a.lv}`, cls: 'shut', attrs: `data-shut="${esc(a.id)}" aria-label="${esc(a.name)}, locked until level ${a.lv}"` })).join('') || '<p>No places on my map yet. Check back soon!</p>';
  if (html !== listed) list.innerHTML = listed = html; // the same again leaves it scrolled where it is
}
function ask(text: string): void { showPlaces(); samSay([{ text, pick: picks }]); void loadPlaces().then(showPlaces); }
function talk(): void {
  if (AREA.test) { samSay([{ text: 'That\'s the test sail done. Back to the maker?', btn: 'back to the maker' }], sailHome); return; }
  if (!AREA.on && !trip && !game.hall && !game.P.samPal) { startDuel(() => ask('Where to first?')); return; } // first he makes sure you can fight
  if (!NET.on || NET.away) { samSay([{ text: 'The sea is too quiet for a trip. Adventures need the online game.' }]); return; }
  if (game.hall) { samSay([{ text: 'Let\'s wait until the town meeting is over.' }]); return; }
  if (AREA.on && !trip) { ask('Where to next? There\'s no rush.'); return; }
  if (!trip) { ask(LINES[Math.floor(Math.random() * LINES.length)] + (game.party.length > 1 ? ' Your friends can hop aboard too.' : '')); return; }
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
  const no = (e.target as Element).closest<HTMLElement>('[data-shut]'), shut = no && places().find(a => a.id === no.dataset.shut); if (shut) { if (!tooSoon()) ask(`${shut.name} is too dangerous for you yet. Come back at level ${shut.lv}!`); return; }
  if ((e.target as Element).closest('[data-yard]')) { if (!tooSoon()) { hush(); openBoatyard(); } return; }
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
  duelTick(dt); samTalkTick(); notice(); dots(); boatyardTick();
}
