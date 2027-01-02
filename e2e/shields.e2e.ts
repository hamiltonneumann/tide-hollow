// Shields: three blows break yours, and leave you exhausted. Three of yours (or yours and a friend's) break an enemy's, and leave it exhausted.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, step, near } from './fights';
import { befriend, landed, publish, stand } from './sail';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const doc = { name: 'Shield Field', blurb: 'For testing', listed: true, time: 720, sky: 'sunny', start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'shield01', k: 'sword', n: 1, rad: 0, hp: 60, walk: 0, see: 2, x: 24, z: 0 }] };
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/shields-${n}.png` }), LONG = 200_000;
const arm = (p: Page) => D(p, (D) => { const P = D.game.P; P.inv[0] = P.eq = 'sword'; P.rune = {}; D.TUNE.foeDmg = [0, 0]; });
/** The enemy's shield goes up as soon as it can, and it's too busy to do anything else. */
const raise = `f.hp = 60; f.o.hp = 60; f.cd = 9; f.dcd = 9; if (f.st === 'idle') { f.st = 'fight'; f.who = null; } if (!(f.block > 0)) f.block = -1;`;
/** One swing that lands on the shield, and how many blows it has taken after it. */
const hit = (p: Page, n: number) => step(p, near(0, 1.6) + `ME.tired = false; if (!m.c.act && !(f.gn >= ${n})) D.swordAttack(); return f.gn >= ${n} || f.tired;`, LONG);

test('your shield breaks on the third blow, and so does an enemy\'s, with a friend too', async ({ browser }) => {
  test.setTimeout(1_200_000);
  let A = await player(browser, 'Hosti'), B = await player(browser, 'Guesti'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2eshields', doc); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await befriend(A.page); await expect(async () => { if (!await A.page.locator('#sailList').isVisible()) await A.page.keyboard.press('KeyE'); await A.page.waitForTimeout(600); await A.page.locator('[data-sail="e2eshields"]').dispatchEvent('click', {}, { timeout: 2000 }); await expect(B.page.locator('#sailBar')).toBeVisible({ timeout: 5000 }); }).toPass({ timeout: 120_000 }); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shield Field'); await landed(B.page, 'Shield Field');
  await expect.poll(() => D(B.page, (D) => D.foes.length)).toBe(1); const slot = (p: Page) => D(p, (D) => D.NET.slot ?? 0) as Promise<number>; if (await slot(A.page) > await slot(B.page)) [A, B] = [B, A]; const a = A.page, b = B.page; // A runs the enemy
  // yours: a third of your energy per blow, no health, and the third one breaks it
  await arm(a); await arm(b); await step(a, `const c = D.game.me.c; D.ME.en = 100; return c.swIn && !c.act;`); await a.keyboard.down('KeyE'); await step(a, `return D.ME.guard && D.game.me.c.gk > .9;`);
  const took: number[] = []; for (let i = 1; i <= 3; i++) { took.push(await D(a, (D) => { D.game.P.hp = 90; D.hurtMe(20, 1, 0); return Math.round(D.ME.en); })); if (i < 3) { await a.waitForTimeout(700); await shot(a, 'yours-' + i); expect(await D(a, (D) => [D.ME.guard, D.ME.tired].join())).toBe('true,false'); } }
  expect(took).toEqual([67, 33, 0]); expect(await D(a, (D) => [D.ME.guard, D.ME.tired, D.game.P.hp].join())).toBe('false,true,90'); await a.waitForTimeout(150); await shot(a, 'yours-broken');
  await D(a, (D) => D.hurtMe(20, 1, 0)); expect(await D(a, (D) => D.game.P.hp)).toBe(70); await a.keyboard.up('KeyE'); await step(a, `return !D.ME.tired;`);
  // an enemy's, by whoever runs it
  await step(a, near(0, 1.6) + raise + `return f.block > 0;`, LONG); await a.waitForTimeout(300); await shot(a, 'theirs-0');
  const seen = step(b, `return D.foes[0].tired;`, LONG); for (const n of [1, 2]) { await hit(a, n); await shot(a, 'theirs-' + n); } await hit(a, 3); expect(await D(a, (D) => [D.foes[0].tired, D.foes[0].block, D.foes[0].hp].join())).toBe('true,0,60'); await shot(a, 'theirs-broken'); await seen;
  // it can be hurt again now, and it gets its breath back
  await step(a, near(0, 1.6) + `if (!m.c.act) D.swordAttack(); return f.hp < 60;`, LONG); await D(a, (D) => { D.game.me.pos.x -= 6; }); await step(a, `D.foes[0].hp = 60; return !D.foes[0].tired;`, LONG);
  // and by a friend: two from them, one from whoever runs it
  await step(a, `const f = D.foes[0];` + raise + `return f.block > 0;`, LONG); await step(b, `return D.foes[0].block > 0 && D.foes[0].c.guard;`, LONG); await D(a, (D) => { const f = D.foes[0]; const go = () => { if (!f.tired) { if (f.block > 0) f.block = 2; requestAnimationFrame(go); } }; go(); });
  const two = step(a, `return D.foes[0].gn >= 2;`, LONG); await hit(b, 2); await two; await shot(b, 'friend-2'); expect(await D(a, (D) => D.foes[0].tired)).toBe(false); await hit(a, 3); await step(b, `return D.foes[0].tired;`, LONG); expect(await D(a, (D) => D.foes[0].hp)).toBe(60);
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
