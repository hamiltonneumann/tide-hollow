// What counts as standing in the way: the solid parts of a shape, not the gaps in it.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { body, gridOf, meets } from '../src/camera/sightgrid';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A gateway: two posts and a beam across the top. */
function gateway(): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const [w, h, d, x, y] of [[.8, 3, .8, -1.65, 1.5], [.8, 3, .8, 1.65, 1.5], [4.5, .5, 1, 0, 3.2]]) { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(); b.translate(x, y, 0); pos.push(...(b.attributes.position.array as unknown as number[])); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

describe('sight', () => {
  const wall = gridOf(new THREE.BoxGeometry(4, 2, .4)), gate = gridOf(gateway());
  it('a wall hides what is behind it, and nothing beside, above or in front of it', () => {
    expect(meets(wall, v(0, 0, 8), v(0, 0, -2))).toBe(true); expect(meets(wall, v(3, 0, 8), v(3, 0, -2))).toBe(false);
    expect(meets(wall, v(0, 6, 8), v(0, 1.5, -.5))).toBe(false); expect(meets(wall, v(0, 0, 8), v(0, 0, 2))).toBe(false);
  });
  it('a gateway is open in the middle and solid at its posts and beam', () => {
    expect(meets(gate, v(0, 2, 8), v(0, 1, -2))).toBe(false);
    expect(meets(gate, v(1.65, 2, 8), v(1.65, 1, -2))).toBe(true); expect(meets(gate, v(0, 5, 6), v(0, 1.4, -6))).toBe(true);
  });
  it('a flat sheet still counts', () => { expect(meets(gridOf(new THREE.PlaneGeometry(2, 2)), v(0, 0, 3), v(.2, .1, -3))).toBe(true); });
  it('a house you stand right in front of covers nothing of you, and covers all of you from behind it', () => {
    const house = gridOf(new THREE.BoxGeometry(4, 6, 4)), covered = (camZ: number, z: number) => body(v(0, 7, z + camZ), v(0, 0, z), [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)]).filter(p => meets(house, v(0, 7, z + camZ), p)).length;
    expect(covered(9, 2.1)).toBe(0); expect(covered(9, -2.5)).toBe(4);
  });
});
