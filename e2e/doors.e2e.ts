// Going through a door: the screen on the way says where you're going, and the text is gone afterwards.
import { test, expect, type Page } from '@playwright/test';
import { callTrip, camp, landed, publish } from './sail';

/** What an iPhone shows in the status bar and the strip at the bottom: the page's own colour, and the theme colour. */
const edge = (page: Page) => page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor, document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content].join(' '));
const GREEN = 'rgb(173, 201, 164) rgb(173, 201, 164) #adc9a4';
const run = (page: Page) => (js: string) => page.evaluate(`(() => { const g = window.thDebug.game, NET = window.thDebug.NET; return ${js}; })()`);
async function start(page: Page): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?plants=0&debug'); await page.fill('#aName', 'Tester', { timeout: 60_000 }); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.click('#bCreate');
  await expect(async () => {
    for (const s of ['#skip:visible', '#cDone:visible']) { const b = page.locator(s); if (await b.count()) await b.click({ timeout: 5000 }).catch(() => {}); }
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  return errors;
}

test('the palms reach the edges of the screen, and the sky takes over when they go', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); await page.goto('/?plants=0&debug');
  await expect(page.locator('#title')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#turn')).toBeVisible(); expect(await edge(page)).toBe(GREEN);
  const drift = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#turn')!, '::before').transform).e), was = await drift(); await page.waitForTimeout(400); expect(await drift()).not.toBe(was); // the palms really move
  await page.setViewportSize({ width: 844, height: 390 }); await expect(page.locator('#turn')).toBeHidden(); await expect.poll(() => edge(page)).not.toContain('173, 201, 164'); expect(await edge(page)).not.toContain('#adc9a4');
  await page.setViewportSize({ width: 390, height: 844 }); await expect.poll(() => edge(page)).toBe(GREEN); await ctx.close();
});

test('in and out of the town hall, and called to a meeting, with a line of text each time', async ({ page }) => {
  const errors = await start(page), game = run(page), text = page.locator('#loadTxt'), cover = page.locator('#load');
  await game(`(NET.send({ t: 'thomas_th' }), NET.send({ t: 'townhall', x: -6, z: -6 }))`); await expect.poll(() => game('!!g.townhall')).toBe(true);
  await expect(async () => { await game('(g.me.pos.x = -6, g.me.pos.z = -3)'); await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await expect(text).toHaveText('Stepping into the town hall…', { timeout: 1500 }); }).toPass({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/door-in.png' }); await expect.poll(() => game('!!g.indoor')).toBe(true); await expect(cover).not.toHaveClass(/\bon\b/);
  await game('(g.me.pos.x = g.RM.x, g.me.pos.z = g.RM.z + 40)'); // out over the doormat, or past it
  await expect(text).toHaveText('Heading back outside…'); expect(await edge(page)).toBe(GREEN); await expect(page.locator('#load svg')).toBeVisible(); await page.screenshot({ path: 'test-results/door-out.png' }); // the ship, the palms and the text, like every loading screen
  await expect.poll(() => game('!!g.indoor')).toBe(false); await expect(cover).not.toHaveClass(/\bon\b/);
  await game("NET.send({ t: 'hall', op: 'call' })"); await expect(text).toHaveText('Gathering in the town hall…'); await page.screenshot({ path: 'test-results/door-meeting.png' });
  await expect.poll(() => game('!!g.indoor')).toBe(true); await expect(cover).not.toHaveClass(/\bon\b/);
  expect(errors).toEqual([]);
});

test('a coloured door between areas says where it leads', async ({ page }) => {
  await publish('e2edoor2', camp('Far Side')); await publish('e2edoor1', { ...camp('Near Side'), foes: [], doors: [{ i: 'hazedoor', x: 6, z: 0, r: 0, to: 'e2edoor2', name: 'Door', look: 'arch', col: '#9b6bff' }] });
  const errors = await start(page), game = run(page); await callTrip(page, 'e2edoor1'); await landed(page, 'Near Side');
  await page.waitForTimeout(500); await game('(g.me.pos.x = 6, g.me.pos.z = 0)');
  await expect(page.locator('#loadTxt')).toHaveText('On the way to Far Side…'); await expect(page.locator('#load')).toHaveClass(/haze/); await page.waitForTimeout(250); await page.screenshot({ path: 'test-results/door-haze.png' });
  await landed(page, 'Far Side'); await expect(page.locator('#load')).not.toHaveClass(/on|haze/); // the next door is green again
  expect(errors).toEqual([]);
});
