// Finding islands: one each, listed for everybody while somebody is there, and Sailor Sam goes to the open ones and to friends' quiet ones.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, player } from './fights';
import { befriend, call, stand } from './sail';

const leave = async (p: Page) => { await p.locator('[data-go="leave"]').first().dispatchEvent('click'); await p.click('#bLeave'); await expect(p.locator('#title')).toBeVisible(); };
const here = (p: Page) => D(p, (D) => D.game.mode === 'play' && !D.AREA.on ? D.game.island.code as string : '');
async function sam(p: Page, tab: string, code: string) {
  await befriend(p); await stand(p, 'deck');
  await expect(async () => { await p.keyboard.press('KeyE'); await expect(p.locator('#sailList')).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 40_000 });
  await p.click(`[data-part="${tab}"]`); await expect(p.locator(`#sailList [data-isle="${code}"]`)).toBeVisible(); await p.screenshot({ path: `test-results/isles-sam-${tab}.png` });
  await p.click(`#sailList [data-isle="${code}"]`); await expect.poll(() => here(p), { timeout: 90_000 }).toBe(code);
}

test('open islands show up for everyone, and Sam sails to them and to a friend who is away', async ({ browser }) => {
  test.setTimeout(400_000);
  const A = await player(browser, 'Ana'), B = await player(browser, 'Bo'), a = A.page, b = B.page;
  await a.click('#bIsles'); await a.click('#cNew'); await a.fill('#iName', 'Ana Key'); await a.click('#bCreate'); await arrive(a); const home = await here(a);
  // no code to type: it's simply there, with who's on it
  await b.click('#bIsles'); await expect(b.locator(`[data-code="${home}"]`)).toContainText('1/4 · Ana'); await b.screenshot({ path: 'test-results/isles-list.png' });
  await b.click(`[data-code="${home}"]`); await arrive(b); await expect.poll(() => D(a, (D) => D.game.party.length)).toBe(2); await leave(b);
  // one each
  const token = await D(a, (D) => D.NET.token as string); expect((await call('/api/island', { token, name: 'Second' })).error).toBe('have_island');
  // Bo opens his own, Ana hears about it and sails over
  await b.click('#bIsles'); await b.click('#cNew'); await b.fill('#iName', 'Bo Bay'); await b.click('#bCreate'); await expect(a.locator('.toast', { hasText: 'Sam has discovered a new island' })).toBeVisible(); await a.screenshot({ path: 'test-results/isles-news.png' });
  await arrive(b); const there = await here(b); await sam(a, 'live', there); await expect.poll(() => D(b, (D) => D.game.party.length)).toBe(2);
  // both go home, and Ana visits again with nobody there
  await D(a, (D) => { const q = D.game.party.find((p: any) => !p.you); (D.game.P.friends ||= []).push({ id: q.id, name: q.name, app: q.app, level: 1 }); });
  await leave(a); await leave(b); await a.click('#bIsles'); await a.click(`[data-code="${home}"]`); await arrive(a);
  await expect.poll(async () => (await call('/api/isles', { token })).data.live.length, { timeout: 60_000, intervals: [3000] }).toBe(1);
  await sam(a, 'friends', there); expect((await call('/api/isles', { token })).data.live.map((i: any) => i.code)).toEqual([there]);
  expect([...A.errors, ...B.errors]).toEqual([]); await A.ctx.close(); await B.ctx.close();
});
