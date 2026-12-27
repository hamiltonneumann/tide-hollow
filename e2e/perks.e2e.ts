// The five perks that every fifth point in a trait unlocks, and the moment you level up.
import { test, expect } from '@playwright/test';
import { D, player, arrive, face, step } from './fights';
import { callTrip, camp, landed, publish } from './sail';

test('Perks: knock down, survive, roll, strike first and find treasure; and leveling up is a moment', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, ctx, errors } = await player(browser, 'Perky'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  // leveling up: big words, health back, and a button to the traits, since nobody is after you here
  // (read in one go: the words are only up for four seconds, and a slow machine takes that long over a screenshot)
  const up = (xp: number) => D(page, (D, xp) => { D.gainXP(xp); const e = document.querySelector('#lvUp')!, b = e.querySelector('button')!; return [e.querySelector('h2')!.textContent, e.querySelector('p')!.textContent, b.classList.contains('hide'), D.game.P.hp]; }, xp);
  await D(page, (D) => { D.game.P.hp = 40; }); expect(await up(120)).toEqual(['Level 2', '+2 skill pointsHealth refilled', false, 100]);
  await page.screenshot({ path: 'test-results/level-up.png' });
  // it goes away by itself, and says nothing about health you hadn't lost
  await expect(page.locator('#lvUp')).toHaveCount(0, { timeout: 30_000 }); expect((await up(130))[1]).toBe('+1 skill point');
  await D(page, (D) => { D.gainXP(400); document.querySelector<HTMLElement>('#lvUp button')!.click(); });
  await expect(page.locator('#pTr')).toBeVisible(); await expect(page.locator('#lvUp')).toHaveCount(0);
  await page.mouse.click(5, 300); await expect(page.locator('#mTraits')).toBeHidden();

  await publish('e2eperks', camp('Perk Cove')); await D(page, (D) => { D.game.P.inv[0] = 'sword'; }); await callTrip(page, 'e2eperks'); await landed(page, 'Perk Cove');
  await expect.poll(() => D(page, (D) => D.foes.length)).toBe(3);
  // only the first one is in this
  await D(page, (D) => { for (const f of D.foes.slice(1)) { f.pos.x += 60; f.home.x += 60; f.o.see = 0; } const f = D.foes[0]; f.o.hp = f.hp = 390; f.pers.agg = 0; f.pers.spd = .01; });
  const ready = `const f = D.foes[0], ME = D.ME, m = D.game.me; D.game.P.hp = 100; ME.en = 100; ME.stun = 0; f.dcd = 9; f.block = 0; f.hits = []; f.retreat = 0; f.cd = 9;`;

  // First strike: unhurt, it takes a critical hit; then not again (no other points, so no luck in it)
  await D(page, (D) => { D.game.P.tr = { acc: 5 }; D.TUNE.accCrit = 0; }); await face(page, 0, 'sword');
  await step(page, `const c = D.game.me.c; return c.swIn && !c.act`); await face(page, 0, 'sword');
  await step(page, ready + `if (f.hp < f.o.hp) return true; if (!m.c.act) D.swordAttack();`);
  expect(await D(page, (D) => D.foes[0].o.hp - D.foes[0].hp)).toBeGreaterThanOrEqual(21); // 12 to 15, times 1.75

  // Heavy finish: no knockdown without it, and with it the third swing in a row floors the enemy
  await D(page, (D) => { D.game.P.tr = { str: 5 }; });
  expect(await step(page, ready + `if (f.hp < 100) f.hp = 380; if (f.down > 0) return [f.c.emote?.k, f.stun > 0, ME.move]; const dx = m.pos.x - f.pos.x, dz = m.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1; m.pos.x = f.pos.x + dx / d * 1.4; m.pos.z = f.pos.z + dz / d * 1.4; m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); m.comboQ = true;`)).toEqual(['ko', true, 3]);
  await D(page, (D) => { D.game.me.comboQ = false; }); await page.screenshot({ path: 'test-results/knocked-down.png' });
  await step(page, `return !(D.foes[0].down > 0) && !D.foes[0].c.emote`); // and gets up again

  // Dodge roll: F, once you have it, goes through a blow
  await D(page, (D) => { D.game.P.tr = {}; D.ME.en = 100; D.ME.stun = 0; }); await page.keyboard.press('KeyF'); expect(await D(page, (D) => D.ME.roll)).toBeLessThanOrEqual(0);
  await D(page, (D) => { D.game.P.tr = { dex: 5 }; D.game.P.hp = 100; D.ME.stun = 0; D.ME.lunge = null; });
  await step(page, `const m = D.game.me; D.ME.stun = 0; return !(m.jy > 0) && D.ME.ko <= 0`);
  const from = await D(page, (D) => [D.game.me.pos.x, D.game.me.pos.z]);
  expect(await D(page, (D) => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'f' })); const was = D.game.P.hp; D.hurtMe(30, 1, 0); return [D.ME.roll > 0, D.game.P.hp === was]; })).toEqual([true, true]);
  await page.screenshot({ path: 'test-results/roll.png' }); await step(page, `return D.ME.roll <= 0 && !(D.game.me.jy > 0)`);
  expect(await D(page, (D, a) => Math.hypot(D.game.me.pos.x - a[0], D.game.me.pos.z - a[1]), from)).toBeGreaterThan(1);

  // Second wind: the blow that would knock you out leaves you a quarter of your health, once in a fight
  const blows = await D(page, (D) => { const P = D.game.P; P.tr = { hp: 5 }; P.hpMax = 150; P.hp = 10; D.ME.winded = false; D.hurtMe(50, 1, 0); const a = [P.hp, D.ME.ko > 0]; D.hurtMe(500, 1, 0); return [...a, P.hp, D.ME.ko > 0]; });
  expect(blows).toEqual([38, false, 0, true]);
  await step(page, `return D.ME.ko <= 0`); expect(await D(page, (D) => D.ME.winded)).toBe(false);

  // Lucky find: beaten with luck on your side, an enemy leaves a treasure in your pouch
  await D(page, (D) => { D.game.P.tr = { luck: 15 }; D.game.P.finds = {}; (window as any).__r = Math.random; Math.random = () => .1; const f = D.foes[0]; f.hp = 1; }); await face(page, 0, 'sword');
  await step(page, ready + `f.hp = Math.min(f.hp, 1); if (f.st === 'dead') return true; const dx = m.pos.x - f.pos.x, dz = m.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1; m.pos.x = f.pos.x + dx / d * 1.4; m.pos.z = f.pos.z + dz / d * 1.4; m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); if (!m.c.act) D.swordAttack();`);
  expect(await D(page, (D) => { Math.random = (window as any).__r; return Object.values(D.game.P.finds).length; })).toBe(1);
  expect(errors).toEqual([]); await ctx.close();
});
