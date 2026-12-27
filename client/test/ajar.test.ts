// Doors that stand ajar: which way they swing, and what they leave behind.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
vi.mock('../src/render/scene', () => ({ scene: new THREE.Scene() }));
vi.mock('../src/area/build', () => ({ live: new Map() }));
vi.mock('../src/area/keyring', () => ({ isOpen: () => true }));
vi.mock('../src/area/indoors', () => ({ isShop: () => false }));
vi.mock('../src/camera/seethrough', () => ({ solidOf: (_g: unknown, o: THREE.Mesh) => o.material }));
vi.mock('../src/town/roles', () => ({ allHomes: () => [] }));
vi.mock('../src/world/houses', () => ({ vacantHome: () => false }));
const { buildAjar } = await import('../src/world/ajar');

const box = (g: THREE.Group, name: string, x: number, w: number, d = .1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), new THREE.MeshToonMaterial()); m.position.set(x, 1, 1); m.name = name; g.add(m); return m; };
/** The span from side to side of what a hinge carries, and how far in it reaches, with the door fully ajar. */
const swung = (h: { p: THREE.Group; to: number }) => { h.p.rotation.y = h.to; h.p.updateMatrixWorld(true); return new THREE.Box3().setFromObject(h.p); };

describe('a door ajar', () => {
  it('swings inward on its left side and leaves a gap on the right', () => {
    const g = new THREE.Group(); box(g, 'leaf', 0, 1); const b = swung(buildAjar(g)!.hinges[0]);
    expect(b.min.z).toBeLessThan(.6); expect(b.max.z).toBeCloseTo(1.05, 2); expect(b.max.x).toBeLessThan(.35);
  });
  it('parts in the middle when there are two, however thick they are', () => {
    const g = new THREE.Group(); box(g, 'leafL', -.4, .8, .34); box(g, 'leafR', .4, .8, .34); const [l, r] = buildAjar(g)!.hinges.map(swung);
    expect(l.max.x).toBeLessThan(-.05); expect(r.min.x).toBeGreaterThan(.05); expect(l.max.z).toBeCloseTo(1.17, 2); expect(r.max.z).toBeCloseTo(1.17, 2);
  });
  it('leaves a building with no door alone', () => { const g = new THREE.Group(); box(g, '', 0, 1); expect(buildAjar(g)).toBeNull(); });
});
