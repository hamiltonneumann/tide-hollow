// Giving things to the museum (hamilton 2027-01-02): at the desk you see everything you're carrying that it hasn't got yet, and at a
// stand you can put your own on it straight away. The rules are core/museum.ts; the room server has the last word (`museum` messages),
// and only once it has said yes does the thing leave your basket or pouch.
import { game } from '../core/state';
import { countIn, EXHIBITS, has, isExhibit, WINGS, wingOf, xpGift, type MuseumNews } from '../core/museum';
import { fishIcon } from '../core/fish';
import { findIcon } from '../core/finds';
import { AREA } from '../area/state';
import { findCount, findsHeld, takeFind } from '../area/finds';
import { takeFish } from '../entities/fishing';
import { earnXP, gainCoins } from '../entities/combat';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { NET } from '../net/room';
import { myId, srv } from '../town/roles';
import { saveLocalCivic } from '../world/permits';
import { fillMuseum, inMuseum, museumName, museumSpot } from '../world/museumroom';
import { cardMenu, hue, openCards, says } from './cards';
import { ICON } from './icons';

const gifts = () => game.civic.museum ||= {};
const isFish = (k: string): boolean => k.startsWith('f:');
const held = (k: string): number => isFish(k) ? game.P.fish?.[k] || 0 : findCount(k);
/** What you're carrying that the museum hasn't got. */
const fresh = (): string[] => [...Object.keys(game.P.fish || {}), ...findsHeld()].filter(k => isExhibit(k) && !has(gifts(), k) && held(k) > 0);
function give(k: string): void { if (NET.away) { toast('The museum has to wait until you\'re back online'); return; } if (held(k) > 0) srv({ t: 'museum', k }); }

/** What the action button does here, or null. */
export function museumTarget(): { area: true; nohit: true; label: string; act: () => void } | null {
  const k = museumSpot(); if (!k) return null; const on = (label: string, act: () => void) => ({ area: true as const, nohit: true as const, label, act }); if (k === 'desk') return on('donate to the museum', openDesk);
  const n = museumName(k), low = n.toLowerCase(), g = gifts()[k]; if (!g && held(k)) return on('donate your ' + low, () => give(k));
  return on('look at the ' + (g ? low : isFish(k) ? 'empty tank' : 'empty stand'), () => toast(g ? `${n}, given by ${g.by === myId() ? 'you' : g.n}` : `${n}: nobody has given one yet`));
}
const progress = (): string => WINGS.map(w => `${w.n}: ${countIn(gifts(), w.items)} of ${w.items.length}`).join('. ') + '.';
export function openDesk(): void { openCards(draw()); sfx('tap'); }
function draw(): HTMLElement {
  const all = fresh(), about = (k: string) => `For ${wingOf(k).n}. You have ${held(k)}, and the museum keeps one. +${xpGift(k)} XP`;
  return cardMenu('mMuseum', `Museum, ${countIn(gifts())} of ${EXHIBITS.length}`, ICON.museum, all.map(k => ({ k, pic: isFish(k) ? fishIcon(k) : findIcon(k), name: museumName(k), n: held(k), c: hue(EXHIBITS.indexOf(k)) })), k => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sun'; b.textContent = 'Donate'; b.onclick = () => { b.disabled = true; give(k); }; return [says(museumName(k), about(k), all.map(about)), b];
  }, `You have nothing new for the museum right now. Bring raw fish and treasures it hasn't got. ${progress()}`);
}

/** Somebody gave something, and the island says it's so. */
export function onMuseum(m: MuseumNews): void {
  if (!isExhibit(m.k)) return; gifts()[m.k] = { by: m.by, n: m.n }; saveLocalCivic(); fillMuseum(true); const mine = m.by === myId(), low = museumName(m.k).toLowerCase(), w = wingOf(m.k);
  if (mine) { if (isFish(m.k)) takeFish(m.k); else takeFind(m.k); earnXP(xpGift(m.k)); const box = document.getElementById('mMuseum'); if (box && !box.classList.contains('hide')) draw(); }
  if (AREA.on) return; if (mine || inMuseum()) sfx('pop', 1, 1.2);
  if (m.full) { gainCoins(m.coins || 0); sfx('buy'); toast(countIn(gifts()) === EXHIBITS.length ? `The museum is complete! Everyone here gets ${m.coins} coins` : `${w.n} is complete! Everyone here gets ${m.coins} coins`); }
  else toast(mine ? `You gave the museum your ${low}. ${w.n}: ${countIn(gifts(), w.items)} of ${w.items.length}` : `${m.n} gave the museum a new exhibit: ${low}`);
}
