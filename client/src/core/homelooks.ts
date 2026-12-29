// The styles a house can have outside (hamilton 2026-12-29: so they don't all look the same). You pick one while placing a house, yours or a
// villager's, and can change it later. The server checks them with this list too. A leaf module; what they look like is world/housestyles.ts.
export const HOME_LOOKS = [
  { k: 'cottage', n: 'Cottage' }, { k: 'cabin', n: 'Log cabin' }, { k: 'timber', n: 'Timber house' }, { k: 'aframe', n: 'A-frame' },
  { k: 'mushroom', n: 'Mushroom' }, { k: 'tower', n: 'Stone tower' }, { k: 'tea', n: 'Tea house' }, { k: 'boat', n: 'Boat house' },
] as const;
export type HomeLook = typeof HOME_LOOKS[number]['k'];
export const isLook = (v: unknown): v is HomeLook => HOME_LOOKS.some(q => q.k === v);
/** Houses from before there were styles are cottages, and stay that way until somebody changes them. */
export const homeLook = (v: unknown): HomeLook => isLook(v) ? v : 'cottage';
/** What a villager would like if nobody picks: always the same for the same villager, and different from most of their neighbours. */
export function likesLook(id: string): HomeLook { let h = 2166136261; for (const c of 'look' + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return HOME_LOOKS[((h >>> 0) >>> 5) % HOME_LOOKS.length].k; }
