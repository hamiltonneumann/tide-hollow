// The boats: how fast each goes, how big it is, and its seats. Bow towards +z.
export interface BoatKind { /** Metres a second flat out, how quickly it gets there, and how fast it turns. */ speed: number; pull: number; turn: number; /** Half its length and width. */ len: number; wide: number; /** [x, z, height], the one who steers first. */ seats: [number, number, number][] }
export const BOATS: Record<string, BoatKind> = {
  rowboat: { speed: 4.6, pull: 1.6, turn: 1.7, len: 1.5, wide: .68, seats: [[0, -.25, .34], [0, .62, .34]] },
  sailboat: { speed: 7.2, pull: .8, turn: 1.25, len: 2.3, wide: .95, seats: [[0, -1.35, .5], [-.5, -.45, .5], [.5, -.45, .5]] },
  motorboat: { speed: 11, pull: 1, turn: 1.5, len: 2.3, wide: .92, seats: [[.36, -.1, .5], [-.36, -.1, .5], [.4, -1.15, .5], [-.4, -1.15, .5]] },
};
