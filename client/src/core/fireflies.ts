// When the fireflies are out and how they blink (world/fireflies.ts draws them).
/** How many are out, 0 to 1: none until dusk is well on, and none in the rain. */
export const flyTime = (night: number, rain: number): number => Math.max(0, Math.min(1, (night - .45) / .4)) * Math.max(0, 1 - rain * 3);
/** Each one glows for a moment, then rests in the dark: 0 to 1. */
export const blink = (t: number): number => Math.pow(Math.max(0, Math.sin(t) + .15) / 1.15, 1.4);
