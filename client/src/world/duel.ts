// Sailor Sam's duel (hamilton 2026-12-23): before he takes you anywhere he gives you a cutlass and teaches you to fight:
// shield, energy, attacking, jump dodge and jump attack. Each one has to be done for real before the next. Then he's your
// friend, and tells you how sailing works. Only you see your duel; other players see your side of it.
import { game } from '../core/state';
import { $ } from '../core/util';
import { AREA } from '../area/state';
import { startAct } from '../entities/character';
import { swordToHand, swordToBack } from '../entities/sword';
import { FOE_W, ME, SPAR, folk, isBroken, popText, slashFx, sparBlow, type Foe } from '../entities/combat';
import { equip, freeSlot, takeItem } from '../ui/inventory';
import { save } from '../save/profile';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { view } from '../camera/view';
import { shipY } from './moor';
import { sam, samDist } from './ship';

/* ---------- a weapon from Sam ---------- */
const works = (k: string | null | undefined): boolean => !!k && k in FOE_W && !isBroken(k), blade = (k: string | null | undefined): boolean => works(k) && k !== 'bow';
const bag = () => [...game.P.inv, ...(game.P.packInv || [])];
const giveCutlass = (): boolean => { if (freeSlot() < 0 || !takeItem('cutlass')) return false; if (!works(game.P.eq)) equip('cutlass'); return true; };
/** Setting sail: nobody leaves without a weapon that works (once a day, so it can't be sold over and over). */
export function armCrew(): string {
  const day = Math.floor(Date.now() / 864e5); if (bag().some(works) || game.P.samDay === day) return '';
  if (!giveCutlass()) return ' Your pockets are full, so Sam kept your cutlass.';
  game.P.samDay = day; save(); return ' Sam gave you a cutlass.';
}

/* ---------- the lessons ---------- */
const attackKey = () => game.touchMode ? 'tap the right side of the screen' : 'click or press E', holdKey = () => game.touchMode ? 'press and hold the right side of the screen' : 'hold down E', jumpKey = () => game.touchMode ? 'tap the jump button' : 'press Space';
interface Lesson { name: string; say: () => string; goal: () => string; need: number }
const LESSONS: Lesson[] = [
  { name: 'Shield', need: 2, say: () => `First, your shield. To raise it, ${holdKey()}. Nothing gets through while it's up. I'll swing, you block.`, goal: () => `Block Sam's swings: ${holdKey()}` },
  { name: 'Energy', need: 2, say: () => 'The ring over your head is your energy. Swinging and blocking use it up, and at zero you\'re too tired to fight. Swing at my shield until it\'s empty, then catch your breath.', goal: () => step ? 'Now rest until the ring is full again' : `Swing until you're exhausted: ${attackKey()}, fast!` },
  { name: 'Attack', need: 3, say: () => 'Now hit me! Three quick swings make a combo, and the third one hits hardest.', goal: () => `Land all three hits of a combo: ${attackKey()} three times` },
  { name: 'Jump dodge', need: 2, say: () => 'You don\'t have to block. Jump, and a low swing goes right under your feet. It costs no energy either.', goal: () => `When you see the !, jump over the swing: ${jumpKey()}` },
  { name: 'Jump attack', need: 1, say: () => 'Last one, and it\'s the best. Jump, then attack in the air. You slam down and hit everyone around you.', goal: () => `Jump next to Sam (${jumpKey()}), then ${attackKey()} in the air` },
];
/** Sam, as someone your blade can hit. */
type Partner = Foe;
interface Page { text: string; btn?: string; run?: () => void }
let mode: 'off' | 'talk' | 'drill' = 'off', pages: Page[] = [], then: () => void = () => {}, since = 0;
/** The lesson you're on (kept if you walk away) and how much of it you've done. */
let at = 0, step = 0, met = false, hint = '', won = 0;
let F: Partner | null = null, cd = 0, cue = 0, feast = 0, onDone: () => void = () => {}, shown = '';
export const dueling = (): boolean => mode !== 'off';

function say(p: Page[], next: () => void): void { mode = 'talk'; pages = p; then = next; since = performance.now(); unlock(); p[0].run?.(); }
/** The action button or a tap turns the page, but not a stray one left over from fighting. */
export function nextPage(): void { if (performance.now() - since > 500) turnPage(); }
function turnPage(): void { if (mode !== 'talk') return; since = performance.now(); pages.shift(); sfx('tap', .8); if (pages.length) pages[0].run?.(); else then(); card(); }

