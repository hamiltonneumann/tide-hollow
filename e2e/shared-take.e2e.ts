// Dustail and Sir Clatter with a friend: one frees the other, and both see the same pits, broken parts and kicked pieces.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, hold, near, step } from './fights';
import { callTrip, landed, publish, stand } from './sail';

const yard = { name: 'Shared Yard', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'dust0001', k: 'dustail', n: 1, rad: 0, hp: 380, see: 10, walk: 0, x: 28, z: 0, coin: 0 }, { i: 'clat0001', k: 'clatter', n: 1, rad: 0, hp: 320, see: 10, walk: 0, x: -28, z: 0, coin: 0 }] };
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('two players: one cuts the other out of the claw, and both see the same pits, parts and pieces', async ({ browser }) => {
  test.setTimeout(1_800_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2eyard2', yard); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2eyard2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Yard'); await landed(B.page, 'Shared Yard');
  await hold(A.page, 'sword'); await hold(B.page, 'dual'); const pits = (p: Page) => D(p, (D) => D.pits.map((q: any) => q.id + ':' + q.x.toFixed(1)).sort().join()); await expect.poll(() => D(A.page, (D) => D.pits.length)).toBe(4); expect(await pits(A.page)).toBe(await pits(B.page));
  // it grabs the guest, and the host cuts them out
  await D(A.page, (D) => { D.game.me.pos.x = 10; D.game.me.pos.z = 26; });
  const held = step(B.page, near(0, 2.2) + `return ME.wrap > 0;`, 600_000);
  await step(A.page, `const F = D.foes[0], b = D.game.bots[0]; if (!F.c.act && D.wraps.size === 0) { F.st = 'fight'; F.who = b.id; F.cd = 3; D.ev('ba', F, ['grip']); } return D.wraps.size > 0;`, 600_000); await held;
  for (const p of [A.page, B.page]) await step(p, `if (D.ME.wrap > 0) D.ME.wrap = 60; for (const w of D.wraps.values()) w.t = 60; D.foes[0].stun = 8; return true;`);
  await step(A.page, `const [id] = [...D.wraps.keys()], b = D.game.bots.find(b => b.id === id), m = D.game.me; if (!b) return D.wraps.size === 0; D.foes[0].stun = 2; D.ME.en = 100; D.ME.stun = 0; if (D.ME.wrap > 0) D.ME.wrap = .01; m.pos.x = b.pos.x + 1.2; m.pos.z = b.pos.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`, long);
  await expect.poll(() => D(B.page, (D) => D.ME.wrap)).toBe(0); await D(A.page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 0; });
  // the guest breaks all four parts, and it's over for both
  await step(B.page, near(0, 2.4) + `if (!m.c.act) D.swordAttack(); return f.b.open > 0;`, long); await expect.poll(() => D(A.page, (D) => [D.foes[0].b.off, D.foes[0].b.open > 0].join()), { intervals: [50] }).toBe('15,true');
  // the guest knocks a piece off Sir Clatter and kicks it, and it lies in the same place for both
  await step(B.page, near(1, 2.2) + `if (!m.c.act && !D.pieces.length) D.swordAttack(); return D.pieces.length > 0;`, long);
  await step(B.page, `const p = D.pieces[0], f = D.foes[1], m = D.game.me; if (!p) return false; const dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz) || 1; if (p.t > .7) { m.pos.x = p.x - dx / d * .5; m.pos.z = p.z - dz / d * .5; } if (d > 5) { m.pos.x = 0; m.pos.z = 0; return true; }`, long);
  const spot = (p: Page) => D(p, (D) => D.pieces.map((q: any) => [q.i, q.x, q.z])); await expect(async () => { const [a, b] = await Promise.all([spot(A.page), spot(B.page)]); expect(a.length).toBeGreaterThan(0); expect(Math.hypot(a[0][1] - b[0][1], a[0][2] - b[0][2])).toBeLessThan(1); }).toPass({ timeout: 8000, intervals: [100] });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});

