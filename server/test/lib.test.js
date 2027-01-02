import { describe, it, expect, vi, afterEach } from 'vitest';
import { packGround, unpackGround, rotOf, clean, normCode, signToken, verifyToken, TOKEN_DAYS, appFromRow, lookRow, memberFromRow, isAdmin, isMaker, areaHead, buildFrom, freeBerth, takeBerth } from '../src/lib.js';
import { unpackGround as clientUnpack } from '../../client/src/world/ground';

const env = { SHEETS_SECRET: 'test-secret' };

describe('session tokens', () => {
  afterEach(() => vi.useRealTimers());

  it('signs a player id and reads it back', async () => {
    const tok = await signToken(env, 'p_abc123');
    expect(tok.split('.')).toHaveLength(3);
    expect(await verifyToken(env, tok)).toBe('p_abc123');
  });
  it('rejects a token whose player id was changed', async () => {
    const [, exp, sig] = (await signToken(env, 'p_abc123')).split('.');
    expect(await verifyToken(env, ['p_someone', exp, sig].join('.'))).toBe(null);
  });
  it('rejects a token whose expiry was pushed out', async () => {
    const [pid, exp, sig] = (await signToken(env, 'p_abc123')).split('.');
    expect(await verifyToken(env, [pid, String(+exp + 864e5), sig].join('.'))).toBe(null);
  });
  it('rejects a token signed with another secret', async () => {
    const tok = await signToken({ SHEETS_SECRET: 'other' }, 'p_abc123');
    expect(await verifyToken(env, tok)).toBe(null);
  });
  it('expires after its lifetime', async () => {
    const tok = await signToken(env, 'p_abc123');
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + (TOKEN_DAYS + 1) * 864e5);
    expect(await verifyToken(env, tok)).toBe(null);
  });
  it('rejects junk and ids in the wrong shape', async () => {
    for (const bad of [undefined, '', 'a.b', 'p_abc.1.2.3', 'x.' + (Date.now() + 1e6) + '.sig']) expect(await verifyToken(env, bad)).toBe(null);
    const tok = await signToken(env, 'not-a-player');
    expect(await verifyToken(env, tok)).toBe(null);
  });
});

describe('ground codec', () => {
  it('round-trips painted cells', () => {
    const g = { '0,0': 'path', '1,0': 'path', '-48,-48': 'sand', '47,47': 'water', '5,-3': 'cobble', '-7,12': 'grass' };
    expect(unpackGround(packGround(g))).toEqual(g);
  });
  it('drops cells off the grid and unknown kinds', () => {
    const packed = packGround({ '48,0': 'path', '0,-49': 'sand', '2,2': 'lava', '3,3': 'grass' });
    expect(unpackGround(packed)).toEqual({ '3,3': 'grass' });
  });
  it('packs an empty island small and reads it as empty', () => {
    expect(packGround({})).toBe('9216.');
    expect(unpackGround('9216.')).toEqual({});
    expect(unpackGround('')).toEqual({});
    expect(unpackGround(null)).toEqual({});
  });
  it('is read the same way by the game client', () => {
    const g = {};
    for (let i = 0; i < 300; i++) g[((i * 37) % 96 - 48) + ',' + ((i * 11) % 96 - 48)] = ['path', 'cobble', 'grass', 'sand', 'water'][i % 5];
    const packed = packGround(g);
    expect(clientUnpack(packed)).toEqual(unpackGround(packed));
    expect(unpackGround(packed)).toEqual(g);
  });
});

describe('input cleaning', () => {
  it('keeps names to letters, digits, underscores and spaces, at the given length', () => {
    expect(clean('  Hi <b>there</b>!  ', 20)).toBe('Hi bthereb');
    expect(clean('abcdefghij', 4)).toBe('abcd');
    expect(clean(null, 5)).toBe('');
  });
  it('normalises island codes', () => {
    expect(normCode('abcd1234')).toBe('ABCD-1234');
    expect(normCode(' ab-cd 12 34 ')).toBe('ABCD-1234');
    expect(normCode('')).toBe('-');
  });
  it('wraps rotations into one turn, to two decimals', () => {
    expect(rotOf(0)).toBe(0);
    expect(rotOf(7)).toBe(0.72);
    expect(rotOf(-1)).toBe(5.28);
    expect(rotOf('nope')).toBe(0);
    expect(rotOf(Infinity)).toBe(0);
  });
});

