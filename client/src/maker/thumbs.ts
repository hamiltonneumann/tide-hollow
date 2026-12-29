// Little pictures of everything that can be placed, drawn one at a time when the page has a moment.
import * as THREE from 'three';
import { propMesh, catalogue } from '../area/props';
import { objMesh } from '../world/objects';
import { houseMesh } from '../world/houses';
import { homeLook } from '../core/homelooks';
import { treeModel, OAK, BEECH, PINE, BIRCH, CHERRY } from '../flora/trees';
import { OL, tm } from '../render/materials';
import { SPH } from '../render/materials';

const done = new Map<string, string>(), queue: { k: string; f: (u: string) => void }[] = [];
let r: THREE.WebGLRenderer | null = null, busy = false; const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 200);
const TREES: Record<string, number> = { oak: OAK, beech: BEECH, pine: PINE, birch: BIRCH, cherry: CHERRY };

function model(k: string): THREE.Object3D | null {
  if (k.startsWith('home:')) { const [, look, roof, wall] = k.split(':'); return houseMesh(roof, false, wall, homeLook(look)); }
  const p = catalogue()[k]; if (!p) return null;
  if (p.how === 'obj') return objMesh({ k: k.slice(2), c: p.c, x: 0, z: 0, rot: 0, y0: 0, y1: 0 }, false);
  if (k in TREES) { const m: any = treeModel(TREES[k]), g = new THREE.Group(); g.add(new THREE.Mesh(m.far.trunk, m.trunkMat), new THREE.Mesh(m.far.leaves, m.leafMats[0])); return g; }
  if (k === 'palm') { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 3.2, 8), tm('#b07a48')); t.position.y = 1.6; g.add(t); for (let i = 0; i < 7; i++) { const v = new THREE.Group(), l = new THREE.Mesh(new THREE.BoxGeometry(2, .06, .5), tm(i % 2 ? '#3fbf5a' : '#5cd66a')); v.position.y = 3.2; v.rotation.set(0, i / 7 * 6.28, -.45); l.position.x = 1; v.add(l); g.add(v); } return g; }
  if (k === 'bush') { const g = new THREE.Group(); for (const [x, y, z, s] of [[0, .5, 0, .6], [.5, .35, .1, .42], [-.45, .35, .15, .42], [.1, .35, .5, .4]]) { const m = new THREE.Mesh(SPH, tm('#6fae3f')); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); } return g; }
  return propMesh({ i: 'thumb' + k.slice(0, 6), k, x: 0, z: 0, t: 'Hi!' });
}
function draw(k: string): string {
  if (!r) { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(104, 104); r.setClearColor(0, 0); sc.add(new THREE.HemisphereLight('#ffffff', '#d8cdbd', .7)); const d = new THREE.DirectionalLight('#fffaf0', .5); d.position.set(2, 4, 3); sc.add(d); }
  const g = model(k); if (!g) return '';
  sc.add(g); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), R = k.startsWith('home:') ? 3 : Math.max(.3, b.getSize(new THREE.Vector3()).length() / 2); /* houses all at one size, to compare */ if (k.startsWith('home:')) c.set(0, 2.2, 0);
  cam.position.set(c.x + R * 1.7, c.y + R * 1.5, c.z + R * 2.9); cam.lookAt(c); const w = OL.w.value, a = OL.asp.value; OL.w.value = .035; OL.asp.value = 1; r.render(sc, cam); OL.w.value = w; OL.asp.value = a; sc.remove(g);
  return r.domElement.toDataURL();
}
function next(): void { const q = queue.shift(); if (!q) { busy = false; return; } let u = done.get(q.k); if (u === undefined) { try { u = draw(q.k); } catch (e) { console.warn('thumb', q.k, e); u = ''; } done.set(q.k, u); } if (u) q.f(u); setTimeout(next, 8); }
export function portraitOf(k: string, f: (u: string) => void): void { const u = done.get(k); if (u !== undefined) { if (u) f(u); return; } queue.push({ k, f }); if (!busy) { busy = true; setTimeout(next, 8); } }
/** The pictures nobody is waiting for any more (another page of the list was opened). */
export const dropWaiting = (): void => { queue.length = 0; };
