// House styles: picked while placing a house, changed later where it stands, and still there when you come back.
import { expect, test } from '@playwright/test';
import { HOME_LOOKS, likesLook } from '../client/src/core/homelooks';
import { folkId } from '../client/src/core/villagers';
import { arrive, D, player } from './fights';
import { findSpot, pick, takeOut } from './permit';

test('pick a style for your house and a villager\'s, change them later, and find them the same next time', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Stylist'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), shot = (n: string) => page.screenshot({ path: `test-results/homelooks-${n}.png` }), id = folkId('styles', 'n1'), bar = page.locator('#cbList');
  await D(page, (D) => { const P = D.game.P; P.gotKit = P.metThomas = true; P.inv = P.inv.map(() => null); });
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -10, z: -10 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  await send({ t: 'folk', op: 'join', v: { id, name: 'Bella', app: { race: 'cat' }, s: 1 } }); await expect.poll(() => D(page, (D) => Object.keys(D.game.civic.folk || {}).length)).toBe(1);
  // your own: the bar has every style, and what you're placing changes with a tap
  await takeOut(page, 'pcons'); await pick(page, 'house'); await expect.poll(() => D(page, (D) => D.game.hp?.v)).toBe('cottage'); await expect(bar.locator('.cbLook')).toHaveCount(HOME_LOOKS.length);
  await findSpot(page); await bar.getByText('Mushroom').click(); expect(await D(page, (D) => D.game.hp.v)).toBe('mushroom'); await page.waitForTimeout(400); await shot('placing');
  await page.keyboard.press('KeyE'); await page.click('#hsYes'); const mine = () => D(page, (D) => Object.values<any>(D.game.houses).map((h) => JSON.parse(h.hk)[1]?.k).join()); await expect.poll(mine).toBe('mushroom');
  // a villager's starts out in a style that suits them
  await pick(page, 'vil:' + id); await expect.poll(() => D(page, (D) => D.game.hp?.v)).toBe(likesLook(id)); await findSpot(page); const other = likesLook(id) === 'tower' ? 'tea' : 'tower'; await bar.locator(`[data-fc="${HOME_LOOKS.findIndex((q) => q.k === other)}"]`).click();
  await page.keyboard.press('KeyE'); await page.click('#hsYes'); const hers = () => D(page, (D, id) => D.game.npcHouses[id]?.look, id); await expect.poll(hers).toBe(other);
  // the pencil on the sign over your head, at each of them
  await page.locator('#bbX').click().catch(() => {}); await D(page, (D) => { D.game.P.eq = null; });
  const visit = (npc: string | null) => D(page, (D, npc) => { const g = D.game, h: any = npc ? g.npcHouses[npc] : Object.values(g.houses)[0]; g.me.pos.x = h.x + Math.sin(h.rot) * 3.2; g.me.pos.z = h.z + Math.cos(h.rot) * 3.2; g.me.yaw = h.rot + Math.PI; g.me.wx = g.me.wz = 0; }, npc);
  await visit(null); await page.locator('[data-hedit]').click(); await expect(page.locator('#hmLook .dtile')).toHaveCount(HOME_LOOKS.length); await expect(page.locator('#hmLook [data-look="mushroom"]')).toHaveClass(/\bon\b/); await expect(page.locator('#hmLook img[src^="data:"]')).toHaveCount(HOME_LOOKS.length, { timeout: 90_000 }); await expect(page.locator('#mHome .btn')).toBeInViewport({ ratio: 1 }); await expect(page.locator('#hmMail .sw').last()).toBeInViewport({ ratio: 1 }); await shot('your-house');
  await page.click('#hmLook [data-look="boat"]'); await page.click('#hmRoof [data-v="#5b8def"]'); await expect.poll(mine).toBe('boat'); await page.waitForTimeout(900); await page.locator('#mHome [data-close].btn').click();
  await visit(id); await page.locator(`[data-nedit="${id}"]`).click(); await expect(page.locator('#mHome h2')).toContainText('Bella'); await expect(page.locator('#hmRoof')).toBeHidden(); await expect(page.locator('#hmLook img[src^="data:"]')).toHaveCount(HOME_LOOKS.length, { timeout: 90_000 }); await shot('her-house');
  await page.click('#hmLook [data-look="cabin"]'); await expect.poll(hers).toBe('cabin'); await expect(page.locator('#hmLook [data-look="cabin"]')).toHaveClass(/\bon\b/); await page.locator('#mHome [data-close].btn').click(); await page.waitForTimeout(500); await shot('outside');
  // come back later
  await page.waitForTimeout(500); await page.reload(); await expect.poll(() => D(page, (D) => D.game.mode).catch(() => ''), { timeout: 90_000 }).toBe('title'); await page.click('#bIsles'); await page.click('#recent .big [data-code]'); await arrive(page);
  await expect.poll(mine).toBe('boat'); expect(await hers()).toBe('cabin'); expect(errors).toEqual([]); await ctx.close();
});
