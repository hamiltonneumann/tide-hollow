// Buildings that are locked until the island is ready: what the town hall says, what opens them, and a world boss that counts back home.
import { test, expect, type Browser } from '@playwright/test';
import { folkId, skillOf } from '../client/src/core/villagers';
import { D, player, arrive, hold, near, step } from './fights';
import { atHome, callTrip, goHome, landed, publish } from './sail';

/** A new island with its town hall up, and what both tests do at the town hall desk. */
async function island(browser: Browser) {
  const { page, ctx, errors } = await player(browser, 'Mayor'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => D.NET.send(m), o), shot = (n: string) => page.screenshot({ path: `test-results/unlocks-${n}.png` });
  await D(page, (D) => { const P = D.game.P; P.gotKit = P.metThomas = true; P.inv = P.inv.map(() => null); });
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  const open = () => page.evaluate(() => { document.getElementById('twNew')!.click(); document.getElementById('mTown')!.classList.remove('hide'); }), close = () => page.locator('#mTown [data-close]').click();
  const cons = page.locator('#twCons'), needs = cons.locator('.dneed'), pick = (k: string) => cons.locator(`[data-pick="${k}"]`).click();
  return { page, ctx, errors, send, shot, open, close, cons, needs, pick };
}

test('buildings stay locked until the level and the villagers are there, and a shop can stand empty', async ({ browser }) => {
  test.setTimeout(600_000); const { page, ctx, errors, send, shot, open, close, cons, needs, pick } = await island(browser);

  // a new island: a home can be taken, the bank and the shops can't, and it says why
  await open(); await expect(cons.locator('.dtile.shut')).toHaveCount(7); await expect(cons.locator('[data-pick="house"]')).not.toHaveClass(/shut/); await shot('new-island');
  await pick('bank'); await expect(needs).toContainText('Level 0 of 8'); await expect(needs).toContainText('0 of 4 islanders'); await expect(cons.getByRole('button', { name: 'Locked', exact: true })).toBeDisabled(); await shot('bank');
  await pick('shop:merc'); await expect(needs).toContainText('0 of 2 world bosses'); await shot('mercenary');
  await cons.locator('[data-pick="bank"]').evaluate((b) => { const t = document.createElement('i'); t.dataset.take = 'bank'; b.append(t); t.click(); t.remove(); }); expect(await D(page, (D) => D.game.P.inv.includes('bank'))).toBe(false);
  await pick('shelter'); await expect(needs).toContainText('Level 0 of 4'); await expect(needs).toContainText('Befriend an animal'); await shot('shelter'); await pick('bank'); await close();
  // some of the way there, then all of it. The first of them is good at cooking, so the kitchen can be theirs
  const isle = await D(page, (D) => D.game.island.code as string); let cook = ''; for (let i = 0; !cook; i++) { const q = folkId('x', 'cook' + i); const s = skillOf(q, isle); if (s.t === 'cook' && s.at <= 3) cook = q; }
  for (const k of ['a', 'b', 'c', 'd']) await send({ t: 'folk', op: 'join', v: { id: k === 'a' ? cook : folkId('x', k), name: 'Guest ' + k, app: {}, s: 1 } }); await expect.poll(() => D(page, (D) => Object.keys(D.game.civic.folk || {}).length)).toBe(4);
  await D(page, (D) => { D.game.P.level = 7; }); await open(); await pick('bank'); await expect(needs.locator('.ok')).toHaveText('✓ 4 islanders'); await expect(needs).toContainText('Level 6 of 8'); await shot('bank-nearly');
  // the kitchen is open by now, and goes up with nobody to work in it
  await pick('shop:cook'); await expect(needs).toHaveCount(0); await cons.locator('[data-take="shop:cook"]').click(); await shot('kitchen'); await close();
  await page.keyboard.press('Digit' + (1 + await D(page, (D) => D.game.P.inv.indexOf('vilshop')))); await expect.poll(() => D(page, (D) => D.game.hp?.kind)).toBe('vilshop');
  await page.evaluate(async () => { const g = (window as any).thDebug.game, frame = () => new Promise(r => requestAnimationFrame(r)); for (let r = 4; r < 24; r += 3) for (let a = 0; a < 6.3; a += 6.3 / (r * 2 + 1)) { g.hp.tx = Math.cos(a) * r; g.hp.tz = Math.sin(a) * r; await frame(); await frame(); if (g.hp.ok) return; } });
  await page.keyboard.press('KeyE'); await page.locator('#hsYes').click(); await expect.poll(() => D(page, (D) => Object.keys(D.game.npcHouses).join())).toBe('s_cook');
  const door = async (out: number) => D(page, (D, o) => { const g = D.game, h = g.npcHouses[Object.keys(g.npcHouses).find((k) => k.startsWith('s_'))!]; g.P.eq = null; g.me.pos.x = h.x + Math.sin(h.rot) * o; g.me.pos.z = h.z + Math.cos(h.rot) * o; }, out), act = page.locator('#act');
  const enter = () => expect(async () => { if (!await D(page, (D) => !!D.game.indoor)) { await door(2.8); await expect(act).toContainText(/enter (?!town hall)|pick up/, { timeout: 3000 }) /* after a meeting you're on the town hall's steps, and the button still offers that door for a moment */; await page.keyboard.press('KeyE'); } await expect.poll(() => D(page, (D) => D.game.indoor?.h.trade || ''), { timeout: 6000 }).toBe('cook'); }).toPass({ timeout: 90_000 });
  const counter = () => D(page, (D) => { D.game.me.pos.x = 1400; D.game.me.pos.z = .2; }), out = async () => { await D(page, (D) => { D.game.me.pos.x = 1400; D.game.me.pos.z = 4.6; }); await expect.poll(() => D(page, (D) => !D.game.indoor)).toBe(true); await page.waitForTimeout(600); };
  await door(6); await page.waitForTimeout(900); await shot('kitchen-outside'); await enter(); await expect(page.locator('#toasts')).toContainText('Nobody works here yet'); await counter(); await page.waitForTimeout(1500); await expect(act).not.toContainText('trade'); await shot('kitchen-empty'); await out();
  // a town meeting gives somebody the job, and it's their shop from then on
  await send({ t: 'hall', op: 'call' }); await expect(page.locator('#hbJob')).toBeVisible({ timeout: 30_000 }); await send({ t: 'folk', op: 'job', id: cook, job: 'cook' }); await expect.poll(() => D(page, (D) => Object.keys(D.game.npcHouses).join())).toBe('s_' + cook);
  await page.click('#hbEnd'); await expect.poll(() => D(page, (D) => !D.game.hall && !D.game.indoor)).toBe(true); await page.waitForTimeout(600); await enter(); await counter(); await expect(act).toContainText('trade with Guest a'); await shot('kitchen-staffed'); await out();
  await D(page, (D) => { D.game.P.level = 9; }); await open(); await pick('bank'); await cons.locator('[data-take="bank"]').click(); expect(await D(page, (D) => D.game.P.inv.includes('bank'))).toBe(true); await close();
  // once it has stood here it stays open, whatever your level
  await D(page, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.game.P.level = 1; }); await send({ t: 'npc_home', npc: 'bank', x: -14, z: 8, rot: 0 }); await expect.poll(() => D(page, (D) => !!D.game.npcHouses.bank)).toBe(true);
  await send({ t: 'npc_home', op: 'lift', npc: 'bank' }); await expect.poll(() => D(page, (D) => !!D.game.npcHouses.bank)).toBe(false); await open(); await pick('bank'); await expect(cons.locator('[data-take="bank"]')).toBeEnabled(); await close();
  expect(errors).toEqual([]); await ctx.close();
});

