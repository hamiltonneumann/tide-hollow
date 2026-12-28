// Which villagers are out with which player ("follow me"). Kept on its own so shops can tell that their keeper is away.
// The walking is in villagers.ts; the room server keeps who is out with whom (`along` messages), so everyone sees the same.
/** Villager id to the player's id. */
export const withWhom = new Map<string, string>();
export const isOut = (id: string): boolean => withWhom.has(id);
