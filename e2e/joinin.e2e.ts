// Islanders answer your emotes, on the island, at the town hall's desk and at a meeting, and follow you when asked.
import { test, expect } from '@playwright/test';
import { folkId } from '../client/src/core/villagers';

test('islanders dance along, react at town meetings, and follow you', async ({ page }) => {
  test.setTimeout(720_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Mayor'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 8000 }).catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 90_000 });
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o);
  const people = () => page.evaluate(() => (window as any).thDebug.villagers() as { name: string; x: number; z: number; seen: boolean; emote?: string; react?: string }[]);
  const who = async (n: string) => (await people()).find((v) => v.name === n)!;
  const emote = async (k: string) => { await page.evaluate(() => { if (document.getElementById('chatBar')!.classList.contains('hide')) document.getElementById('bChat')!.click(); }); await page.locator(`[data-em="${k}"]`).dispatchEvent('click'); };
  const chat = async (t: string) => { await page.evaluate((t) => { document.getElementById('bChat')!.click(); (document.getElementById('chatIn') as HTMLInputElement).value = t; (document.getElementById('chatBar') as HTMLFormElement).requestSubmit(); }, t); };
  const beside = (n: string) => page.evaluate((n) => { const d = (window as any).thDebug, v = d.villagers().find((q: any) => q.name === n); d.game.me.pos.x = v.x + 1.4; d.game.me.pos.z = v.z + .5; }, n);
  await game((g) => { g.P.gotKit = true; g.P.metThomas = true; });
  for (const [i, n] of ['Bella', 'Rex', 'Clover'].entries()) await send({ t: 'folk', op: 'join', v: { id: folkId('somewhere', n.toLowerCase()), name: n, app: { race: ['cat', 'dog', 'rabbit'][i] }, s: 1 } });
  await expect.poll(async () => (await people()).filter((v) => v.seen).length, { timeout: 60_000 }).toBe(3);

  // she dances for as long as you do
  await beside('Bella'); await emote('dance'); await expect.poll(async () => (await who('Bella')).emote, { timeout: 30_000 }).toBe('dance');
  await page.waitForTimeout(1200); await page.screenshot({ path: 'test-results/joinin-dance.png' });
  await emote('dance'); await expect.poll(async () => (await who('Bella')).emote ?? '').toBe('');

  // "follow me": she comes along, and stops when told to
  const gap = async (n: string) => { const v = await who(n), m = await game((g) => [g.me.pos.x, g.me.pos.z]); return v.seen ? Math.hypot(v.x - m[0], v.z - m[1]) : 99; };
  await beside('Bella'); await chat('Bella, follow me!'); await game((g) => { g.me.pos.x = 0; g.me.pos.z = 4; });
  await expect.poll(() => gap('Bella'), { timeout: 60_000 }).toBeLessThan(3); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/joinin-follow.png' });

  // into the town hall, where Thomas is at the desk
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true);
  await expect(async () => { await game((g) => { if (g.indoor) return; const h = g.townhall, r = h.rot || 0; g.me.pos.x = h.x + Math.sin(r) * 3.4; g.me.pos.z = h.z + Math.cos(r) * 3.4; g.me.yaw = r + Math.PI; }); await page.waitForTimeout(500); if (!(await game((g) => !!g.indoor))) await page.keyboard.press('KeyE'); await page.waitForTimeout(2500); expect(await game((g) => !!g.indoor)).toBe(true); }).toPass({ timeout: 60_000 });
  await expect.poll(() => gap('Bella'), { timeout: 30_000 }).toBeLessThan(3); await emote('dance'); await expect.poll(async () => (await who('Bella')).emote, { timeout: 30_000 }).toBe('dance');
  await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/joinin-hall.png' }); await emote('dance');

  // a meeting: everyone answers from their seat
  await send({ t: 'hall', op: 'call' }); await expect.poll(() => game((g) => g.hall?.phase), { timeout: 30_000 }).toBe('meet'); await page.waitForTimeout(3000);
  await page.locator('[data-react="dance"]').click(); await expect.poll(async () => (await people()).filter((v) => v.react === 'dance').length, { timeout: 20_000 }).toBe(3); expect(await game((g) => g.thomas.c.react?.k)).toBe('dance');
  await page.screenshot({ path: 'test-results/joinin-meeting.png' });
  await page.click('#hbEnd'); await expect.poll(() => game((g) => !g.hall && !g.indoor)).toBe(true);

  await expect.poll(() => gap('Bella'), { timeout: 60_000 }).toBeLessThan(4); await chat('stay here'); await game((g) => { g.me.pos.x = 10; g.me.pos.z = 8; });
  await page.waitForTimeout(4000); expect(await page.evaluate(() => (window as any).thDebug.withWhom.size)).toBe(0);

  // the same from her card
  await expect(async () => { await beside('Bella'); await page.waitForTimeout(300); if (!(await page.locator('#vFollow').isVisible())) await page.keyboard.press('KeyE'); await expect(page.locator('#vFollow')).toHaveText('Follow me', { timeout: 2000 }); }).toPass({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/joinin-card.png' }); await page.locator('#vFollow').click(); expect(await page.evaluate(() => (window as any).thDebug.withWhom.size)).toBe(1);
  expect(errors).toEqual([]);
});