describe('sheet rows', () => {
  it('maps a look to its sheet row and back', () => {
    const app = { height: 1.1, head: 'round', skin: '#f6c9a0', hair: 'bob', hairC: '#2b1d16', gender: 'girl', topC: '#ff5d5d', botC: '#4d9bff', shoeC: '#6bd968', nose: 'button' };
    const row = lookRow({ id: 'p_abc123', app });
    expect(row.player_id).toBe('p_abc123');
    expect(appFromRow(row)).toMatchObject(app);
  });
  it('keeps the creator choices (race, ears, eyes, mouth, pattern, palette)', () => {
    const app = { race: 'rabbit', ears: 2, eyes: 7, mouth: 3, pattern: 5, pal: 1, skin: '#b48a64', height: .8, topC: '#ff6b5b', botC: '#3d5a80', shoeC: '#fbf6ec' };
    expect(appFromRow(lookRow({ id: 'p_1', app }))).toMatchObject(app);
    expect(appFromRow({ skin: '#fff', eyewear: 'not json' }).race).toBe(undefined);
  });
  it('has no look for an empty row', () => {
    expect(appFromRow(null)).toBe(null);
    expect(appFromRow({ hair: 'bob' })).toBe(null);
  });
  it('reads member rows: old resident role, unknown roles, house position and colours', () => {
    expect(memberFromRow({ username: 'Ann', role: 'resident' }).role).toBe('islander');
    expect(memberFromRow({ role: 'co_mayor' }).role).toBe('co_mayor');
    expect(memberFromRow({ role: 'banned' }).role).toBe('banned');
    expect(memberFromRow({ role: 'hacker' }).role).toBe('visitor');
    const m = memberFromRow({ username: 'Bo', role: 'islander', house_x: '3', house_z: '-4', house_rot: '1.5', house_ready: 'true', roof_color: '#f00', kicks: '2' });
    expect(m).toMatchObject({ name: 'Bo', kicks: 2, ready: true, house: { x: 3, z: -4, rot: 1.5 }, style: { roof: '#f00', wall: '', mail: '' } });
    expect(memberFromRow({ role: 'islander', house_x: '', house_z: '2' }).house).toBe(null);
  });
  it('lets the mayor and co-mayor run the island', () => {
    expect(isAdmin('mayor')).toBe(true);
    expect(isAdmin('co_mayor')).toBe(true);
    expect(isAdmin('islander')).toBe(false);
  });
});

describe('world maker', () => {
  it('lets in only the players named in MAKER_IDS', () => {
    expect(isMaker({ MAKER_IDS: 'p_one, p_two' }, 'p_two')).toBe(true);
    for (const [ids, pid] of [['p_one', 'p_on'], ['p_one', ''], ['', ''], [undefined, 'p_one'], ['', 'p_one']]) expect(isMaker({ MAKER_IDS: ids }, pid)).toBe(false);
  });
  it('lists an area by name, and trims what it shows', () => {
    const h = areaHead({ name: 'x'.repeat(200), blurb: 'y'.repeat(500), listed: true, objs: [1, 2] });
    expect(h.name.length).toBeLessThanOrEqual(28); expect(h.blurb.length).toBeLessThanOrEqual(90); expect(h.objs).toBeUndefined();
  });
});

describe('saved builds', () => {
  it('keeps a name and its pieces, and nothing else', () => { expect(buildFrom({ id: 'abc123', name: '  Tea\nhouse ', objs: [{ k: 'dojo', x: 0, z: 0 }, null, { x: 1 }], extra: 1 })).toEqual({ id: 'abc123', name: 'Tea house', objs: [{ k: 'dojo', x: 0, z: 0 }] }); });
  it('turns down an empty one', () => { expect(buildFrom({ id: 'abc123', name: 'x', objs: [] })).toBeNull(); expect(buildFrom({ id: 'abc123' })).toBeNull(); });
});

describe('the four codes', () => {
  const isle = (c, more) => ({ code: c, name: c, seed: 1, owner: 'p_' + c, ...more }), none = () => [null, null, null, null];
  it('only someone who may open an island gets it a code, and anyone can go to an open one', () => {
    const b = none(); expect(takeBerth(b, isle('A'), 5)).toEqual({ ok: false, why: 'not_live' });
    expect(takeBerth(b, isle('A', { open: true }), 5).ok).toBe(true); expect(takeBerth(b, isle('A', { area: 's1' }), 9).ok).toBe(true);
    expect(b.filter(Boolean)).toHaveLength(1); expect(b[0]).toMatchObject({ rooms: ['', 's1'], until: 9 });
  });
  it('a fifth island waits until one closes', () => {
    const b = none(); for (const c of 'ABCD') takeBerth(b, isle(c, { open: true }), 5);
    expect(takeBerth(b, isle('E', { open: true }), 5)).toEqual({ ok: false, why: 'harbor_full' }); expect(freeBerth(b, 'C')).toBe(2); expect(freeBerth(b, 'E')).toBe(-1);
    b[1] = null; expect(takeBerth(b, isle('E', { open: true }), 5).ok).toBe(true); expect(b[1].code).toBe('E');
  });
});
