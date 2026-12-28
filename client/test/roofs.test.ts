// Buildings made from separate pieces: the roof has to rest on the walls, with no sky showing in between.
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
vi.mock('../src/render/materials', () => ({ tm: () => new THREE.MeshToonMaterial(), mesh: (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m), addOutline: () => {} }));
vi.mock('../src/render/furniture', () => ({ FB: () => {}, FC: () => {}, FURN: {}, fCanvas: () => {}, fPut: () => {} }));
vi.mock('../src/render/felt', () => ({ feltify: () => {} }));
vi.mock('../src/render/night', () => ({ detailed: () => new THREE.MeshToonMaterial(), nightMat: () => new THREE.MeshToonMaterial(), LAMPLIGHT: '#fff' }));
vi.mock('../src/world/terrain', () => ({ ROOM: { x: 0, z: 0 } }));
const { bankMesh } = await import('../src/world/bank');

it('the bank\'s walls reach its roof', () => {
  const g = bankMesh(); g.updateMatrixWorld(true);
  const roof = new THREE.Box3().setFromObject(g.getObjectByName('roof')!);
  for (const [x, z] of [[-1.6, -1.3], [1.6, -1.3], [-1.6, .8], [1.6, .8]]) { // just inside each corner of the walls
    const wall = g.children.find(o => { const b = new THREE.Box3().setFromObject(o); return b.max.y >= roof.min.y - .001 && b.min.y < 1 && b.containsPoint(new THREE.Vector3(x, 1.5, z)); });
    expect(wall, `${x}, ${z}`).toBeDefined();
  }
});
