// The host's connection drops: they stay in the world and play on, their friend waits outside, and both carry on once it's back.
// The host plays through a small relay that can go dead, as a phone's signal does.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { isle, landed, publish, site } from './sail';
// @ts-ignore plain JavaScript, as there are no Node types here
import { relay } from './relay.mjs';


async function player(browser: Browser, name: string, url: string) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log(name, 'page error:', e.message); });
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto(url);
  await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 }); await page.fill('#aName', name); await page.keyboard.press('Enter');
  await expect(page.locator('#bIsles')).toBeVisible();
  return { page, ctx, errors };
}
const D = <T>(page: Page, fn: string) => page.evaluate((f) => new Function('D', 'return ' + f)((window as any).thDebug), fn) as Promise<T>;
async function arrive(page: Page) {
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 20_000 }).catch(() => {}); }
    expect(await D(page, 'D.game.mode')).toBe('play');
    await expect(page.locator('.modal:visible')).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 90_000 });
}
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('the host loses the connection, plays on, and everyone meets again', async ({ browser }) => {
  test.setTimeout(720_000);
  const wire = await relay(site());
  const A = await player(browser, 'Hosty', wire.url + '/?debug&plants=0');
  await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D<string>(A.page, 'D.game.island.code');
  const B = await player(browser, 'Guesty', '/?debug&plants=0');
  await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page);
  await expect.poll(() => D(A.page, 'D.game.party.length')).toBe(2);
  expect(await D(A.page, 'D.game.hostId===D.NET.pid')).toBe(true);
  const isle = await A.page.evaluateHandle(() => (window as any).thDebug.game.island);

  wire.drop();
  await expect.poll(() => D(A.page, 'D.NET.away'), { timeout: 30_000 }).toBe(true);
  await expect(A.page.locator('#offl')).toBeVisible(); await expect(A.page.locator('#title')).toBeHidden();
  expect(await D(A.page, 'D.game.mode')).toBe('play');
  expect(await D(A.page, 'D.game.party.length')).toBe(1);
  await expect(B.page.locator('#loadTxt')).toContainText('Hosty lost connection', { timeout: 60_000 });
  await expect(B.page.locator('#loadX')).toBeVisible();
  // the host walks about and builds something
  const x0 = await D<number>(A.page, 'D.game.me.pos.x+D.game.me.pos.z');
  await expect(async () => { await A.page.keyboard.down('w'); await A.page.waitForTimeout(900); await A.page.keyboard.up('w'); expect(Math.abs(await D<number>(A.page, 'D.game.me.pos.x+D.game.me.pos.z') - x0)).toBeGreaterThan(.3); }).toPass({ timeout: 30_000 });
  await D(A.page, `D.srv({t:'dock',op:'place',x:D.game.DOCK0.x,z:D.game.DOCK0.z,rot:0})`);
  await D(A.page, `D.srv({t:'obj',op:'add',k:'lamp',x:3,z:4,rot:0,c:'#ff8800'})`);
  await D(A.page, `D.srv({t:'note',op:'add',text:'Built offline',c:1})`);
  await expect.poll(() => D(A.page, '!!D.game.dock&&D.game.civic.objs.length===1&&D.game.civic.notes.some(n=>n.text==="Built offline")')).toBe(true);
  await B.page.waitForTimeout(5000); // the guest keeps knocking, and isn't let in yet
  await expect(B.page.locator('#loadTxt')).toContainText('Hosty lost connection');
  await A.page.screenshot({ path: test.info().outputPath('host-offline.png') }); await B.page.screenshot({ path: test.info().outputPath('guest-waiting.png') });

  wire.mend();
  await expect.poll(() => D(A.page, 'D.NET.live&&!D.NET.away'), { timeout: 30_000 }).toBe(true);
  await expect(A.page.locator('#offl')).toBeHidden();
  expect(await A.page.evaluate((i) => (window as any).thDebug.game.island === i, isle)).toBe(true); // the same world, never reloaded
  await expect.poll(() => D(B.page, 'D.game.mode'), { timeout: 90_000 }).toBe('play');
  await expect(B.page.locator('#load')).not.toHaveClass(/on/);
  await expect.poll(() => D(A.page, 'D.game.party.length')).toBe(2);
  // what was built is there for both, once
  for (const p of [A.page, B.page]) {
    await expect.poll(() => D(p, '[!!D.game.dock,D.game.civic.objs.length,D.game.civic.notes.filter(n=>n.text==="Built offline").length].join()')).toBe('true,1,1');
    expect(await D(p, 'D.game.hostId')).toBe(await D(A.page, 'D.NET.pid'));
  }
  expect(await D(A.page, 'Object.keys(JSON.parse(localStorage.getItem("th_late")||"{}")).length')).toBe(0);

  // the host leaves for good: no waiting, the crown moves on
  await A.ctx.close();
  await expect.poll(() => D(B.page, 'D.game.hostId===D.NET.pid'), { timeout: 30_000 }).toBe(true);
  expect(await D(B.page, 'D.game.mode')).toBe('play');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
  await B.ctx.close(); wire.close();
});

