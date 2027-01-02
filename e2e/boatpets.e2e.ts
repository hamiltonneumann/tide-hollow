// Your animal in a boat: it jumps into a spot of its own, clear of you and your friends, stays there while you sail, and gets out with you.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, played, player } from './fights';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const SHOTS = (globalThis as any).process?.env.SHOTS || '';
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const give = (p: Page, k: string, j = 'scout') => D(p, (D, [k, j]) => { const P = D.game.P; P.pet = { k, c: 0, n: 'Biscuit', r: 2, j }; P.petGo = 9999; D.game.P.app.pet = { ...P.pet }; D.NET.send({ t: 'look', app: P.app, name: P.username }); }, [k, j]);
const pal = (p: Page, id = 'me') => D(p, (D, id) => D.wild().pals.find((q: any) => q.id === id), id);
const boat = (p: Page, id: string) => p.evaluate((id) => { const b = (window as any).thBoats.get(id); return b && { x: b.x, z: b.z, r: b.r, v: b.v, who: b.who.length }; }, id);
const board = (p: Page, id: string, n: number) => expect(async () => { await p.evaluate((id) => { const b = (window as any).thBoats.get(id), m = (window as any).thDebug.game.me; m.pos.x = b.x + 1.4; m.pos.z = b.z; m.wx = m.wz = 0; }, id); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); await expect.poll(async () => (await boat(p, id)).who, { timeout: 3000 }).toBe(n); }).toPass({ timeout: 60_000 });
const look = (p: Page, id: string, a: number) => p.evaluate(([id, a]) => { (window as any).thDebug.view.yaw = Math.PI - (window as any).thBoats.get(id).r + (a as number); }, [id, a] as const);
const apart = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
const mine = (p: Page) => D(p, (D) => ({ x: D.game.me.pos.x, z: D.game.me.pos.z }));

for (const kind of ['rowboat', 'sailboat', 'motorboat']) test(`an animal has its own spot in a ${kind}`, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const A = await player(browser, 'Skipper'), p = A.page; await p.click('#bIsles'); await p.click('#cNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const code = await D(p, (D) => D.game.island.code as string), B = await player(browser, 'Mate'), q = B.page; await q.click('#bIsles'); await q.click(`[data-code=\"${code}\"]`); await arrive(q); await D(q, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const at = await D(p, (D) => { const g = D.game, d = g.dock || g.DOCK0, a = Math.atan2(d.z, d.x) + Math.PI; return [Math.cos(a) * 52, Math.sin(a) * 52]; });
  await D(p, (D) => { D.game.P.level = 21; D.game.P.coins = 9000; D.NET.send({ t: 'stats', level: 21, xp: 0 }); });
  await give(p, 'fox'); await D(p, (D, [k, x, z]) => D.NET.send({ t: 'obj', op: 'add', k, x, z, rot: 0, c: '#2ec4b6', buy: 1 }), [kind, at[0], at[1]]);
  await expect.poll(() => D(p, (D) => D.game.objList.length)).toBe(1); const id = await D(p, (D) => D.game.objList[0].d.id as string); await expect.poll(async () => !!(await boat(p, id))).toBe(true);
  await board(p, id, 1); await expect.poll(async () => (await pal(p)).sat, { timeout: 30_000 }).toBe(true);
  for (const k of SHOTS ? ['fox', 'raccoon', 'fawn', 'hedgehog', 'turtle', 'otter'] : ['fox', 'turtle']) { await give(p, k); await expect.poll(async () => (await pal(p))?.k).toBe(k); await expect.poll(async () => (await pal(p)).sat).toBe(true); await expect.poll(async () => apart(await pal(p), await mine(p))).toBeGreaterThan(.7); for (const [n, a] of SHOTS ? [['back', .5], ['side', 1.6], ['front', 2.6]] as const : []) { await look(p, id, a); await p.waitForTimeout(700); await shot(p, `${kind}-${k}-${n}`); } }
  // under way it stays put aboard, frame by frame
  await look(p, id, 0); await p.keyboard.down('KeyW'); await played(p, 1.5);
  const slip = await p.evaluate((id) => new Promise<number>(done => { const D = (window as any).thDebug, b = (window as any).thBoats.get(id), out: number[] = []; const f = () => { const q = D.wild().pals.find((q: any) => q.id === 'me'); out.push(Math.hypot(q.x - b.x, q.z - b.z)); if (out.length < 40) requestAnimationFrame(f); else done(Math.max(...out) - Math.min(...out)); }; f(); }), id);
  await shot(p, kind + '-sailing'); await p.keyboard.up('KeyW'); console.log(kind, 'slips', slip.toFixed(3), 'm'); expect(slip).toBeLessThan(.08);
  // a friend climbs in with theirs: nobody sits on anybody, and both screens agree
  await p.waitForTimeout(2500); await give(p, 'fox'); await give(q, 'otter', 'support'); await expect.poll(async () => (await boat(q, id)).v).toBeLessThan(.3); await board(q, id, 2); await expect.poll(async () => (await boat(p, id)).who).toBe(2); await played(p, 2); await played(q, 2);
  const mate = await D(q, (D) => D.NET.pid as string), me = await D(p, (D) => D.NET.pid as string), a = await pal(p), b = await pal(p, mate), seen = await pal(q, me), both = [await mine(p), await mine(q)];
  console.log(kind, 'two aboard:', a.spot, b.spot, seen.spot); for (const s of [a, b]) if (s.seen) for (const o of both) expect(apart(s, o)).toBeGreaterThan(.7); if (b.seen) expect(apart(a, b)).toBeGreaterThan(.7); expect(seen.spot).toBe(a.spot); expect((await pal(q)).seen).toBe(b.seen);
  await look(p, id, 1.6); await p.waitForTimeout(700); await shot(p, kind + '-two-side'); await look(p, id, .5); await p.waitForTimeout(700); await shot(p, kind + '-two');
  // up on your feet, you go round it; and over the side, it comes too
  await p.keyboard.press('Space'); await p.waitForTimeout(500); await look(p, id, 0); await p.keyboard.down('KeyW'); await played(p, 1.5); await p.keyboard.up('KeyW'); expect(apart(await pal(p), await mine(p))).toBeGreaterThan(.35); await shot(p, kind + '-standing');
  const label = (x: Page) => x.locator('#act').textContent(), off = async (x: Page) => { await look(x, id, 0); await expect(async () => { const n = (await boat(x, id)).who; if (!(await label(x))!.includes('sit down')) { await x.keyboard.press('Space'); await expect.poll(() => label(x), { timeout: 3000 }).toContain('sit down'); } await x.keyboard.down('KeyS'); await played(x, .8); await x.keyboard.up('KeyS'); /* back from the bow: there, the animal can be between you and the side */ await x.keyboard.down('KeyD'); await played(x, 1.2); await x.keyboard.press('Space'); await played(x, .3); await x.keyboard.up('KeyD'); expect((await boat(x, id)).who).toBeLessThan(n); }).toPass({ timeout: 300_000 }); };
  await off(q); await off(p);
  await played(p, 1.5); const out = await pal(p); expect(out.spot).toBeUndefined(); expect(out.seen).toBe(true); expect(apart(out, await mine(p))).toBeLessThan(6); await shot(p, kind + '-out');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});

