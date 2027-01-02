// The enemies you take apart, played for real: Dustail's quicksand, claws and burrowing, and Sir Clatter's pieces, leap and helmet.
import { test, expect } from '@playwright/test';
import { D, player, arrive, shot, hold, near, step } from './fights';
import { callTrip, landed, publish } from './sail';

const yard = { name: 'Yard', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'dust0001', k: 'dustail', n: 1, rad: 0, hp: 380, see: 10, walk: 0, x: 28, z: 0, coin: 0 }, { i: 'clat0001', k: 'clatter', n: 1, rad: 0, hp: 320, see: 10, walk: 0, x: -28, z: 0, coin: 0 }] };
/** Has it do this, now, at the player. */
const make = (i: number, id: string, aimed = false) => `const F = D.foes[${i}]; if (!F.c.act) { F.st = 'fight'; F.who = D.NET.pid || D.game.P.id; F.cd = 3; D.ev('ba', F, ['${id}'${aimed ? ', D.game.me.pos.x, D.game.me.pos.z' : ''}]); }`;
const swing = `if (!m.c.act) D.swordAttack();`;

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('Dustail: quicksand, a claw that holds you, coming up from below, and four parts to break', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2eyard', yard); await callTrip(page, 'e2eyard'); await landed(page, 'Yard'); await hold(page, 'dual');
  await expect.poll(() => D(page, (D) => D.pits.length), { timeout: 30_000 }).toBe(4);
  await step(page, `const p = D.pits[3], m = D.game.me; if (!window.inn) { window.inn = 1; m.pos.x = p.x + 1.3; m.pos.z = p.z; } return D.ME.sand > 0 && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < .8;`); await shot(page, 'pit'); // it pulls you to the middle
  await step(page, near(0, 2.2) + make(0, 'sting', true) + `return f.c.act?.k === 'b:sting' && f.c.act.t > .7;`); await shot(page, 'sting');
  await step(page, near(0, 2.2) + make(0, 'grip') + `return ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'grip'); await step(page, `D.swordAttack(); return D.ME.wrap <= 0;`); await expect.poll(() => D(page, (D) => D.wraps.size), { timeout: 5000 }).toBe(0);
  // coming up through clear ground leaves a new pit; coming up in one of its own, it sticks fast
  const clear = `const f = D.foes[0], m = D.game.me; if (!window.spot && !f.c.act) for (let a = 0; a < 6.3; a += .2) { const x = f.pos.x + Math.sin(a) * 6, z = f.pos.z + Math.cos(a) * 6; if (D.pits.every((p) => Math.hypot(p.x - x, p.z - z) > 3.4)) { window.spot = { x, z }; break; } } if (window.spot && !f.c.act) { m.pos.x = window.spot.x; m.pos.z = window.spot.z; }`;
  await step(page, clear + make(0, 'dig') + `return f.c.act?.k === 'b:dig' && f.c.act.t > 1.8;`); await shot(page, 'dig'); await expect.poll(() => D(page, (D) => D.pits.length), { timeout: 20_000 }).toBeGreaterThan(4); await shot(page, 'dug');
  await step(page, `const f = D.foes[0], m = D.game.me, p = D.pits[1]; if (f.stun > 1.2) return true; if (!f.c.act || f.c.act.k === 'b:dig') { m.pos.x = p.x; m.pos.z = p.z; }` + make(0, 'dig')); await shot(page, 'stuck');
  await step(page, near(0, 2.4) + swing + `return f.b.off === 3;`); await page.waitForTimeout(500); await shot(page, 'two-off');
  await step(page, near(0, 2.4) + swing + `return f.b.open > 0;`); await page.waitForTimeout(900); await shot(page, 'flipped'); expect(await D(page, (D) => D.foes[0].b.off)).toBe(15);
  await step(page, `return D.foes[0].b.open <= 0 && D.foes[0].b.off === 0;`); // whole again
  await D(page, (D) => { D.foes[0].hp = 5; }); await step(page, near(0, 2.4) + swing + `return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.pits.length)).toBe(0); expect(errors).toEqual([]);
});

test('Sir Clatter: pieces that hop back unless they are kicked, a leap, and a helmet over your head', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2eyard', yard); await callTrip(page, 'e2eyard'); await landed(page, 'Yard'); await hold(page, 'sword'); await D(page, (D) => { D.game.me.pos.x = -20; D.game.me.pos.z = 0; });
  await step(page, near(1, 2.4) + make(1, 'slash') + `return f.c.act?.k === 'b:slash' && f.c.act.t > .55;`); await shot(page, 'slash');
  await step(page, near(1, 6) + make(1, 'leap') + `return f.c.act?.k === 'b:leap' && f.c.act.t > 1.6;`); await shot(page, 'leap');
  await step(page, `const f = D.foes[1], m = D.game.me, d = Math.hypot(m.pos.x - f.pos.x, m.pos.z - f.pos.z); if (!f.c.act && (d < 4 || d > 8)) { m.pos.x = f.pos.x + 5; m.pos.z = f.pos.z; }` + make(1, 'lob', true) + `return D.ME.wrap > 0;`); await page.waitForTimeout(250); await shot(page, 'helmet'); await expect(page.locator('#helmView')).toBeVisible();
  await step(page, `D.swordAttack(); return D.ME.wrap <= 0;`); await expect(page.locator('#helmView')).toBeHidden();
  // the first piece: kicked it goes further off, and left alone it gets back to him
  await step(page, near(1, 2.2) + swing + `return D.pieces.length === 1;`); const far = () => D(page, (D) => { const p = D.pieces[0], f = D.foes[1]; return p ? Math.hypot(p.x - f.pos.x, p.z - f.pos.z) : -1; });
  await step(page, `const p = D.pieces[0], f = D.foes[1], m = D.game.me; f.stun = 1; if (!p) return false; const dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz) || 1; if (p.t > .7) { m.pos.x = p.x - dx / d * .5; m.pos.z = p.z - dz / d * .5; } return d > 5;`); expect(await far()).toBeGreaterThan(5); await shot(page, 'kicked');
  await step(page, `const f = D.foes[1], m = D.game.me; f.stun = 1; m.pos.x = f.home.x + 14; m.pos.z = f.home.z + 9; return D.pieces.length === 0 && f.b.off === 0;`, 300_000);
  await D(page, (D) => { D.foes[1].hp = 320; }); await step(page, near(1, 2.2) + swing + `return D.foes[1].b.open > 0;`); await page.waitForTimeout(900); await shot(page, 'ghost');
  await D(page, (D) => { D.foes[1].hp = 5; }); await step(page, near(1, 2.2) + swing + `return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.pieces.length)).toBe(0); expect(errors).toEqual([]);
});
