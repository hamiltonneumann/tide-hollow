// The pieces of the speed work that can go wrong quietly: enemy positions on the wire, and joining a character's parts.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BIN, FOE_N, decodeBinary, encodeFoes, isDoc, readDoc } from '../src/net/protocol';
import { join } from '../src/entities/slim';

/** What the room server does to a binary frame: puts the sender's slot after the kind. */
const relay = (a: Int16Array, slot: number): ArrayBuffer => { const o = new Int16Array(a.length + 1); o[0] = a[0]; o[1] = slot; o.set(a.subarray(1), 2); return o.buffer as ArrayBuffer; };

describe('enemy positions', () => {
  it('come out as they went in', () => {
    const rows = [[0, -1234, 19200, 314, 60, 3], [99, 5, -7, -300, 5000, 5]], p = decodeBinary(relay(encodeFoes(rows), 2));
    expect(p && p.kind === 'foes' && [...p.rows]).toEqual(rows.flat());
    expect(encodeFoes(rows).length).toBe(1 + rows.length * FOE_N);
  });
  it('fit the server\'s limit with every enemy moving', () => { expect(encodeFoes(Array.from({ length: 100 }, (_, i) => [i, 1, 2, 3, 4, 0])).byteLength).toBeLessThanOrEqual(1202); });
  it('ignores a frame that is cut short', () => { expect(decodeBinary(new Int16Array([BIN.FOES, 0, 1, 2, 3]).buffer as ArrayBuffer)).toBeNull(); });
});

it('an area sent squashed opens again, whatever its length', async () => {
  for (const name of ['a', 'ab', 'abc', 'abcd']) {
    const z = new Uint8Array(await new Response(new Blob([JSON.stringify({ name })]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()), f = new Uint8Array(z.length + 2); f[0] = BIN.DOC; f.set(z, 2);
    expect(isDoc(f.buffer)).toBe(true); expect(await readDoc(f.buffer)).toEqual({ name });
  }
  expect(isDoc(new Int16Array([BIN.MOVE, 1]).buffer as ArrayBuffer)).toBe(false);
});

describe('joining parts', () => {
  const box = new THREE.BoxGeometry(1, 1, 1), M = (x: number, sx = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0, 0), new THREE.Quaternion(), new THREE.Vector3(sx, 1, 1));
  it('keeps every point, face and colour', () => {
    const g = join([{ g: box, M: M(0), c: new THREE.Color(1, 0, 0) }, { g: box, M: M(5), c: new THREE.Color(0, 0, 1) }]);
    expect(g.attributes.position.count).toBe(48); expect(g.index!.count).toBe(72);
    g.computeBoundingBox(); expect(g.boundingBox!.max.x).toBeCloseTo(5.5); expect(Array.from(g.attributes.color.array).slice(0, 3)).toEqual([1, 0, 0]); expect(Array.from(g.attributes.color.array).slice(-3)).toEqual([0, 0, 1]);
  });
  it('a mirrored part still faces outward, with or without an index', () => {
    for (const src of [box, box.toNonIndexed()]) {
      const g = join([{ g: src, M: M(0, -1), c: null }]), p = g.attributes.position, n = g.attributes.normal, ix = g.index!, V = (i: number) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i));
      for (let i = 0; i < ix.count; i += 3) { const a = V(i), f = V(i + 1).sub(a).cross(V(i + 2).sub(a)); expect(f.dot(new THREE.Vector3().fromBufferAttribute(n, ix.getX(i)))).toBeGreaterThan(0); }
    }
  });
});
