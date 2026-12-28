// The frame rate counter (hamilton 2026-12-28): off until you switch it on in the settings. Next to the frame rate is the longest
// frame of the last ten seconds, because a freeze of a frame or two hardly moves the average.
import { game } from '../core/state';
import { store } from '../save/store';
import { $ } from '../core/util';
import { FRAMES, FrameMeter } from '../core/frames';

const box = $('#fps'), rate = $('#fpsN'), worst = $('#fpsW'), sw = $<HTMLInputElement>('#setFps'), meter = new FrameMeter();
let next = 0, skip = true;
/** Every frame: how many seconds since the last one. */
export function fpsTick(sec: number): void {
  if (!game.P.set.fps) return;
  if (skip) { skip = false; return; } // the first frame after a break is as long as the break was
  meter.add(sec); if ((next -= sec) > 0) return; next = .5; // twice a second is as fast as anyone reads
  const r = meter.read(); rate.textContent = String(r.fps); worst.textContent = r.worst + ' ms'; box.classList.toggle('froze', r.worst >= FRAMES.freeze);
}
function show(): void { box.classList.toggle('hide', !game.P.set.fps); meter.reset(); skip = true; next = 0; }
document.addEventListener('visibilitychange', () => { meter.reset(); skip = true; });
$('#bSettings').addEventListener('click', () => { sw.checked = !!game.P.set.fps; });
sw.onchange = () => { game.P.set.fps = sw.checked; store.set('th_player', game.P); show(); };
show();