test('what there is only one of leaves the list once it stands, and comes back if it is picked up', async ({ browser }) => {
  test.setTimeout(300_000); const { page, ctx, errors, send, shot, open, close, cons } = await island(browser);
  for (const k of ['a', 'b', 'c', 'd', 'e']) await send({ t: 'folk', op: 'join', v: { id: folkId('x', k), name: 'Guest ' + k, app: {}, s: 1 } }); await expect.poll(() => D(page, (D) => Object.keys(D.game.civic.folk || {}).length)).toBe(5);
  await D(page, (D) => { D.game.P.level = 40; D.game.P.tamed = true; }); const once = ['house', 'dock', 'npchome', 'bank', 'shelter', 'shop:cook', 'o_statue'], listed = async () => { await open(); const l = await cons.locator('[data-pick]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.pick!)); await close(); return l; };
  expect(await listed()).toEqual(expect.arrayContaining([...once, 'o_bridge'])); await shot('before-building');
  await send({ t: 'house_take' }); await send({ t: 'house', x: 10, z: -10, rot: 0 });
  for (const [npc, x, z] of [['thomas', -14, 8], ['bank', 10, 10], ['shelter', 14, 0], ['s_cook', 0, 14]]) await send({ t: 'npc_home', npc, x, z, rot: 0 });
  await D(page, (D) => { const d = D.game.DOCK0; D.NET.send({ t: 'dock', op: 'place', x: d.x, z: d.z, rot: 0 }); }); for (const [k, x] of [['statue', 3], ['bridge', 6]]) await send({ t: 'obj', op: 'add', k, x, z: 3, rot: 0, c: '#e8b53c' });
  await expect.poll(async () => (await listed()).filter((k) => once.includes(k))).toEqual([]); expect(await listed()).toContain('o_bridge'); /* as many of those as you like */ await open(); await shot('all-built'); await close();
  await send({ t: 'npc_home', op: 'lift', npc: 'bank' }); await expect.poll(listed).toContain('bank');
  expect(errors).toEqual([]); await ctx.close();
});

test('a world boss beaten out there counts once you\'re home, and the island remembers it', async ({ browser }) => {
  test.setTimeout(600_000); const { page, ctx, errors, shot, open, needs, pick } = await island(browser);
  await publish('e2eboss', { name: 'Boss Rock', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'bossfoe1', k: 'katana', n: 1, rad: 0, hp: 10, walk: 0, see: 2, x: 16, z: 16, name: 'Shogun Takeda' }] });
  await callTrip(page, 'e2eboss'); await landed(page, 'Boss Rock'); await hold(page, 'sword');
  await step(page, near(0, 1.6) + `if (f.st === 'dead') return true; if (!m.c.act) D.swordAttack(); return false;`); expect(await D(page, (D) => D.game.P.beat)).toEqual(['takeda']); await shot('boss');
  await goHome(page); await atHome(page); await expect.poll(() => D(page, (D) => D.game.civic.wins)).toEqual(['takeda']);
  await open(); await pick('shop:smith'); await expect(needs.locator('.ok')).toHaveText('✓ 1 world boss'); await shot('blacksmith');
  expect(errors).toEqual([]); await ctx.close();
});
