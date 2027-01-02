// Runes: a blacksmith merges one into a sword for good, it goes with the sword when dropped, and each element does its own thing to whoever is hit.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, frames, near } from './fights';
import { callTrip, landed, publish } from './sail';

const doc = { name: 'Rune Field', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], npcs: [{ i: 'smithy001', x: 0, z: 2, name: 'Ida', app: {}, say: ['Hot work!'], act: 'stand', work: { job: 'smith', wares: [], up: 60, upMax: 3 } }],
  foes: [{ i: 'runefoe1', k: 'sword', n: 1, rad: 0, hp: 300, walk: 0, see: 2, x: 24, z: 0 }, { i: 'runepud1', k: 'puddlet', n: 1, rad: 0, hp: 300, walk: 0, see: 2, x: -24, z: 0 }] };
/** One blow with this rune in the sword; the numbers a moment later. */
const blow = async (p: Page, r: string, i = 0) => {
  await D(p, (D, r) => { const g = D.game; g.P.inv[0] = g.P.eq = 'sword'; g.P.rune = { sword: r }; D.TUNE.foeDmg = [0, 0]; }, r);
  await frames(p, new Function('D', near(i, 1.5) + `m.c.rn; f.hp = 300; f.block = 0; f.slow = 0; f.burn = null; f.kb = {x:0,z:0}; return m.c.swIn && m.c.wk === 'sword' && !m.c.act && m.c.rn === '${r}'`) as any);
  await frames(p, new Function('D', near(i, 1.5) + `m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); f.block = 0; if (f.hp < 300) { window.hit0 = f.hp; return true } D.swordAttack();`) as any);
  return D(p, (D, i) => { const f = D.foes[i]; return { burn: !!f.burn, slow: f.slow || 0, kb: Math.hypot(f.kb.x, f.kb.z), hp: f.hp }; }, i);
};

test('a rune goes into a sword for good, and each element does its own thing', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, errors } = await player(browser, 'Runa'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2erunes', doc); await callTrip(page, 'e2erunes'); await landed(page, 'Rune Field');
  await D(page, (D) => { const g = D.game; g.P.inv[0] = 'sword'; g.P.inv[1] = null; g.P.eq = null; g.P.rune = {}; g.P.finds = { 't:runefire': 1, 't:runeice': 1 }; g.me.pos.set(0, g.me.pos.y, .6); });
  const shop = page.locator('#mShop'), merge = shop.locator('button[aria-label*=", merge"]');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(shop).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  await expect(merge).toHaveCount(2); await page.screenshot({ path: 'test-results/runes-smith.png' });
  await merge.first().click(); await shop.locator('.shbig button').click({ delay: 1100 }); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/runes-merged.png' });
  await expect(merge).toHaveCount(0); const r = await D(page, (D) => D.game.P.rune.sword); expect(['fire', 'ice']).toContain(r); expect(await D(page, (D) => Object.values(D.game.P.finds).reduce((a: number, b: any) => a + b, 0))).toBe(1);
  await page.locator('#mShop [data-close]').click();
  await page.click('#bBag'); await expect(page.locator('#bag [data-item="sword"] .rnB')).toBeVisible(); await page.locator('#bag [data-item="sword"]').click(); await expect(page.locator('#ckWn .rnB')).toBeVisible(); await page.screenshot({ path: 'test-results/runes-bag.png' });
  await D(page, (D) => D.dropItem(D.game.P.inv.indexOf('sword'))); expect(await D(page, (D) => [D.game.P.rune.sword, D.game.drops[0].rn])).toEqual([undefined, r].map(v => v ?? null).map((v, i) => i ? v : undefined));
  await D(page, (D) => D.pickUp(D.game.drops[0])); await expect.poll(() => D(page, (D) => D.game.P.rune.sword)).toBe(r);

  expect((await blow(page, 'fire')).burn).toBe(true); await frames(page, new Function('D', 'return D.foes[0].hp < window.hit0') as any); // and it goes on burning
  expect((await blow(page, 'ice')).slow).toBeGreaterThan(0); expect((await blow(page, 'wind')).kb).toBeGreaterThan(9); await blow(page, 'earth');
  expect((await blow(page, 'fire', 1)).burn).toBe(false); // it's water
  expect(errors).toEqual([]);
});
