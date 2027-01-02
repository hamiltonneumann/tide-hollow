// What the tests of the enemies share: a player who's ready to go, and ways to stand, swing and wait next to one of them.
// The tests themselves are in several files, so the machines that run them in parallel share out the long ones.
import { expect, type Browser, type Page } from '@playwright/test';

export type Dbg = any;
export const D = <T>(p: Page, fn: (D: Dbg, a: any) => T, a?: any) => p.evaluate(([f, a]) => new Function('D', 'a', 'return (' + f + ')(D,a)')((window as any).thDebug, a), [fn.toString(), a] as const) as Promise<T>;

export async function player(browser: Browser, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log(name, 'page error:', e.message); });
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 }); await page.fill('#aName', name); await page.keyboard.press('Enter'); await expect(page.locator('#bIsles')).toBeVisible();
  return { page, ctx, errors };
}
export async function arrive(page: Page) {
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 20_000 }).catch(() => {}); }
    expect(await D(page, (D) => D.game.mode)).toBe('play'); await expect(page.locator('.modal:visible')).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 180_000 });
}
/** Waits until the game itself has moved on this many seconds: GitHub's machines fit far less of it into each real second than a phone does. */
export const played = (p: Page, s: number) => p.evaluate((s) => new Promise<void>((done) => { const g = (window as any).thDebug.game, T0 = g.T, t0 = performance.now(), f = () => { if (g.T - T0 >= s || performance.now() - t0 > 120_000) done(); else requestAnimationFrame(f); }; f(); }), s);
/** Puts a weapon in their hand and stands them in front of an enemy (or behind it), a step away, looking at it, rested and well. */
export const face = (p: Page, i: number, wk: string, back = false) => D(p, (D, [i, wk, back]) => { const f = D.foes[i], g = D.game, me = g.me, e = back ? -1 : 1; if (g.P.eq !== wk) { g.P.inv[0] = wk; g.P.eq = wk; } g.P.hp = 100; D.ME.en = 100; D.ME.tired = false; D.ME.stun = 0; me.pos.set(f.pos.x + Math.sin(f.yaw) * 1.5 * e, me.pos.y, f.pos.z + Math.cos(f.yaw) * 1.5 * e); me.yaw = Math.atan2(f.pos.x - me.pos.x, f.pos.z - me.pos.z); }, [i, wk, back]);
/** A few steps back from one of them, so a swing still going reaches nobody. */
export const away = (p: Page, i: number) => D(p, (D, i) => { const f = D.foes[i], me = D.game.me; me.pos.set(f.pos.x * .8, me.pos.y, f.pos.z * .8 + 3); me.yaw = 1.9; }, i);
/** Swings until something is so. */
export const swingUntil = (p: Page, i: number, wk: string, done: () => Promise<boolean>, back = false) => expect(async () => { await face(p, i, wk, back); await expect.poll(() => D(p, (D, wk) => { const c = D.game.me.c; return c.swIn && c.wk === wk && (!c.act || c.act.k !== 'draw'); }, wk)).toBe(true); await face(p, i, wk, back); await p.keyboard.press('KeyE'); await p.waitForTimeout(350); if (await done()) { await away(p, i); return; } expect('still ' + await st(p, i)).toBe('done'); }).toPass({ timeout: 180_000, intervals: [50] });
export const st = (p: Page, i: number) => D(p, (D, i) => D.foes[i].st as string, i);
export const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/beasts-${n}.png` });
/** Runs something every frame in the page until it gives something back. It gives up after 45 seconds in the game, not on the clock: GitHub's slowest
 *  machines fit only about a second of the game into 25 real ones. `ms` is the least real time it gets, and ten minutes the most. */
export const frames = (p: Page, fn: (D: Dbg) => unknown, ms = 150_000) => p.evaluate(([f, ms]) => new Promise((done, fail) => {
  const D = (window as any).thDebug, go = new Function('D', 'return (' + f + ')(D)'), t0 = performance.now(), T0 = D.game.T;
  const tick = () => {
    D.game.P.hp = 100; const r = go(D), real = performance.now() - t0, inGame = D.game.T - T0; if (r) { done(r); return; }
    if (real > 600_000 || real > (ms as number) && inGame > 45) { const m = D.game.me; fail(new Error(`never happened in ${inGame.toFixed(1)} game seconds (${(real / 1000).toFixed(0)} real): ${f}\nme ${JSON.stringify({ x: m.pos.x, z: m.pos.z, act: m.c.act?.k, wk: m.c.wk, mode: D.game.mode, wrap: D.ME.wrap, tired: D.ME.tired })}\nfoes ${JSON.stringify(D.foes.map((q: any) => ({ k: q.b?.k, st: q.st, hp: q.hp, x: q.pos.x, z: q.pos.z, act: q.c.act?.k, legs: q.b?.legs, open: q.b?.open })))}`)); return; }
    requestAnimationFrame(tick);
  }; tick();
}), [fn.toString(), ms] as const);
export const hold = (p: Page, wk: string) => frames(p, new Function('D', `const P = D.game.P, c = D.game.me.c; P.inv[0] = P.eq = '${wk}'; D.ME.en = 100; return c.swIn && c.wk === '${wk}' && !c.act;`) as any);
/** Stands near one of them, facing it, unhurt and full of energy. Goes in front of what a frames() step does. */
export const near = (i: number, far: number) => `const f = D.foes[${i}], m = D.game.me, ME = D.ME; ME.en = 100; ME.stun = 0; { const dx = m.pos.x - f.pos.x, dz = m.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1; if (d > ${far} + .6 || d < ${far} - .8) { m.pos.x = f.pos.x + dx / d * ${far}; m.pos.z = f.pos.z + dz / d * ${far}; } m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); }`;
/** Stands still in front of Queen Silkmaw until she has them wrapped up. She aims her web ahead of anyone who moves, and drops on where they
 *  stood, so near(), which keeps moving them back, makes her miss. This one only steps back between her attacks, when she's come close. */
export const caught = `const f = D.foes[0], m = D.game.me, ME = D.ME; ME.en = 100; ME.stun = 0; { const dx = m.pos.x - f.pos.x, dz = m.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1; if (!f.c.act && (d < 3.5 || d > 9)) { m.pos.x = f.pos.x + dx / d * 7; m.pos.z = f.pos.z + dz / d * 7; } } return ME.wrap > 0;`;
export const step = (p: Page, code: string, ms?: number) => frames(p, new Function('D', code) as any, ms);
