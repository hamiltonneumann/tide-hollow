// The boats: how fast each goes, how big it is, and its seats. Bow towards +z.
export interface BoatKind { /** Metres a second flat out, how quickly it gets there, and how fast it turns. */ speed: number; pull: number; turn: number; /** Half its length and width. */ len: number; wide: number; /** [x, z, height], the one who steers first. */ seats: [number, number, number][];
  /** Where an animal rides (hamilton 2026-12-30), the best spot first: [x, z, height, which seat has to be empty for it, or -1]. */ pets: [number, number, number, number][] }
export const BOATS: Record<string, BoatKind> = {
  rowboat: { speed: 4.6, pull: 1.6, turn: 1.7, len: 1.5, wide: .68, seats: [[0, -.25, .34], [0, .62, .34]], pets: [[0, .78, .31, 1], [0, -1.08, .31, -1]] },
  sailboat: { speed: 7.2, pull: .8, turn: 1.25, len: 2.3, wide: .95, seats: [[0, -1.35, .5], [-.5, -.45, .5], [.5, -.45, .5]], pets: [[-.28, 1.15, .13, -1], [-.5, -.45, .47, 1], [.5, -.45, .47, 2]] },
  motorboat: { speed: 11, pull: 1, turn: 1.5, len: 2.3, wide: .92, seats: [[.36, -.1, .5], [-.36, -.1, .5], [.4, -1.15, .5], [-.4, -1.15, .5]], pets: [[-.28, 1.55, .67, -1], [-.38, -.1, .5, 1], [.4, -1.13, .5, 2], [-.4, -1.13, .5, 3]] },
};

/** The spot for the nth animal aboard with this many people in the boat, or null when it's full: then that one stays out of sight until you're ashore. */
export const petSeat = (k: BoatKind, riders: number, n: number): [number, number, number, number] | null => k.pets.filter(p => p[3] < 0 || p[3] >= riders)[n] || null;

/** Water this deep under its middle, and a boat is in the water rather than on land. */
export const AFLOAT = .12;
/** A boat that touches the bottom or a post may still be pushed off, but only while it's in the water, and only to somewhere
 *  as deep or deeper. On land it stays where it is (hamilton 2026-12-26). Both are how deep the water is under its middle, here and there. */
export const pushesOff = (here: number, there: number): boolean => here >= AFLOAT && there >= AFLOAT && (there >= here || there > .5);
