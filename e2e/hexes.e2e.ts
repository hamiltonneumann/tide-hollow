// Caplings, a Stonewing, a Hexcowl and Grumbolt, played for real: each one's trick and what beats it, alone and with a friend.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, st, shot, frames, hold } from './fights';
import { callTrip, landed, publish, stand } from './sail';

/** Four more, each far from the others. */
const lair = { name: 'Lair', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'caps0001', k: 'capling', n: 1, rad: 0, hp: 40, x: 30, z: 0, coin: 0 }, { i: 'stone001', k: 'stonewing', n: 1, rad: 0, hp: 150, see: 9, x: -30, z: 0, coin: 0 }, { i: 'hexer001', k: 'hexcowl', n: 1, rad: 0, hp: 90, see: 9, walk: 0, x: 0, z: 30, coin: 0 }, { i: 'ogre0001', k: 'grumbolt', n: 1, rad: 0, hp: 350, see: 9, walk: 0, x: 0, z: -30, coin: 0 }, { i: 'grubs002', k: 'grubbin', n: 2, rad: 1.5, hp: 30, see: 9, walk: 0, x: 0, z: -33, coin: 0 }] };

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('Caplings, a Stonewing, a Hexcowl and Grumbolt each have a trick too', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2elair', lair); await callTrip(page, 'e2elair'); await landed(page, 'Lair'); await hold(page, 'greatsword');
  // a Capling is one more mushroom until you're beside it; its cloud turns your controls around
  await D(page, (D) => { D.game.me.pos.set(24, D.game.me.pos.y, 0); }); await page.waitForTimeout(1200); expect(await st(page, 0)).toBe('idle');
  await frames(page, (D) => { const m = D.game.me.pos; m.x = 28.5; m.z = 0; return D.ME.dizzy > 0; }); await shot(page, 'cloud');
  // a Stonewing keeps still while you face it, swoops when you turn your back, and drops when you spin round
  await D(page, (D) => { const m = D.game.me; m.pos.set(-24, m.pos.y, 0); m.yaw = -Math.PI / 2; }); await expect.poll(() => st(page, 1), { timeout: 40_000 }).toBe('fight'); await page.waitForTimeout(1500);
  expect(await D(page, (D) => [D.foes[1].b.stone, Math.round(D.foes[1].pos.x)].join())).toBe('true,-30'); await shot(page, 'statue');
  await frames(page, (D) => { const f = D.foes[1], m = D.game.me; m.yaw = Math.PI / 2; return f.c.act && f.c.act.k === 'b:swoop' && f.c.act.t > .5; }); await shot(page, 'swoop');
  await frames(page, (D) => { const f = D.foes[1], m = D.game.me; m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); return f.b.open > 0 || f.c.act?.t > 1.1; });
  if (!await D(page, (D) => D.foes[1].b.open > 0)) await frames(page, (D) => { const f = D.foes[1], m = D.game.me, up = f.c.act && f.c.act.k === 'b:swoop' && f.c.act.t > .4; m.pos.set(-24, m.pos.y, 0); m.yaw = Math.atan2(f.pos.x + (up ? 0 : 0) - m.pos.x, f.pos.z - m.pos.z) + (up ? 0 : Math.PI); return f.b.open > 0; }); // on a slow machine it can have arrived already: once more
  await page.waitForTimeout(400); await shot(page, 'dropped');
  // a Hexcowl's magic goes back to it, and stuns it
  await hold(page, 'sword'); await D(page, (D) => { const m = D.game.me; m.pos.set(0, m.pos.y, 24); m.yaw = 0; D.foes[2].yaw = Math.PI; /* it's looking your way */ });
  await frames(page, (D) => { const f = D.foes[2], m = D.game.me, b = D.bolts.find((b: any) => !b.back); if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) > 9) m.pos.set(f.pos.x, m.pos.y, f.pos.z - 6); D.ME.en = 100; D.ME.stun = 0; if (b && Math.hypot(b.x - m.pos.x, b.z - m.pos.z) < 3 && !m.c.act) D.swordAttack(); return D.bolts.some((b: any) => b.back); }); await shot(page, 'sentback');
  await frames(page, (D) => D.foes[2].b.open > 0); expect(await D(page, (D) => D.foes[2].hp)).toBeLessThan(90); await page.waitForTimeout(300); await shot(page, 'stunned');
  // Grumbolt throws a Grubbin, shakes the ground, and a katana cuts the club while it's stuck
  await hold(page, 'katana'); await D(page, (D) => { D.game.me.pos.set(0, D.game.me.pos.y, -22); D.game.me.yaw = Math.PI; });
  await frames(page, (D) => { const f = D.foes[3], m = D.game.me; for (const q of D.foes.slice(3)) if (q.st === 'idle') q.yaw = Math.atan2(m.pos.x - q.pos.x, m.pos.z - q.pos.z); /* they've seen you */ if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) < 6) m.pos.z += .2; return D.foes.some((q: any) => q.c.act && q.c.act.k === 'b:thrown' && q.c.act.t > .8); }); await shot(page, 'thrown');
  await frames(page, (D) => { const f = D.foes[3], m = D.game.me, a = f.c.act, d = Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z); for (const q of D.foes.slice(4)) if (q.st !== 'dead') { q.b.panic = 1; q.st = 'fight'; } if (d > 3 || d < 1.8) m.pos.set(f.pos.x + Math.sin(f.yaw) * 2.4, m.pos.y, f.pos.z + Math.cos(f.yaw) * 2.4); D.ME.en = 100; D.ME.stun = 0; m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); if (a && a.k === 'b:quake' && a.t > 1.02 && !m.c.act) D.swordAttack(); return f.b.club < 3; }, 90_000); await shot(page, 'club');
  expect(errors).toEqual([]);
});

