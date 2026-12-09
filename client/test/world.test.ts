import { describe, expect, it } from 'vitest';
import { GN, GO, unpackGround } from '../src/world/ground';
import { WX_SLOT, wxHash, wxKind, wxNow } from '../src/world/weather';

describe('ground codec', () => {
  it('reads run-length ground the way the server writes it', () => {
    // first row: 2 unpainted, 3 path, 1 sand; the rest unpainted
    const g = unpackGround('2.3p1s' + (GN * GN - 6) + '.');
    expect(g).toEqual({ [`${2 - GO},${-GO}`]: 'path', [`${3 - GO},${-GO}`]: 'path', [`${4 - GO},${-GO}`]: 'path', [`${5 - GO},${-GO}`]: 'sand' });
  });
  it('wraps onto the next row and ignores unknown letters', () => {
    const g = unpackGround((GN - 1) + '.2c1x');
    expect(g).toEqual({ [`${GN - 1 - GO},${-GO}`]: 'cobble', [`${-GO},${1 - GO}`]: 'cobble' });
  });
  it('treats empty input as an unpainted island', () => {
    expect(unpackGround('')).toEqual({});
    expect(unpackGround(undefined)).toEqual({});
  });
});

describe('weather', () => {
  // Fixed values computed with the pre-split code (v0.29.9): every player must keep getting the same sky.
  it('hashes the same as before the split', () => {
    expect(wxHash('ABCD-1234:100')).toBe(0.7153);
    expect(wxHash('demo:0')).toBe(0.6604);
  });
  it('picks the same weather per slot', () => {
    const kinds = Array.from({ length: 12 }, (_, i) => wxKind('ABCD-1234', 1000 + i, 14));
    expect(kinds).toEqual(KNOWN);
  });
  it('only fogs in the morning', () => {
    const fogSlot = Array.from({ length: 500 }, (_, i) => i).find(i => wxHash('ABCD-1234:' + i) >= .86)!;
    expect(wxKind('ABCD-1234', fogSlot, 7)).toBe('fog');
    expect(wxKind('ABCD-1234', fogSlot, 14)).toBe('cloudy');
  });
  it('shows a rainbow early in a clear slot after rain', () => {
    const slot = Array.from({ length: 2000 }, (_, i) => i + 1).find(i => {
      const prev = wxKind('ABCD-1234', i - 1, 14), now = wxKind('ABCD-1234', i, 14);
      return (prev === 'rain' || prev === 'storm') && (now === 'sunny' || now === 'cloudy');
    })!;
    expect(wxNow('ABCD-1234', slot * WX_SLOT + 1000, 14).bow).toBe(true);
    expect(wxNow('ABCD-1234', slot * WX_SLOT + WX_SLOT * .5, 14).bow).toBe(false);
    expect(wxNow('ABCD-1234', 0, 14, 'rainbow')).toEqual({ kind: 'sunny', bow: true });
  });
});

const KNOWN = ["sunny", "cloudy", "cloudy", "sunny", "sunny", "cloudy", "cloudy", "sunny", "cloudy", "rain", "cloudy", "sunny"];
