// The flag painter in the town hall: a brush, a paint pot, undo, and a few flags to start from. What you paint flies for
// the whole island once you raise it. A flag you leave half done waits here until you come back.
import { $ } from '../core/util';
import { game } from '../core/state';
import { FW, FH, INKS, STARTS, dab, stroke, pour } from '../core/flag';
import { drawFlag, flagNow } from '../world/flag';
import { isIslander } from '../world/townhall';
import { srv } from '../town/roles';
import { closeModals, openModal } from './modals';
import { placeSound, tapSound } from '../audio/sound';
import { toast } from '../entities/critters';

let pic: string[] = [], base = '', past: string[] = [], tool: 's' | 'm' | 'l' | 'fill' = 'm', ink = 2, last: [number, number] | null = null, finger = -1;
const SIZE = { s: 1, m: 2, l: 4 } as const;
const cv = (): HTMLCanvasElement => $<HTMLCanvasElement>('#flCv');

function show(): void {
  drawFlag(cv(), pic); $<HTMLButtonElement>('#flUndo').disabled = !past.length; $<HTMLButtonElement>('#flSave').disabled = pic.join('') === base;
  for (const b of document.querySelectorAll<HTMLElement>('#flTools [data-ft]')) { const on = b.dataset.ft === tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  for (const b of document.querySelectorAll<HTMLElement>('#flInks [data-fi]')) { const on = +b.dataset.fi! === ink; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
}
const keep = (): void => { past.push(pic.join('')); if (past.length > 40) past.shift(); };

export function openFlag(): void {
  if (!isIslander()) { toast('Only islanders can paint the flag. Ask the mayor at a town meeting!'); return; }
  const f = flagNow(); if (!pic.length || pic.join('') === base || base !== f) { if (base !== f || !pic.length) { pic = [...f]; past = []; } base = f; }
  if (!$('#flInks').childElementCount) {
    $('#flInks').innerHTML = INKS.map((c, i) => `<button type="button" data-fi="${i}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('');
    $('#flStarts').innerHTML = STARTS.map((s, i) => `<button type="button" data-fs="${i}" aria-label="Start from: ${s.n}" title="${s.n}"><canvas width="60" height="40"></canvas></button>`).join('');
    document.querySelectorAll<HTMLCanvasElement>('#flStarts canvas').forEach((q, i) => drawFlag(q, STARTS[i].f));
  }
  openModal('mFlag'); show();
}

/** Which square a finger is on. A phone held upright shows the whole game turned on its side. */
function square(e: PointerEvent): [number, number] {
  const r = cv().getBoundingClientRect(), [u, v] = game.ROT ? [(e.clientY - r.top) / r.height, (r.right - e.clientX) / r.width] : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  return [Math.floor(u * FW), Math.floor(v * FH)];
}
cv().addEventListener('pointerdown', e => {
  if (finger >= 0 || e.button) return; e.preventDefault(); const [x, y] = square(e); if (x < 0 || y < 0 || x >= FW || y >= FH) return; keep();
  if (tool === 'fill') { pour(pic, x, y, ink); tapSound(); show(); return; }
  finger = e.pointerId; try { cv().setPointerCapture(finger); } catch { /* it already lifted */ } last = [x, y]; dab(pic, x, y, SIZE[tool], ink); show();
});
cv().addEventListener('pointermove', e => { if (e.pointerId !== finger || !last || tool === 'fill') return; const q = square(e); if (q[0] === last[0] && q[1] === last[1]) return; stroke(pic, ...last, ...q, SIZE[tool], ink); last = q; show(); });
const lift = (e: PointerEvent): void => { if (e.pointerId === finger) { finger = -1; last = null; } };
cv().addEventListener('pointerup', lift); cv().addEventListener('pointercancel', lift);
$('#mFlag').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset;
  if (d.ft) tool = d.ft as typeof tool; else if (d.fi) ink = +d.fi; else if (d.fs) { keep(); pic = [...STARTS[+d.fs].f]; }
  else if (b.id === 'flUndo') { const p = past.pop(); if (p) pic = [...p]; }
  else if (b.id === 'flSave') { const f = pic.join(''); srv({ t: 'flag', flag: f }); base = f; past = []; closeModals(); placeSound('build'); toast('Your flag is flying! See it on the ship and here in the hall'); return; }
  else return;
  tapSound(); show();
});
$('#twFlag').onclick = openFlag;
