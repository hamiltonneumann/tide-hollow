import { test, expect } from '@playwright/test';
import { D, player, arrive, hold } from './fights';
import { callTrip, landed, publish } from './sail';
for (const k of [0, 1, 2]) test('film ' + k, async ({ browser }) => {
  test.setTimeout(400_000);
  const nc = browser.newContext.bind(browser);
  (browser as any).newContext = async (o: any) => { const c = await nc({ ...o, deviceScaleFactor: 1.5 }); await c.addInitScript(() => {
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), w = window as any; let q: any[] = []; w.fake = 0;
    performance.now = () => w.fake || now(); window.requestAnimationFrame = ((f: any) => w.fake ? q.push(f) : raf((t) => w.fake ? q.push(f) : f(t))) as any;
    w.step = (ms: number) => new Promise<void>((ok) => raf(() => { w.fake += ms; const l = q; q = []; for (const f of l) f(w.fake); raf(() => ok()); }));
  }); return c; };
  const { page, errors } = await player(browser, 'Shards'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2eshards' + k, { name: 'Shard Den', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], time: 1000, foes: [{ i: 'nin00001', k: 'sword', n: 1, rad: 0, hp: 5, walk: 0, see: 2, xp: 20, x: 6, z: 14, coin: 0 }] } as any);
  await callTrip(page, 'e2eshards' + k); await landed(page, 'Shard Den'); await page.waitForTimeout(3000); await hold(page, 'sword');
  await D(page, (D, k) => { D.LOOK.k = k; const f = D.foes[0], m = D.game.me; D.TUNE.foeDmg = [0, 0]; D.TUNE.dodgeOdds = 0; setInterval(() => { D.WX.k.r = 0; }, 10); m.pos.set(f.pos.x - 1.3, m.pos.y, f.pos.z + .3); m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z);
    D.view.hook = (c: any) => { const p = m.pos; c.position.set(p.x + .8, p.y + 2.4, p.z + 5); c.lookAt(p.x + .8, p.y + .9, p.z); }; }, k);
  const snap = (n: string) => page.screenshot({ path: `/tmp/film/${n}.jpg`, type: 'jpeg', quality: 93 });
  await page.evaluate(() => { (window as any).fake = performance.now(); let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }); await page.waitForTimeout(300);
  const step = () => page.evaluate(() => (window as any).step(1000 / 30)); // one frame of the clip is a thirtieth of a second of the game
  let dead = -1;
  for (let i = 0; i < 80; i++) {
    if (i === 3) await D(page, (D) => D.swordAttack()); await step(); await snap(`${k}-${String(i).padStart(3, '0')}`);
    const n = await D(page, (D) => D.orbs.length); if (n && dead < 0) dead = i; if (dead >= 0 && !n && i > dead + 8) break;
  }
  expect(dead).toBeGreaterThan(0);
  // out of reach, seen from close by
  await D(page, (D) => { const m = D.game.me.pos; D.spawnShards(m.x + 10, m.y + 1, m.z, 20); D.orbs.forEach((o: any, i: number) => { o.g.position.set(m.x + 10 + (i - 2) * .55, m.y + .6, m.z + (i % 2) * .3); o.v.set(0, 0, 0); }); D.view.hook = (c: any) => { c.position.set(m.x + 10, m.y + 1.1, m.z + 2.7); c.lookAt(m.x + 10, m.y + .4, m.z); }; });
  for (let i = 0; i < 45; i++) await step(); await snap(`close-${k}`); expect(errors).toEqual([]);
});