function unlock(): void { view.side = 0; SPAR.drain = false; if (F && ME.lockF === F) ME.lockF = null; }
function enter(): void {
  const c = sam!.c; if (F) return;
  F = { c, pos: sam!.pos, yaw: 0, hp: 1, st: 'idle', fl: 0, dodge: 0, block: 0, kb: { x: 0, z: 0 }, wk: 'cutlass', o: { hp: 1, size: 1, name: '' }, cols: ['#c8433f', '#f7f1e3', '#ffcf4a', '#4a4452'], bar: document.createElement('div'), i: -1, folk: struck } as unknown as Foe;
  folk.push(F); SPAR.f = F; feast = ME.feast; ME.feast = 0; // a good meal makes swings free, and then there'd be no energy to learn about
  startAct(c, 'draw', () => swordToHand(c, FOE_W.cutlass.scale)); sfx('swish', .8, .8);
}
function leave(): void {
  unlock(); if (F) { const i = folk.indexOf(F); if (i >= 0) folk.splice(i, 1); const c = F.c; c.guard = false; c.act = null; startAct(c, 'sheathe', () => swordToBack(c)); ME.feast = Math.max(ME.feast, feast); }
  F = SPAR.f = null; mode = 'off'; pages = [];
}
/** Sailing off, a town meeting, or walking away: the lesson you're on waits for you. */
export function stopDuel(note = ''): void { if (mode === 'off') return; leave(); if (note) toast(note); }

function lesson(pre = ''): void {
  const L = LESSONS[at]; F!.c.guard = false; F!.block = 0;
  say([{ text: pre + L.say(), btn: 'I\'m ready' }], () => { mode = 'drill'; step = 0; hint = ''; won = 0; cd = 1; cue = 0; ME.en = 100; ME.tired = false; if (!blade(game.P.eq)) { const k = bag().find(blade); if (k) equip(k); } });
}
const PRAISE = ['', 'Solid as a rock! ', 'Always keep a little energy back. ', 'Ouch! Good arm. ', 'Light on your feet! '];
function did(): void { step++; hint = ''; sfx('blip' + Math.min(5, step + 1), 1); if (step >= LESSONS[at].need) { won = .9; cue = 0; unlock(); sfx('blip5', 1); } }
function passed(): void { at++; if (at < LESSONS.length) lesson(PRAISE[at]); else friends(); }
/** Your blow landing on Sam. */
function struck(): void {
  const c = F!.c; c.act = null; startAct(c, 'hurt'); cue = 0; if (mode !== 'drill' || won) return;
  if (at === 2) { const broke = step > 0 && ME.move <= step; step = ME.move - 1; if (ME.move <= 3) did(); else step = 0; if (broke) hint = 'Quicker! Swing again right after each hit'; }
  if (at === 4) { if (ME.move === 4) did(); else hint = 'Jump first, then attack while you\'re in the air'; }
}
/** Sam only swings at someone this close. Any further, and he asks you to step up. */
const REACH = 2.6;
/** Sam's own swing: a ! first, then the blade. */
function swing(dt: number): void {
  const c = F!.c; if (cue > 0) { cue -= dt; if (cue <= 0) startAct(c, 'esw1', () => { if (!F || mode !== 'drill' || won) return; slashFx({ g: { position: F.pos, rotation: { y: F.yaw } } }, 1, '#ff8a8a'); sfx('swish', 1); judge(sparBlow(F)); }); return; }
  if (c.act || ME.tired || ME.stun > 0 || samDist() > REACH) return; cd -= dt; if (cd > 0) return;
  cd = 1.3; cue = .3; popText('!', F!.pos.x, F!.pos.y + 2.15, F!.pos.z, 'alert');
}
function judge(r: ReturnType<typeof sparBlow>): void {
  if (r === (at ? 'jump' : 'block')) did();
  else if (r === 'clash') hint = at ? 'No swinging back yet. Jump!' : `Don't swing back yet. To block, ${holdKey()}`;
  else if (r === 'block') hint = 'Good block, but this time jump over it';
  else if (r === 'jump') hint = `Nice jump! But this time, ${holdKey()}`;
  else if (r === 'hit') hint = at ? 'Too late! Jump as soon as you see the !' : `He got you! Get your shield up and keep it up: ${holdKey()}`;
}

