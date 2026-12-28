// How smoothly the game is running, for the counter you can switch on in the settings (ui/fps.ts draws it).
/** Seconds the frame rate is worked out over, seconds a freeze is remembered, and from how many milliseconds a frame counts as one: three missed in a row on a 60 Hz screen. */
export const FRAMES = { rate: 1, worst: 10, freeze: 50 };

/** Takes the length of every frame, in seconds, and knows the frame rate and the longest one lately. */
export class FrameMeter {
  private all: { at: number; ms: number }[] = [];
  private now = 0;
  add(sec: number): void {
    this.now += sec; this.all.push({ at: this.now, ms: sec * 1000 });
    let old = 0; while (this.all[old].at < this.now - FRAMES.worst) old++; if (old > 60) this.all.splice(0, old); // now and then, not one at a time
  }
  /** Starts over, so time spent in another app doesn't count as a freeze. */
  reset(): void { this.all.length = 0; this.now = 0; }
  read(): { fps: number; worst: number } {
    let n = 0, ms = 0, worst = 0;
    for (let i = this.all.length - 1; i >= 0; i--) { const f = this.all[i]; if (f.at < this.now - FRAMES.worst) break; if (f.at > this.now - FRAMES.rate || !n) { n++; ms += f.ms; } worst = Math.max(worst, f.ms); }
    return { fps: ms ? Math.round(n * 1000 / ms) : 0, worst: Math.round(worst) };
  }
}
