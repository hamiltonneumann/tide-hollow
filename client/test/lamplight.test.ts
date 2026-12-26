import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { field, N, paint, SIZE, type Glow } from '../src/core/lamplight';
import { glowsOf } from '../src/render/lamplight';

const lamp = (x: number, z: number, y = 3): Glow => ({ x, y, z, r: 7, i: 1, c: [1, .8, .5] });
const dot = (x: number, z: number) => Math.floor((z + SIZE / 2) / SIZE * N) * N + Math.floor((x + SIZE / 2) / SIZE * N);
describe('lamplight', () => {
  it('is bright under a lamp, fades with distance, and stops at its reach', () => {
    const f = field(); paint(f, [lamp(0, 0)], -SIZE / 2, -SIZE / 2); const at = (x: number) => f.colour[dot(x, 0) * 4];
    expect(at(0)).toBeGreaterThan(.8); expect(at(4)).toBeLessThan(at(1)); expect(at(4)).toBeGreaterThan(.1); expect(at(8)).toBe(0);
    const k = dot(4, 0) * 4; expect(f.from[k]).toBeLessThan(0); /* the light comes from the lamp, back along x */ expect(f.from[k + 2] / f.from[k + 3]).toBeCloseTo(3); // and from its height
  });
  it('adds up where lamps overlap without blinding, and leaves nothing behind when they move', () => {
    const f = field(); paint(f, Array.from({ length: 10 }, () => lamp(0, 0)), -SIZE / 2, -SIZE / 2); expect(f.colour[dot(0, 0) * 4]).toBeGreaterThan(1); expect(f.colour[dot(0, 0) * 4]).toBeLessThan(2);
    const changed = paint(f, [lamp(30, 0)], -SIZE / 2, -SIZE / 2); expect(changed).toContain(dot(0, 0)); expect(f.colour[dot(0, 0) * 4]).toBe(0); expect(f.from[dot(0, 0) * 4 + 3]).toBe(0);
  });
  it('comes from lamps and fires, and out in front of windows on either side of a house', () => {
    const g = new THREE.Group(), put = (geo: THREE.BufferGeometry, x: number, y: number, z: number, shine?: boolean | number) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffe08a' })); m.position.set(x, y, z); m.userData.shine = shine; g.add(m); };
    put(new THREE.BoxGeometry(.7, .7, .06), 0, 1.5, 1, true); put(new THREE.BoxGeometry(.7, .7, .06), 0, 1.5, -1, true); put(new THREE.BoxGeometry(.3, .3, .3), 5, 8, 0, true); put(new THREE.ConeGeometry(.2, .7), -5, .4, 0, 1.15); put(new THREE.BoxGeometry(2, 2, 2), 0, 1, 0);
    const out = glowsOf(g), by = (f: (q: Glow) => boolean) => out.find(f)!; expect(out.length).toBe(4);
    expect(by(q => q.z > .5).z).toBeCloseTo(1.7); expect(by(q => q.z < -.5).z).toBeCloseTo(-1.7); expect(by(q => q.x > 1).y).toBe(3.5); /* high up, it still reaches the ground */ expect(by(q => q.x < -1).r).toBeGreaterThan(8);
  });
});
