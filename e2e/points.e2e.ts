// Skill points on an iPhone: every tap on - and + counts the first time, and the buttons stay "Hold to spend" and "Back" (hamilton 2026-12-29).
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';

test('taking a skill point back works on the first tap, with points waiting to be spent', async ({ browser }) => {
  test.setTimeout(600_000);
  // an iPhone has touch and no vibration: its tick comes from pressing a hidden switch, which used to count as a tap outside the window
  const phone = { newContext: async (o: any) => { const c = await browser.newContext({ ...o, hasTouch: true }); await c.addInitScript(() => {
    delete (Navigator.prototype as any).vibrate;
    let down: Element | null = null; // and Safari gives no click when what you touched has gone from the page by the time you let go; Chrome clicks whatever is there now
    addEventListener('pointerdown', e => { down = e.target as Element; }, true);
    addEventListener('click', e => { if (e.isTrusted && down && !down.isConnected) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }); return c; } } as typeof browser;
  const { page, ctx, errors } = await player(phone, 'Pointy'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  expect(await page.evaluate(() => 'vibrate' in navigator)).toBe(false);
  const open = () => D(page, (D) => { D.game.P.level = 6; document.querySelector<HTMLElement>('#pTraits')!.click(); });
  const tap = async (sel: string) => { const b = (await page.locator(sel).boundingBox())!; await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400); }; // as far apart as a person's taps: Chrome makes no click of a touch that lands right after another
  const has = async (k: string, n: number, left: number) => {
    await expect(page.locator(`[data-card=${k}] .trPm u`)).toHaveText(String(n), { timeout: 5000 }); await expect(page.locator('.trLeft b')).toHaveText(String(left));
    await expect(page.locator('[data-tr=spend]')).toHaveClass('btn sun trHold'); await expect(page.locator('[data-tr=spend] .room>span').first()).toHaveText(/^Hold to spend/); await expect(page.locator('.trDo .btn').last()).toHaveText('Back');
  };
  await open(); const was = await D(page, () => Number(document.querySelector('[data-card=hp] .trPm u')!.textContent)), luck = await D(page, () => Number(document.querySelector('[data-card=luck] .trPm u')!.textContent));
  await has('hp', was, 5);
  await tap('[data-add=hp]'); await has('hp', was + 1, 4);
  await tap('[data-add=hp]'); await has('hp', was + 2, 3);
  await tap('[data-sub=hp]'); await has('hp', was + 1, 4);
  await tap('[data-add=luck]'); await has('luck', luck + 1, 3);
  await page.screenshot({ path: 'test-results/points.png' });
  await tap('[data-sub=hp]'); await has('hp', was, 4);
  await tap('[data-card=str] .trSel'); await expect(page.locator('.trCard.on')).toHaveAttribute('data-card', 'str');
  // Back leaves straight away, and nothing was spent
  // on a slow phone, getting the passport ready takes a second. The tap that asked for it must not count again on whatever is under the finger by then
  await D(page, () => { const b = document.querySelector('[data-tr=back]')!; b.addEventListener('click', () => { const t = performance.now(); while (performance.now() - t < 1000); }); (window as any).again = 0; document.addEventListener('click', (e) => { if (e.isTrusted && !e.defaultPrevented) (window as any).again++; }); });
  await tap('[data-tr=back]'); await expect(page.locator('#mTraits')).toBeHidden(); await expect(page.locator('#mPass')).toBeVisible(); expect(await D(page, () => (window as any).again)).toBe(0);
  await open(); await has('luck', luck, 5); expect(await D(page, (D) => D.game.P.tr)).toEqual({});
  // so does a tap outside the window
  await tap('[data-add=luck]'); await has('luck', luck + 1, 4); await page.touchscreen.tap(5, 300); await expect(page.locator('#mTraits')).toBeHidden();
  expect(errors).toEqual([]); await ctx.close();
});
