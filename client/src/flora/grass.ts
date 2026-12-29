// The lawn: single blades of grass, grown in 12 m squares around you, from Christian Reed's Forest walk
// (src/world/grass.js). Here the blades follow the island's painted ground: they stand on the lawn and on grass you paint,
// keep off sand, paths, ponds and buildings, and a square grows back differently as soon as something in it changes.
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { GN, GO } from '../world/ground';
import { G, G_GRASS, gIdx, landY } from '../world/terrain';
import { mulberry } from '../core/util';
import { fbm2, noise2, smoothstep } from './random';
import { blocked, lawnAt, lawnColour, pathAt, type Block } from './lawn';
import { FU, floraMat } from './shader';
import { AREA } from '../area/state';
import { hiddenByHill } from '../area/sight';

const CHUNK = 12;
/** Squares along a side of the place you're in. */
let N = GN / CHUNK;

function blade(segments: number) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < segments; i++) { const t = i / segments, w = .5 * (1 - Math.pow(t, 1.4)); pos.push(-w, t, 0, w, t, 0); nor.push(0, 1, 0, 0, 1, 0); }
  pos.push(0, 1, 0); nor.push(0, 1, 0);
  for (let i = 0; i < segments - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  idx.push(segments * 2 - 2, segments * 2 - 1, segments * 2);
  return { pos: new THREE.Float32BufferAttribute(pos, 3), nor: new THREE.Float32BufferAttribute(nor, 3), idx: new THREE.Uint16BufferAttribute(idx, 1) };
}

/** plain: nothing but lawn in and around it, so its blades needn't each ask about paths and ponds. */
interface Chunk { plain: boolean; mesh: THREE.Mesh; total: number; want: number; have: number; /** a hill is in the way; looked at again a few times a second */ hid: boolean; look: number }

export class Grass {
  group = new THREE.Group();
  private blade = blade(3);
  private mat = floraMat({ grass: true, wind: 1 });
  private chunks: (Chunk | null)[] = new Array(N * N).fill(null);
  /** What stands in each square. */
  private blocks: Block[][] = [];
  private col = new THREE.Color();
  /** Blades tried per square metre. */
  constructor(private density: number) {}

