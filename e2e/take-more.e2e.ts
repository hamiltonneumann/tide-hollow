// More of the enemies you take apart, played for real: Duchess Honeysting in the air, in her honey and with her wax, and Klonk's fists, oil and hatch.
import { test, expect, type Browser } from '@playwright/test';
import { D, player, arrive, shot, hold, near, step } from './fights';
import { callTrip, landed, publish } from './sail';

const yard = (k: string, hp: number) => ({ name: 'Yard ' + k, blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: k + '01', k, n: 1, rad: 0, hp, see: 10, walk: 0, x: 24, z: 0, coin: 0 }] });
const make = (id: string, at = '') => `{ const F = D.foes[0]; if (!F.c.act && !(F.b.slip > 0)) { F.st = 'fight'; F.who = D.NET.pid || D.game.P.id; F.cd = 3; D.ev('ba', F, ['${id}'${at && ', ' + at}]); } }`;
const here = 'D.game.me.pos.x, D.game.me.pos.z', swing = `if (!m.c.act) D.swordAttack();`;
/** Stands at a spot this far from it that's well clear of its puddles, or in the middle of one of them. */
const clear = (r: number) => `const f = D.foes[0], m = D.game.me; if (!window.spot && !f.c.act) for (let a = 0; a < 6.3; a += .1) { const x = f.pos.x + Math.sin(a) * ${r}, z = f.pos.z + Math.cos(a) * ${r}; if ([1, .75, .5, .25].every(u => D.pits.every((p) => Math.hypot(p.x - f.pos.x - (x - f.pos.x) * u, p.z - f.pos.z - (z - f.pos.z) * u) > 2))) { window.spot = { x, z }; break; } } if (window.spot && !f.c.act) { m.pos.x = window.spot.x; m.pos.z = window.spot.z; }`;
async function visit(browser: Browser, k: string, hp: number, wk: string) {
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2e' + k, yard(k, hp)); await callTrip(page, 'e2e' + k); await landed(page, 'Yard ' + k); await hold(page, wk); await expect.poll(() => D(page, (D) => D.pits.length), { timeout: 30_000 }).toBe(4); return { page, errors };
}
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('Duchess Honeysting: out of reach until she stings, stuck in her own honey, wax, and four wings to break', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'duchess', 350, 'dual');
  // while she's up there a blade doesn't reach her
  await step(page, near(0, 2) + `f.stun = 1; window.n = (window.n || 0) + (m.c.act ? 0 : 1); ${swing} return window.n > 4;`); expect(await D(page, (D) => D.foes[0].hp)).toBe(350); await shot(page, 'duchess-high');
  await step(page, `const p = D.pits[3], m = D.game.me; m.pos.x = p.x; m.pos.z = p.z; D.foes[0].stun = 1; return D.ME.honey > 0;`); await shot(page, 'honey');
  await step(page, near(0, 2.4) + make('jab', here) + `return f.c.act?.k === 'b:jab' && f.c.act.t > .95;`); await shot(page, 'jab');
  await step(page, `const f = D.foes[0], m = D.game.me; if (!f.c.act) { m.pos.x = f.pos.x + 5; m.pos.z = f.pos.z; }` + make('seal', here) + `return D.ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'wax'); await step(page, `D.foes[0].stun = 1; D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, clear(6) + make('dive') + `return f.c.act?.k === 'b:dive' && f.c.act.t > 1.5;`); await shot(page, 'dive'); await expect.poll(() => D(page, (D) => D.pits.length)).toBeGreaterThan(4);
  await step(page, `const f = D.foes[0], m = D.game.me, p = D.pits[1]; if (f.b.slip > 1.5) return true; m.pos.x = p.x; m.pos.z = p.z;` + make('dive')); await page.waitForTimeout(400); await shot(page, 'honey-stuck');
  // stuck, she can be cut; then the rest, whenever she's low enough
  await step(page, near(0, 2) + swing + `return f.b.off > 0;`); expect(await D(page, (D) => D.foes[0].hp)).toBeLessThan(350); await step(page, near(0, 2.2) + swing + `return f.b.off === 3;`, 300_000); await page.waitForTimeout(400); await shot(page, 'two-wings');
  await step(page, near(0, 2.2) + swing + `return f.b.open > 0;`, 300_000); await page.waitForTimeout(900); await shot(page, 'duchess-down'); await step(page, `return D.foes[0].b.open <= 0 && D.foes[0].b.off === 0;`);
  // an arrow reaches her up there
  await D(page, (D) => { const P = D.game.P, f = D.foes[0], m = D.game.me; P.inv[0] = P.eq = 'bow'; P.inv[1] = 'arrows'; P.quiver = true; f.hp = 350; f.stun = 99; m.pos.x = f.pos.x + 7; m.pos.z = f.pos.z; m.yaw = -Math.PI / 2; D.ME.en = 100; D.ME.stun = 0; D.ME.tired = false; }); await page.waitForTimeout(800);
  await expect(async () => { await D(page, (D) => { D.game.P.hp = 100; D.ME.en = 100; D.foes[0].stun = 99; }); await page.keyboard.down('KeyE'); await page.waitForTimeout(1500); await shot(page, 'bow'); await page.keyboard.up('KeyE'); await expect.poll(() => D(page, (D) => D.foes[0].hp), { timeout: 3000 }).toBeLessThan(350); }).toPass({ timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('Klonk: fists on springs that reel you in, oil you slide on, a charge that ends on its back, and the hatch', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'klonk', 360, 'greatsword');
  await step(page, `const p = D.pits[3], m = D.game.me; m.pos.x = p.x; m.pos.z = p.z; D.foes[0].stun = 1; return D.ME.oil > 0;`); await shot(page, 'oil');
  await step(page, near(0, 4) + make('punch', here) + `return f.c.act?.k === 'b:punch' && f.c.act.t > .74;`); await shot(page, 'punch');
  await step(page, near(0, 4.4) + make('reel', here) + `return ME.wrap > 0;`); await page.waitForTimeout(500); await shot(page, 'reel'); expect(await D(page, (D) => Math.hypot(D.game.me.pos.x - D.foes[0].pos.x, D.game.me.pos.z - D.foes[0].pos.z))).toBeLessThan(3.6); await step(page, `D.foes[0].stun = 1; D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, clear(7) + make('charge') + `return f.c.act?.k === 'b:charge' && f.c.act.t > 1.8;`); await shot(page, 'charge'); await expect.poll(() => D(page, (D) => D.pits.length)).toBeGreaterThan(4);
  // a puddle between the two of you
  await step(page, `const f = D.foes[0], m = D.game.me; if (f.b.slip > 1.5) return true; if (!f.c.act) { let q = null, bd = 99; for (const p of D.pits) { const d = Math.hypot(p.x - f.pos.x, p.z - f.pos.z); if (d > 2.6 && d < bd) { bd = d; q = p; } } if (q) { m.pos.x = f.pos.x + (q.x - f.pos.x) / bd * (bd + 3); m.pos.z = f.pos.z + (q.z - f.pos.z) / bd * (bd + 3); } }` + make('charge')); await page.waitForTimeout(500); await shot(page, 'slipped');
  await step(page, near(0, 2.4) + swing + `return f.b.off === 3;`); await page.waitForTimeout(400); await shot(page, 'no-head'); await step(page, near(0, 2.4) + swing + `return f.b.open > 0;`); await page.waitForTimeout(900); await shot(page, 'hatch');
  await step(page, `return D.foes[0].b.open <= 0 && D.foes[0].b.off === 0;`); await D(page, (D) => { D.foes[0].hp = 5; }); await step(page, near(0, 2.4) + swing + `return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.pits.length)).toBe(0); expect(errors).toEqual([]);
});