function friends(): void {
  game.P.samPal = true; save('duel', true); const c = sam!.c; popText('New friend!', sam!.pos.x, sam!.pos.y + 2.3, sam!.pos.z, 'alert'); sfx('blip5', 1); c.guard = false;
  say([
    { text: 'Ha! I yield! You fight like a true pirate. From today, you and I are friends.' },
    { text: 'So let\'s talk sailing. I know the way to all sorts of worlds. Come aboard, talk to me, and pick one from my list.' },
    { text: 'Friends on the island hear about every trip you plan. They can hop aboard too, and when everyone\'s on deck, you press Set sail. Whoever stays ashore stays home.' },
    { text: 'Out there you\'ll find enemies, coins and treasure. All you earn is yours to keep, and so is your blade. To come home, use the compass at the top.' },
    { text: 'Ready for your first adventure?', btn: 'Show me the worlds' },
  ], () => { leave(); onDone(); });
}
/** Talking to Sam before you're friends. done: what happens once you are. */
export function startDuel(done: () => void): void {
  if (mode !== 'off' || !sam) return; onDone = done;
  const has = bag().some(blade), full = !has && freeSlot() < 0;
  if (full) { say([{ text: 'I have a cutlass for you, but your pockets are full! Make some room, then talk to me again.', btn: 'OK' }], leave); return; }
  const go = () => { enter(); lesson(); };
  if (met && at) { if (!has) giveCutlass(); say([{ text: 'Back for more? Let\'s carry on where we stopped.', btn: 'Let\'s go' }], go); return; }
  const gift = !bag().includes('cutlass') && freeSlot() >= 0;
  say([
    { text: 'Ahoy there! I\'m Sailor Sam. This ship goes to wild places, so I only sail with people who can fight.' },
    gift ? { text: 'Here, take this cutlass. It\'s yours to keep.', run: () => { if (giveCutlass()) popText('Cutlass!', game.me!.pos.x, game.me!.pos.y + 2.3, game.me!.pos.z, 'alert'); } } : { text: 'I see you\'ve brought a blade of your own. Good!' },
    { text: 'Now, duel me! I\'ll teach you five moves as we go. Don\'t worry, my swings won\'t hurt you.', btn: 'Let\'s duel' },
  ], () => { met = true; go(); });
}

/* ---------- each frame ---------- */
export function duelTick(dt: number): void {
  if (mode !== 'off') {
    const me = game.me; if (!me || AREA.on || game.mode === 'title') stopDuel();
    else if (game.hall) stopDuel('Sam will wait until the meeting is over');
    else if (shipY(me.pos.x, me.pos.z) === null || samDist() > 7) stopDuel(at || F ? 'Talk to Sam again to carry on with the duel' : '');
  }
  if (mode !== 'off' && !game.paused && game.mode === 'play') {
    if (F) F.yaw = Math.atan2(game.me!.pos.x - F.pos.x, game.me!.pos.z - F.pos.z);
    if (mode === 'drill' && F) {
      if (won > 0) { won -= dt; if (won <= 0) passed(); }
      else {
        ME.lockF = F; view.side = .85; /* from the side, so you can see his blade coming */ SPAR.drain = at === 1 && !step; if (at === 1) { F.c.guard = !step; F.block = step ? 0 : 1; if (step ? !ME.tired : ME.tired) did(); }
        if (ME.guard) { game.me!.yaw = Math.atan2(F.pos.x - game.me!.pos.x, F.pos.z - game.me!.pos.z); }
        if (at === 0 || at === 3) swing(dt);
      }
    }
  }
  card();
}
/** What Sam says, or what there is to do, at the bottom of the screen. */
function card(): void {
  const on = mode !== 'off' && game.mode === 'play' && !game.mapOpen, L = LESSONS[Math.min(at, LESSONS.length - 1)]; let sig = '';
  if (on) {
    const drill = mode === 'drill', head = drill ? `${at + 1} of ${LESSONS.length}: ${L.name}` : 'Sailor Sam', far = drill && at !== 1 && samDist() > REACH;
    const text = !drill ? pages[0].text : won > 0 ? 'That\'s it!' : !blade(game.P.eq) ? 'Take your blade in hand: open your bag and pick it' : far ? 'Step up close to Sam' : hint || L.goal();
    const n = drill ? Math.min(L.need, step) : 0, btn = drill ? '' : pages[0].btn || 'Next'; sig = [head, text, n, btn].join('|');
    if (sig !== shown) { $('#duelWho').textContent = head; $('#duelTxt').textContent = text; $('#duelPips').innerHTML = drill ? Array.from({ length: L.need }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('') : ''; $('#duelNext').textContent = btn; $('#duelNext').classList.toggle('hide', !btn); }
  }
  shown = sig; $('#duelCard').classList.toggle('hide', !on); document.documentElement.classList.toggle('duel', on);
}
$('#duelNext').onclick = () => turnPage();
