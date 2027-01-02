// The one way item pictures are drawn (hamilton 2026-12-28): like the New Constructions menu. Each picture has a colour of
// its own, a pale fill inside a soft outline of the same colour, few details, and white for what's cut out. No dark lines.
/** Fill and outline. */
export type Tone = [fill: string, line: string];
export const TONE = {
  coral: ['#ff8f81', '#d9604f'], orange: ['#ffb877', '#dd7f2e'], amber: ['#ffd977', '#d39a2a'], sand: ['#ffe9b3', '#d9ae5c'], green: ['#a6e08f', '#55a344'], mint: ['#a3e6c4', '#38a077'], teal: ['#a5e6e4', '#2f9fa6'],
  sky: ['#aadcfa', '#3f93cc'], blue: ['#9db4f7', '#4a65c4'], purple: ['#c9b0f5', '#8660cc'], pink: ['#f9b0dc', '#cf5fa3'], brown: ['#e0ad78', '#a5713f'], steel: ['#d3deec', '#7b8dab'], stone: ['#d6d0d9', '#8b8590'],
} satisfies Record<string, Tone>;
/** A picture in a 32 by 32 box. Shapes take the tone unless they say otherwise. */
export const soft = ([f, s]: Tone, d: string): string => `<svg viewBox="0 0 32 32" fill="${f}" stroke="${s}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
/** A rod: a line with an outline of its own. */
export const rod = ([f, s]: Tone, d: string, w = 5.4): string => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${f}" stroke-width="${Math.round((w - 3.8) * 10) / 10}"/>`;

