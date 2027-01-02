// What's behind a wall isn't drawn, and nobody can tell (hamilton 2026-12-30): the same picture with and without it has to match.
import { test, expect } from '@playwright/test';
import { D, player, arrive, played } from './fights';
import { publish, landed } from './sail';

test('Things behind a castle wall are left out of the picture, and it looks the same', async ({ browser }) => {
  test.setTimeout(600_000);
  const wall = Array.from({ length: 9 }, (_, i) => ({ i: 'wall' + i, k: 'castlewall', x: -16 + i * 4, z: -8, r: 0, s: 1 })), behind = Array.from({ length: 12 }, (_, i) => ({ i: 'crate' + i, k: 'crate', x: -6 + i % 6 * 2.4, z: -12 - Math.floor(i / 6) * 2, r: 0, s: 1 }));
  await publish('e2ecover', { name: 'Walled In', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [], objs: [...wall, ...behind, { i: 'crate99', k: 'crate', x: 3, z: -3, r: 0, s: 1 }], npcs: [{ i: 'hidden1', x: 0, z: -11, name: 'Hidden', app: { race: 'cat' }, say: ['Boo'], act: 'stand' }] });
  const { page, ctx, errors } = await player(browser, 'Peeper'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await D(page, (D) => { const N = D.NET; N.connect(N.code, '', 'e2ecover'); }); await landed(page, 'Walled In');
  await D(page, (D) => { D.view.yaw = 0; }); await played(page, 3);
  // one frame, drawn twice: with everything, then without what can't be seen
  const twice = () => D(page, (D) => {
    const { R, scene, cam } = D.stage, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, was = cam.position.clone(), face = cam.quaternion.clone();
    cam.position.set(0, 2.2, 1); cam.lookAt(0, 1.4, -8); // low down, looking straight at the wall
    const shot = (off: boolean) => { D.cover.off = off; D.cover.out = 0; R.shadowMap.needsUpdate = true; R.info.autoReset = false; R.info.reset(); R.render(scene, cam); const q = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, q); const calls = R.info.render.calls; R.info.autoReset = true; return { q, calls, out: D.cover.out }; };
    shot(true); const a = shot(true), b = shot(false); let dots = 0; for (let i = 0; i < a.q.length; i += 4) if (Math.abs(a.q[i] - b.q[i]) + Math.abs(a.q[i + 1] - b.q[i + 1]) + Math.abs(a.q[i + 2] - b.q[i + 2]) > 6) dots++;
    cam.position.copy(was); cam.quaternion.copy(face); D.cover.off = false; return { dots, all: a.calls, left: b.calls, out: b.out };
  });
  await expect.poll(async () => { const t = await twice(); return t.all - t.left; }, { timeout: 60_000 }).toBeGreaterThan(8); // the wall is worked out a little at a time
  const t = await twice(); expect(t.dots).toBeLessThan(4); await page.screenshot({ path: 'test-results/cover.png' }); expect(errors).toEqual([]); await ctx.close();
});
