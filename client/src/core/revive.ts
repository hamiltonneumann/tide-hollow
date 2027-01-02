// Helping a friend up (hamilton 2027-01-02). Knocked out with friends about, you lie there for a while before you wake up back at
// the start, and any of them can help you up where you are: then you lose nothing. On your own you wake up at once, like before.
// Plain rules, shared with the tests. What happens in the game is in entities/revive.ts.
export const DOWN = {
  /** seconds you lie there */ secs: 15, /** and once nobody is left standing to help */ alone: 1.5,
  /** seconds it takes to help someone up, from how close (metres), and how far above or below */ help: 1.8, reach: 2.4, high: 2,
  /** the share of your health you get up with, and seconds nothing can hurt you then */ health: .4, safe: 2.5,
  /** seconds between telling the others you're still down, for whoever just came, and how long they believe it past your time */ again: 2, late: 3,
};
/** What goes out as effect 18, in one number: how long you have left (0: you're up again), or that you're helping whoever has this place in the room. */
export type DownMsg = { left: number } | { slot: number; step: Step };
export type Step = 'stop' | 'start' | 'done';
const STEPS: Step[] = ['stop', 'start', 'done'], HELP = 200;
export const downCode = (m: DownMsg): number => 'left' in m ? Math.max(0, Math.min(HELP - 1, Math.ceil(m.left))) : HELP + m.slot * STEPS.length + STEPS.indexOf(m.step);
export const readDown = (n: number): DownMsg => n < HELP ? { left: Math.max(0, n) } : { slot: Math.floor((n - HELP) / STEPS.length), step: STEPS[(n - HELP) % STEPS.length] };
