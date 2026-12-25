// Sailor Sam gives his lessons on every new island (hamilton 2026-12-25). Until then he knew a player everywhere once they
// had been taught anywhere, so islands from before are looked at once, to see whether the lessons happened there.
import { SPECIAL_BLADES } from '../entities/appearance';
import type { Kit } from './types';

const ARMS = ['sword', 'dual', 'dagger', 'bow', ...SPECIAL_BLADES];
/** He gave you a blade for the duel here. One he handed out as you sailed (samDay) means you had skipped it. */
export const taughtHere = (k: Kit): boolean => !k.samDay && [...(k.inv || []), ...(k.packInv || [])].some(w => !!w && ARMS.includes(w));
