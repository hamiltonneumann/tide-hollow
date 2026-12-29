import { describe, expect, it } from 'vitest';
import { burnDmg, clash, isRune, merge, RUNE_IDS, runeDmg, runeIn, runeOf, runeOut, runeWare, tidyRunes, versus, VERSUS, wareRune } from '../src/core/runes';
import { FINDS, pickFind } from '../src/core/finds';

describe('runes', () => {
  it('are treasures of their own, never picked with the others', () => {
    for (const r of RUNE_IDS) { expect(wareRune(runeWare(r))).toBe(r); expect(FINDS.find(f => 't:' + f.k === runeWare(r))!.w).toBe(0); }
    expect(wareRune('t:shell')).toBe(null); expect(isRune('water')).toBe(false); expect(typeof pickFind).toBe('function');
  });
  it('stay in the weapon for good', () => { const m = merge(null, 'sword', 'fire')!; expect(runeOf(m, 'sword')).toBe('fire'); expect(merge(m, 'sword', 'ice')).toBe(null); expect(runeOf(m, 'bow')).toBe(null); });
  it('go with the weapon and come back with it', () => {
    const out = runeOut({ sword: 'ice' }, 'sword', 0); expect(out).toEqual({ m: {}, r: 'ice' }); expect(runeOut({ sword: 'ice' }, 'sword', 1)).toEqual({ m: { sword: 'ice' }, r: null });
    expect(runeIn(out.m, 'sword', out.r, false)).toEqual({ sword: 'ice' }); expect(runeIn({ sword: 'ice' }, 'sword', null, true)).toEqual({ sword: 'ice' });
  });
  it('are never lost by carrying two of a kind', () => { expect(clash({ sword: 'ice' }, 'sword', 'fire', true)).toBe(true); expect(clash({ sword: 'ice' }, 'sword', null, true)).toBe(false); expect(clash({}, 'sword', 'fire', true)).toBe(false); });
  it('do more to some enemies and nothing to others', () => {
    expect(runeDmg('earth', 100, 1)).toBe(125); expect(runeDmg('earth', 100, 0)).toBe(100); expect(runeDmg('fire', 100, 1)).toBe(100); expect(burnDmg(100, 1)).toBe(16); expect(burnDmg(1, 1)).toBe(1); expect(burnDmg(100, 0)).toBe(0);
    expect(versus('fire', 'puddlet', 50)).toBe(0); expect(versus('fire', undefined, 50)).toBe(1); expect(versus('wind', undefined, 900)).toBe(.5);
    for (const v of Object.values(VERSUS)) expect(RUNE_IDS.some(r => (v![r] ?? 1) > 0)).toBe(true);
  });
  it('are read safely from a save', () => { expect(tidyRunes({ sword: 'fire', bow: 'lava' })).toEqual({ sword: 'fire' }); expect(tidyRunes('x')).toEqual({}); });
});
