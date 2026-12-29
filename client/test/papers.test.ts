import { describe, expect, it } from 'vitest';
import { isPermit, tidyPapers } from '../src/core/papers';

describe('permits', () => {
  it('trades the old one-thing permits for the two new ones, one of each, and leaves everything else where it was', () => {
    expect(tidyPapers(['camera', 'shovel', null, 'path', 'o_bridge', 'house', 'townhall', 'dock', 'sword'])).toEqual(['camera', 'pbuild', null, null, 'pcons', null, 'townhall', 'dock', 'sword']);
    const now = ['pcons', 'pbuild', 'map', null]; expect(tidyPapers(now)).toEqual(now); expect(tidyPapers(['pbuild', 'fence'])).toEqual(['pbuild', null]);
  });
  it('knows a permit from anything else', () => { expect(['pbuild', 'pcons', 'shovel', null].map(isPermit)).toEqual([true, true, false, false]); });
});