for (const kind of ['rowboat', 'sailboat', 'motorboat']) test(`it keeps its spot in a ${kind} while you stand up, walk about and sit back down`, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const A = await player(browser, 'Skipper'), p = A.page; await p.click('#bIsles'); await p.click('#cNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const at = await D(p, (D) => { const d = D.game.dock || D.game.DOCK0, a = Math.atan2(d.z, d.x) + Math.PI; return [Math.cos(a) * 52, Math.sin(a) * 52]; });
  await D(p, (D) => { D.game.P.level = 21; D.game.P.coins = 9000; D.NET.send({ t: 'stats', level: 21, xp: 0 }); }); await give(p, 'fox');
  await D(p, (D, [k, x, z]) => D.NET.send({ t: 'obj', op: 'add', k, x, z, rot: 0, c: '#2ec4b6', buy: 1 }), [kind, at[0], at[1]]); await expect.poll(() => D(p, (D) => D.game.objList.length)).toBe(1);
  const id = await D(p, (D) => D.game.objList[0].d.id as string); await expect.poll(async () => !!(await boat(p, id))).toBe(true); await board(p, id, 1); await expect.poll(async () => (await pal(p)).sat, { timeout: 30_000 }).toBe(true); await look(p, id, 0);
  // every frame of it: where the animal is in the boat, and how near you come to it
  await p.evaluate((id) => { const W = window as any, D = W.thDebug, L = W.petLog = { near: 9, far: 0, stood: 0, n: 0, from: null as any }; const f = () => { const b = W.thBoats.get(id), q = D.wild().pals.find((q: any) => q.id === 'me'), m = D.game.me, dx = q.x - b.x, dz = q.z - b.z, c = Math.cos(b.r), n = Math.sin(b.r), u = dx * n + dz * c, v = dx * c - dz * n; L.from ||= [u, v]; L.far = Math.max(L.far, Math.hypot(u - L.from[0], v - L.from[1])); L.near = Math.min(L.near, Math.hypot(q.x - m.pos.x, q.z - m.pos.z)); L.n++; if (m.c.emote?.k !== 'sit') L.stood++; W.petRaf = requestAnimationFrame(f); }; f(); }, id);
  const label = () => p.locator('#act').textContent(); await p.keyboard.press('Space'); await expect.poll(label).toContain('sit down'); await p.waitForTimeout(600); await shot(p, kind + '-up');
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyW']) { await p.keyboard.down(k); await played(p, 1); await p.keyboard.up(k); } await look(p, id, 1.6); await p.waitForTimeout(600); await shot(p, kind + '-walked');
  await p.keyboard.press('KeyE'); await expect.poll(() => D(p, (D) => D.game.me.c.emote?.k)).toBe('sit'); await p.waitForTimeout(800); await shot(p, kind + '-sat'); expect((await boat(p, id)).who).toBe(1);
  const L = await p.evaluate(() => { cancelAnimationFrame((window as any).petRaf); return (window as any).petLog; }); console.log(kind, 'animal moved', L.far.toFixed(3), 'm in the boat, nearest to you', L.near.toFixed(2), 'm,', L.stood, 'of', L.n, 'frames standing');
  expect(L.stood).toBeGreaterThan(20); expect(L.far).toBeLessThan(.08); expect(L.near).toBeGreaterThan(.4); expect(A.errors).toEqual([]);
});
