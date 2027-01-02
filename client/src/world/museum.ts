// The museum from outside (hamilton 2027-01-02): the mayor gets it from the construction permit's list, and it's kept with the island's
// homes as game.civic.npc.museum, like the bank. What's been given to it is game.civic.museum (core/museum.ts), so it's all still there
// if the building is moved. Its rooms are world/museumroom.ts.
import * as THREE from 'three';
import { addOutline, mesh, SPH, tm } from '../render/materials';
import { feltify } from '../render/felt';
import { detailed, nightMat, LAMPLIGHT } from '../render/night';

const STONE = '#f3e6d0', EDGE = '#dccbb0', BLUE = '#4f78c9', GLASS = '#8fd9ea', GOLD = '#ffc93c', WOOD = '#8b5a3c', SHELL = '#ff9fb2';

export function museumMesh(ghost?: boolean): THREE.Group {
  const g = new THREE.Group(), M = (c: string) => { const m = tm(c); if (!ghost) return m; const q = m.clone(); q.transparent = true; q.opacity = .55; q.depthWrite = false; return q; };
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, line = true) => { const o = mesh(geo, m, line); o.position.set(x, y, z); g.add(o); return o; }, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), cyl = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
  put(box(3.9, .24, 3.4), M(EDGE), 0, .12, .1); put(box(1.9, .12, .4), M(EDGE), 0, .06, 1.95);
  put(box(3.5, 2.5, 2.5), ghost ? M(STONE) : detailed(STONE, 'planks', 1.5, 2), 0, .24 + 1.25, -.2);
  // a flat roof with a ledge round it, and a glass dome on top
  const roof = put(box(3.9, .28, 3.3), M(BLUE), 0, 2.86, .05); roof.name = 'roof'; put(box(3.6, .14, 3), M(STONE), 0, 3.07, .05);
  put(cyl(1.12, 1.2, .3, 28), M(STONE), 0, 3.26, -.3); put(new THREE.SphereGeometry(1.05, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), ghost ? M(GLASS) : nightMat(GLASS, LAMPLIGHT), 0, 3.38, -.3);
  for (let i = 0; i < 4; i++) { const o = put(new THREE.TorusGeometry(1.06, .035, 6, 24, Math.PI), M('#ffffff'), 0, 3.38, -.3, false); o.rotation.y = i * Math.PI / 4; } put(SPH, M(GOLD), 0, 4.5, -.3).scale.setScalar(.12);
  // the gable over the porch, with a scallop shell on it
  const s = new THREE.Shape(); s.moveTo(-1.75, 0); s.lineTo(1.75, 0); s.lineTo(0, .95); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), M(STONE), 0, 3, 1.4);
  for (let i = -2; i <= 2; i++) { const o = put(SPH, M(i % 2 ? '#ffd0da' : SHELL), i * .1, 3.36 - Math.abs(i) * .025, 1.73, false); o.scale.set(.075, .2 - Math.abs(i) * .02, .05); o.rotation.z = -i * .32; } put(box(.2, .08, .06), M(SHELL), 0, 3.16, 1.73, false);
  for (const x of [-1.65, -.78, .78, 1.65]) { put(cyl(.13, .16, 2.3), M('#ffffff'), x, .24 + 1.2, 1.5); for (const y of [.32, 2.64]) put(box(.4, .16, .4), M(EDGE), x, y, 1.5); }
  for (const e of [-1, 1]) for (const o of [put(box(.52, 2, .08), M(WOOD), e * .26, 1.24, 1.08), put(box(.02, 2, .1), M('#5e3a24'), e * .01, 1.24, 1.1, false), put(new THREE.SphereGeometry(.06, 8, 6), M(GOLD), e * .14, 1.25, 1.15, false)]) o.name = e < 0 ? 'leafL' : 'leafR';
  for (const e of [-1, 1]) { const b = put(box(.5, 1.5, .05), M(e < 0 ? BLUE : SHELL), e * 1.2, 1.6, 1.08); b.castShadow = false; put(SPH, M('#ffffff'), e * 1.2, 1.75, 1.11, false).scale.set(.15, .09, .03); put(new THREE.ConeGeometry(.09, .14, 3), M('#ffffff'), e * 1.2 + .17, 1.75, 1.11, false).rotation.set(0, 0, Math.PI / 2); put(box(.5, .08, .07), M(GOLD), e * 1.2, .9, 1.08, false); }
  if (!ghost) { feltify(g); addOutline(g); } return g;
}
