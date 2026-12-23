// The ready-made worlds, one for each pack (hamilton 2026-12-22). They're opened as drafts in the world maker, so no
// player can see one until it's been looked over and published.
import type { AreaDoc } from '../../area/doc';
import type { World } from './kit';

export interface Ready { k: string; n: string; d: string; world: () => Promise<World> }
export const READY: Ready[] = [
  { k: 'samurai', n: 'Samurai World', d: 'A blossom village, a bamboo maze, a lake of lanterns, and the Shogun\'s castle on the mountain', world: () => import('./samurai').then(m => m.samurai()) },
  { k: 'pirate', n: 'Pirate Bay', d: 'A port town, islets to row to, two stolen keys and Captain Blackfin\'s Skull Fortress', world: () => import('./pirate').then(m => m.pirate()) },
  { k: 'castle', n: 'Castle Kingdom', d: 'Farms, a market town, haunted woods, a dragon ridge and a castle with a moat', world: () => import('./castle').then(m => m.castle()) },
  { k: 'cowboy', n: 'Wild West', d: 'Chase a gang of outlaws through a ranch, a mine, a canyon and a ghost town', world: () => import('./cowboy').then(m => m.cowboy()) },
  { k: 'fishing', n: 'Fisherman\'s Coast', d: 'A harbour, marsh boardwalks, a gorge of waterfalls, a frozen lake and a ghost ship', world: () => import('./fishing').then(m => m.fishing()) },
];
export const readyDoc = async (k: string): Promise<AreaDoc | null> => (await READY.find(r => r.k === k)?.world())?.doc() ?? null;
