// The badges under your coins that say what's wrong with you and for how much longer, and the face you make on your health card.
import { test, expect } from '@playwright/test';
import { D, player, arrive, frames } from './fights';

test('Each effect has a badge that counts down, and shows on your face', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Woozy'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const badge = (k: string) => page.locator(`#fxRow .fxb[data-fx=${k}]`), pic = page.locator('#hud .pb.me .av img'), usual = await pic.getAttribute('src');
  await expect(page.locator('.fxb')).toHaveCount(0);
  // dizzy: the ring starts full, and drains
  await D(page, (D) => { D.ME.dizzy = 60; }); await expect(badge('dizzy')).toBeVisible(); await expect(badge('dizzy')).toHaveAttribute('aria-label', /^Dizzy, \d+ seconds left$/);
  await expect(pic).toHaveAttribute('data-face', 'dizzy'); expect(await pic.getAttribute('src')).not.toBe(usual);
  await D(page, (D) => { D.ME.dizzy = 30; }); await expect.poll(() => badge('dizzy').evaluate((b) => parseInt((b as HTMLElement).style.getPropertyValue('--p')))).toBeLessThan(52);
  // several at once line up, clear of the coins, of your card and of the countdown for an animal that has fainted
  await D(page, (D) => { const P = D.game.P; P.pet = { k: 'fox', c: 0, n: 'Biscuit', r: 2, j: 'dig' }; P.petHp = 0; P.petDown = 50; D.ME.feast = 45; D.ME.wrap = 40; }); await expect(page.locator('.fxb')).toHaveCount(3); await expect(page.locator('#petChip')).toBeVisible(); await expect(pic).toHaveAttribute('data-face', 'oops');
  await page.waitForTimeout(600); await page.screenshot({ path: 'test-results/status.png' });
  const boxes = await page.evaluate(() => [...document.querySelectorAll('#hud .pb.me,#hud .money,#fxRow,#petChip,#mercChip')].map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.top), Math.round(r.bottom)] as const; }).sort((a, b) => a[1] - b[1]));
  for (let i = 1; i < boxes.length; i++) expect(boxes[i][1], `${boxes[i][0]} is over ${boxes[i - 1][0]}`).toBeGreaterThanOrEqual(boxes[i - 1][2]);
  // and each goes away by itself, with your usual face back at the end
  await D(page, (D) => { D.ME.wrap = D.ME.feast = .3; D.ME.dizzy = 1; }); await frames(page, (D) => D.ME.dizzy <= 0 && D.ME.wrap <= 0 && D.ME.feast <= 0);
  await expect(page.locator('.fxb')).toHaveCount(0); await expect(pic).toHaveAttribute('src', usual!);
  expect(errors).toEqual([]); await ctx.close();
});
