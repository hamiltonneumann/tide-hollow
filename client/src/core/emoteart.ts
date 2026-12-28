// The emote pictures, drawn the way everything in the bag and in New Constructions is (core/softart.ts).
import { TONE as T, rod, soft } from './softart';

const LINE = 'fill="none"';
/** A little person: limbs as rods, under a round head. */
const person = (t: readonly [string, string], limbs: string[], x: number, y: number): string => limbs.map(d => rod([...t], d, 7)).join('') + `<circle cx="${x}" cy="${y}" r="4.6"/>`;

export const EMOTE_ART: Record<string, string> = {
  wave: soft(T.orange, `<g transform="rotate(12 16 16)"><path d="M9 17V8.200a2.100 2.100 0 0 1 4.200 0V5.600a2.100 2.100 0 0 1 4.200 0v1.200a2.100 2.100 0 0 1 4.200 0v3a2.100 2.100 0 0 1 4.200 0V20c0 5.500-3.300 9-8.300 9-4 0-6.300-1.800-8.200-5l-4.500-6.800a2.200 2.200 0 0 1 3.500-2.600z"/><path d="M13.200 8.500v6M17.400 7v7.500M21.600 9.800V15" ${LINE}/></g><path d="M3.200 9.500c.3-2.500 1.500-4.500 3.600-5.800" ${LINE}/>`),
  dance: soft(T.pink, `<path d="M11 23V8.500a2 2 0 0 1 1.600-2L25 4a1.600 1.600 0 0 1 2 1.600V20" ${LINE} stroke-width="2.600"/><path d="M11 8.500a2 2 0 0 1 1.600-2L25 4a1.600 1.600 0 0 1 2 1.600v4.200L11 13z"/><ellipse cx="7.500" cy="24" rx="4.300" ry="3.900"/><ellipse cx="23.500" cy="21" rx="4.300" ry="3.900"/>`),
  sleep: soft(T.blue, `<path d="M14.500 5.200a11.500 11.500 0 1 0 12.700 15.300A10 10 0 0 1 14.500 5.200z"/><path d="M20.500 5h6.500l-6.500 7.500H27" ${LINE} stroke-width="2.600"/>`),
  sit: soft(T.brown, `<path d="M9.500 19v9M22.500 19v9" stroke-width="4"/><rect x="7.500" y="3.500" width="17" height="13" rx="3.500"/><path d="M13 8v4.500M19 8v4.500" stroke="#fff" stroke-width="2.600"/><rect x="5" y="16" width="22" height="6" rx="3"/>`),
  cheer: soft(T.amber, person(T.amber, ['M12.500 28.500 16 20l3.500 8.500', 'M5.500 7 16 16.500 26.500 7M16 16v5'], 16, 7.200)),
  spin: soft(T.green, rod(T.green, 'M25.200 19.500A10 10 0 1 1 22 8.200', 6.600) + `<path d="M19.200 12.600 27.600 13.800 27 4.500z"/>`),
  takebow: soft(T.purple, rod(T.purple, 'M14 13.500 20.500 6', 6.400) + person(T.purple, ['M22 28.500V16', 'M22 16c-2-3.300-6-3.500-10.500-.7', 'M12.500 16.500 13.500 23'], 7.500, 18)),
  fireworks: soft(T.coral, [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<g transform="rotate(${a} 16 16)">${i % 2 ? rod(T.amber, 'M16 10.200V5.800', 5.600) : rod(T.coral, 'M16 10.800V4', 6)}</g>`).join('')),
};
export const CHAT_ART = soft(T.sky, '<path d="M4 9.500A4.500 4.500 0 0 1 8.500 5h15A4.500 4.500 0 0 1 28 9.500v8a4.500 4.500 0 0 1-4.500 4.500H15l-6.300 5.300a.7.7 0 0 1-1.200-.5V22A4.500 4.500 0 0 1 4 17.500z"/><path d="M10.500 11.500h11M10.500 16h6.500" stroke="#fff" stroke-width="2.600"/>');
