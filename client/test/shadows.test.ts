// The square of ground the shadows cover follows you by ten whole squares of the shadow map at a time, so nothing standing still shimmers.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { aimSun } from '../src/render/stage';

const sunAt = () => { const s = new THREE.DirectionalLight(); s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); s.shadow.camera.updateProjectionMatrix(); return s; };
/** Where a spot on the ground lands on the shadow map, in squares of it. */
const spot = (s: THREE.DirectionalLight) => { s.updateMatrixWorld(); s.target.updateMatrixWorld(); s.shadow.updateMatrices(s); const v = new THREE.Vector3(3.3, .4, -2.1).applyMatrix4(s.shadow.matrix); return [v.x * 2048, v.y * 2048]; };
/** The soft edges look at a pattern of squares that repeats every ten, so it's by tens that they have to line up. */
const offGrid = (d: number) => Math.abs(d / 10 - Math.round(d / 10)) * 10;

describe('aimSun', () => {
  for (const dir of [[-14, 30, 10], [22, 16, 12], [0, 32, 12]]) it('keeps shadows on the same squares as you walk, sun at ' + dir, () => {
    const s = sunAt(); aimSun(s, 0, 0, 0, dir); const [u, v] = spot(s);
    for (let i = 1; i < 60; i++) {
      aimSun(s, i * .083, i % 7, i * -.051, dir); const [a, b] = spot(s);
      expect(offGrid(a - u)).toBeLessThan(.01); expect(offGrid(b - v)).toBeLessThan(.01);
      expect(s.target.position.distanceTo(new THREE.Vector3(i * .083, i % 7, i * -.051))).toBeLessThan(.2);
    }
  });
});
