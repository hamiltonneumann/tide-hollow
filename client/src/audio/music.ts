/* The theme that plays in the background, and what it takes to get any sound out of an iPhone.
   1. An iPhone lets a page start sound only while a tap ENDS (touchend, click). It ignores the finger going down, so listening for pointerdown alone left the game silent.
   2. The silent switch mutes a web page's effects, unless the page says it's there to be listened to ('playback'). That is iOS 17 and later;
      on older ones a playing <audio> does the same for the rest of the page, which is one more reason the theme is an <audio> and not part of the effects.
      It also stops whatever else the phone was playing, so with Sound off the page goes back to not claiming the speaker.
   3. An iPhone ignores the volume of an <audio>, so the file itself is mixed low, to sit under the effects.
   4. Safari only plays a file it can ask for in pieces, which the server may not do. So the whole file is fetched first and played from memory. */
import theme from './theme.mp3';

/** An eighth of a second of nothing: played in the first tap, it earns the <audio> the right to start the theme later, when it has arrived. */
const HUSH = () => { const n = 1000, b = new DataView(new ArrayBuffer(44 + n)), s = (at: number, t: string) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); s(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); };

let el: HTMLAudioElement | null = null, getting = false, claimed = '';

/** Say whether the page's sound is there to be listened to (plays with the phone on silent) or not. */
function claim(on: boolean) { const s = navigator.audioSession, t = on ? 'playback' : 'ambient'; if (s && claimed !== t) { s.type = t; claimed = t; } }

async function fetchTheme() {
  if (getting) return; getting = true;
  try { const r = await fetch(theme); if (!r.ok) throw new Error(String(r.status)); const url = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })), was = !el!.paused; el!.src = url; if (was) start(); }
  catch { getting = false; } // no connection: the next tap tries again
}
const start = () => { el!.play().catch(() => {}); };

/** Play the theme, or stop it. Called in every tap, which is when a phone allows it, and whenever Sound or the page's visibility changes. */
export function music(on: boolean) {
  claim(on); if (!on || document.hidden) { el?.pause(); return; }
  if (!el) { el = new Audio(HUSH()); el.loop = true; }
  if (el.paused) start();
  void fetchTheme();
}
