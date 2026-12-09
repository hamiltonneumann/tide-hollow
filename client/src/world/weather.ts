// Weather: every player's screen works it out from the island code and the clock, so everyone on an island
// shares the same sky and nothing is sent over the network. Changing these rules changes the weather for everyone.

export type WeatherKind = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'fog';

/** Weather changes in 20-minute slots. */
export const WX_SLOT = 20 * 60e3;

/** How strongly each kind shows: clouds, rain, storm (lightning), fog; 0 to 1. */
export const WX_T: Record<WeatherKind, { c: number; r: number; s: number; f: number }> = {
  sunny: { c: .05, r: 0, s: 0, f: 0 },
  cloudy: { c: .7, r: 0, s: 0, f: 0 },
  rain: { c: .85, r: .75, s: 0, f: .15 },
  storm: { c: 1, r: 1, s: 1, f: .25 },
  fog: { c: .4, r: 0, s: 0, f: 1 },
};

/** A number in [0, 1) from a string (FNV-1a). */
export function wxHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

/** The weather for one slot on an island. Fog only happens in the morning (4:30 to 10:30 on the host's clock); otherwise that roll is cloudy. */
export function wxKind(code: string, slot: number, hourOfDay: number): WeatherKind {
  const r = wxHash(code + ':' + slot);
  if (r < .44) return 'sunny';
  if (r < .66) return 'cloudy';
  if (r < .81) return 'rain';
  if (r < .86) return 'storm';
  return hourOfDay >= 4.5 && hourOfDay < 10.5 ? 'fog' : 'cloudy';
}

export type WeatherForce = WeatherKind | 'rainbow' | null;

/** The weather right now, and whether a rainbow shows (the first 40% of a clear slot right after rain or a storm). force overrides it (debug menu). */
export function wxNow(code: string, nowMs: number, hourOfDay: number, force: WeatherForce = null): { kind: WeatherKind; bow: boolean } {
  const slot = Math.floor(nowMs / WX_SLOT);
  const kind: WeatherKind | 'rainbow' = force || wxKind(code, slot, hourOfDay);
  const prev = wxKind(code, slot - 1, hourOfDay), into = (nowMs % WX_SLOT) / WX_SLOT;
  const bow = force === 'rainbow' || (!force && (prev === 'rain' || prev === 'storm') && (kind === 'sunny' || kind === 'cloudy') && into < .4);
  return { kind: kind === 'rainbow' ? 'sunny' : kind, bow };
}
