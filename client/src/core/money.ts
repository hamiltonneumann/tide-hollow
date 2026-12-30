// Coins that go from one player to another (hamilton 2026-12-30): how many you can pass on, and how it's put into words. The window
// is ui/money.ts. The server passes them along (server/src/index.js, 'give' and 'drop').

/** The most in one go. */
export const GIVE_MOST = 1_000_000;
/** What's typed or tapped, as a number of coins you could part with: at least 1 when you have any, and never more than you have. */
export const giveable = (want: unknown, have: number): number => { const n = Math.floor(Number(want)) || 0; return Math.max(have > 0 ? 1 : 0, Math.min(n, Math.floor(have), GIVE_MOST)); };
/** "1 coin", "1,200 coins". */
export const coinsSay = (n: number): string => n.toLocaleString('en-US') + (n === 1 ? ' coin' : ' coins');
/** How much − and + change it by: bigger steps for bigger sums. */
export const stepOf = (n: number): number => n < 20 ? 1 : n < 200 ? 10 : n < 2000 ? 100 : 1000;
/** How many coins lie in the heap: a few for a little, never a mountain. */
export const heapOf = (n: number): number => Math.max(1, Math.min(9, Math.ceil(Math.sqrt(n))));
