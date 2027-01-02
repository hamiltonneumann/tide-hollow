// The Shifting Dungeon with a friend: both land in the same rooms, a gate opens for both once its room is beaten, the boss guards the
// vault, and the way down leads to the next floor.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, played } from './fights';
import { befriend, landed, stand } from './sail';
import { delveFloor } from '../client/src/area/delve';
import { readDelve } from '../client/src/core/delve';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('two players go down the dungeon together', async ({ browser }) => {
  test.setTimeout(900_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), pages = [A.page, B.page]; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await stand(A.page, 'deck'); await stand(B.page, 'deck'); for (const p of pages) await befriend(p); await D(A.page, (D) => D.NET.send({ t: 'sail', op: 'call', area: 'delve' })); await expect(B.page.locator('#sailBar')).toBeVisible(); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await D(A.page, (D) => D.NET.send({ t: 'sail', op: 'go' })); for (const p of pages) await landed(p, 'The Shifting Dungeon');
  const ids = await Promise.all(pages.map(p => D(p, (D) => D.AREA.id as string))); expect(ids[0]).toBe(ids[1]); expect(readDelve(ids[0])).toMatchObject({ crew: 2, floor: 1 }); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);

  const f = delveFloor(ids[0]), open = (gate: string) => Promise.all(pages.map(p => D(p, (D, g) => (D.game.P.got || []).some((q: string) => q.endsWith('/u' + g)), gate)));
  // whoever got there first runs the enemies
  const slots = await Promise.all(pages.map(p => D(p, (D) => D.NET.slot as number))), runs = pages[slots[0] < slots[1] ? 0 : 1];
  for (const s of f.seals) {
    expect(await open(s.gate)).toEqual([false, false]);
    await D(runs, (D, s) => { for (const f of D.foes) if (f.st !== 'dead' && Math.abs(f.home.x - s.x) < 18 && Math.abs(f.home.z - s.z) < 18) D.ev('po', f, [0, 1], D.NET.pid); }, s);
    await expect.poll(() => open(s.gate), { timeout: 60_000 }).toEqual([true, true]);
  }
  // down to the next floor, one after the other, and they meet again there
  const down = f.doc.doors.find(d => d.to !== 'home')!, at = (p: Page, far: number) => D(p, (D, [x, z]) => { const m = D.game.me; D.game.P.hp = 100; m.pos.x = x; m.pos.z = z; }, [down.x + Math.sin(down.r) * far, down.z + Math.cos(down.r) * far]);
  for (const p of pages) { await at(p, 3); await played(p, .5); await at(p, .3); await expect.poll(() => D(p, (D) => D.game.mode === 'play' && D.AREA.id), { timeout: 120_000 }).toBe(down.to); }
  await expect.poll(() => D(B.page, (D) => D.game.party.length)).toBe(2);
  expect(await D(A.page, (D) => D.AREA.doc.blurb as string)).toContain('Floor 2'); expect(await D(A.page, (D) => (D.game.P.worlds || []).length)).toBe(0);
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
