import { describe, expect, it } from 'vitest';
import { delveFloor, lordOf } from '../src/area/delve';
import { unpackHeights } from '../src/area/doc';
import { delveId, delveRun, isDelve, newDelve, readDelve } from '../src/core/delve';
import { isBeast } from '../src/core/beasts';

const N = 192, W = N + 1, H = N / 2;
/** Everywhere you can walk to from the start. shut: gates that are still closed. */
function walk(f: ReturnType<typeof delveFloor>, shut: string[]): (x: number, z: number) => boolean {
  const h = new Float32Array(W * W); unpackHeights(f.doc.h, h); const seen = new Uint8Array(W * W), bars = f.doc.objs.filter(o => shut.includes(o.i)).map(o => ({ x: o.x, z: o.z, along: Math.abs(Math.sin(o.r || 0)) > .5 }));
  const k0 = Math.round(f.doc.start.z + H) * W + Math.round(f.doc.start.x + H), q = [k0]; seen[k0] = 1;
  const barred = (k: number) => { const x = k % W - H, z = Math.floor(k / W) - H; return bars.some(b => b.along ? Math.abs(x - b.x) < 1 && Math.abs(z - b.z) < 4.5 : Math.abs(z - b.z) < 1 && Math.abs(x - b.x) < 4.5); };
  while (q.length) { const k = q.pop()!, i = k % W; for (const m of [i ? k - 1 : -1, i < N ? k + 1 : -1, k - W, k + W]) if (m >= 0 && m < W * W && !seen[m] && Math.abs(h[m] - h[k]) < 1.25 && !barred(m)) { seen[m] = 1; q.push(m); } }
  return (x, z) => !!seen[Math.round(z + H) * W + Math.round(x + H)];
}

describe('The Shifting Dungeon', () => {
  it('has ids that say which shuffle, how many players and how deep', () => {
    const id = newDelve(3); expect(isDelve(id)).toBe(true); expect(readDelve(id)).toMatchObject({ crew: 3, floor: 1 }); expect(id).toMatch(/^[a-z0-9]{6,20}$/);
    expect(delveRun(delveId('abc123', 2, 4))).toBe(delveRun(delveId('abc123', 2, 5))); expect(isDelve('delve')).toBe(false); expect(readDelve(delveId('abc123', 9, 200))).toMatchObject({ crew: 4, floor: 99 });
  });
  it('lays out the same floor for everyone, and another for another shuffle', () => {
    const a = delveFloor(delveId('abc123', 1, 1)).doc; expect(JSON.stringify(delveFloor(delveId('abc123', 1, 1)).doc)).toBe(JSON.stringify(a)); expect(delveFloor(delveId('abc124', 1, 1)).doc.h).not.toBe(a.h);
  });
  it('can be walked from the start to the vault, one gate at a time', () => {
    for (let n = 0; n < 12; n++) {
      const f = delveFloor(delveId('seed' + String(n).padStart(2, '0'), 1 + n % 4, 1 + n % 11)), { doc, rooms, seals } = f, main = rooms.filter(q => q.kind !== 'treasure' && q.kind !== 'rest');
      expect(seals.length).toBe(main.length - 2); expect(rooms.length - main.length).toBeGreaterThan(1);
      for (let s = 0; s <= seals.length; s++) { const go = walk(f, seals.slice(s).map(q => q.gate)); main.forEach((q, i) => expect(go(q.x, q.z), `${n}: room ${i} with ${s} gates open`).toBe(i <= s + 1)); }
      const go = walk(f, []); for (const q of [...doc.chests, ...doc.foes, ...doc.doors]) expect(go(q.x, q.z)).toBe(true);
      // every gate has somebody to beat, and nobody waits beside the start
      for (const s of seals) expect(doc.foes.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 16)).toBe(true); for (const q of doc.foes) expect(Math.hypot(q.x - doc.start.x, q.z - doc.start.z)).toBeGreaterThan(18);
      expect(new Set([...doc.objs, ...doc.foes, ...doc.chests, ...doc.doors].map(o => o.i)).size).toBe(doc.objs.length + doc.foes.length + doc.chests.length + doc.doors.length);
      const boss = doc.foes.filter(q => q.k === lordOf('seed' + String(n).padStart(2, '0'), 1 + n % 11)); expect(boss.length).toBe(1); expect(isBeast(boss[0].k)).toBe(true); const b = rooms.find(q => q.kind === 'boss')!; expect(doc.objs.every(o => Math.hypot(o.x - b.x, o.z - b.z) > 13)).toBe(true);
    }
  }, 60_000); // GitHub's machines are slow, and a failed test holds up the deploy
  it('gets harder deeper down and with more players', () => {
    const all = (crew: number, floor: number) => { let hp = 0; for (let n = 0; n < 5; n++) { const d = delveFloor(delveId('hard' + String(n).padStart(2, '0'), crew, floor)).doc; hp += d.foes.reduce((a, f) => a + f.hp * f.n, 0); } return hp; };
    expect(all(1, 3)).toBeGreaterThan(all(1, 1)); expect(all(4, 1)).toBeGreaterThan(all(1, 1) * 1.5); expect(lordOf('abc123', 5)).toBe('hollow'); expect(lordOf('abc123', 1)).not.toBe(lordOf('abc123', 2));
  }, 60_000);
});
