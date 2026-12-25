// Painting in an area's map as you explore it. Friends who are there with you paint your map too, wherever they go, so a
// crew that splits up fills it in together. Nothing is sent for that: every phone already knows where everyone is.
// Kept for each island and area, like chests and locks. Home islands have no blank parts.
import { game } from '../core/state';
import { store } from '../save/store';
import { AREA } from './state';
import { GN } from '../world/ground';
import { keepMap, pack, paintAt, unpack } from '../core/painted';

export const PAINTED = { /** One for every spot that's painted (core/painted.ts). */ cells: unpack(null, 1), /** Goes up when you arrive somewhere else. */ place: 0 };
let where = '', key = '', size = 0, look = 0, wait = 0, unsaved = false;

function keep(): void {
  if (!unsaved) return; unsaved = false; if (!key) return; // trying an area out in the maker: nothing is kept
  game.P.maps = keepMap(game.P.maps, key, pack(PAINTED.cells, size)); store.set('th_player', game.P);
}
export function paintedTick(dt: number): void {
  const here = AREA.on && AREA.doc ? [game.P.kitCode || '', AREA.id, AREA.test, AREA.rev, GN].join('/') : '';
  if (here !== where) {
    keep(); where = here; look = wait = 0; if (!here) return;
    key = AREA.test || !AREA.id ? '' : (game.P.kitCode || '') + '/' + AREA.id; size = GN; PAINTED.cells = unpack(key && game.P.maps?.[key], GN); PAINTED.place++;
  }
  if (!here) return;
  if (unsaved && (wait -= dt) <= 0) keep();
  if (game.mode !== 'play' || !game.me || (look -= dt) > 0) return; look = .3;
  let fresh = !game.indoor && paintAt(PAINTED.cells, GN, game.me.pos.x, game.me.pos.z);
  for (const b of game.bots) if (b.c && b.pos && !b.inside && paintAt(PAINTED.cells, GN, b.pos.x, b.pos.z)) fresh = true;
  if (fresh && !unsaved) { unsaved = true; wait = 4; }
}
// closing the game a moment after finding somewhere new shouldn't lose it
addEventListener('pagehide', keep);
