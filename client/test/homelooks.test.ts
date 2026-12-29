// The styles a house can have: every one fits its plot, has a door that opens, and stays cheap to draw, because a village has 30 of them.
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
const any: any = vi.hoisted(() => { const any: any = new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'length' ? 0 : k === 'then' ? undefined : any, set: () => true, apply: () => any, construct: () => any }); return any; });
(globalThis as any).document = any;
vi.mock('../src/render/felt', () => ({ feltify: () => {} }));
vi.mock('../src/render/grainmat', () => ({ grainCharMat: (m: unknown) => m }));
import { HOME_LOOKS, homeLook, isLook, likesLook } from '../src/core/homelooks';
const { styledHouse } = await import('../src/world/housestyles');

it('houses from before are cottages, and nothing else gets through', () => { expect(homeLook(undefined)).toBe('cottage'); expect(homeLook('__proto__')).toBe('cottage'); expect(isLook('toString')).toBe(false); expect(homeLook('tower')).toBe('tower'); });
it('villagers like different styles, and always the same one', () => {
  const n: Record<string, number> = {}; for (let i = 0; i < 800; i++) { const k = likesLook('v_' + (i * 7919).toString(36)); n[k] = (n[k] || 0) + 1; } for (const q of HOME_LOOKS) expect(n[q.k], q.k).toBeGreaterThan(50); expect(likesLook('v_abc')).toBe(likesLook('v_abc'));
});
for (const { k } of HOME_LOOKS) if (k !== 'cottage') it(`${k}: fits its plot, stands on the ground, and has a door to go in by`, () => {
  const g = styledHouse(k, '#ff7a6b', '#fff1d0'); g.updateMatrixWorld(true); const b = new THREE.Box3(), walls = g.children.filter(o => (o as THREE.Mesh).isMesh) as THREE.Mesh[];
  for (const m of walls) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld)); const p = m.geometry.attributes.position.array as ArrayLike<number>; expect(Array.from(p).every(Number.isFinite)).toBe(true); }
  expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(2.3); expect(b.max.y).toBeLessThan(5.5); expect(b.max.y).toBeGreaterThan(3.8); expect(b.min.y).toBeGreaterThan(-.15);
  const leaf = g.children.filter(o => o.name === 'leaf'); expect(leaf.length).toBe(2); expect(walls.length).toBeLessThan(11);
  // nothing in front of the door
  const ray = new THREE.Raycaster(); for (const y of [.6, 1.1, 1.9]) for (const x of [-.35, 0, .35]) { ray.set(new THREE.Vector3(x, y + leaf[0].position.y - 1.075, 6), new THREE.Vector3(0, 0, -1)); expect(ray.intersectObject(g, true)[0].object.name, `${x},${y}`).toBe('leaf'); }
  let n = 0; for (const m of walls) n += (m.geometry.index || m.geometry.attributes.position).count / 3; expect(n).toBeLessThan(9000);
});
