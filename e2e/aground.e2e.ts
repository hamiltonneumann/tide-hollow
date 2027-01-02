// Boats and land: a river's banks turn a boat gently and it carries on; ramming a shore flat out strands it, and the action button shoves it back.
import { test, expect, type Page } from '@playwright/test';
import { packHeights, packKinds, unpackHeights, unpackKinds } from '../client/src/area/doc';
import { D, arrive, player } from './fights';
import { befriend, callTrip, isle, landed, publish } from './sail';

const SHOTS = (globalThis as any).process?.env.SHOTS || '';
/** An island with a winding river right through it, west to east. */
const bend = (x: number) => 9 + Math.sin(x * .13) * 7;
function rivered(name: string) {
  const d = isle(name), n = 96, h = new Float32Array((n + 1) * (n + 1)), g = new Uint8Array(n * n); unpackHeights(d.h, h); unpackKinds(d.g, g);
  const off = (x: number, z: number) => Math.abs(z - bend(x)) / Math.hypot(1, .91 * Math.cos(x * .13));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = off(i - 48, j - 48), k = j * (n + 1) + i; h[k] = Math.min(h[k], -1.9 + 2.2 * Math.max(0, Math.min(1, (e - 3.2) / 2))); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (off(i - 47.5, j - 47.5) < 5.4) g[j * n + i] = 1;
  return { ...d, h: packHeights(h), g: packKinds(g), foes: [] };
}
const boat = (page: Page, id: string) => page.evaluate((id) => { const b = (window as any).thBoats.get(id); return b && { x: b.x, z: b.z, r: b.r, v: b.v, lift: b.lift, in: b.who.length, act: document.querySelector('#act')!.textContent }; }, id);
/** Puts the boat somewhere, bow and camera facing that way. */
const put = (page: Page, id: string, x: number, z: number, r: number, v = 0) => page.evaluate(([id, x, z, r, v]) => { Object.assign((window as any).thBoats.get(id), { x, z, r, v, lift: 0, ax: 0, az: 0, stuck: false }); (window as any).thDebug.view.yaw = Math.PI - (r as number); }, [id, x, z, r, v] as const);
/** Down from the air, and done sliding. */
const settled = (page: Page, id: string) => expect.poll(() => page.evaluate((id) => { const b = (window as any).thBoats.get(id); return b.lift || b.ax || b.az; }, id), { timeout: 60_000 }).toBe(0);
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** Watches the boat while a key is held, for that many milliseconds in the game: everything it did, frame by frame. */
const watch = (page: Page, id: string, ms: number) => page.evaluate(([id, ms]) => new Promise<any[]>(done => { const out: any[] = [], t0 = performance.now(), g = (window as any).thDebug.game, T0 = g.T, f = () => { const b = (window as any).thBoats.get(id); out.push({ x: b.x, z: b.z, r: b.r, v: b.v, lift: b.lift }); if ((g.T - T0) * 1000 < (ms as number) && performance.now() - t0 < 150_000) requestAnimationFrame(f); else done(out); }; f(); }), [id, ms] as const);

