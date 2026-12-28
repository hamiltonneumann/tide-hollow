// The wallpapers and floors for your house (the list is core/homewares.ts), painted once each when they're first put up.
import * as THREE from 'three';
import { mulberry } from '../core/util';

type X = CanvasRenderingContext2D;
interface Look { /** how often it repeats over the wall or floor */ rep: [number, number]; /** the wood panel below the wallpaper */ wain?: string; draw: (x: X, r: () => number) => void }
const N = 256, fill = (x: X, c: string) => { x.fillStyle = c; x.fillRect(0, 0, N, N); };
/** Boards lying side by side, with a joint in each and a little grain. */
const boards = (x: X, r: () => number, cols: string[], line: string, n = 8) => {
  const h = N / n; for (let i = 0; i < n; i++) {
    x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * h, N, h); x.fillStyle = line; x.fillRect(0, i * h, N, 2); x.fillRect(i % 2 ? 96 : 200, i * h, 2, h);
    for (let k = 0; k < 14; k++) { x.fillStyle = r() < .5 ? 'rgba(60,40,30,.09)' : 'rgba(255,245,225,.12)'; x.fillRect(r() * N, i * h + 3 + r() * (h - 6), 10 + r() * 40, 1.5); }
  }
};
/** Stones in rows, every other row shifted by half. */
const stones = (x: X, r: () => number, base: number, rows: number, cols: number, gap: string) => {
  fill(x, gap); const h = N / rows, w = N / cols; for (let i = 0; i < rows; i++) for (let j = -1; j < cols; j++) { const g = base + r() * 22 - 11; x.fillStyle = `rgb(${g + 6},${g + 1},${g - 5})`; const px = j * w + (i % 2 ? w / 2 : 0); for (const a of [px, px + N]) x.fillRect(a + 3, i * h + 3, w - 6, h - 6); }
};
const speck = (x: X, r: () => number) => { for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(90,70,60,${.03 + r() * .04})`; x.fillRect(r() * N, r() * N, 2, 2); } };
const WALL: Record<string, Look> = {
  cottage: { rep: [3, 1], wain: '#a8c6a0', draw: (x, r) => { fill(x, '#e6d2b0'); for (let k = 0; k < 26; k++) { const px = k % 5 * 52 + (Math.floor(k / 5) % 2 ? 26 : 0) + 6, py = Math.floor(k / 5) * 52 + 10; x.fillStyle = 'rgba(214,150,140,.45)'; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); x.fillStyle = 'rgba(150,190,140,.45)'; x.fillRect(px - 1, py + 5, 2, 8); } speck(x, r); } },
  stripes: { rep: [3, 1], wain: '#fff3df', draw: (x, r) => { fill(x, '#fbe3a4'); x.fillStyle = '#f7cf74'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 30, N); speck(x, r); } },
  sky: { rep: [3, 1], wain: '#f4f9fb', draw: (x, r) => { fill(x, '#a9d8ee'); x.fillStyle = 'rgba(255,255,255,.85)'; for (const [a, b, s] of [[60, 60, 1], [180, 110, .8], [90, 190, .7]]) for (const [i, j, q] of [[0, 0, 16], [16, 5, 12], [-16, 5, 12]]) { x.beginPath(); x.arc(a + i * s, b + j * s, q * s, 0, 7); x.fill(); } speck(x, r); } },
  stars: { rep: [3, 1], wain: '#5a5a94', draw: (x, r) => { fill(x, '#3b3f78'); for (let k = 0; k < 46; k++) { x.fillStyle = k % 5 ? 'rgba(255,250,225,.75)' : '#ffd76a'; x.beginPath(); x.arc(r() * N, r() * N, k % 5 ? 1.8 : 4, 0, 7); x.fill(); } } },
  shoji: { rep: [4, 1], wain: '#8b5a3c', draw: (x, r) => { fill(x, '#f8f0dd'); x.fillStyle = '#8b5a3c'; for (const a of [0, 128]) { x.fillRect(a, 0, 7, N); x.fillRect(0, a, N, 7); } speck(x, r); } },
  stone: { rep: [3, 1], wain: '#8d8a86', draw: (x, r) => stones(x, r, 170, 8, 4, '#8a857d') },
  planks: { rep: [3, 1], wain: '#8b5a3c', draw: (x, r) => { x.save(); x.translate(N, 0); x.rotate(Math.PI / 2); boards(x, r, ['#c98f5c', '#c08651', '#cf9865'], 'rgba(80,45,25,.4)', 6); x.restore(); } },
  waves: { rep: [3, 1], wain: '#e9f6f4', draw: (x, r) => { fill(x, '#7fc8cf'); x.lineWidth = 5; for (let i = 0; i < 6; i++) { x.strokeStyle = i % 2 ? '#e9f6f4' : '#4fa6b4'; x.beginPath(); for (let a = -4; a <= N + 4; a += 4) x.lineTo(a, i * 43 + 20 + Math.sin(a / N * Math.PI * 8) * 7); x.stroke(); } speck(x, r); } },
};
const FLOOR: Record<string, Look> = {
  oak: { rep: [2.5, 2.5], draw: (x, r) => boards(x, r, ['#b88552', '#b07e4c', '#bd8a57', '#b5814f'], 'rgba(90,55,30,.35)') },
  pale: { rep: [2.5, 2.5], draw: (x, r) => boards(x, r, ['#e3cfae', '#dcc6a3', '#e8d6b8'], 'rgba(130,100,70,.3)') },
  checks: { rep: [3, 3], draw: (x, r) => { fill(x, '#f3ead9'); x.fillStyle = '#7fb0a6'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); speck(x, r); } },
  carpet: { rep: [3, 3], draw: (x, r) => { fill(x, '#c98a94'); for (let k = 0; k < 2600; k++) { x.fillStyle = r() < .5 ? 'rgba(255,235,235,.16)' : 'rgba(110,50,65,.14)'; x.fillRect(r() * N, r() * N, 2, 5); } } },
  straw: { rep: [2, 2], draw: (x, r) => { fill(x, '#cfd096'); for (let i = 0; i < N; i += 4) { x.fillStyle = i % 8 ? 'rgba(255,255,220,.22)' : 'rgba(110,115,60,.18)'; x.fillRect(0, i, N, 2); } x.fillStyle = '#5b7a52'; x.fillRect(0, 0, 10, N); x.fillRect(0, 0, N, 5); speck(x, r); } },
  slabs: { rep: [2, 2], draw: (x, r) => stones(x, r, 158, 4, 3, '#7d7872') },
  deck: { rep: [2.5, 2.5], draw: (x, r) => { boards(x, r, ['#9a6a45', '#8f6140', '#a3724b'], '#4c3222', 5); x.fillStyle = '#4c3222'; for (let i = 0; i < 5; i++) for (const a of [10, 88, 106, 190, 210]) { x.beginPath(); x.arc(a, i * 51.2 + 26, 2.4, 0, 7); x.fill(); } } },
};
const seen = new Map<string, { t: THREE.CanvasTexture; url: string; wain?: string }>();
export function paper(what: 'wall' | 'floor', k: string): { t: THREE.CanvasTexture; url: string; wain?: string } {
  const all = what === 'wall' ? WALL : FLOOR, id = all[k] ? k : what === 'wall' ? 'cottage' : 'oak', key = what + id, had = seen.get(key); if (had) return had;
  const cv = document.createElement('canvas'); cv.width = cv.height = N; all[id].draw(cv.getContext('2d')!, mulberry(what === 'floor' ? 11 : 23));
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...all[id].rep); t.anisotropy = 8; const out = { t, url: cv.toDataURL('image/jpeg', .85), wain: all[id].wain }; seen.set(key, out); return out;
}
