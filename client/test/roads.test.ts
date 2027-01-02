import { describe, expect, it } from 'vitest';
import { cellAt, COST, follow, RN, roadCell, wayTo, type Roads } from '../src/core/roads';
import { atHome, HOME_FOR, outSince } from '../src/core/villagers';

const field = (): Roads => { const g = { cost: new Uint8Array(RN * RN), on: new Uint8Array(RN * RN), end: new Uint8Array(RN * RN) }; for (let x = -20; x < 20; x++) for (let z = -20; z < 20; z++) g.cost[roadCell(x, z)] = COST.land; return g; };
const walk = (g: Roads, a: [number, number], b: [number, number]) => follow(wayTo(g, roadCell(...b)), roadCell(...a)).map(cellAt);

describe('the way about the island', () => {
  it('goes round by the cobblestones when they lead there', () => {
    const g = field(), lay = (x: number, z: number) => { g.cost[roadCell(x, z)] = COST.cobble; }; for (let i = -10; i <= 10; i++) { lay(i, 4); } for (let z = 0; z <= 4; z++) { lay(-10, z); lay(10, z); }
    const w = walk(g, [-10, 0], [10, 0]); expect(w.filter(p => g.cost[roadCell(p.x, p.z)] === COST.cobble).length / w.length).toBeGreaterThan(.9); expect(w[w.length - 1]).toEqual({ x: 10.5, z: .5 });
    expect(walk(field(), [-10, 0], [10, 0]).length).toBe(21); // straight over the grass when there are none
  });
  it('crosses water by the bridge, on and off at its ends', () => {
    const g = field(); for (let x = -2; x <= 2; x++) for (let z = -20; z < 20; z++) g.cost[roadCell(x, z)] = 0; expect(walk(g, [-8, 0], [8, 0])).toEqual([]);
    for (let x = -3; x <= 3; x++) { g.cost[roadCell(x, 9)] = COST.bridge; g.on[roadCell(x, 9)] = 1; } for (const x of [-4, 4]) g.end[roadCell(x, 9)] = 1;
    const w = walk(g, [-8, 0], [8, 0]); expect(w.some(p => p.x === .5 && p.z === 9.5)).toBe(true); expect(w.some(p => p.x === 4.5 && p.z === 9.5)).toBe(true);
  });
});
describe('coming out of the door', () => {
  it('starts a walk when they last left home, or next will', () => {
    for (let s = 1e6; s < 1e6 + 2e5; s += 777) { const t = outSince('v_abc', s); if (atHome('v_abc', s)) expect(t).toBeGreaterThan(s); else { expect(t).toBeLessThanOrEqual(s); expect(atHome('v_abc', t + 1)).toBe(false); expect(outSince('v_abc', t + HOME_FOR - 1)).toBe(t); } }
  });
});
