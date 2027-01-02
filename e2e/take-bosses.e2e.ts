// The bosses you take apart, played for real: Knotroot, Queen Mark Two, the Lantern Dragon and Old Inkbeard.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { D, player, arrive, shot, hold, near, step } from './fights';
import { callTrip, landed, publish } from './sail';

const yard = (k: string, hp: number) => ({ name: 'Yard ' + k, blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: k + '01', k, n: 1, rad: 0, hp, see: 10, walk: 0, x: 24, z: 0, coin: 0 }] });
/** Has it do this now, at the player. */
const make = (id: string, aimed = false) => `{ const F = D.foes[0]; if (!F.c.act && !(F.b.slip > 0)) { F.st = 'fight'; F.who = D.NET.pid || D.game.P.id; F.cd = 3; F.yaw = Math.atan2(D.game.me.pos.x - F.pos.x, D.game.me.pos.z - F.pos.z); D.ev('ba', F, ['${id}'${aimed ? ', D.game.me.pos.x, D.game.me.pos.z' : ''}]); } }`;
const doing = (id: string, t: number) => `return D.foes[0].c.act?.k === 'b:${id}' && D.foes[0].c.act.t > ${t};`, swing = `if (!m.c.act) D.swordAttack();`, stay = `D.foes[0].stun = 1;`;
/** Stands where nothing it left on the ground is close. */
const clear = (r: number) => `const f = D.foes[0], m = D.game.me; if (!window.spot && !f.c.act) for (let a = 0; a < 6.3; a += .1) { const x = f.pos.x + Math.sin(a) * ${r}, z = f.pos.z + Math.cos(a) * ${r}; if (D.pits.every((p) => Math.hypot(p.x - x, p.z - z) > 3)) { window.spot = { x, z }; break; } } if (window.spot && !f.c.act) { m.pos.x = window.spot.x; m.pos.z = window.spot.z; }`;
async function visit(browser: Browser, k: string, hp: number, wk: string, pits: number) {
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2e' + k, yard(k, hp)); await callTrip(page, 'e2e' + k); await landed(page, 'Yard ' + k); await hold(page, wk); await expect.poll(() => D(page, (D) => D.pits.length), { timeout: 30_000 }).toBe(pits); return { page, errors };
}
/** Breaks all four parts, hits the soft spot, sees it whole again, and beats it. */
async function takeApart(page: Page, k: string, far: number, errors: string[]) {
  await step(page, near(0, far) + stay + swing + `return f.b.off === 3;`, 300_000); await page.waitForTimeout(350); await shot(page, k + '-two-off');
  await step(page, near(0, far) + stay + swing + `return f.b.open > 0;`, 300_000); await page.waitForTimeout(1000); await shot(page, k + '-down'); expect(await D(page, (D) => D.foes[0].b.off)).toBe(15);
  const hp = await D(page, (D) => D.foes[0].hp as number); await step(page, near(0, far) + swing + `return f.hp < ${hp};`);
  await step(page, `const m = D.game.me, f = D.foes[0]; m.pos.x = f.pos.x + 7; m.pos.z = f.pos.z; return f.b.open <= 0 && f.b.off === 0;`); await D(page, (D) => { D.foes[0].hp = 5; }); await step(page, near(0, far) + stay + swing + `return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.pits.length)).toBe(0); expect(errors).toEqual([]);
}
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('Knotroot: spikes from below, roots that hold you, a jump, and four roots to cut', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'knotroot', 850, 'sword', 0);
  await step(page, near(0, 2.4) + make('swat') + doing('swat', .64)); await shot(page, 'knotroot-swat');
  await step(page, near(0, 6) + make('spike', true) + doing('spike', 1.35)); await shot(page, 'knotroot-spike');
  await step(page, near(0, 5) + make('bind', true) + `return ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'knotroot-bind'); await step(page, stay + `D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, near(0, 7) + make('stomp') + doing('stomp', 1.6)); await shot(page, 'knotroot-stomp'); await step(page, `return !D.foes[0].c.act;`); await takeApart(page, 'knotroot', 2.6, errors);
});

test('Queen Mark Two: live wires, a beam, a magnet, a rocket jump, and legs she repairs', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'marktwo', 1100, 'dual', 4);
  const dmg = await D(page, (D) => { D.game.P.hp = 100; return 0; }); expect(dmg).toBe(0);
  await step(page, `const p = D.pits[3], m = D.game.me; ${stay} m.pos.x = p.x; m.pos.z = p.z; const top = p.g.getObjectByName('top'); window.on = window.on || top.visible; window.off = window.off || !top.visible; return window.on && window.off && top.visible;`); await shot(page, 'marktwo-wire');
  await step(page, `const p = D.pits.find(p => p.id === 4), m = D.game.me; ${stay} if (!p) return true; m.pos.x = p.x + 1.2; m.pos.z = p.z; m.yaw = -Math.PI / 2; D.ME.en = 100; D.ME.stun = 0; ${swing}`); // cut
  await step(page, near(0, 5) + make('beam') + doing('beam', 1.25)); await shot(page, 'marktwo-beam');
  await step(page, near(0, 6) + make('magnet') + `return ME.wrap > 0;`); await page.waitForTimeout(400); await shot(page, 'marktwo-magnet'); await step(page, stay + `D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, clear(7) + make('rocket') + doing('rocket', 1.8)); await shot(page, 'marktwo-rocket'); await expect.poll(() => D(page, (D) => D.pits.length)).toBeGreaterThan(3);
  await step(page, near(0, 2.8) + stay + swing + `return f.b.off === 1;`); await D(page, (D) => { D.foes[0].b.hide = D.game.T - 11; }); await step(page, `const m = D.game.me, f = D.foes[0]; f.st = 'fight'; m.pos.x = f.pos.x + 8; m.pos.z = f.pos.z; f.cd = 2; return f.b.off === 0;`); // she mends it
  await takeApart(page, 'marktwo', 2.8, errors);
});