const TOPS = { rowboat: 4.6, sailboat: 7.2, motorboat: 11 };
for (const [id, top] of Object.entries(TOPS)) test(`a ${id}: rivers steer it, and a shore catches it when it's rammed`, async ({ browser }) => {
  test.setTimeout(600_000);
  const ctx = await browser.newContext({ viewport: SHOTS ? { width: 844, height: 390 } : { width: 480, height: 222 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug' + (SHOTS ? '' : '&plants=0'));
  await page.fill('#aName', 'Skipper', { timeout: 120_000 }); await page.keyboard.press('Enter');
  await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  await publish('e2eriver' + id, { ...rivered('River Bay'), objs: [{ i: id, k: id, x: 0, z: bend(0), r: Math.PI / 2 }] });
  await befriend(page); await callTrip(page, 'e2eriver' + id); await landed(page, 'River Bay');
  await expect.poll(async () => !!(await boat(page, id)), { timeout: 60_000 }).toBe(true);
  await expect(async () => { await page.evaluate((id) => { const b = (window as any).thBoats.get(id), m = (window as any).thDebug.game.me; m.pos.x = b.x + 1.3; m.pos.z = b.z; m.wx = m.wz = 0; }, id); await page.keyboard.press('KeyE'); await expect.poll(async () => (await boat(page, id)).in, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 60_000 });
  await page.evaluate(() => { const T = (window as any).thDebug.TOD; T.shift = 11 - Math.floor(T.hr); }); // in daylight, for the pictures
  // down the river with nothing but forward held: it never stops for long, never leaves the water, and gets round the bends
  await put(page, id, -26, bend(-26), Math.PI / 2); await page.keyboard.down('KeyW'); const run = await watch(page, id, 9000); await page.keyboard.up('KeyW');
  const end = run[run.length - 1], sailed = run.reduce((s, p, i) => i ? s + Math.hypot(p.x - run[i - 1].x, p.z - run[i - 1].z) : 0, 0);
  console.log(id, 'river: sailed', sailed.toFixed(1), 'm, ended at', end.x.toFixed(1), end.z.toFixed(1), 'slowest later', Math.min(...run.slice(run.length >> 2).map(p => Math.abs(p.v))).toFixed(2), 'frames', run.length);
  expect(run.every(p => !p.lift)).toBe(true); expect(end.x).toBeGreaterThan(-26 + 8); await shot(page, id + '-river');
  // out on the open sea it glides on when you let go, and drifts through a turn
  await put(page, id, 62, 0, 0, top); const slid = await watch(page, id, 2500), far = Math.hypot(slid[slid.length - 1].x - slid[0].x, slid[slid.length - 1].z - slid[0].z); console.log(id, 'glides on', far.toFixed(1), 'm, still going', slid[slid.length - 1].v.toFixed(1)); expect(far).toBeGreaterThan(top * .8); expect(slid[slid.length - 1].v).toBeGreaterThan(top * .2);
  await put(page, id, 62, 0, 0, top); await page.keyboard.down('KeyD'); const turn = await watch(page, id, 1500); await shot(page, id + '-drift'); await page.keyboard.up('KeyD');
  const slip = Math.max(...turn.slice(1).map((p, i) => { const dx = p.x - turn[i].x, dz = p.z - turn[i].z; return Math.hypot(dx, dz) < .02 ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - p.r), Math.cos(Math.atan2(dx, dz) - p.r))); })); console.log(id, 'slides up to', (slip * 57.3).toFixed(0), 'degrees off its bow'); expect(slip).toBeGreaterThan(.3);
  // straight at the shore, flat out, where the river runs level: up it goes, and there it stays
  await put(page, id, -12.1, bend(-12.1) - .6, Math.PI, top); await page.keyboard.down('KeyW'); const up = watch(page, id, 3000); await expect.poll(async () => (await boat(page, id)).lift, { timeout: 60_000, intervals: [30] }).toBeGreaterThan(.1); await shot(page, id + '-leap'); const leapt = await up; await page.keyboard.up('KeyW'); await settled(page, id);
  const high = Math.max(...leapt.map(p => p.lift)), at = await boat(page, id); console.log(id, 'leap: up', high.toFixed(2), 'm, stuck at', at.x.toFixed(1), at.z.toFixed(1), at.act); await shot(page, id + '-stuck');
  expect(high).toBeGreaterThan(.5); expect(at.act).toContain('push');
  await page.keyboard.down('KeyD'); await page.waitForTimeout(1200); await page.keyboard.up('KeyD'); const same = await boat(page, id); expect(Math.hypot(same.x - at.x, same.z - at.z)).toBeLessThan(.05); // the stick alone doesn't move it
  // the action button without pointing anywhere: towards the water, a hop at a time
  let hops = 0; await expect(async () => { const b = await boat(page, id); if (b.act.includes('push') && !b.lift) { hops++; await page.keyboard.press('KeyE'); await page.waitForTimeout(250); if (hops === 1) await shot(page, id + '-shove'); await settled(page, id); await page.waitForTimeout(300); } expect((await boat(page, id)).act).not.toContain('push'); expect((await boat(page, id)).lift).toBe(0); }).toPass({ timeout: 60_000 });
  console.log(id, 'back in the water after', hops, 'shoves'); await shot(page, id + '-afloat');
  // stuck on land, jump gets you straight out
  await put(page, id, -12.1, bend(-12.1) - 9, Math.PI); await expect.poll(async () => (await boat(page, id)).act, { timeout: 10_000 }).toContain('push'); await page.keyboard.press('Space'); await expect.poll(async () => (await boat(page, id)).in, { timeout: 10_000 }).toBe(0);
  expect(errors).toEqual([]); await ctx.close();
});

test('at home, a friend sees your boat fly up onto the beach', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Rammer'), p = A.page; await p.click('#bIsles'); await p.click('#cNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const code = await D(p, (D) => D.game.island.code as string), B = await player(browser, 'Watcher'); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page);
  // a stretch of beach with no trees behind it, away from the dock
  const { a, r } = await D(p, (D) => { const g = D.game, f = (a: number) => 1 + .08 * Math.sin(3 * a + g.S.a) + .05 * Math.sin(5 * a + g.S.b) + .03 * Math.sin(2 * a + g.S.c), d = g.dock || g.DOCK0, da = Math.atan2(d.z, d.x);
    for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; if (Math.abs(Math.atan2(Math.sin(a - da), Math.cos(a - da))) < 1) continue; const r = 37.3 * f(a); if ([0, 3, 6, 9, 12].every(q => !g.colliders.some((t: any) => Math.hypot(t.x - Math.cos(a) * (r - q), t.z - Math.sin(a) * (r - q)) < t.r + 1.6))) return { a, r }; } return { a: da + Math.PI, r: 37 }; });
  const c = Math.cos(a), s = Math.sin(a), at = r + 6, inland = Math.atan2(-c, -s);
  await D(p, (D) => { D.game.P.level = 21; D.game.P.coins = 2000; D.NET.send({ t: 'stats', level: 21, xp: 0 }); }); await D(p, (D, [x, z, rot]) => D.NET.send({ t: 'obj', op: 'add', k: 'motorboat', x, z, rot, c: '#2ec4b6', buy: 1 }), [c * at, s * at, inland]);
  await expect.poll(() => D(p, (D) => D.game.objList.length)).toBe(1); const id = await D(p, (D) => D.game.objList[0].d.id as string);
  await expect(async () => { await D(p, (D, [x, z]) => { const m = D.game.me; m.pos.x = x; m.pos.z = z; m.wx = m.wz = 0; }, [c * at - s * 1.4, s * at + c * 1.4]); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); await expect.poll(async () => (await boat(p, id)).in, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 40_000 });
  await expect.poll(async () => (await boat(B.page, id)).in).toBe(1); const seen = watch(B.page, id, 7000);
  await put(p, id, c * at, s * at, inland, 11); await p.keyboard.down('KeyW'); await expect.poll(async () => (await boat(p, id)).lift, { timeout: 60_000, intervals: [30] }).toBeGreaterThan(.1); await shot(p, 'home-leap'); await settled(p, id); await p.keyboard.up('KeyW'); await shot(p, 'home-stuck');
  const high = Math.max(...(await seen).map(q => q.lift)); await p.waitForTimeout(800); const x = await boat(p, id), y = await boat(B.page, id); console.log('friend saw it', high.toFixed(2), 'm up; apart', Math.hypot(x.x - y.x, x.z - y.z).toFixed(2), 'm;', x.act);
  expect(high).toBeGreaterThan(.3); expect(Math.hypot(x.x - y.x, x.z - y.z)).toBeLessThan(.5); expect(x.act).toContain('push');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]); for (const k of browser.contexts()) await k.close();
});
