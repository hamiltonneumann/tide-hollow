// The enemies that aren't ninjas, played for real: Rattlebones gets back up unless its skull is smashed, a Puddlet leaps, splits
// and bursts, and the Grubbins hide behind a lid and run off with your coins. Then the same with a friend, on both screens.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { callTrip, landed, publish, stand } from './sail';

/** Each kind has its own corner, out of sight of the others and of where you land. */
const den = (name: string) => ({ name, blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'bones001', k: 'bones', n: 1, rad: 0, hp: 45, walk: 0, see: 2, x: 24, z: 0, coin: 0 }, { i: 'puddle01', k: 'puddlet', n: 1, rad: 0, hp: 35, walk: 0, see: 2, x: -24, z: 0, coin: 0 }, { i: 'grubs001', k: 'grubbin', n: 3, rad: 2, hp: 30, walk: 0, see: 2, x: 0, z: 26, coin: 0 }] });
type Dbg = any;
const D = <T>(p: Page, fn: (D: Dbg, a: any) => T, a?: any) => p.evaluate(([f, a]) => new Function('D', 'a', 'return (' + f + ')(D,a)')((window as any).thDebug, a), [fn.toString(), a] as const) as Promise<T>;

async function player(browser: Browser, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log(name, 'page error:', e.message); });
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 }); await page.fill('#aName', name); await page.keyboard.press('Enter'); await expect(page.locator('#bNew')).toBeVisible();
  return { page, ctx, errors };
}
async function arrive(page: Page) {
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 20_000 }).catch(() => {}); }
    expect(await D(page, (D) => D.game.mode)).toBe('play'); await expect(page.locator('.modal:visible')).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 90_000 });
}
/** Puts a weapon in their hand and stands them in front of an enemy (or behind it), a step away, looking at it, rested and well. */
const face = (p: Page, i: number, wk: string, back = false) => D(p, (D, [i, wk, back]) => { const f = D.foes[i], g = D.game, me = g.me, e = back ? -1 : 1; if (g.P.eq !== wk) { g.P.inv[0] = wk; g.P.eq = wk; } g.P.hp = 100; D.ME.en = 100; D.ME.tired = false; D.ME.stun = 0; me.pos.set(f.pos.x + Math.sin(f.yaw) * 1.5 * e, me.pos.y, f.pos.z + Math.cos(f.yaw) * 1.5 * e); me.yaw = Math.atan2(f.pos.x - me.pos.x, f.pos.z - me.pos.z); }, [i, wk, back]);
/** A few steps back from one of them, so a swing still going reaches nobody. */
const away = (p: Page, i: number) => D(p, (D, i) => { const f = D.foes[i], me = D.game.me; me.pos.set(f.pos.x * .8, me.pos.y, f.pos.z * .8 + 3); me.yaw = 1.9; }, i);
/** Swings until something is so. */
const swingUntil = (p: Page, i: number, wk: string, done: () => Promise<boolean>, back = false) => expect(async () => { await face(p, i, wk, back); await expect.poll(() => D(p, (D, wk) => { const c = D.game.me.c; return c.swIn && c.wk === wk && (!c.act || c.act.k !== 'draw'); }, wk)).toBe(true); await face(p, i, wk, back); await p.keyboard.press('KeyE'); await p.waitForTimeout(350); if (await done()) { await away(p, i); return; } expect('still ' + await st(p, i)).toBe('done'); }).toPass({ timeout: 60_000, intervals: [50] });
const st = (p: Page, i: number) => D(p, (D, i) => D.foes[i].st as string, i);
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/beasts-${n}.png` });

test('each new enemy has its own trick, and each trick has its answer', async ({ browser }) => {
  test.setTimeout(400_000);
  const { page, errors } = await player(browser, 'Hunter'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ebeasts', den('Beast Den')); await callTrip(page, 'e2ebeasts'); await landed(page, 'Beast Den');
  // five of them, and the Puddlet's two halves waiting out of sight
  expect(await D(page, (D) => D.foes.map((f: any) => f.b.k + f.b.part + f.st).join())).toBe('bonesidle,puddletidle,grubbinlididle,grubbinsackidle,grubbinsackidle,puddletminidead,puddletminidead');

  expect(await D(page, (D) => D.foes.slice(0, 5).every((f: any) => Math.hypot(f.c.g.position.x, f.c.g.position.z) > 20))).toBe(true); // drawn where they stand, even before anyone comes near

  // Rattlebones: beaten, it's a heap; left alone, it's back on its feet; its skull smashed, it stays down
  await swingUntil(page, 0, 'sword', async () => await st(page, 0) === 'heap');  await page.waitForTimeout(700); await shot(page, 'heap');
  await expect.poll(() => st(page, 0), { timeout: 90_000 }).toBe('fight'); expect(await D(page, (D) => D.foes[0].hp)).toBe(27);
  await swingUntil(page, 0, 'sword', async () => ['heap', 'dead'].includes(await st(page, 0))); await swingUntil(page, 0, 'sword', async () => await st(page, 0) === 'dead');

  // Puddlet: a katana splits it in two, and a dagger bursts a half in one stab
  await swingUntil(page, 1, 'katana', async () => await st(page, 1) === 'dead'); expect(await D(page, (D) => [5, 6].map((i) => D.foes[i].st + D.foes[i].c.g.visible).join())).toBe('fighttrue,fighttrue'); await page.waitForTimeout(300); await shot(page, 'split');
  for (const i of [5, 6]) await swingUntil(page, i, 'dagger', async () => await st(page, i) === 'dead');
  expect(await D(page, (D) => [1, 5, 6].some((i) => D.foes[i].c.g.visible))).toBe(false);

  // the Grubbins: coins go into the sack and come back out, the lid stops a sword from the front, and without it the rest run
  await D(page, (D) => { D.game.P.coins = 50; D.TUNE.foeDmg = [0, 0]; });
  await expect(async () => { await D(page, (D) => { const f = D.foes[3], me = D.game.me; D.game.P.hp = 100; if (me.pos.distanceTo(f.pos) > 3) me.pos.set(f.pos.x + 1.2, me.pos.y, f.pos.z); }); expect(await D(page, (D) => D.game.P.coins)).toBeLessThan(50); }).toPass({ timeout: 60_000, intervals: [300] });
  const [purse, sack] = await D(page, (D) => [D.game.P.coins, D.foes.reduce((n: number, f: any) => n + f.b.mine, 0)]); expect(purse + sack).toBe(50); await shot(page, 'thief');
  await swingUntil(page, 2, 'greatsword', async () => await st(page, 2) === 'dead'); await expect.poll(() => D(page, (D) => [3, 4].every((i) => D.foes[i].st === 'dead' || D.foes[i].b.panic > 0))).toBe(true); await page.waitForTimeout(400); await shot(page, 'panic');
  for (const i of [3, 4]) if (await st(page, i) !== 'dead') await swingUntil(page, i, 'cutlass', async () => await st(page, i) === 'dead');
  await expect(async () => { await D(page, (D) => { const f = D.foes[3 + (D.game.T | 0) % 2], a = D.game.T * 2, r = D.game.T % 2; D.game.me.pos.set(f.pos.x + Math.sin(a) * r, D.game.me.pos.y, f.pos.z + Math.cos(a) * r); }); expect(await D(page, (D) => D.game.P.coins)).toBeGreaterThanOrEqual(50); }).toPass({ timeout: 40_000, intervals: [200] });
  expect(errors).toEqual([]);
});

/** Four more, each far from the others. */
const lair = { name: 'Lair', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'caps0001', k: 'capling', n: 1, rad: 0, hp: 40, x: 30, z: 0, coin: 0 }, { i: 'stone001', k: 'stonewing', n: 1, rad: 0, hp: 150, see: 9, x: -30, z: 0, coin: 0 }, { i: 'hexer001', k: 'hexcowl', n: 1, rad: 0, hp: 90, see: 9, walk: 0, x: 0, z: 30, coin: 0 }, { i: 'ogre0001', k: 'grumbolt', n: 1, rad: 0, hp: 350, see: 9, walk: 0, x: 0, z: -30, coin: 0 }, { i: 'grubs002', k: 'grubbin', n: 2, rad: 1.5, hp: 30, see: 9, walk: 0, x: 0, z: -33, coin: 0 }] };
/** Runs something every frame in the page until it gives something back. */
const frames = (p: Page, fn: (D: Dbg) => unknown, ms = 60_000) => p.evaluate(([f, ms]) => new Promise((done, fail) => { const D = (window as any).thDebug, go = new Function('D', 'return (' + f + ')(D)'), t0 = performance.now(), tick = () => { D.game.P.hp = 100; const r = go(D); if (r) done(r); else if (performance.now() - t0 > (ms as number)) fail(new Error('never happened: ' + f)); else requestAnimationFrame(tick); }; tick(); }), [fn.toString(), ms] as const);
const hold = (p: Page, wk: string) => frames(p, new Function('D', `const P = D.game.P, c = D.game.me.c; P.inv[0] = P.eq = '${wk}'; D.ME.en = 100; return c.swIn && c.wk === '${wk}' && !c.act;`) as any);

test('Caplings, a Stonewing, a Hexcowl and Grumbolt each have a trick too', async ({ browser }) => {
  test.setTimeout(400_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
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
  await hold(page, 'sword'); await D(page, (D) => { const m = D.game.me; m.pos.set(0, m.pos.y, 24); m.yaw = 0; });
  await frames(page, (D) => { const f = D.foes[2], m = D.game.me, b = D.bolts.find((b: any) => !b.back); if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) > 9) m.pos.set(f.pos.x, m.pos.y, f.pos.z - 6); D.ME.en = 100; D.ME.stun = 0; if (b && Math.hypot(b.x - m.pos.x, b.z - m.pos.z) < 3 && !m.c.act) D.swordAttack(); return D.bolts.some((b: any) => b.back); }); await shot(page, 'sentback');
  await frames(page, (D) => D.foes[2].b.open > 0); expect(await D(page, (D) => D.foes[2].hp)).toBeLessThan(90); await page.waitForTimeout(300); await shot(page, 'stunned');
  // Grumbolt throws a Grubbin, shakes the ground, and a katana cuts the club while it's stuck
  await hold(page, 'katana'); await D(page, (D) => { D.game.me.pos.set(0, D.game.me.pos.y, -22); D.game.me.yaw = Math.PI; });
  await frames(page, (D) => { const f = D.foes[3], m = D.game.me; for (const q of D.foes.slice(3)) if (q.st === 'idle') q.yaw = Math.atan2(m.pos.x - q.pos.x, m.pos.z - q.pos.z); /* they've seen you */ if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) < 6) m.pos.z += .2; return D.foes.some((q: any) => q.c.act && q.c.act.k === 'b:thrown' && q.c.act.t > .8); }); await shot(page, 'thrown');
  await frames(page, (D) => { const f = D.foes[3], m = D.game.me, a = f.c.act, d = Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z); for (const q of D.foes.slice(4)) if (q.st !== 'dead') { q.b.panic = 1; q.st = 'fight'; } if (d > 3 || d < 1.8) m.pos.set(f.pos.x + Math.sin(f.yaw) * 2.4, m.pos.y, f.pos.z + Math.cos(f.yaw) * 2.4); D.ME.en = 100; D.ME.stun = 0; m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); if (a && a.k === 'b:quake' && a.t > 1.02 && !m.c.act) D.swordAttack(); return f.b.club < 3; }, 90_000); await shot(page, 'club');
  expect(errors).toEqual([]);
});

const court = { name: 'Court', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'queen001', k: 'silkmaw', n: 1, rad: 0, hp: 900, see: 10, x: 28, z: 0, coin: 0 }, { i: 'giant001', k: 'hollow', n: 1, rad: 0, hp: 1500, see: 11, x: -28, z: 0, coin: 0 }] };
/** Stands near one of them, facing it, unhurt and full of energy. Goes in front of what a frames() step does. */
const near = (i: number, far: number) => `const f = D.foes[${i}], m = D.game.me, ME = D.ME; ME.en = 100; ME.stun = 0; { const dx = m.pos.x - f.pos.x, dz = m.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1; if (d > ${far} + .6 || d < ${far} - .8) { m.pos.x = f.pos.x + dx / d * ${far}; m.pos.z = f.pos.z + dz / d * ${far}; } m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z); }`;
const step = (p: Page, code: string, ms?: number) => frames(p, new Function('D', code) as any, ms);

test('Queen Silkmaw: webs, a wrapping, a drop from above, and legs that break', async ({ browser }) => {
  test.setTimeout(400_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ecourt', court); await callTrip(page, 'e2ecourt'); await landed(page, 'Court'); await hold(page, 'dual');
  expect(await D(page, (D) => D.webs.length)).toBe(8);
  // a web slows you, she feels you on it, and a swing cuts it
  await step(page, `const w = D.webs[7], m = D.game.me; m.pos.x = w.x; m.pos.z = w.z; return D.ME.web > 0 && D.foes[0].st === 'fight';`); await shot(page, 'web');
  await step(page, `const m = D.game.me, w = D.webs.find(w => w.id === 8); if (!w) return true; D.ME.en = 100; D.ME.stun = 0; m.pos.x = w.x + 1; m.pos.z = w.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`);
  // caught in one she spits, or under her when she drops, you're wrapped up until you've wriggled free
  await step(page, near(0, 7) + `return ME.wrap > 0;`, 90_000); expect(await D(page, (D) => D.wraps.size)).toBe(1); await page.waitForTimeout(250); await shot(page, 'wrapped');
  await step(page, `D.swordAttack(); return D.ME.wrap <= 0;`); await expect.poll(() => D(page, (D) => D.wraps.size), { timeout: 2000 }).toBe(0);
  await step(page, near(0, 7) + `return f.c.act && f.c.act.k === 'b:climb' && f.c.act.t > 1.9;`, 90_000); await shot(page, 'climb');
  // four broken legs and she's over
  await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.legs === 2;`, 90_000); await shot(page, 'legs');
  await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.open > 0;`, 90_000); const hp = await D(page, (D) => D.foes[0].hp); await page.waitForTimeout(700); await shot(page, 'fallen');
  await D(page, (D) => { D.foes[0].hp = 30; }); await step(page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.st === 'dead';`); expect(hp).toBeLessThan(900);
  await expect.poll(() => D(page, (D) => [...D.game.drops].some((d: any) => d.lv >= 2))).toBe(true); expect(errors).toEqual([]);
});

