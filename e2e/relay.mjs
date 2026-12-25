// A small relay in front of the game's server that can go dead, as a phone's signal does.
import net from 'node:net';

export async function relay(site) {
  const to = new URL(site), open = new Set(); let cut = false, hushed = false;
  const s = net.createServer((a) => {
    if (cut) { a.destroy(); return; }
    const b = net.connect(+to.port, to.hostname); open.add(a); open.add(b); a.pipe(b); b.pipe(a);
    for (const [x, y] of [[a, b], [b, a]]) { x.on('error', () => {}); x.on('close', () => { open.delete(x); if (!hushed) y.destroy(); }); }
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return {
    url: 'http://127.0.0.1:' + s.address().port,
    /** Every connection breaks, and no new one gets through. */
    drop() { cut = true; for (const x of open) x.destroy(); },
    /** Nothing breaks, but nothing gets through either: what losing the signal looks like. */
    hush() { cut = hushed = true; for (const x of open) { x.unpipe(); x.resume(); } },
    mend() { cut = hushed = false; },
    close() { this.drop(); s.close(); },
  };
}
