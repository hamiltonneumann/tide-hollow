/** The painted look (hamilton 2026-12-29): ragged leaves with the shade painted in, round even shadows, haze over distance and a
 *  soft, log-like grade. `?look=old` in the address shows the game as it was before, to compare the two on the same phone. */
export const PAINT = !/[?&]look=old/.test(typeof location === 'undefined' ? '' : location.search);