test('The Hollow: a light that says what hurts it, a slam, the tide, and a storm', async ({ browser }) => {
  test.setTimeout(400_000);
  const { page, errors } = await player(browser, 'Seeker'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ecourt', court); await callTrip(page, 'e2ecourt'); await landed(page, 'Court'); await hold(page, 'sword');
  await D(page, (D) => { D.game.me.pos.x = -19; D.game.me.pos.z = 0; }); await step(page, near(1, 6) + `f.yaw = f.st === 'idle' ? Math.PI / 2 : f.yaw; return f.c.act && f.c.act.k === 'b:slam' && f.c.act.t > .8;`); await shot(page, 'slam');
  // the right colour does over four times what the wrong one does
  const blow = async (lamp: number) => { await step(page, `const f = D.foes[1]; f.b.lamp = ${lamp}; f.b.lampT = 60; window.was = f.hp; return true;`); await step(page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return f.hp < window.was;`); return D(page, (D) => (window as any).was - D.foes[1].hp) as Promise<number>; };
  const dim = await blow(0), lit = await blow(1); expect(lit).toBeGreaterThan(dim * 2);
  // the second stage: the water costs you energy, a plank keeps you out of it
  await D(page, (D) => { D.foes[1].hp = 900; }); await step(page, `return D.tides.length && D.tides[0].k >= 1;`); await step(page, `const t = D.tides[0], m = D.game.me; m.pos.x = t.f.home.x + 11.8; m.pos.z = t.f.home.z; return D.ME.wet > 0;`); await shot(page, 'tide');
  await step(page, `const t = D.tides[0], m = D.game.me, r = t.rafts.find(r => r.down <= 0); m.pos.x = r.x; m.pos.z = r.z; return D.ME.wet <= 0;`); await shot(page, 'plank');
  // the last: a storm, and creatures you've met
  await D(page, (D) => { D.foes[1].hp = 450; }); await step(page, `D.game.me.pos.x = D.foes[1].home.x + 10; D.game.me.pos.z = D.foes[1].home.z; return D.foes[1].b.kids.every(i => D.foes[i].st !== 'dead');`, 90_000); await page.waitForTimeout(1200); await shot(page, 'storm'); expect(await D(page, (D) => D.AREA.storm)).toBe(true);
  await D(page, (D) => { D.foes[1].hp = 5; D.foes[1].b.lamp = 1; }); await step(page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return f.st === 'dead';`); await expect.poll(() => D(page, (D) => D.foes[1].b.kids.every((i: number) => D.foes[i].st === 'dead') && !D.AREA.storm)).toBe(true);
  await expect.poll(() => D(page, (D) => [...D.game.drops].some((d: any) => d.lv === 3))).toBe(true); expect(errors).toEqual([]);
});

test('two players fight the same new enemies', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'); await A.page.click('#bNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bJoin'); await B.page.fill('#iCode', code); await B.page.click('#bGo'); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2ebeast2', den('Shared Den')); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2ebeast2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Den'); await landed(B.page, 'Shared Den');
  const both = async (i: number) => [await st(A.page, i), await st(B.page, i)].join();
  // the guest breaks the skeleton: a heap on both screens, up again on both, then down for good
  await swingUntil(B.page, 0, 'sword', async () => await both(0) === 'heap,heap'); await expect.poll(() => both(0), { timeout: 90_000 }).toBe('fight,fight');
  await swingUntil(B.page, 0, 'greatsword', async () => await both(0) === 'dead,dead');
  // and splits the Puddlet: both see the halves, in the same places
  await swingUntil(B.page, 1, 'greatsword', async () => await both(1) === 'dead,dead'); await expect.poll(() => both(5)).toBe('fight,fight'); await expect.poll(() => both(6)).toBe('fight,fight');
  const at = (p: Page) => D(p, (D) => [5, 6].flatMap((i) => [D.foes[i].pos.x, D.foes[i].pos.z]) as number[]); await expect(async () => { const [a, b] = [await at(A.page), await at(B.page)]; a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(1.5)); }).toPass({ timeout: 20_000 });
  for (const i of [5, 6]) await swingUntil(B.page, i, 'dagger', async () => await both(i) === 'dead,dead');
  // a Grubbin robs the guest: their coins, not the host's, and both see the full sack
  for (const p of [A.page, B.page]) await D(p, (D) => { D.game.P.coins = 40; });
  await expect(async () => { await D(B.page, (D) => { const f = D.foes[3], me = D.game.me; D.game.P.hp = 100; if (me.pos.distanceTo(f.pos) > 3) me.pos.set(f.pos.x + 1.2, me.pos.y, f.pos.z); }); expect(await D(B.page, (D) => D.game.P.coins)).toBeLessThan(40); }).toPass({ timeout: 60_000, intervals: [300] });
  expect(await D(A.page, (D) => D.game.P.coins)).toBe(40); await expect.poll(() => D(A.page, (D) => D.foes.some((f: any) => f.b.sack > 0))).toBe(true);
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});

