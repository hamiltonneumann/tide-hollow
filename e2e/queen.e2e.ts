// The two bosses, played for real: Queen Silkmaw's webs and legs, and The Hollow's light, tide and storm.
import { test, expect } from '@playwright/test';
import { D, player, arrive, shot, hold, near, caught, step } from './fights';
import { callTrip, landed, publish } from './sail';

const court = { name: 'Court', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'queen001', k: 'silkmaw', n: 1, rad: 0, hp: 900, see: 10, x: 28, z: 0, coin: 0 }, { i: 'giant001', k: 'hollow', n: 1, rad: 0, hp: 1500, see: 11, x: -28, z: 0, coin: 0 }] };

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('Queen Silkmaw: webs, a wrapping, a drop from above, and legs that break', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ecourt', court); await callTrip(page, 'e2ecourt'); await landed(page, 'Court'); await hold(page, 'dual');
  await expect.poll(() => D(page, (D) => D.webs.length), { timeout: 30_000 }).toBe(8);
  // a web slows you, she feels you on it, and a swing cuts it
  await step(page, `const w = D.webs[7], m = D.game.me; m.pos.x = w.x; m.pos.z = w.z; return D.ME.web > 0 && D.foes[0].st === 'fight';`); await shot(page, 'web');
  await step(page, `const m = D.game.me, w = D.webs.find(w => w.id === 8); if (!w) return true; D.ME.en = 100; D.ME.stun = 0; m.pos.x = w.x + 1; m.pos.z = w.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`);
  // caught in one she spits, or under her when she drops, you're wrapped up until you've wriggled free
  await step(page, caught, 300_000); expect(await D(page, (D) => D.wraps.size)).toBe(1); await page.waitForTimeout(250); await shot(page, 'wrapped');
  await step(page, `D.swordAttack(); return D.ME.wrap <= 0;`); await expect.poll(() => D(page, (D) => D.wraps.size), { timeout: 2000 }).toBe(0);
  await step(page, near(0, 7) + `return f.c.act && f.c.act.k === 'b:climb' && f.c.act.t > 1.9;`); await shot(page, 'climb');
  // four broken legs and she's over
  await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.legs === 2;`); await shot(page, 'legs');
  await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.open > 0;`); const hp = await D(page, (D) => D.foes[0].hp); await page.waitForTimeout(700); await shot(page, 'fallen');
  await D(page, (D) => { D.foes[0].hp = 30; Math.random = () => .01; /* the 3 in 100 times it leaves a Legendary */ }); await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.st === 'dead';`); expect(hp).toBeLessThan(900);
  await expect.poll(() => D(page, (D) => [...D.game.drops].some((d: any) => d.lv === 3))).toBe(true); expect(errors).toEqual([]);
});

test('The Hollow: a light that says what hurts it, a slam, the tide, and a storm', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ecourt', court); await callTrip(page, 'e2ecourt'); await landed(page, 'Court'); await hold(page, 'sword');
  await D(page, (D) => { D.game.me.pos.x = -19; D.game.me.pos.z = 0; }); await step(page, near(1, 6) + `f.yaw = f.st === 'idle' ? Math.PI / 2 : f.yaw; return f.c.act && f.c.act.k === 'b:slam' && f.c.act.t > .8;`); await shot(page, 'slam');
  // the right colour does over four times what the wrong one does
  const blow = async (lamp: number) => { await step(page, `const f = D.foes[1]; f.b.lamp = ${lamp}; f.b.lampT = 60; window.was = f.hp; return true;`); await step(page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return f.hp < window.was;`); return D(page, (D) => (window as any).was - D.foes[1].hp) as Promise<number>; };
  const dim = await blow(0), lit = await blow(1); expect(lit).toBeGreaterThan(dim * 2);
  // the second stage: the water costs you energy, a plank keeps you out of it
  await D(page, (D) => { D.foes[1].hp = 900; }); await step(page, `return D.tides.length && D.tides[0].k >= 1;`); await step(page, `const t = D.tides[0], m = D.game.me; m.pos.x = t.f.home.x + 11.8; m.pos.z = t.f.home.z; return D.ME.wet > 0;`); await shot(page, 'tide');
  await step(page, `const t = D.tides[0], m = D.game.me, r = t.rafts.find(r => r.down <= 0); m.pos.x = r.x; m.pos.z = r.z; return D.ME.wet <= 0;`); await shot(page, 'plank');
  // the last: a storm, and creatures you've met
  await D(page, (D) => { D.foes[1].hp = 450; }); await step(page, `D.game.me.pos.x = D.foes[1].home.x + 10; D.game.me.pos.z = D.foes[1].home.z; return D.foes[1].b.kids.every(i => D.foes[i].st !== 'dead');`); await page.waitForTimeout(1200); await shot(page, 'storm'); expect(await D(page, (D) => D.AREA.storm)).toBe(true);
  await D(page, (D) => { D.foes[1].hp = 5; D.foes[1].b.lamp = 1; Math.random = () => .01; /* the 3 in 100 times it leaves a Legendary */ }); await step(page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.foes[1].b.kids.every((i: number) => D.foes[i].st === 'dead') && !D.AREA.storm)).toBe(true);
  await expect.poll(() => D(page, (D) => [...D.game.drops].some((d: any) => d.lv === 3))).toBe(true); expect(errors).toEqual([]);
});
