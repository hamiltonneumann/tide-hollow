// The cave The Shifting Dungeon is under (hamilton 2027-01-02): a heap of rock with a dark mouth, two torches, and the chest for what you find
// down there. Built from the construction permit like any object; what it does is world/cave.ts.
import * as THREE from 'three';
import { addOutline, mesh, tm } from '../render/materials';
import { feltify } from '../render/felt';
import { haze } from '../area/ways';
import { chestMesh } from '../area/build';
import { propMesh } from '../area/props';
import { CAVE } from '../core/cave';

const ROCK = ['#94877f', '#857971', '#a1948b'], MOSS = '#6fae5a';

export function caveMesh(ghost = false): THREE.Group {
  const g = new THREE.Group(), { mouth: m, chest: c } = CAVE;
  const lump = (x: number, y: number, z: number, w: number, h: number, d: number, col: string, turn = 0) => { const o = mesh(new THREE.IcosahedronGeometry(1, 1), tm(col)); o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.y = turn; g.add(o); return o; };
  lump(m.x, .9, -.9, 2.3, 2.3, 1.7, ROCK[0], .4); lump(m.x - 1.5, .5, -.8, 1.2, 1.3, 1.3, ROCK[1], 1.1); lump(m.x + 1.6, .5, -1, 1.3, 1.5, 1.3, ROCK[2], 2.3); lump(m.x + .5, 2.5, -1.1, 1.1, .8, 1, ROCK[1], .8);
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; lump(m.x + Math.cos(a) * 1.45, .3 + Math.sin(a) * 2.05, .75, .62, .6, .6, ROCK[i % 2], i * 2); } // round the mouth
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ color: '#1f1830' })); dark.position.set(m.x, .75, .82); dark.scale.y = 1.05; dark.userData.noFelt = true; g.add(dark);
  for (const [x, y, z, s] of [[-1.1, 3.1, -.9, .6], [.1, 3.2, -1.1, .5], [-2.3, 1.7, -.7, .5], [1, 1.9, -.9, .5]]) lump(x, y, z, s * 1.3, s * .35, s, MOSS, x);
  lump(m.x + 1.9, .2, 1.3, .35, .3, .35, ROCK[2], 1); lump(m.x - 2, .2, 1.1, .4, .35, .4, ROCK[1], 2);
  if (!ghost) { feltify(g); addOutline(g); }
  const torches = [-1, 1].map(e => { const t = propMesh({ i: 'cavetorch', k: 'torch', x: 0, z: 0 } as any)!; t.position.set(m.x + e * 1.95, 0, 1.55); g.add(t); return t; }); g.userData.torches = torches;
  const box = chestMesh(); box.position.set(c.x, 0, c.z); g.add(box);
  if (!ghost) { const f = haze('#8f6bff', 1.9, 2.1); f.position.set(m.x, 0, 1.05); g.add(f); return g; }
  const thin = (q: THREE.Material) => { const t = q.clone(); t.transparent = true; t.opacity = .6; t.depthWrite = false; return t; };
  g.traverse(o => { const q = o as THREE.Mesh; if (!q.isMesh) return; if (q.userData.isOl) q.visible = false; else q.material = Array.isArray(q.material) ? q.material.map(thin) : thin(q.material); }); return g;
}