test('two players: the tricks of the next four work for the one who joined, and both see them', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bJoin'); await B.page.fill('#iCode', code); await B.page.click('#bGo'); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2elair2', { ...lair, name: 'Shared Lair' }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2elair2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Lair'); await landed(B.page, 'Shared Lair');
  // a Capling makes only the one beside it dizzy
  await frames(B.page, (D) => { const m = D.game.me.pos; m.x = 28.5; m.z = 0; return D.ME.dizzy > 0; }, long); expect(await D(A.page, (D) => D.ME.dizzy)).toBe(0);
  // a Stonewing goes by where the guest is looking, and drops on both screens
  await D(B.page, (D) => { const m = D.game.me; m.pos.set(-24, m.pos.y, 0); m.yaw = -Math.PI / 2; }); await expect.poll(() => st(A.page, 1), { timeout: 60_000 }).toBe('fight');
  await frames(B.page, (D) => { const f = D.foes[1], m = D.game.me, up = f.c.act && f.c.act.k === 'b:swoop' && f.c.act.t > .4; m.pos.set(-24, m.pos.y, 0); m.yaw = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z) + (up ? 0 : Math.PI); return f.b.open > 0; }, long); expect(await D(A.page, (D) => D.foes[1].b.open > 0)).toBe(true);
  // the guest sends magic back: it stuns the Hexcowl for both, and hurts it once
  await hold(B.page, 'sword'); await D(B.page, (D) => { const m = D.game.me; m.pos.set(0, m.pos.y, 24); m.yaw = 0; });
  await frames(B.page, (D) => { const f = D.foes[2], m = D.game.me, b = D.bolts.find((b: any) => !b.back); if (Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) > 9) m.pos.set(f.pos.x, m.pos.y, f.pos.z - 6); D.ME.en = 100; D.ME.stun = 0; if (b && Math.hypot(b.x - m.pos.x, b.z - m.pos.z) < 3 && !m.c.act) D.swordAttack(); return f.b.open > 0; }, long);
  await expect.poll(() => D(A.page, (D) => D.foes[2].b.open > 0)).toBe(true); const hp = (p: Page) => D(p, (D) => D.foes[2].hp as number); expect(await hp(B.page)).toBeLessThan(90); await expect(async () => expect(await hp(A.page)).toBe(await hp(B.page))).toPass({ timeout: 10_000 });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});

