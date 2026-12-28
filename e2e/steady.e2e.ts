// Nothing in a menu moves or changes size when you pick something, add a point or press a button (hamilton 2026-12-28), on three sizes of phone.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
import { still } from './still';

const SIZES = [[844, 390], [667, 375], [568, 320]];

test('menus hold still: traits, rewards, the town hall desk and the passport', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, ctx, errors } = await player(browser, 'Steady'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const click = (sel: string) => page.locator(sel).evaluate((e: HTMLElement) => e.click()), hide = () => page.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.classList.add('hide')));
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(300);
    // the level window: early on, and with perks and lots of points
    for (const [level, tr] of [[3, {}], [12, { dex: 2 }], [70, { hp: 4, str: 5, dex: 9, acc: 14, luck: 12 }]] as const) {
      await hide(); await D(page, (D, [level, tr]) => { const P = D.game.P; P.level = level; P.xp = 5; P.tr = { ...tr }; document.querySelector<HTMLElement>('#pTraits')!.click(); }, [level, tr]); await expect(page.locator('#pTr')).toBeVisible();
      const same = await still(page, '#pTr,#pTr .trHead>*,.trCard,.trIc,.trBar,.trPm button,.trHave,.trNext,.trDo .btn');
      for (const k of ['str', 'dex', 'acc', 'luck', 'hp']) await same('picking ' + k, `[data-card=${k}] .trSel`);
      await same('adding a point', '[data-add=dex]'); await same('adding another', '[data-add=luck]'); await same('taking it back', '[data-sub=luck]');
      if (level > 50) await same('adding ten more', ...Array(10).fill('[data-add=acc]'));
      await same('being asked', '[data-tr=back]'); await expect(page.locator('[data-tr=discard]')).toBeVisible();
      expect(await page.locator('#pTr').evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1); if (level === 12) await page.screenshot({ path: `test-results/steady-traits-${width}.png` });
      await click('[data-tr=discard]');
    }
    // level rewards
    await hide(); await D(page, (D) => { D.game.P.level = D.game.P.best = 31; document.querySelector<HTMLElement>('#pTraits')!.click(); }); await click('[data-tr=rewards]');
    { const same = await still(page, '#rwCard .rwOne,#rwCard .rwOne>span,[data-rwback]'); for (const k of ['emotes', 'cape', 'plate', 'statue']) await same('picking ' + k, `[data-rw=${k}]`); }
    // the town hall desk: every permit and every building, locked or not
    for (const [open, pg] of [['twPermits', 'twPerm'], ['twNew', 'twCons']]) {
      await hide(); await D(page, (D, open) => { D.game.P.level = 3; document.getElementById(open)!.click(); document.getElementById('mTown')!.classList.remove('hide'); }, open);
      const same = await still(page, `#mTown .card,#twTitle,#twSay,#${pg},#${pg} .dgrid,#${pg} .dtile,#${pg} .dfoot .btn`);
      for (const k of await page.locator(`#${pg} .dtile`).evaluateAll(l => l.map(e => (e as HTMLElement).dataset.pick!))) await same('picking ' + k, `#${pg} [data-pick="${k}"]`);
      await same('picking the first', `#${pg} .dtile`); await same('taking it', `#${pg} [data-take]`); await same('putting it back', `#${pg} .dact [data-back]`); await expect(page.locator('#twSay')).toContainText(await page.locator(`#${pg} .dtile b`).first().innerText());
    }
    // your passport, with its two names being changed
    await hide(); await click('#hud .pb.me'); await expect(page.locator('#mPass')).toBeVisible(); { const same = await still(page, '#mPass .card,#mPass .pinfo dt,#mPass .btn:not(form *),#pPhoto'); await same('renaming the island', '#pHomeEdit'); await expect(page.locator('#pHomeIn')).toBeVisible(); await page.screenshot({ path: `test-results/steady-passport-${width}.png` }); }
  }
  expect(errors).toEqual([]); await ctx.close();
});
