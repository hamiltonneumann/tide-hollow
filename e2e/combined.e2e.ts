// The new fighting features together: runes, locking on, a boss's rare drops, leveling up afterwards, and a friend beside you.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, step, near } from './fights';
import { callTrip, landed, publish } from './sail';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const foe = (i: string, x: number, z: number, o: object = {}) => ({ i, k: 'sword', n: 1, rad: 0, hp: 300, walk: 0, see: 2, x, z, ...o });
const field = (name: string) => ({ name, blurb: 'For testing', listed: true, time: 720, sky: 'sunny', start: { x: 0, z: 0, r: 0 }, objs: [], keys: [{ i: 'pearl1', n: 'Pearl key', c: '#4d9bff' }], chests: [{ i: 'pearlbox1', x: 0, z: -14, r: 0, coins: 0, item: 'k:pearl1' }],
  foes: [foe('three001', 24, 0, { n: 3, rad: 2, hp: 60 }), foe('boss0001', -24, 0, { name: 'Shogun Takeda', hp: 900, xp: 400 }), foe('crowd001', 0, 30, { n: 8, rad: 4, hp: 3000 })] });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/combined-${n}.png` });
const arm = (p: Page, k: string, rune = '') => D(p, (D, [k, r]) => { const P = D.game.P; P.inv[0] = P.eq = k; P.rune = r ? { [k]: r } : {}; D.TUNE.foeDmg = [0, 0]; D.ME.lockF = null; }, [k, rune]);
const ready = (p: Page, k: string) => step(p, `const c = D.game.me.c; D.ME.en = 100; D.ME.stun = 0; return c.wk === '${k}' && c.swIn && !c.act;`);
/** How many bits of ice and rock are really being drawn. */
const stones = `(() => { let n = 0; D.stage.scene.traverse(o => { if (o.isInstancedMesh && o.visible && o.geometry.type === 'OctahedronGeometry') n += o.count; }); return n; })()`;

test('runes, locking on and a boss, one after the other', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Combo'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ecombo', field('Combo Field')); await callTrip(page, 'e2ecombo'); await landed(page, 'Combo Field'); await expect.poll(() => D(page, (D) => D.foes.length)).toBe(12);
  const at = await D(page, (D) => ({ three: D.foes.map((f: any, i: number) => f.o.hp === 60 ? i : -1).filter((i: number) => i >= 0), boss: D.foes.findIndex((f: any) => f.o.name === 'Shogun Takeda'), crowd: D.foes.map((f: any, i: number) => f.o.hp === 3000 ? i : -1).filter((i: number) => i >= 0) }));
  // ice and earth are there to see, not only to feel
  for (const r of ['ice', 'earth']) { await arm(page, 'sword', r); await ready(page, 'sword'); await step(page, near(at.crowd[0], 1.5) + `f.block = 0; D.swordAttack(); return ${stones} > 3;`); await shot(page, r); }
  const gone = (who: number[]) => step(page, `for (const i of ${JSON.stringify(who)}) { const f = D.foes[i]; f.st = 'dead'; f.t = 0; f.o.back = 1e9; f.c.g.visible = false; } D.ME.lockF = null; return true;`); await gone(at.crowd);
  // a jump attack locks on too
  await arm(page, 'sword'); await ready(page, 'sword'); expect(await D(page, (D) => !!D.ME.lockF)).toBe(false);
  await D(page, (D, i) => { const f = D.foes[i], m = D.game.me; m.pos.x = f.pos.x; m.pos.z = f.pos.z - 1.6; m.yaw = 0; }, at.three[0]); await page.keyboard.press('Space');
  await step(page, `if (D.game.me.jy > .6) D.swordAttack(); return !!D.ME.lockF;`);
  // fire finishes the one you're locked on to, and the ring moves to the next of the three
  await arm(page, 'sword', 'fire'); await ready(page, 'sword'); await step(page, `D.foes.forEach((f, i) => { if (${JSON.stringify(at.three)}.includes(i)) { f.hp = 60; f.block = 0; } }); return true;`);
  await step(page, near(at.three[0], 1.5) + `f.block = 0; f.dodge = 0; if (f.burn && f.st !== 'dead') { f.hp = 1; window.was = f; D.ME.lockF = f; return true; } if (!m.c.act) D.swordAttack(); return false;`);
  await step(page, `return window.was.st === 'dead' && D.ME.lockF && D.ME.lockF !== window.was;`); await shot(page, 'next');
  // the boss: a Legendary weapon, its stripes, and the level you gained is only shown once it's over
  await D(page, (D) => { D.ME.lockF = null; D.game.P.stripes = []; D.game.P.beat = []; D.game.P.finds = {}; }); await arm(page, 'katana', 'earth'); await ready(page, 'katana');
  await gone(at.three);
  const lv = await D(page, (D) => D.game.P.level); await step(page, near(at.boss, 1.6) + `f.block = 0; if (f.hp > 60) f.hp = 60; if (!m.c.act) { const r = Math.random; Math.random = () => .01; D.swordAttack(); window.rnd ||= r; } if (document.querySelector('#lvUp')) throw new Error('in the middle of the fight'); return f.st === 'dead';`);
  await D(page, () => { Math.random = (window as any).rnd; }); await expect.poll(() => D(page, (D) => D.game.drops.filter((d: any) => d.lv === 3).length)).toBe(1); await shot(page, 'legendary'); // one of the three may have left a plain sword behind too
  expect(await D(page, (D) => [D.game.P.stripes.join(), D.game.P.beat.join()])).toEqual(['shogun', 'takeda']);
  await step(page, `for (const o of D.orbs) if (o.shard) { D.game.me.pos.x = o.g.position.x; D.game.me.pos.z = o.g.position.z; break; } return !D.orbs.length;`); expect(await D(page, (D) => D.game.P.level)).toBeGreaterThan(lv);
  await expect(page.locator('#lvUp')).toContainText('Level up!', { timeout: 60_000 }); await page.waitForTimeout(800); await shot(page, 'level'); await expect(async () => { await page.keyboard.press('Enter'); await expect(page.locator('#lvUp')).toHaveCount(0, { timeout: 1500 }); }).toPass({ timeout: 60_000 }); // it stays for a moment, whatever you press
  expect(errors).toEqual([]);
});

test('locked on with the bow, your aim goes round with them', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Bowie'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ebowlock', field('Bow Field')); await callTrip(page, 'e2ebowlock'); await landed(page, 'Bow Field'); await expect.poll(() => D(page, (D) => D.foes.length)).toBe(12);
  await D(page, (D) => { const P = D.game.P; P.inv[0] = P.eq = 'bow'; P.inv[1] = 'arrows'; P.quiver = true; D.TUNE.foeDmg = [0, 0]; }); const boss = await D(page, (D) => D.foes.findIndex((f: any) => f.o.name === 'Shogun Takeda'));
  await step(page, `const f = D.foes[${boss}], m = D.game.me; f.o.see = 0; m.pos.x = f.pos.x; m.pos.z = f.pos.z + 8; m.yaw = Math.PI; D.ME.lockF = f; D.ME.en = 100; return m.c.wk === 'bow' || !m.c.act;`); await page.waitForTimeout(800);
  await page.keyboard.down('KeyE'); await step(page, `return D.ME.aiming;`);
  // it walks in a circle round them; where they aim stays within a few degrees of it
  const off = await step(page, `const f = D.foes[${boss}], m = D.game.me; window.a0 ??= D.game.T; const t = D.game.T - window.a0, a = Math.PI + t * .5; f.pos.x = f.nx = m.pos.x + Math.sin(a) * 8; f.pos.z = f.nz = m.pos.z + Math.cos(a) * 8; f.home.x = f.pos.x; f.home.z = f.pos.z; /* it stays there afterwards */ const w = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z) - D.view.aimYaw; window.most = Math.max(window.most || 0, t > .1 ? Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) : 0); return t > 3 && { most: window.most, aiming: D.ME.aiming, lock: D.ME.lockF === f };`) as any;
  await shot(page, 'bow'); expect(off.lock).toBe(true); expect(off.aiming).toBe(true); expect(off.most).toBeLessThan(.2);
  const hp = await D(page, (D, i) => D.foes[i].hp, boss); await page.keyboard.up('KeyE'); await step(page, `return D.foes[${boss}].hp < ${hp};`); expect(errors).toEqual([]);
});