test('two players fight the bosses: one cuts the other free, and both see the same legs, light and tide', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bJoin'); await B.page.fill('#iCode', code); await B.page.click('#bGo'); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2ecourt2', { ...court, name: 'Shared Court' }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2ecourt2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Court'); await landed(B.page, 'Shared Court');
  await hold(A.page, 'sword'); await hold(B.page, 'dual'); const webs = (p: Page) => D(p, (D) => D.webs.map((w: any) => w.id + ':' + w.x.toFixed(1)).sort().join()); expect(await webs(A.page)).toBe(await webs(B.page));
  // she wraps the guest up, and the host cuts them out
  await step(B.page, near(0, 7) + `return ME.wrap > 0;`, long); await step(B.page, `D.ME.wrap = 60; for (const w of D.wraps.values()) w.t = 60; return true;`); await expect.poll(() => D(A.page, (D) => D.wraps.size)).toBe(1); await step(A.page, `for (const w of D.wraps.values()) w.t = 60; return true;`);
  await step(A.page, `const [id] = [...D.wraps.keys()], b = D.game.bots.find(b => b.id === id), m = D.game.me; if (!b) return D.wraps.size === 0; D.ME.en = 100; D.ME.stun = 0; if (D.ME.wrap > 0) D.ME.wrap = .01; m.pos.x = b.pos.x + 1.2; m.pos.z = b.pos.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`, long);
  await expect.poll(() => D(B.page, (D) => D.ME.wrap)).toBe(0); await D(A.page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 0; });
  // the guest breaks her legs, and she's over for both
  await step(B.page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.open > 0;`, long); expect(await D(A.page, (D) => [D.foes[0].b.legs, D.foes[0].b.open > 0].join())).toBe('4,true');
  // The Hollow, for the guest alone: the light and the tide are the same for both
  await D(A.page, (D) => { D.foes[1].hp = 990; }); await step(B.page, `D.game.me.pos.x = D.foes[1].pos.x + 6; D.game.me.pos.z = D.foes[1].pos.z; if (D.foes[1].st === 'idle') return false; return true;`, 1).catch(() => {}); await D(A.page, (D) => { D.foes[1].yaw = Math.PI / 2; });
  await hold(B.page, 'sword'); await step(B.page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return D.tides.length > 0 && D.tides[0].k >= 1;`, long); expect(await D(A.page, (D) => D.tides.length)).toBe(1); await expect(async () => expect(await D(A.page, (D) => D.foes[1].b.lamp)).toBe(await D(B.page, (D) => D.foes[1].b.lamp))).toPass({ timeout: 5000 });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
