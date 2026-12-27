// Porches: you stand on top of the boards, not sunk into them.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { deckY } from '../src/area/state';
import { pirateProps } from '../src/area/pirateprops';
import { mesh, tm } from '../src/render/materials';

/** Just enough of props.ts's helpers to build a hut without a browser. */
const part = (q: THREE.Group, geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = mesh(geo, tm('#ffffff')); m.position.set(x, y, z); q.add(m); return m; };
const kit: any = {
  shade: (c: string) => c, cone: (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, n), lump: () => {}, row: () => [], sway: () => {},
  sphere: (q: THREE.Group, _c: string, x: number, y: number, z: number, s: number) => part(q, new THREE.SphereGeometry(s), x, y, z), lit: (q: THREE.Group, g: THREE.BufferGeometry, _c: string, x: number, y: number, z: number) => part(q, g, x, y, z),
};
const props = pirateProps(kit);
const floor = (k: string, x: number, z: number) => deckY(x, z, [props[k].deck!].flat().map(d => ({ x: d.x || 0, z: d.z || 0, c: Math.cos(d.r || 0), s: Math.sin(d.r || 0), hu: d.hu, hv: d.hv, y0: d.y0, y1: d.y1 })));

describe('porches', () => {
  it.each([['dockhut', -.55, 1.3], ['dockhut', .35, 1.7], ['dockhut', 1.75, 0], ['dockhut', -1.75, -1.6], ['beachhut', 0, 1.7]] as [string, number, number][])('%s holds you up at %f, %f where its boards are', (k, x, z) => {
    const g = props[k].make!(props[k].c!, () => .5, { i: 'x', k, x: 0, z: 0 }); g.updateMatrixWorld(true);
    const boards = new THREE.Raycaster(new THREE.Vector3(x, .7, z), new THREE.Vector3(0, -1, 0)).intersectObject(g, true)[0].point.y;
    expect(boards).toBeGreaterThan(.2); expect(floor(k, x, z)).toBeCloseTo(boards, 1);
  });
});
