import { describe, it, expect } from 'vitest';
import { clamp, lerp, esc, cap, mulberry, hash, pick, newCode, uid, CODECH, onFigure } from '../src/core/util';
import { fixApp, wearOf, randomApp, WEAR_DEF, HAIRS, SKIN, HAIRC, outfitPalOf } from '../src/entities/appearance';
import { RACES, EYES, OUTFIT_START, HEIGHT, colsOf } from '../src/entities/species';

describe('number helpers', () => {
  it('clamps into a range and interpolates', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });
});

describe('text helpers', () => {
  it('escapes HTML so player text cannot inject markup', () => {
    expect(esc('<img src=x onerror="a()">')).toBe('&lt;img src=x onerror=&quot;a()&quot;&gt;');
    expect(esc("Tom & Jerry's")).toBe('Tom &amp; Jerry&#39;s');
    expect(esc(42)).toBe('42');
  });
  it('capitalises the first letter', () => {
    expect(cap('sand')).toBe('Sand');
  });
});

describe('seeded randomness', () => {
  it('gives the same sequence for the same seed, so every player builds the same island', () => {
    const a = mulberry(1234), b = mulberry(1234), c = mulberry(1235);
    const sa = [a(), a(), a()], sb = [b(), b(), b()];
    expect(sa).toEqual(sb);
    expect(c()).not.toBe(sa[0]);
    for (const v of sa) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('hashes strings to stable unsigned 32-bit numbers', () => {
    expect(hash('ABCD-1234')).toBe(hash('ABCD-1234'));
    expect(hash('ABCD-1234')).not.toBe(hash('ABCD-1235'));
    const h = hash('Tidehollow');
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(2 ** 32);
  });
  it('picks from a list with the given generator', () => {
    expect(pick(() => 0, ['a', 'b', 'c'])).toBe('a');
    expect(pick(() => 0.999, ['a', 'b', 'c'])).toBe('c');
  });
});

describe('ids and island codes', () => {
  it('makes codes like ABCD-1234 from unambiguous letters and digits', () => {
    for (let i = 0; i < 50; i++) {
      const c = newCode();
      expect(c).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      for (const ch of c.replace('-', '')) expect(CODECH).toContain(ch);
    }
  });
  it('makes player ids the server accepts', () => {
    // the server only signs ids matching /^p_[A-Za-z0-9]{4,20}$/ (server/src/lib.js verifyToken)
    for (let i = 0; i < 50; i++) expect(uid()).toMatch(/^p_[A-Za-z0-9]{4,20}$/);
  });
});

describe('appearance', () => {
  it('fixes old or broken looks: unknown hair, renamed hair, looks from before the creator', () => {
    expect(fixApp({ hair: 'tuft' }).hair).toBe('crop');
    expect(fixApp({ hair: 'not-a-style' }).hair).toBe('crop');
    /* an old look becomes a human, keeping hair and skin; a girl gets the lashes eyes; everyone is the smallest height */
    const old = fixApp({ hair: HAIRS[1], gender: 'girl', skin: SKIN[3], height: 1.2 });
    expect(old).toMatchObject({ race: 'human', hair: HAIRS[1], skin: SKIN[3], eyes: EYES.indexOf('Lashes'), height: HEIGHT });
    expect(old.gender).toBe(undefined);
    expect(fixApp({ hair: HAIRS[1] }).eyes).toBe(0);
  });
  it('keeps choices in range and colours an animal from its palette', () => {
    const a = fixApp({ race: 'cat', ears: 9, eyes: -1, mouth: 'smile', pattern: 2.2, pal: 4 });
    expect(a).toMatchObject({ race: 'cat', ears: 0, eyes: 0, mouth: 0, pattern: 2, pal: 4 });
    expect(a.skin).toBe(colsOf(a)[0]);
    expect(fixApp({ race: 'dragon' }).race).toBe('human');
  });
  it('gives every animal 5 or 6 ears, 6 mouths, patterns and palettes, and humans none of the animal ones', () => {
    expect(RACES.map(r => r.k)).toEqual(['human', 'chicken', 'cat', 'dog', 'rabbit', 'horse', 'sheep', 'mouse', 'frog', 'bear']);
    for (const r of RACES.slice(1)) { expect(r.ears.length).toBeGreaterThanOrEqual(5);expect(r.ears.length).toBeLessThanOrEqual(6);/* hamilton cut the dog's little round and the mouse's tall oval */ expect(r.mouths).toHaveLength(6); expect(r.patterns).toHaveLength(6); expect(r.pals).toHaveLength(6); }
    expect(RACES[0].patterns).toHaveLength(0);
    expect(EYES).toHaveLength(10);
  });
  it('leaves legacy looks and nothing alone', () => {
    const legacy = { legacy: true, hair: 'tuft' };
    expect(fixApp(legacy)).toEqual({ legacy: true, hair: 'tuft' });
    expect(fixApp(null)).toBe(null);
  });
  it('falls back to the default item for a slot that is empty or unknown', () => {
    expect(wearOf({ shirt: 'buttonup' }, 'shirt')).toBe('buttonup');
    expect(wearOf({ shirt: 'cape' }, 'shirt')).toBe(WEAR_DEF.shirt);
    expect(wearOf(null, 'hat')).toBe(WEAR_DEF.hat);
  });
  it('makes a random look from the allowed options, the same for the same seed', () => {
    const a = randomApp(mulberry(7)), b = randomApp(mulberry(7));
    expect(a).toEqual(b);
    expect(a.height).toBe(HEIGHT);
    expect(RACES.map(r => r.k)).toContain(a.race);
    expect(HAIRS).toContain(a.hair);
    expect(HAIRC).toContain(a.hairC);
    expect(outfitPalOf(a)).toBeGreaterThanOrEqual(0);
    expect(outfitPalOf(a)).toBeLessThan(OUTFIT_START);
    expect(randomApp(mulberry(3), 'human').race).toBe('human');
    expect(SKIN).toContain(randomApp(mulberry(3), 'human').skin);
    expect(fixApp({ ...a })).toEqual(a);
  });
});

describe('tapping an islander', () => {
  // feet at (200,300), head at (200,240) on screen
  it('hits the figure and a thumb-sized margin round it', () => {
    expect(onFigure(200, 270, 200, 300, 200, 240)).toBe(true);
    expect(onFigure(225, 225, 200, 300, 200, 240)).toBe(true);
    expect(onFigure(200, 310, 200, 300, 200, 240)).toBe(true);
  });
  it('misses taps well away from it', () => {
    expect(onFigure(260, 270, 200, 300, 200, 240)).toBe(false);
    expect(onFigure(200, 200, 200, 300, 200, 240)).toBe(false);
    expect(onFigure(200, 330, 200, 300, 200, 240)).toBe(false);
  });
});
