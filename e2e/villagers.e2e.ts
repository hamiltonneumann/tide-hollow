// Making friends with someone in an area, inviting them home, building their house, and asking them to leave.
import { test, expect } from '@playwright/test';
import { folkId, JOB_NAME, PERSON, skillOf, starsOf, tasteOf } from '../client/src/core/villagers';
import { folkBg } from '../client/src/core/passbg';
import { befriend, callTrip, atHome, goHome, landed, publish } from './sail';

test('a villager: presents, the invitation, a house on the island, and leaving', async ({ page }) => {
  test.setTimeout(360_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Mayor'); await page.keyboard.press('Enter'); await page.click('#bNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await publish('e2evillage', { name: 'Friendly Cove', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [], objs: [], npcs: [{ i: 'bellacat1', x: 0, z: 2, name: 'Bella', app: { race: 'cat' }, say: ['Hello there!'], act: 'stand' }, { i: 'shopkeep1', x: 6, z: 2, name: 'Shop', app: {}, say: ['Buy!'], act: 'stand', work: { job: 'shop', wares: [{ k: 'backpack', p: 5 }] } }] });
  await befriend(page); await callTrip(page, 'e2evillage'); await landed(page, 'Friendly Cove');
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>;
  await game((g) => { g.P.inv[1] = 'fruit'; g.P.fruit = 5; g.P.eq = null; g.me.pos.set(0, g.me.pos.y, .6); });
  const card = page.locator('#vilPane'), give = page.locator('#vGive'), invite = page.locator('#vInvite'), hand = page.locator('#vHand'), talk = page.locator('#bubble'), love = page.locator('#bubble .vhearts');
  const item = (k: string) => page.locator(`#vilPane [data-give="${k}"]`); expect(tasteOf(folkId('e2evillage', 'bellacat1'))).toBe('fish');
  // her own line first, then the card: hearts on her text box, and a box the bag's height with what you can do
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  const isle = await game((g) => g.P.kitCode), skill = skillOf(folkId('e2evillage', 'bellacat1'), isle), chip = page.locator('#bubble .vname .skill');
  await expect(talk).toContainText('Bella'); await expect(chip).toHaveCount(0); await expect(love).toHaveAttribute('aria-label', '0 of 5 hearts'); await expect(card.locator('button')).toHaveCount(2); expect(await card.innerText()).not.toContain('%');
  // a stranger might say yes, but probably won't: the dice are fixed here, first for a no
  const dice = (n: number | null) => page.evaluate((n) => { const w = window as any; w.realDice ||= Math.random; Math.random = n === null ? w.realDice : () => n; }, n);
  await dice(.99); await invite.click(); await expect(invite).toBeDisabled(); await expect(card.locator('.vtip')).toHaveCount(0); await dice(null); expect(await game((g) => (g.P.guests || []).length)).toBe(0);
  // one text box each: her no is in the big one, and so is whatever she says next
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('#says .say, #bubble:not(.hide)')].filter(e => e.textContent!.includes('Bella')).map(e => e.id || 'over'));
  await expect.poll(boxes).toEqual(['bubble']); await page.screenshot({ path: 'test-results/villager-no.png' });
  // pressing again: one more line, a goodbye, and it's over. The hearts and Give item don't move, and she takes a breather before the next talk
  const byes = Object.values(PERSON).flatMap((p) => p.bye);
  const through = async () => {
    const at = async () => (await Promise.all([love, give, talk.locator('.snm')].map(async (l) => { const b = (await l.boundingBox())!; return [b.x + b.width, b.y].map(Math.round).join(); }))).join(' '), a = await at(), saidBye = async () => { const t = await talk.innerText(); return byes.some((b) => t.includes(b)); };
    let n = 0; while (!await saidBye()) { expect(n++).toBeLessThan(4); await page.keyboard.press('KeyE'); await page.waitForTimeout(400); expect(await at()).toBe(a); }
    await page.keyboard.press('KeyE'); await expect(card).toBeHidden(); await expect(talk).toBeHidden(); await page.keyboard.press('KeyE'); await page.waitForTimeout(500); await expect(card).toBeHidden(); return n;
  };
  await through(); await expect(async () => { await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 1500 }); }).toPass({ timeout: 40_000 });
  expect(await boxes()).toEqual(['bubble']);
  // everything you own is in the row. She hands back what isn't her thing, takes any fish, but not the same one twice in a day
  await game((g) => { const P = g.P; P.inv[0] = 'sword'; P.coins = 100; P.finds = { 't:shell': 3, 't:acorn': 1, 't:clover': 1 }; P.fish = { 'f:sardine': 2, 'f:perch': 1, 'f:trout': 1, 'f:mackerel': 1, 'c:trout': 1 }; });
  const owned = () => game((g) => [g.P.inv.filter((q: any) => q === 'sword').length, g.P.fruit, g.P.finds['t:shell'], g.P.fish['f:sardine'] || 0, g.P.coins].join());
  await give.click(); await expect(card.locator('[data-give]')).toHaveCount(10); await expect(item('sword')).toHaveClass(/\bon\b/);
  const b = (await card.boundingBox())!; expect(b.height).toBeLessThan(54); expect(b.width).toBeLessThan(420);
  for (const k of ['sword', 'fruit', 't:shell', 'c:trout']) { await item(k).click(); await expect(item(k)).toHaveClass(/\bon\b/); await hand.click(); await expect(talk).not.toContainText('What have you got'); await expect(love).toHaveAttribute('aria-label', '0 of 5 hearts'); }
  await expect(card.locator('.vtip')).toContainText('Cooked trout'); await expect(talk.locator('.hlW')).toHaveText(/fresh fish|straight out of the water|good catch/); expect(await talk.innerText()).not.toContain('_'); await page.screenshot({ path: 'test-results/villager-notthat.png' }); expect(await owned()).toBe('1,5,3,2,100');
  await item('f:sardine').click(); await hand.click(); await expect(page.locator('.giftHeart').first()).toBeAttached(); await page.screenshot({ path: 'test-results/villager-joy.png' }); await expect(love).toHaveAttribute('aria-label', '1 of 5 hearts'); expect(await owned()).toBe('1,5,3,1,100');
  await expect(give).toBeEnabled(); await give.click(); await item('f:sardine').click(); await hand.click(); await expect(talk).toContainText(/different|Something else/); expect(await owned()).toBe('1,5,3,1,100'); await page.locator('#vBack').click();
  for (const [i, k] of ['f:perch', 'f:trout', 'f:mackerel'].entries()) { await give.click(); await item(k).click(); await hand.click(); await expect(love).toHaveAttribute('aria-label', i + 2 + ' of 5 hearts'); const n = starsOf(skill, { h: i + 2 }); await expect(chip).toHaveCount(n ? 1 : 0); if (n) { await expect(chip).toHaveText(JOB_NAME[skill.t]); await expect(chip).toHaveAttribute('data-stars', String(n)); } if (skill.at === i + 2) { await expect(talk.locator('.hlW')).toHaveText(JOB_NAME[skill.t].toLowerCase()); await page.screenshot({ path: 'test-results/villager-trade.png' }); } await expect(give).toBeEnabled(); }
  // no close button: walking off puts it all away
  await game((g) => { g.me.pos.z = -7; }); await expect(card).toBeHidden({ timeout: 15_000 }); await expect(talk).toBeHidden(); await game((g) => { g.me.pos.z = .6; });
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  await page.screenshot({ path: 'test-results/villager-card.png' }); expect(await game((g) => !g.paused)).toBe(true);
  await dice(.5); await invite.click(); await dice(null); await expect(card).toBeHidden(); expect(await game((g) => g.P.guests.map((q: any) => q.name))).toEqual(['Bella']);
  // home again: she moves in, and roams
  await goHome(page); await atHome(page);
  await expect.poll(() => game((g) => Object.values(g.civic.folk || {}).map((v: any) => v.name + v.h).join()), { timeout: 60_000 }).toBe('Bella4'); // the hearts won out there come along
  await expect.poll(() => game((g) => [g.P.guests.length, g.P.folkIds.length].join())).toBe('0,1');
  await expect.poll(() => game((g) => g.P.level)).toBeGreaterThan(1); // somebody moving in is worth a level early on
  // she walks about, and can be talked to
  await game((g) => { g.P.eq = null; });
  const spot = () => page.evaluate(() => { const v = (window as any).thDebug.villagers()[0]; return v ? [v.x, v.z] : null; });
  await expect.poll(spot).not.toBeNull(); const first = await spot();
  await expect.poll(async () => { const q = await spot(); return Math.hypot(q![0] - first![0], q![1] - first![1]); }, { timeout: 90_000 }).toBeGreaterThan(1);
  const visit = () => expect(async () => {
    const q = (await spot())!; await page.evaluate(([x, z]) => { (window as any).thDebug.game.me.pos.set(x + 1.2, (window as any).thDebug.game.me.pos.y, z); }, q);
    await page.waitForTimeout(400); await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 60_000 });
  // the HUD is out of the way while she talks. Letting go and pushing again walks away, and brings it back.
  // Hold on until her words go: a slow machine misses a quick tap
  const walkOff = async () => { await expect(page.locator('html')).toHaveClass(/\btalking\b/); await expect(page.locator('#hud')).toHaveCSS('opacity', '0'); await page.waitForTimeout(600); await page.keyboard.down('KeyS'); await expect(talk).toBeHidden(); await page.keyboard.up('KeyS'); await expect(card).toBeHidden(); await expect(page.locator('#hud')).toHaveCSS('opacity', '1'); };
  // the buttons are in their place the moment the card is up, before the next frame is drawn
  await page.evaluate(() => { const w = window as any, root = document.documentElement; new MutationObserver(() => { const g = document.getElementById('vGive'); if (g && root.classList.contains('vilopen')) w.giveAt ??= Math.round(g.getBoundingClientRect().right); }).observe(root, { attributes: true, attributeFilter: ['class'] }); });
  await visit(); await page.waitForTimeout(400); { const b = (await give.boundingBox())!; expect(await page.evaluate(() => (window as any).giveAt)).toBe(Math.round(b.x + b.width)); }
  await expect(love).toBeVisible(); await expect(give).toBeEnabled(); expect(await through()).toBe(2); await visit();
  // a present at home goes by way of the island: everyone sees it land, and she keeps the new heart
  await walkOff();
  await game((g) => { g.P.fish = { 'f:sardine': 2 }; });
  await visit(); await give.click(); await item('f:sardine').click(); await hand.click(); await expect(love).toHaveAttribute('aria-label', '5 of 5 hearts', { timeout: 20_000 }); await expect(give).toBeVisible(); await expect(give).toBeDisabled(); expect(await game((g) => (Object.values(g.civic.folk)[0] as any).h + ',' + g.P.fish['f:sardine'])).toBe('5,1');
  await expect(chip).toHaveText(JOB_NAME[skill.t]); await expect(chip).toHaveAttribute('data-stars', String(skill.r + 1)); await expect(chip.locator('svg')).toHaveCount(4); // the last heart gives away how good she is
  await page.screenshot({ path: 'test-results/villager-home.png' }); await walkOff(); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/villager-walk.png' });
  // the town hall, then her house
  const send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o), id = await game((g) => Object.keys(g.civic.folk)[0]);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true);
  await page.evaluate(() => { document.getElementById('twFolk')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  // one slim line for her, with nothing on it to press but herself: that opens her passport, and there's a way back
  const row = page.locator('#twVilItems .vilrow'), pass = page.locator('#mVilPass'); await expect(row).toHaveCount(1); await expect(row).toContainText('Bella'); await expect(row.locator('.skill')).toHaveAttribute('data-stars', String(skill.r + 1)); await expect(row.locator('.vhearts')).toHaveAttribute('aria-label', '5 of 5 hearts');
  expect((await row.boundingBox())!.height).toBeLessThan(44); await expect(page.locator('#twVilItems button')).toHaveCount(1); await page.screenshot({ path: 'test-results/villager-hall.png' });
  await row.click(); await expect(page.locator('#vpName')).toHaveText('Bella'); await expect(page.locator('#vpPhoto')).toHaveAttribute('data-bg', folkBg(folkId('e2evillage', 'bellacat1'))); await expect(page.locator('#vpSkill')).toHaveText(JOB_NAME[skill.t]); await expect(page.locator('#vpHome')).toHaveText('Needs a house'); await page.waitForTimeout(800); await page.screenshot({ path: 'test-results/villager-passport.png' });
  await page.click('#vpBack'); await expect(pass).toBeHidden(); await expect(row).toBeVisible();
  await game((g) => { g.P.inv = g.P.inv.map((k: any) => (k === 'fruit' ? null : k)); g.P.fruit = 0; }); // room for the house
  await game((g) => { g.P.vilFor = Object.keys(g.civic.folk)[0]; g.P.inv[g.P.inv.indexOf(null)] = 'vilhome'; });
  await page.locator('#mTown [data-close]').click();
  await send({ t: 'npc_home', npc: id, x: 6, z: 6, rot: 0 });
  await expect.poll(() => game((g) => Object.keys(g.npcHouses).length + ',' + g.P.inv.includes('vilhome'))).toBe('1,false'); // the permit goes once the house is up
  await game((g) => { g.me.pos.set(6, g.me.pos.y, 13); }); await page.locator('#mTown').evaluate((m) => m.classList.add('hide')); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/villager-house.png' });
  // asked to leave: she goes, and so does the house
  await send({ t: 'folk', op: 'leave', id }); // what Kick at a town meeting sends (meeting.e2e.ts)
  await expect.poll(() => game((g) => Object.keys(g.civic.folk).length + ',' + Object.keys(g.npcHouses).length)).toBe('0,0');
  expect(errors).toEqual([]);
});
