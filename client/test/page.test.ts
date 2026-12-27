// The page itself: a style block that lost its "<" in a merge shows up as text, and everything in it goes unstyled.
import { expect, test } from 'vitest';
// @ts-ignore -- Vite reads the file as text; the project has no types for that
import page from '../index.html?raw';

test('every style block in the page opens and closes', () => {
  const tags = [...page.matchAll(/<+style\b[^>]*>|<\/style>/g)].map(m => m[0]);
  tags.forEach((t, i) => expect(t, `style tag ${i + 1}`).toMatch(i % 2 ? /^<\/style>$/ : /^<style\b/));
  expect(tags.length % 2).toBe(0);
});