test('The Lantern Dragon: fires, a coil, a swoop that sets it alight, and lanterns to cut off', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'lantern', 950, 'katana', 4);
  await step(page, near(0, 5) + make('breath', true) + doing('breath', .92)); await shot(page, 'lantern-breath'); await expect.poll(() => D(page, (D) => D.pits.length)).toBeGreaterThan(4);
  await step(page, near(0, 4) + make('coil', true) + `return ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'lantern-coil'); await step(page, stay + `D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, `const f = D.foes[0], m = D.game.me, p = D.pits[1]; if (f.b.slip > 1.5) return true; m.pos.x = p.x; m.pos.z = p.z;` + make('dart')); await page.waitForTimeout(300); await shot(page, 'lantern-alight'); await takeApart(page, 'lantern', 2.6, errors);
});

test('Old Inkbeard: ink, tentacles that slap and hold you, sinking and coming up elsewhere, and the bald spot', async ({ browser }) => {
  test.setTimeout(900_000); const { page, errors } = await visit(browser, 'inkbeard', 1000, 'cutlass', 4);
  await step(page, near(0, 4) + make('slap', true) + doing('slap', .92)); await shot(page, 'inkbeard-slap');
  await step(page, near(0, 4) + make('snatch', true) + `return ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'inkbeard-snatch'); await step(page, stay + `D.swordAttack(); return D.ME.wrap <= 0;`);
  await step(page, clear(7) + make('squirt', true) + `return D.pits.length > 4;`); await page.waitForTimeout(400); await shot(page, 'inkbeard-ink');
  await step(page, near(0, 8) + `window.was = window.was || { x: f.pos.x, z: f.pos.z };` + make('sink') + doing('sink', 1.7)); await shot(page, 'inkbeard-sunk'); await step(page, `const f = D.foes[0]; return !f.c.act && Math.hypot(f.pos.x - window.was.x, f.pos.z - window.was.z) > 3;`); await shot(page, 'inkbeard-up'); await takeApart(page, 'inkbeard', 3.2, errors);
});
