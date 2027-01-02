// The new fighting features with a friend: what one does, the other sees, and each gets their own share.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, step, near } from './fights';
import { callTrip, landed, publish, stand } from './sail';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const foe = (i: string, x: number, z: number, o: object = {}) => ({ i, k: 'sword', n: 1, rad: 0, hp: 300, walk: 0, see: 2, x, z, ...o });
const doc = { name: 'Friends Field', blurb: 'For testing', listed: true, time: 720, sky: 'sunny', start: { x: 0, z: 0, r: 0 }, objs: [], keys: [{ i: 'pearl1', n: 'Pearl key', c: '#4d9bff' }], chests: [{ i: 'pearlbox1', x: 0, z: -14, r: 0, coins: 0, item: 'k:pearl1' }], foes: [foe('three001', 24, 0, { n: 3, rad: 2, xp: 60 })] };
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/friends-${n}.png` });
const LONG = 200_000;

test('two players: flips, keys, runes, locking on and dropped things', async ({ browser }) => {
  test.setTimeout(1_200_000);
  let A = await player(browser, 'Hosti'), B = await player(browser, 'Guesti'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2efriends', doc); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2efriends'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Friends Field'); await landed(B.page, 'Friends Field');
  // the strangers are run by whoever has the first place in the trip: that's A from here
  await expect.poll(() => D(B.page, (D) => D.foes.length)).toBe(3); const slot = (p: Page) => D(p, (D) => D.NET.slot ?? 0) as Promise<number>; if (await slot(A.page) > await slot(B.page)) [A, B] = [B, A]; const friend = `const b = D.game.bots[0]; if (!b) return false;`;
  for (const [p, x] of [[A.page, 0], [B.page, 2]] as const) await D(p, (D, x) => { const m = D.game.me; m.pos.x = x; m.pos.z = -4; D.TUNE.foeDmg = [0, 0]; }, x);
  // a flip: the friend sees the flip and the burst of air under it
  const seen = step(A.page, friend + `if (b.c.jst !== 'flip' || !(b.c.air >= 0)) return false; let n = 0; D.stage.scene.traverse(o => { if (o.isMesh && o.geometry.attributes.color && o.geometry.attributes.position.count === 30 * 27 * 2) n = Math.max(n, o.geometry.drawRange.count); }); return n > 0;`, LONG);
  let saw = false; void seen.then(() => { saw = true; }, () => { saw = true; }); while (!saw) { await step(B.page, `const m = D.game.me; D.ME.en = 100; D.ME.tired = false; if (!(m.jy > 0) || m.jy > .3 && m.c.jst !== 'flip') dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })), dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true })); return m.c.jst === 'flip' && m.c.air >= 0;`); await B.page.waitForTimeout(900); } // again until it's seen: a slow machine can miss one
  await seen; await shot(A.page, 'flip');
  // a key: the friend sees it held up, in its colour
  await D(B.page, (D) => { const m = D.game.me; m.pos.x = 0; m.pos.z = -12.6; m.yaw = Math.PI; m.wx = m.wz = 0; D.game.P.eq = null; }); await expect(B.page.locator('#act')).toContainText('open chest', { timeout: 60_000 });
  const held = step(A.page, friend + `return !!b.c.show;`, LONG); await D(A.page, (D) => { const m = D.game.me; m.pos.x = 2; m.pos.z = -11; }); await B.page.keyboard.press('KeyE'); await held; await shot(A.page, 'key-friend'); await expect(B.page.locator('#catch')).toContainText('Pearl key'); await shot(B.page, 'key-own'); await expect(B.page.locator('#catch')).toBeHidden({ timeout: 90_000 });
  // the guest burns one that the host's game runs: it burns on both screens, and whoever lit it gets the XP
  const arm = (p: Page, r: string) => D(p, (D, r) => { const P = D.game.P; P.inv[0] = P.eq = 'sword'; P.rune = r ? { sword: r } : {}; D.ME.lockF = null; }, r), ready = (p: Page) => step(p, `const c = D.game.me.c; D.ME.en = 100; return c.wk === 'sword' && c.swIn && !c.act;`);
  for (const r of ['ice', 'fire']) {
    await arm(B.page, r); await arm(A.page, ''); await ready(B.page); const both = step(A.page, `D.foes[0].block = 0; D.foes[0].hp = Math.max(200, D.foes[0].hp); return ${r === 'ice' ? 'D.foes[0].slow > 0' : '!!D.foes[0].burn'};`, LONG);
    await step(B.page, near(0, 1.5) + `if (!m.c.act) D.swordAttack(); return ${r === 'ice' ? 'f.slow > 0' : '!!f.burn'};`, LONG); await both; await shot(A.page, r); await shot(B.page, r + '-own');
  }
  await step(B.page, `return D.ME.lockF === D.foes[0];`); const xp = (p: Page) => D(p, (D) => D.orbs.filter((o: any) => o.shard).length + D.game.P.xp + D.game.P.level * 1000), [a0, b0] = [await xp(A.page), await xp(B.page)];
  // the burn ends it: the guest's ring moves on to the next, and the host gets no XP
  await step(A.page, `const f = D.foes[0]; if (f.burn) f.hp = Math.min(f.hp, 1); else if (f.st !== 'dead') D.runeOn(f, 'fire', 20, 1, 0, false, false, D.game.bots[0].id); return f.st === 'dead';`, LONG);
  await step(B.page, `return D.foes[0].st === 'dead' && D.ME.lockF && D.ME.lockF !== D.foes[0];`, LONG); expect(await xp(A.page)).toBe(a0); await expect.poll(() => xp(B.page)).toBeGreaterThan(b0);
  // both on the same one: the host beats it, and the guest's ring moves on too
  const next = await D(B.page, (D) => D.foes.indexOf(D.ME.lockF)); await arm(A.page, ''); await ready(A.page);
  await step(A.page, near(next, 1.5) + `f.block = 0; f.hp = Math.min(f.hp, 5); if (!m.c.act) D.swordAttack(); return f.st === 'dead';`, LONG); await step(B.page, `return D.foes[${next}].st === 'dead' && D.ME.lockF && D.ME.lockF !== D.foes[${next}];`, LONG); await shot(B.page, 'next');
  // a Rare sword with a rune changes hands, and stays what it was
  await D(A.page, (D) => { const P = D.game.P; P.inv[0] = 'katana'; P.eq = null; P.up = { katana: 2 }; P.rune = { katana: 'wind' }; P.wear = { katana: [30] }; D.dropItem(0); }); await expect.poll(() => D(B.page, (D) => D.game.drops.filter((d: any) => d.k === 'katana').map((d: any) => [d.lv, d.rn, d.rk].join()).join())).toBe('2,wind,2');
  await D(B.page, (D) => { const P = D.game.P; P.inv[0] = P.inv[1] = null; P.eq = null; P.rune = {}; P.up = {}; D.pickUp(D.game.drops.find((d: any) => d.k === 'katana')); }); await expect.poll(() => D(B.page, (D) => [D.game.P.inv.includes('katana'), D.game.P.up.katana, D.game.P.rune.katana].join())).toBe('true,2,wind'); expect(await D(A.page, (D) => [D.game.P.inv.includes('katana'), D.game.P.rune.katana || '', D.game.drops.some((d: any) => d.k === 'katana')].join())).toBe('false,,false');
  // an open pack of arrows brings only what's left in it
  await D(A.page, (D) => { const P = D.game.P; P.inv.fill(null); P.inv[0] = 'arrows'; P.shot = 4; D.dropItem(0); }); await expect.poll(() => D(B.page, (D) => D.game.drops.filter((d: any) => d.k === 'arrows').map((d: any) => d.u).join())).toBe('4');
  await D(B.page, (D) => { const P = D.game.P; P.inv.fill(null); P.shot = 0; D.pickUp(D.game.drops.find((d: any) => d.k === 'arrows')); }); await expect.poll(() => D(B.page, (D) => [D.game.P.inv.filter((k: any) => k === 'arrows').length, D.game.P.shot].join())).toBe('1,4');
  // leveling up: the friend sees the cheer
  await step(A.page, `for (const f of D.foes) { f.st = 'dead'; f.t = 0; f.o.back = 1e9; } return true;`); await step(B.page, `return D.foes.every(f => f.st === 'dead');`); // it waits until nobody is after them
  const cheer = step(B.page, friend + `return b.c.emote && b.c.emote.k === 'cheer';`, LONG); await step(A.page, `D.game.me.pos.x = 0; D.game.me.pos.z = 0; D.game.me.wx = D.game.me.wz = 0; return true;`); await D(A.page, (D) => D.gainXP(300)); await cheer; await shot(B.page, 'level');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
