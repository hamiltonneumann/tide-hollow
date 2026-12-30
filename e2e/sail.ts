// What the browser tests share about adventures: publishing an area to sail to, and going there on the pirate ship.
import { test, expect, type Page } from '@playwright/test';
import { startDoc } from '../client/src/area/doc';

export const site = () => test.info().project.use.baseURL!.replace(/\/$/, '');
export const call = async (path: string, body: object) => { const r = await fetch(site() + path, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...(await r.json() as any) }; };

/** Publishes an area as the account named in MAKER_IDS (playwright.config.ts). */
export async function publish(id: string, doc: object) {
  const token = (await call('/api/login', { guest_id: 'p_e2emaker', epoch: 3 })).data.token, old = await call('/api/maker/get', { token, id });
  await call('/api/profile', { token, username: 'Builder' });
  expect((await call('/api/maker/publish', { token, id, doc, rev: old.data?.rev || 0 })).ok).toBe(true);
}
/** Three strangers who stay where they're put, a little way from where you land. */
export const camp = (name: string) => ({ name, blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [{ i: 'campfoe1', k: 'sword', n: 3, rad: 2, hp: 60, walk: 0, see: 2, x: 16, z: 16 }], objs: [] });

/** New islands start with no dock and the ship out at sea. The mayor builds one where it always used to be, without Thomas's
 *  tutorial (e2e/start.e2e.ts plays that), and everyone waits for the ship to tie up. The page needs ?debug. */
export async function docked(page: Page) {
  await page.evaluate(() => { const D = (window as any).thDebug, g = D.game, d = g.DOCK0; if (!g.dock && g.island.owner === D.NET.pid) D.NET.send({ t: 'dock', op: 'place', x: d.x, z: d.z, rot: 0 }); });
  await expect.poll(() => page.evaluate(() => { const M = (window as any).thDebug.MOOR; return M.decks.length > 0 && !M.away; }), { timeout: 120_000 }).toBe(true);
}
/** Puts a player on the ship's deck beside Sailor Sam (or on the dock), without the walk there. The page needs ?debug. */
export async function stand(page: Page, where: 'deck' | 'dock') {
  await docked(page);
  await page.evaluate((u) => { const g = (window as any).thDebug.game, d = g.dock; g.me.pos.x = d.x + u * d.c; g.me.pos.z = d.z - u * d.s; g.me.wx = g.me.wz = 0; }, where === 'deck' ? 19.2 : 8);
}
/** Skips Sailor Sam's duel: he already knows this player. */
export const befriend = (page: Page) => page.evaluate(() => { (window as any).thDebug.game.P.samPal = true; });
/** Picks a place from Sam's list. He takes no answer in the first third of a second (it could be a tap meant for the line before), and a test can be quicker than that. */
export async function pickPlace(page: Page, place: string) {
  const list = page.locator('#sailList'); await expect(async () => { if (await list.isVisible()) await list.locator(place).click({ timeout: 2000 }); await expect(list).toBeHidden({ timeout: 1000 }); }).toPass({ timeout: 30_000 });
}
/** Goes aboard and asks Sam for a place, as a friend of his. */
export async function callTrip(page: Page, id: string) {
  await befriend(page); await stand(page, 'deck');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(page.locator('#sailList')).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 40_000 });
  await pickPlace(page, `[data-sail="${id}"]`);
}
/** The same strangers on an island of its own, so the ship can sail in. */
export const isle = (name: string) => ({ ...startDoc('meadow', name, 96), ...camp(name) });
/** Once the sailing is done (a camp has no sea, so there you just appear). */
export const landed = (page: Page, title: string) => expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return D.AREA.on && D.game.mode === 'play' ? D.AREA.doc.name : ''; }), { timeout: 90_000 }).toBe(title);
/** Back on your own island, once the ship has brought you in and you can walk about. */
export const atHome = (page: Page) => expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return !D.AREA.on && !!D.game.dock && D.game.mode === 'play'; }), { timeout: 120_000 }).toBe(true);
/** The settings are in the corner of your own passport. */
export async function openSettings(page: Page) { await page.click('#hud .pb.me'); await page.click('#bSettings'); }
/** Leaves an area through the settings. */
export async function goHome(page: Page) { await openSettings(page); await page.click('#setHome'); }