test('two players: one frees the other from Klonk\'s fist, and both see Duchess Honeysting stuck in her honey', async ({ browser }) => {
  test.setTimeout(1_800_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2eyard3', { ...yard, name: 'Third Yard', foes: [{ ...yard.foes[0], i: 'klon0001', k: 'klonk', hp: 360 }, { ...yard.foes[1], i: 'duch0001', k: 'duchess', hp: 350 }] }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2eyard3'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Third Yard'); await landed(B.page, 'Third Yard');
  await hold(A.page, 'sword'); await hold(B.page, 'dual'); await D(A.page, (D) => { D.game.me.pos.x = 10; D.game.me.pos.z = 26; });
  /** The host has it do this at the guest, until something is so. */
  const makes = (i: number, id: string, aimed: boolean, until: string) => step(A.page, `const F = D.foes[${i}], b = D.game.bots[0]; if (!F.c.act && !(F.b.slip > 0) && D.wraps.size === 0) { F.st = 'fight'; F.who = b.id; F.cd = 3; D.ev('ba', F, ['${id}'${aimed ? ', b.pos.x, b.pos.z' : ''}]); } return ${until};`, 600_000);
  const held = step(B.page, near(0, 4) + `return ME.wrap > 0;`, 600_000); await makes(0, 'reel', true, 'D.wraps.size > 0'); await held;
  for (const p of [A.page, B.page]) await step(p, `if (D.ME.wrap > 0) D.ME.wrap = 60; for (const w of D.wraps.values()) w.t = 60; D.foes[0].stun = 8; return true;`);
  await step(A.page, `const [id] = [...D.wraps.keys()], b = D.game.bots.find(b => b.id === id), m = D.game.me; if (!b) return D.wraps.size === 0; D.foes[0].stun = 2; D.ME.en = 100; D.ME.stun = 0; if (D.ME.wrap > 0) D.ME.wrap = .01; m.pos.x = b.pos.x + 1.2; m.pos.z = b.pos.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`, long);
  await expect.poll(() => D(B.page, (D) => D.ME.wrap)).toBe(0); await D(A.page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 0; });
  // she dives at the guest, who stands in her honey
  const stuck = step(B.page, `const p = D.pits.find((p) => p.f === D.foes[1]), m = D.game.me; m.pos.x = p.x; m.pos.z = p.z; return D.foes[1].b.slip > 0;`, 600_000); await makes(1, 'dive', false, 'F.b.slip > 0'); await stuck;
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});

test('two players: one frees the other from the Lantern Dragon\'s coil, and both see Queen Mark Two\'s wires and broken legs', async ({ browser }) => {
  test.setTimeout(1_800_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2eyard4', { ...yard, name: 'Fourth Yard', foes: [{ ...yard.foes[0], i: 'lant0001', k: 'lantern', hp: 950 }, { ...yard.foes[1], i: 'mark0001', k: 'marktwo', hp: 1100 }] }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2eyard4'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Fourth Yard'); await landed(B.page, 'Fourth Yard');
  await hold(A.page, 'sword'); await hold(B.page, 'dual'); const pits = (p: Page) => D(p, (D) => D.pits.map((q: any) => q.id + ':' + q.x.toFixed(1)).sort().join()); await expect.poll(() => D(A.page, (D) => D.pits.length)).toBe(8); expect(await pits(A.page)).toBe(await pits(B.page));
  await D(A.page, (D) => { D.game.me.pos.x = 10; D.game.me.pos.z = 26; });
  const held = step(B.page, near(0, 4) + `return ME.wrap > 0;`, 600_000);
  await step(A.page, `const F = D.foes[0], b = D.game.bots[0]; if (!F.c.act && !(F.b.slip > 0) && D.wraps.size === 0) { F.st = 'fight'; F.who = b.id; F.cd = 3; D.ev('ba', F, ['coil', b.pos.x, b.pos.z]); } return D.wraps.size > 0;`, 600_000); await held;
  for (const p of [A.page, B.page]) await step(p, `if (D.ME.wrap > 0) D.ME.wrap = 60; for (const w of D.wraps.values()) w.t = 60; D.foes[0].stun = 8; return true;`);
  await step(A.page, `const [id] = [...D.wraps.keys()], b = D.game.bots.find(b => b.id === id), m = D.game.me; if (!b) return D.wraps.size === 0; D.foes[0].stun = 2; D.ME.en = 100; D.ME.stun = 0; if (D.ME.wrap > 0) D.ME.wrap = .01; m.pos.x = b.pos.x + 1.2; m.pos.z = b.pos.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`, long);
  await expect.poll(() => D(B.page, (D) => D.ME.wrap)).toBe(0); await D(A.page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 0; });
  // the guest takes her legs off, and she's down for both
  await step(B.page, near(1, 2.8) + `f.stun = 1; if (!m.c.act) D.swordAttack(); return f.b.open > 0;`, long); await expect.poll(() => D(A.page, (D) => [D.foes[1].b.off, D.foes[1].b.open > 0].join()), { intervals: [50] }).toBe('15,true');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
