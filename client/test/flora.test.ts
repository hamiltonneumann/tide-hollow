import { describe, expect, it } from 'vitest';
import { BIRCH, PINE, SPECIES, treeKind, treeModel } from '../src/flora/trees';
import { fbm2, noise2 } from '../src/flora/random';

describe('trees', () => {
  it('builds every kind close up and lighter far away, at a size that suits the island', () => {
    SPECIES.forEach((_, k) => {
      const m = treeModel(k), n = (g: any) => g.index.count / 3;
      for (const g of [m.near.trunk, m.near.leaves, m.far.trunk, m.far.leaves])
        for (const a of ['position', 'normal', 'color']) expect([...(g.attributes[a].array as Float32Array)].every(Number.isFinite)).toBe(true);
      expect(n(m.far.leaves)).toBeLessThan(n(m.near.leaves) / 2);
      m.near.leaves.computeBoundingBox();
      const top = m.near.leaves.boundingBox!.max.y;
      expect(top).toBeGreaterThan(3); expect(top).toBeLessThan(k === PINE ? 8 : 6); // pines tower over the rest
      expect(n(m.near.leaves)).toBeLessThan(7000); expect(n(m.far.leaves)).toBeLessThan(1500); // ragged leaves add up on a phone
      if (k !== PINE) { expect(m.fruit.y).toBeGreaterThan(.5); expect(m.fruit.y).toBeLessThan(top); } // pines never bear fruit
    });
  });
  it('hangs fruit in among the leaves, close up and from far away', () => {
    SPECIES.forEach((_, k) => { if (k === PINE) return; const m = treeModel(k); for (const g of [m.near.leaves, m.far.leaves]) { const p = g.attributes.position; let d = 9; for (let i = 0; i < p.count; i++) d = Math.min(d, Math.hypot(p.getX(i) - m.fruit.x, p.getY(i) - m.fruit.y, p.getZ(i) - m.fruit.z)); expect(d, SPECIES[k].name).toBeLessThan(.25); } });
  });
  it('grows the same kinds on every screen, and all four on an island', () => {
    const kinds = new Set<number>();
    for (let x = -24; x < 24; x++) for (let z = -24; z < 24; z++) { const k = treeKind(x + .5, z + .5); expect(treeKind(x + .5, z + .5)).toBe(k); kinds.add(k); }
    expect([...kinds].sort()).toEqual([0, 1, 2, BIRCH]);
  });
});

describe('noise', () => {
  it('stays in range and is smooth', () => {
    for (let i = 0; i < 500; i++) {
      const x = i * .37 - 90, z = i * .53 - 130;
      expect(Math.abs(noise2(x, z, 5))).toBeLessThanOrEqual(1);
      expect(Math.abs(fbm2(x, z, 3, 5))).toBeLessThanOrEqual(1);
      expect(Math.abs(noise2(x, z, 5) - noise2(x + .001, z, 5))).toBeLessThan(.02);
    }
  });
});