const hsl = (c: string): [number, number, number] => {
  const n = parseInt(c.length === 4 ? c.replace(/[^#]/g, '$&$&').slice(1) : c.slice(1), 16) || 0, r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  return [d ? 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
};
const hex = (h: number, s: number, l: number): string => { const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
/** The soft pair for any colour: keys and fish come in colours of their own. */
export function toneOf(c: string): Tone { const [h, s, l] = hsl(c), warm = h > 35 && h < 200; return [hex(h, Math.min(1, s * 1.05), Math.max(.7, Math.min(.84, .6 + l * .27))), hex(h, Math.min(.68, s * .85), (warm ? .33 : .42) + l * .2)]; }

const T = TONE, W = 'fill="#fff" stroke="none"', LINE = 'fill="none"', CUT = 'fill="none" stroke="#fff"';
/** Drawn standing up, then leaned to the right like something held. */
const lean = (d: string, a = 45, y = 0, k = 1): string => `<g transform="translate(16 16) rotate(${a}) scale(${k}) translate(-16 ${y - 16})">${d}</g>`;
/** Under the biggest packs: side pouches; on top: a rolled blanket. */
const POUCHES = '<rect x="2.4" y="17" width="7" height="9" rx="2.5"/><rect x="22.600" y="17" width="7" height="9" rx="2.5"/>', ROLL = '<rect x="5" y="2.500" width="22" height="7" rx="3.500" fill="#fff"/><path d="M11 2.500v7M21 2.500v7"/>', HANDLE = `<path d="M12 7V6a4 4 0 0 1 8 0v1" ${LINE}/>`;
const pack = (t: Tone, under: string, over: string): string => soft(t, under + `<path d="M6.500 15A8.500 8.500 0 0 1 15 6.500h2A8.500 8.500 0 0 1 25.500 15v10a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4z"/><path d="M7 14.500c4 2.500 14 2.500 18 0" ${LINE}/><rect x="11" y="20" width="10" height="9" rx="2"/><path d="M14.500 23.300h3" stroke="#fff"/>` + over);
const tile = (t: Tone, d: string): string => soft(t, '<rect x="4" y="4" width="24" height="24" rx="6"/>' + d);
const SPADE = `<rect x="11" y="-3.500" width="10" height="5.500" rx="2.750"/><path d="M16 3v12" stroke-width="4"/><path d="M9.500 16.500a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2V23c0 5-3 8.500-6.500 11-3.500-2.500-6.500-6-6.500-11z"/>`;
/** A sheet of paper with a folded corner. */
const PAPER = '<path d="M8.500 3.500h11.500l6 6V26a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 6 26V6a2.500 2.500 0 0 1 2.500-2.500z"/><path d="M19.500 3.500V8a2 2 0 0 0 2 2h4.500" fill="none"/>';
const HOUSE = 'M4.5 15.2 14.2 5.6a2.6 2.6 0 0 1 3.600 0l9.700 9.600a1.600 1.600 0 0 1-1.100 2.800H25v7.500a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 7 25.500V18H5.600a1.600 1.600 0 0 1-1.100-2.800z';

/** A fishing pole. reel: better ones have one. */
export const poleArt = (t: Tone, reel: boolean): string => soft(t, `<path d="M25 6c3 4 3 8 2.500 12" ${LINE} stroke-width="1.800"/>` + rod(t, 'M5.500 26.500 25 6', 4.600) + rod(t, 'M5.500 26.500 11 20.700', 7.400) + (reel ? '<circle cx="17" cy="21" r="3.800"/>' : '') + '<circle cx="27" cy="21.500" r="3.200" fill="#fff"/>');
export const keyArt = (c: string): string => soft(toneOf(c), '<path d="M13 16.500 25 28.500l3.500-3.500-2.700-2.700 1.700-1.700-3-3-1.700 1.700L16.500 13z"/><circle cx="11" cy="11" r="8"/><circle cx="10" cy="10" r="2.700" fill="#fff"/>');
export const POUCH_ART = soft(T.brown, '<path d="M11 10c-6 4-8 8.500-7 13 1 4.500 5 5.500 12 5.500s11-1 12-5.500c1-4.500-1-9-7-13z"/><path d="M8.500 3.500 11.500 10h9l3-6.500-4 2-3.500-2-3.500 2z"/><path d="m16 14 1.700 3.500 3.800.5-2.800 2.700.7 3.800-3.400-1.800-3.400 1.800.7-3.800-2.800-2.700 3.800-.5z" ' + W + '/>');
export const BASKET_ART = soft(T.amber, `<path d="M18.500 13c-.5-4.500 1.500-7.500 6-9.500 0 3 1 4.500 3 6-3 1-4 2-4.500 3.500z" fill="${T.sky[0]}" stroke="${T.sky[1]}"/><path d="M5 15h22l-2 11.500a2.500 2.500 0 0 1-2.500 2h-13a2.500 2.500 0 0 1-2.500-2z"/><path d="M12 19.500v4.500M16 19.500v4.500M20 19.500v4.500" stroke="#fff" stroke-width="2.400"/><rect x="3" y="12.500" width="26" height="4.500" rx="2.250"/>`);

export const SOFT: Record<string, string> = {
  sword: soft(T.steel, lean('<path d="M16-3.500 20 1v17h-8V1z"/><path d="M16 2.500V13" stroke="#fff"/><rect x="13.500" y="20" width="5" height="10" rx="2"/><rect x="8" y="16.500" width="16" height="5" rx="2.500"/><circle cx="16" cy="31.500" r="3"/>')),
  greatsword: soft(T.blue, lean('<path d="M16-5 22.500 2v17h-13V2z"/><path d="M16 3v11" stroke="#fff" stroke-width="3"/><rect x="13.300" y="22" width="5.400" height="8" rx="2"/><rect x="5" y="17.500" width="22" height="5.500" rx="2.750"/><circle cx="16" cy="32.500" r="3.400"/>', 45, 1, .92)),
  katana: soft(T.coral, lean('<path d="M13.300 17C12 9.500 13 1 19-6c2 8 2 16 .3 23z"/><rect x="13.500" y="20" width="5.600" height="14.500" rx="2.500"/><path d="M16.300 24.500v.1M16.300 29.300v.1" stroke="#fff" stroke-width="2.600"/><rect x="9" y="16" width="14.500" height="4.600" rx="2.300"/>', 45, 2.500, .87)),
  cutlass: soft(T.amber, lean(`<path d="M12.500 18C11.500 10 11.500 3 14-4c5.500 3 9.500 9 9 15-.3 3-1.300 5-3 7z"/><path d="M15.300 3v9" stroke="#fff"/><path d="M22.500 19.500c5.500 4 2 12.500-6 12.500" ${LINE} stroke-width="3"/><rect x="13.300" y="20.500" width="5.400" height="12.500" rx="2.500"/><rect x="8" y="17" width="16.500" height="5" rx="2.500"/>`, 45, .8, .94)),
  dual: soft(T.purple, [-45, 45].map(a => lean('<path d="M16-4.500 19.300.500V21h-6.600V.5z"/><path d="M16 1.500v6" stroke="#fff" stroke-width="2"/><rect x="13.700" y="24" width="4.600" height="9.500" rx="2.200"/><rect x="10.200" y="20.500" width="11.600" height="4.400" rx="2.200"/>', a, .8, .94)).join('')),
  dagger: soft(T.green, lean('<path d="M16 0c5.500 5.500 6 11 4 17h-8c-2-6-1.500-11.500 4-17z"/><path d="M16 6.500v6" stroke="#fff"/><rect x="13.200" y="19" width="5.600" height="9.500" rx="2.500"/><rect x="8.500" y="16" width="15" height="5" rx="2.500"/>')),
  bow: soft(T.orange, lean(`<path d="M9 1v30" stroke-width="1.800"/>` + rod(T.orange, 'M9 1c13 4 13 26 0 30', 5.800) + '<path d="M3 16h22" stroke-width="2.800"/><path d="M24 11.500 31 16l-7 4.500z"/><path d="M1 12.500 4.500 16 1 19.500" fill="none" stroke-width="2.600"/>', -45, 0, .84)),
  arrows: soft(T.orange, lean('<path d="M11.500 12V-1M16 12V-4M20.500 12V-1" stroke-width="2.600"/><path d="m8.700-1 2.800-5 2.800 5zM17.700-1l2.800-5 2.800 5zM13.200-4 16-9l2.800 5z" fill="#fff" stroke-width="1.800"/><path d="M8.500 9.500h15l-1.300 20a3 3 0 0 1-3 2.700h-6.400a3 3 0 0 1-3-2.700z"/><path d="M9.300 15.500h13.400" stroke="#fff" stroke-width="2.600"/>', 35, 2, .82)),
  spade: soft(T.amber, lean(SPADE + '<path d="M16 18.500v6M13 21.500h6" stroke="#fff" stroke-width="2.600"/>', 45, 1, .87)),
  pbuild: soft(T.green, PAPER + `<path d="M16 23.500v-4"/><path d="M16 11c3 0 4.500 2 4.500 4.300S19 19.500 16 19.500s-4.500-2-4.500-4.200S13 11 16 11z" ${W}/>`),
  pcons: soft(T.orange, PAPER + `<path d="M10.500 17 16 11.500l5.500 5.500v6.500h-11z" ${W}/>`),
  shovel: soft(T.stone, lean(SPADE, 45, 1, .87)),
  camera: soft(T.purple, `<path d="M4 13a3.500 3.500 0 0 1 3.500-3.500H10l1.500-3a2 2 0 0 1 1.800-1h5.400a2 2 0 0 1 1.800 1l1.500 3h2.500A3.500 3.500 0 0 1 28 13v10.500a3.500 3.500 0 0 1-3.500 3.500h-17A3.500 3.500 0 0 1 4 23.500z"/><circle cx="16" cy="17.500" r="5.300" fill="#fff"/><circle cx="16" cy="17.500" r="1.600" fill="${T.purple[1]}" stroke="none"/>`),
  map: soft(T.green, `<path d="M3.500 9.500a1.500 1.500 0 0 1 1-1.400L11 5.500l10 3.500 6-2.300a1.100 1.100 0 0 1 1.500 1v14.800a1.500 1.500 0 0 1-1 1.400L21 26.500 11 23l-6 2.300a1.100 1.100 0 0 1-1.500-1z"/><path d="M11 6v17M21 9v17" stroke="#fff"/><path d="m13.500 13.500 5 5M18.500 13.500l-5 5" stroke="${T.coral[1]}" stroke-width="2.600"/>`),
  fruit: soft(T.coral, `<path d="M16 10.500c-3-2.300-11-1.500-11 6.500 0 6.500 4 11.500 7.500 11.500 1.500 0 2.200-.7 3.500-.7s2 .7 3.500.7c3.500 0 7.500-5 7.500-11.500 0-8-8-8.800-11-6.500z"/><path d="M9.500 17c0-1.600.8-2.800 2.200-3.400" ${CUT}/><path d="M16 10c0-4 2.500-6.500 7.500-6.500 0 4-2.500 6.500-7.500 6.500z" fill="${T.green[0]}" stroke="${T.green[1]}"/>`),
  satchel: soft(T.amber, `<path d="M9 14c0-11 14-11 14 0" ${LINE}/><path d="M5 13h22v11.500a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M5 13h22v3c-4 5.500-18 5.500-22 0z"/><circle cx="16" cy="19.800" r="2" ${W}/>`),
  backpack: pack(T.brown, HANDLE, ''), bigpack: pack(T.purple, HANDLE, `<circle cx="16" cy="16.300" r="1.900" ${W}/>`), trailpack: pack(T.green, '', ROLL), giantpack: pack(T.coral, POUCHES, ROLL),
  titanpack: pack(T.blue, POUCHES, ROLL + `<circle cx="16" cy="16" r="2.400" fill="${T.amber[0]}" stroke="${T.amber[1]}" stroke-width="1.800"/>`),
  path: tile(T.brown, '<path d="M10.500 11v.1M19.500 10v.1M14.500 16.500v.1M22 18v.1M10 22v.1M18 23v.1" stroke="#fff" stroke-width="3"/>'),
  cobble: tile(T.stone, `<rect x="7.500" y="8" width="8" height="6.500" rx="2.500" ${W}/><rect x="18" y="8" width="6.500" height="6.500" rx="2.500" ${W}/><rect x="7.500" y="17.500" width="6" height="6.500" rx="2.500" ${W}/><rect x="16" y="17.500" width="8.500" height="6.500" rx="2.500" ${W}/>`),
  grass: tile(T.green, `<path d="m7.500 12.500 1.300 3.500 2.200-6 2.200 6 1.300-3.500M16.500 20l1.300 3.500 2.200-6 2.200 6 1.300-3.500" ${CUT}/>`),
  sand: tile(T.sand, `<path d="M9 12c2.500-2.500 4.500-2.500 7 0s4.500 2.500 7 0M9 20c2.500-2.500 4.500-2.500 7 0s4.500 2.500 7 0" ${LINE}/>`),
  water: tile(T.sky, `<path d="M8 12c2-2 3.300-2 5.300 0s3.400 2 5.400 0 3.300-2 5.300 0M8 20c2-2 3.300-2 5.300 0s3.400 2 5.400 0 3.300-2 5.300 0" ${CUT} stroke-width="2.600"/>`),
  tree: soft(T.green, `<rect x="13" y="19" width="6" height="10" rx="2" fill="${T.brown[0]}" stroke="${T.brown[1]}"/><path d="M16 3a7 7 0 0 1 6.800 5.300A6.500 6.500 0 0 1 21 21H11A6.500 6.500 0 0 1 9.200 8.300 7 7 0 0 1 16 3z"/>`),
  palm: soft(T.mint, rod(T.brown, 'M13.500 28c0-6 1-11 3-15', 5.800) + '<path d="M17 13C15 7 9 5 3.500 9.500 6 13 11 14.500 17 13z"/><path d="M17 13c0-6 5.500-9.500 11.500-6-1.500 5-6 7.500-11.500 6z"/><path d="M17 13c5-2 10 .5 11 6.500-5 .5-9.500-2-11-6.500z"/>'),
  fence: soft(T.brown, '<path d="M3 14.500h26M3 22h26" stroke-width="4"/>' + [4, 13, 22].map(x => `<path d="M${x} 9.500 ${x + 3} 5.500l3 4V26a1.500 1.500 0 0 1-1.500 1.500h-3A1.500 1.500 0 0 1 ${x} 26z"/>`).join('')),
  rock: soft(T.stone, '<path d="M4 24.500c-.5-5 2-9.500 6-12.500 3.500-3 9-4 12.500-.5 3.500 3 6 8 5.500 13 0 2-1.500 3-3.500 3h-17c-2 0-3.500-1-3.500-3z"/><path d="M8 15c3-4.500 9-7 14-3.500-1 2.500-3.500 1.500-5 3.500s-4 1-5 2-3 0-4-2z" fill="#7cc05a" stroke="#4f8f3e"/>'),
  lamp: soft(T.amber, '<path d="M16 17v9" stroke-width="4"/><rect x="10" y="24.500" width="12" height="4.500" rx="2"/><path d="M10.500 8.500h11l-1.700 9h-7.600z" fill="#fff"/><path d="M8.500 8.500 14.500 4a2.500 2.500 0 0 1 3 0l6 4.500z"/>'),
  townhall: soft(T.pink, `<rect x="4" y="15" width="24" height="13.500" rx="2"/><path d="M10.500 28.500V11L16 4.500l5.500 6.500v17.500z"/><circle cx="16" cy="13.500" r="2.300" ${W}/><path d="M13.800 28.500V23a2.200 2.200 0 0 1 4.400 0v5.500z" ${W}/><path d="M7.300 19.500v4M24.700 19.500v4" stroke="#fff" stroke-width="2.600"/>`),
  /* Thomas is a cat; a villager's house has a heart; a shop has its awning */
  npchome: soft(T.sky, `<path d="${HOUSE}"/><path d="M11 24v-8.500l3 2.500h4l3-2.500V20.500a5 5 0 0 1-10 0z" ${W}/><path d="M14 20.600v.1M18 20.600v.1" stroke-width="2"/>`),
  vilhome: soft(T.green, `<path d="${HOUSE}"/><path d="M16 24.500c-3.500-2.500-5-4-5-6a2.600 2.600 0 0 1 5-1 2.600 2.600 0 0 1 5 1c0 2-1.500 3.500-5 6z" ${W}/>`),
  vilshop: soft(T.orange, `<path d="M6 13h20v13a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 6 26z"/><rect x="9.500" y="19" width="6" height="5" rx="1.500" ${W}/><path d="M18.500 28v-6.500a2 2 0 0 1 4 0V28z" ${W}/><path d="M6 5h20l3 7.500a3.200 3.200 0 0 1-6.500 1 3.300 3.300 0 0 1-6.500 0 3.300 3.300 0 0 1-6.500 0 3.200 3.200 0 0 1-6.500-1z"/><path d="M12.500 5.500l-2.500 7M19.500 5.500l2.500 7" stroke="#fff"/>`),
};
