// Small helpers shared across the game: DOM lookups, maths and seeded randomness.
// Moved out of main.ts unchanged (migration phase 2); checked with strict TypeScript.

export const $ = <T extends Element = HTMLElement>(s: string): T => document.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string): T[] => [...document.querySelectorAll<T>(s)];

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapes text for safe use inside innerHTML. */
export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, c => ESC[c]);
export const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** Seeded random number generator: the same seed always gives the same sequence (islands are built from their code's seed). */
export function mulberry(a: number): () => number {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of a string, as an unsigned 32-bit number. */
export function hash(s: unknown): number {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const pick = <T>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)];

export const CODECH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** A new island code such as ABCD-1234. */
export const newCode = (): string => {
  let s = '';
  for (let i = 0; i < 8; i++) { s += CODECH[Math.floor(Math.random() * CODECH.length)]; if (i === 3) s += '-'; }
  return s;
};
export const uid = (): string => 'p_' + Math.random().toString(36).slice(2, 10);

/** True when screen point (px,py) is on a figure whose feet and head project to (fx,fy) and (hx,hy); the box is padded so a thumb finds a small cat. */
export function onFigure(px: number, py: number, fx: number, fy: number, hx: number, hy: number, pad = 22): boolean {
  const h = Math.abs(fy - hy), half = Math.max(pad + 8, h * .45), cx = (fx + hx) / 2;
  return Math.abs(px - cx) <= half && py >= Math.min(fy, hy) - pad && py <= Math.max(fy, hy) + pad * .6;
}
/** The energy ring's colour (hamilton 2026-12-21): green when full, through yellow at half, to red when nearly empty. */
export function energyColor(p: number){const stops=[[.1,255,75,75],[.5,255,201,60],[.9,95,207,82]],q=Math.max(.1,Math.min(.9,p)),i=q<.5?0:1,[a,...A]=stops[i],[b,...B]=stops[i+1],k=(q-a)/(b-a);return`rgb(${A.map((v,j)=>Math.round(v+(B[j]-v)*k)).join(',')})`}