test('on an adventure, the signal goes silently', async ({ browser }) => {
  test.setTimeout(720_000);
  const wire = await relay(site()); await publish('e2elost', isle('Lost Shore'));
  const A = await player(browser, 'Hosty', wire.url + '/?debug&plants=0');
  await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D<string>(A.page, 'D.game.island.code');
  const B = await player(browser, 'Guesty', '/?debug&plants=0');
  const go = (p: Page) => D(p, `void D.NET.connect('${code}','',"e2elost")`);
  // the friend's faster phone gets there first, but the island's host is still the host
  await expect.poll(() => D(A.page, 'D.game.hostId===D.NET.pid')).toBe(true);
  await go(B.page); await landed(B.page, 'Lost Shore'); await go(A.page); await landed(A.page, 'Lost Shore');
  for (const p of [A.page, B.page]) await expect.poll(() => D(p, 'D.game.hostId')).toBe(await D(A.page, 'D.NET.pid'));
  await expect.poll(() => D(A.page, 'D.game.party.length')).toBe(2);
  const lay = (k: string) => D(A.page, `(D.game.P.inv[0]='${k}',D.dropItem(0))`), ground = (p: Page) => D<string>(p, 'D.game.drops.map(d=>d.k).sort().join()');
  await lay('axe'); await expect.poll(() => ground(B.page)).toBe('axe');

  wire.hush(); // no socket closes: only the silence gives it away
  await expect.poll(() => D(A.page, 'D.NET.away'), { timeout: 40_000 }).toBe(true);
  expect(await D(A.page, 'D.game.mode+D.AREA.on+D.foes.length')).toBe('playtrue3');
  await expect(B.page.locator('#loadTxt')).toContainText('Hosty lost connection', { timeout: 60_000 });
  // alone, the host picks the axe up again and leaves a sword instead
  await D(A.page, `D.pickUp(D.game.drops[0])`); await expect.poll(() => ground(A.page)).toBe('');
  expect(await D(A.page, 'D.game.P.inv.filter(k=>k==="axe").length')).toBe(1);
  await D(A.page, `(D.game.P.inv[1]='sword',D.dropItem(1))`); await expect.poll(() => ground(A.page)).toBe('sword');

  wire.mend();
  await expect.poll(() => D(A.page, 'D.NET.live&&!D.NET.away'), { timeout: 30_000 }).toBe(true);
  await landed(B.page, 'Lost Shore');
  for (const p of [A.page, B.page]) { await expect.poll(() => D(p, 'D.game.party.length')).toBe(2); await expect.poll(() => ground(p)).toBe('sword'); }
  expect(await D(A.page, 'D.game.P.inv.filter(k=>k==="axe").length')).toBe(1);
  expect(await D(B.page, 'D.game.hostId')).toBe(await D(A.page, 'D.NET.pid'));
  // and the same on the way home, with the friend back first
  const back = (p: Page) => D(p, `void D.NET.connect('${code}','','')`), home = (p: Page) => expect.poll(() => D(p, '!D.AREA.on&&!!D.game.me&&D.NET.live'), { timeout: 90_000 }).toBe(true); // (the friend's first time here: they're making their character)
  await back(B.page); await home(B.page); await back(A.page); await home(A.page);
  for (const p of [A.page, B.page]) await expect.poll(() => D(p, 'D.game.hostId')).toBe(await D(A.page, 'D.NET.pid'));
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
  await A.ctx.close(); await B.ctx.close(); wire.close();
});

test('quitting while offline: what was built goes out on the next visit', async ({ browser }) => {
  test.setTimeout(600_000);
  const wire = await relay(site()), A = await player(browser, 'Hosty', wire.url + '/?debug&plants=0');
  await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  wire.drop(); await expect.poll(() => D(A.page, 'D.NET.away'), { timeout: 30_000 }).toBe(true);
  await D(A.page, `D.srv({t:'obj',op:'add',k:'lamp',x:3,z:4,rot:0,c:'#ff8800'})`);
  await D(A.page, `D.srv({t:'ground',cells:[[5,5,'cobble']]})`);
  await A.page.locator('[data-go="leave"]').first().dispatchEvent('click'); await A.page.locator('#bLeave').click();
  await expect(A.page.locator('#title')).toBeVisible(); await expect(A.page.locator('#offl')).toBeHidden();
  wire.mend(); await A.page.click('#bIsles'); await A.page.click('#recent .big [data-code]'); await arrive(A.page);
  await expect.poll(() => D(A.page, 'D.game.civic.objs.length+(D.game.gOv.get("5,5")||"")')).toBe('1cobble');
  expect(await D(A.page, 'Object.keys(JSON.parse(localStorage.getItem("th_late")||"{}")).length')).toBe(0);
  expect(A.errors).toEqual([]); await A.ctx.close(); wire.close();
});