test('two players: the tricks of the next four work for the one who joined, and both see them', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2elair2', { ...lair, name: 'Shared Lair' }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2elair2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Lair'); await landed(B.page, 'Shared Lair');
  // a Capling makes only the one beside it dizzy
  await frames(B.page, (D) => { const m = D.game.me.pos; m.x = 28.5; m.z = 0; return D.ME.dizzy > 0; }, long); expect(await D(A.page, (D) => D.ME.dizzy)).toBe(0);
  // a Stonewing goes by where the guest is looking, and drops on both screens
  await D(B.page, (D) => { const m = D.game.me; m.pos.set(-24, m.pos.y, 0); m.yaw = -Math.PI / 2; }); await expect.poll(() => st(A.page, 1), { timeout: 180_000 }).toBe('fight');
  await frames(B.page, (D) => { const f = D.foes[1], m = D.game.me, up = f.c.act && f.c.act.k === 'b:swoop' && f.c.act.t > .4; m.pos.set(-24, m.pos.y, 0); m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z) + (up ? 0 : Math.PI); return f.b.open > 0; }, long); await expect.poll(() => D(A.page, (D) => D.foes[1].b.open > 0)).toBe(true);
  // the guest sends magic back: it stuns the Hexcowl for both, and hurts it once
  await hold(B.page, 'sword'); await D(B.page, (D) => { const m = D.game.me; m.pos.set(0, m.pos.y, 24); m.yaw = 0; }); for (const p of [A.page, B.page]) await D(p, (D) => { D.foes[2].yaw = Math.PI; });
  await frames(B.page, (D) => { const f = D.foes[2], m = D.game.me, b = D.bolts.find((b: any) => !b.back); if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) > 9) m.pos.set(f.pos.x, m.pos.y, f.pos.z - 6); D.ME.en = 100; D.ME.stun = 0; if (b && Math.hypot(b.x - m.pos.x, b.z - m.pos.z) < 3 && !m.c.act) D.swordAttack(); return f.b.open > 0; }, long);
  await expect.poll(() => D(A.page, (D) => D.foes[2].b.open > 0)).toBe(true); const hp = (p: Page) => D(p, (D) => D.foes[2].hp as number); await expect.poll(() => hp(B.page), { timeout: 60_000 }).toBeLessThan(90); /* the guest hears it's stunned first, and its health with the next update */ await expect(async () => expect(await hp(A.page)).toBe(await hp(B.page))).toPass({ timeout: 60_000 });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
