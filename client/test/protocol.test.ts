import { describe, expect, it } from 'vitest';
import { closeReasonText, decodeBinary, encodeFx, encodeMove, parseMessage } from '../src/net/protocol';

// The server relays a binary frame by inserting the sender's slot after the kind (server/src/index.js).
const relay = (a: Int16Array, slot: number): ArrayBuffer => {
  const out = new Int16Array(a.length + 1); out[0] = a[0]; out[1] = slot; out.set(a.subarray(1), 2); return out.buffer;
};

describe('binary frames', () => {
  it('encodes movement in 12 bytes and decodes it after the server relays it', () => {
    const f = encodeMove(12.345, -3.2, 1.57, 0.5, -4);
    expect(f.byteLength).toBe(12);
    expect(decodeBinary(relay(f, 2))).toEqual({ kind: 'move', slot: 2, x: 12.35, z: -3.2, yaw: 1.57, vx: 0.5, vz: -4 });
  });
  it('clamps positions to the Int16 range', () => {
    expect(decodeBinary(relay(encodeMove(1000, -1000, 0, 0, 0), 0))).toMatchObject({ x: 327.67, z: -327.67 });
  });
  it('encodes effects in 6 bytes', () => {
    const f = encodeFx(10, 3);
    expect(f.byteLength).toBe(6);
    expect(decodeBinary(relay(f, 1))).toEqual({ kind: 'fx', slot: 1, k: 10, arg: 3 });
  });
  it('ignores unknown or malformed frames', () => {
    expect(decodeBinary(new Int16Array([9, 0, 0]).buffer)).toBeNull();
    expect(decodeBinary(new Int16Array([1, 0, 0]).buffer)).toBeNull();
  });
});

describe('JSON messages', () => {
  it('parses messages with a type and rejects anything else', () => {
    expect(parseMessage('{"t":"join","player":{"id":"p1"}}')).toEqual({ t: 'join', player: { id: 'p1' } });
    expect(parseMessage('not json')).toBeNull();
    expect(parseMessage('null')).toBeNull();
    expect(parseMessage('{"x":1}')).toBeNull();
  });
  it('explains why the room closed', () => {
    expect(closeReasonText('full')).toBe('That island is full (4 of 4)');
    expect(closeReasonText('something new')).toBe('Lost connection to the island');
  });
});