  /** The island changed: work out which squares look different now. They regrow a few at a time in update(). */
  refresh(blocks: Block[]): void {
    this.blocks = Array.from({ length: N * N }, () => []); const sq = (v: number) => Math.max(0, Math.min(N - 1, Math.floor((v + GO) / CHUNK)));
    for (const b of blocks) for (let j = sq(b.z - b.r); j <= sq(b.z + b.r); j++) for (let i = sq(b.x - b.r); i <= sq(b.x + b.r); i++) this.blocks[j * N + i].push(b);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let h = 7, grass = false, plain = true;
      const mix = (v: number) => { h = Math.imul(h ^ v, 16777619); };
      for (let b = -1; b <= CHUNK; b++) for (let a = -1; a <= CHUNK; a++) {
        const k = gIdx(i * CHUNK + a, j * CHUNK + b); if (k < 0) continue;
        if (G.gs[k] > .5) grass = true;
        if (G.gs[k] < 1 || G.pd[k] || G.t[k] !== G_GRASS) plain = false;
        mix(G.t[k] * 4096 + Math.round(G.gs[k] * 255) * 2 + (G.pd[k] ? 1 : 0));
        if (AREA.on) { mix(Math.round(G.y[k] * 40)); plain = false; } // hills: the blades follow the ground's height
      }
      for (const q of this.near(i, j)) { mix(Math.round(q.x * 50)); mix(Math.round(q.z * 50)); mix(Math.round(q.r * 50)); mix(Math.round((q.s || 0) * 50)); }
      const c = this.chunks[j * N + i];
      if (c) { c.want = grass ? h : 0; c.plain = plain; }
      else if (grass) {
        const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
        mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false;
        this.group.add(mesh);
        this.chunks[j * N + i] = { plain, mesh, total: 0, want: h, have: 0, hid: false, look: 0 };
      }
    }
  }

  private near(i: number, j: number): Block[] { return this.blocks[j * N + i] || []; }

  private grow(ci: number, cj: number, chunk: Chunk): void {
    const x0 = ci * CHUNK - GO, z0 = cj * CHUNK - GO, tries = Math.floor(CHUNK * CHUNK * this.density), rand = mulberry((ci * 73856093) ^ (cj * 19349663) ^ 0x5bd1e995);
    const offs = new Float32Array(tries * 4), params = new Float32Array(tries * 4), cols = new Uint8Array(tries * 3), list = this.near(ci, cj), c = this.col;
    let n = 0;
    for (let t = 0; t < tries && chunk.want; t++) {
      const x = x0 + rand() * CHUNK, z = z0 + rand() * CHUNK, r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand(), r6 = rand();
      const lawn = chunk.plain ? 1 : lawnAt(x, z);
      if (r1 >= lawn * .95 || blocked(list, x, z, .04)) continue;
      if (AREA.on && Math.hypot(landY(x + .3, z) - landY(x - .3, z), landY(x, z + .3) - landY(x, z - .3)) > .42) continue; // too steep: bare rock
      const clump = fbm2(x * .11, z * .11, 2, 201) * .5 + .5, tall = smoothstep(.45, .8, fbm2(x * .06, z * .06, 2, 203) * .5 + .5);
      let h = (.27 + .2 * clump + .3 * tall) * (.6 + r2 * .6);
      h *= (.5 + .5 * lawn) * (chunk.plain ? 1 : 1 - .6 * smoothstep(0, .06, pathAt(x, z))); // short where it meets the sand, trodden down beside a path
      if (PAINT) h *= .72;
      const i4 = n * 4;
      offs[i4] = x; offs[i4 + 1] = landY(x, z) - .02; offs[i4 + 2] = z; offs[i4 + 3] = r3 * Math.PI * 2;
      params[i4] = h; params[i4 + 1] = .055 + r4 * .035; params[i4 + 2] = .15 + r5 * .35;
      lawnColour(x, z, c);
      const v = PAINT ? .97 + r6 * .07 : .92 + r6 * .32, hue = noise2(x * .35, z * .35, 207) * .05; // a touch lighter than the ground, no two the same
      c.setRGB(Math.max(0, c.r * v * (PAINT ? 1 : 1.12) + hue * (PAINT ? .3 : 1)), c.g * v * (PAINT ? 1 : 1.18), Math.max(0, c.b * v * (PAINT ? 1 : .9) - hue * .5)).convertLinearToSRGB();
      cols[n * 3] = Math.min(255, c.r * 255); cols[n * 3 + 1] = Math.min(255, c.g * 255); cols[n * 3 + 2] = Math.min(255, c.b * 255);
      n++;
    }
    for (let k = 0; k < n; k++) params[k * 4 + 3] = k / Math.max(n - 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(this.blade.idx); g.setAttribute('position', this.blade.pos); g.setAttribute('normal', this.blade.nor);
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offs.slice(0, n * 4), 4));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(params.slice(0, n * 4), 4));
    g.setAttribute('color', new THREE.InstancedBufferAttribute(cols.slice(0, n * 3), 3, true));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + CHUNK / 2, .2, z0 + CHUNK / 2), CHUNK * .72 + 1);
    if (AREA.on) { let lo = 99, hi = -99; for (let k = 0; k < n; k++) { const y = offs[k * 4 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; } if (n) { g.boundingSphere.center.y = (lo + hi) / 2; g.boundingSphere.radius += (hi - lo) / 2; } }
    this.drop(chunk.mesh.geometry); chunk.mesh.geometry = g; chunk.total = n; chunk.have = chunk.want;
  }

  /** Frees a square's blades but not the one blade shape they all share. */
  private drop(g: THREE.BufferGeometry): void { g.deleteAttribute('position'); g.deleteAttribute('normal'); g.index = null; g.dispose(); }

  /** Each frame: regrow the nearest squares that changed (up to `max`), and draw fewer blades further away. */
  update(center: THREE.Vector3, max: number): void {
    const R = FU.uRadius.value, thin = FU.uThin.value, todo: [number, number, number, Chunk][] = [];
    this.chunks.forEach((c, k) => {
      if (!c) return;
      const i = k % N, j = Math.floor(k / N), x0 = i * CHUNK - GO, z0 = j * CHUNK - GO;
      const d = Math.hypot(Math.max(x0 - center.x, 0, center.x - x0 - CHUNK), Math.max(z0 - center.z, 0, center.z - z0 - CHUNK));
      if (c.want !== c.have && d < R + 6) todo.push([d, i, j, c]);
      if (AREA.on && c.total && d < R && --c.look <= 0) { c.look = 12 + (k & 7); const b = c.mesh.geometry.boundingSphere!; c.hid = d > 4 && hiddenByHill(b.center.x, b.center.y, b.center.z, Math.max(.5, b.radius - CHUNK * .72), CHUNK * .7); }
      c.mesh.visible = c.total > 0 && d < R && !(AREA.on && c.hid);
      if (c.mesh.visible) (c.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(c.total, Math.ceil(c.total * Math.min(1, (1 - smoothstep(R * .35, R, d) * .85) * thin + .02)));
    });
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, i, j, c] of todo.slice(0, max)) this.grow(i, j, c);
  }

  /** A new island: start from bare ground. */
  clear(): void { for (const c of this.chunks) if (c) { this.group.remove(c.mesh); this.drop(c.mesh.geometry); } N = GN / CHUNK; this.chunks = new Array(N * N).fill(null); }
}
