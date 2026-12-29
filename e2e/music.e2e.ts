// The theme on a phone: under the browser's real rules for sound (the other tests switch those off), a finger's tap has to be enough to start it.
import { test, expect, chromium } from '@playwright/test';

test('a tap starts the theme and the effects, and putting the game aside stops them', async ({ baseURL }) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
  const page = await (await b.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } })).newPage();
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.addInitScript(() => { // an iPhone's rule: sound may first start only while a finger's tap ends
    const w = window as any, ends = () => ['touchend', 'click'].includes(w.event?.type), no = () => Promise.reject(new DOMException('no tap', 'NotAllowedError'));
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    const A = w.Audio; w.Audio = function (s: string) { return w.__el = new A(s); };
    let elOk = false, acOk = false; const play = HTMLMediaElement.prototype.play, C = w.AudioContext, resume = C.prototype.resume;
    HTMLMediaElement.prototype.play = function () { return (elOk ||= ends()) ? play.call(this) : no(); };
    w.AudioContext = class extends C { constructor() { super(); w.__ac = this; if (!(acOk ||= ends())) (this as any).suspend(); } };
    C.prototype.resume = function () { return (acOk ||= ends()) ? resume.call(this) : no(); };
  });
  await page.goto('/'); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => !(window as any).__el)).toBe(true); // nothing before the first tap
  await page.touchscreen.tap(420, 370);
  const now = () => page.evaluate(() => { const w = window as any; return { long: Math.round(w.__el?.duration || 0), on: !!w.__el && !w.__el.paused && w.__el.currentTime > 0, loop: w.__el?.loop, ac: w.__ac?.state, session: (navigator as any).audioSession.type }; });
  await expect.poll(now, { timeout: 30_000 }).toEqual({ long: 146, on: true, loop: true, ac: 'running', session: 'playback' });
  const aside = (h: boolean) => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await aside(true); await expect.poll(async () => { const n = await now(); return [n.on, n.ac]; }).toEqual([false, 'suspended']);
  await aside(false); await expect.poll(async () => { const n = await now(); return [n.on, n.ac]; }).toEqual([true, 'running']);
  // Sound off in the settings: silence, and the phone's own music may play again
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('th_player') || '{}'); p.set = { ...p.set, sound: false }; localStorage.setItem('th_player', JSON.stringify(p)); });
  await page.reload(); await page.waitForTimeout(1500); await page.touchscreen.tap(420, 370); await page.waitForTimeout(500);
  const off = await now(); expect([off.on, off.session]).toEqual([false, 'ambient']);
  expect(errors).toEqual([]);
  await b.close();
});
