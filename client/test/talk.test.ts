import { describe, expect, it } from 'vitest';
import { tidyNpc } from '../src/area/doc';
import { SMALL, smallTalk, speech, styleOf, talks } from '../src/area/talk';

const who = (o: any = {}) => tidyNpc({ i: 'anna1', x: 0, z: 0, name: 'Anna', say: ['One', 'Two'], ...o });
describe('what people say', () => {
  it('says the lines written for them, every time', () => { expect(speech(who(), false, false)).toEqual(['One', 'Two']); expect(speech(who(), false, true)).toEqual(['One', 'Two']); });
  it('can keep quiet', () => { const d = who({ talk: 'none' }); expect(speech(d, false, false)).toEqual([]); expect(talks(d, false, false)).toBe(false); });
  it('says them once if asked, then something else or nothing', () => { expect(speech(who({ once: true }), false, false)).toEqual(['One', 'Two']); expect(speech(who({ once: true }), false, true)).toEqual([]); expect(speech(who({ once: true, after: ['Bye'] }), false, true)).toEqual(['Bye']); });
  it('moves on once the item is handed over', () => { const d = who({ gift: 'sword' }); expect(speech(d, false, false)).toEqual(['One', 'Two']); expect(speech(d, true, false).join()).not.toMatch(/One|Two/); expect(speech(who({ gift: 'sword', after: ['Take care of it'] }), true, false)).toEqual(['Take care of it']); });
  it('makes small talk that suits them', () => { expect(styleOf({ hat: 'bandana' })).toBe('pirate'); for (const t of smallTalk({ app: { shirt: 'samurai', race: 'human' }, act: 'stand' })) expect(SMALL.samurai).toContain(t); expect(smallTalk({ app: {}, act: 'stand' }).length).toBeGreaterThan(4); });
  it('agrees with itself about whether there is anything to say', () => { for (const talk of ['', 'chat', 'none']) for (const once of [true, false]) for (const gift of ['', 'sword']) for (const after of [[], ['Bye']]) for (const g of [true, false]) for (const h of [true, false]) { const d = who({ talk, once, gift, after }); expect(talks(d, g, h)).toBe(speech(d, g, h).length > 0); } });
  it('keeps the new settings when an area is saved, and drops bad ones', () => { expect(who({ act: 'smith', hold: 'mallet', wet: true, once: true, talk: 'chat', after: ['x'] })).toMatchObject({ act: 'smith', hold: 'mallet', wet: true, once: true, talk: 'chat', after: ['x'] }); const d = who({ act: 'fly', hold: '<b>', talk: 'shout' }); expect(d.act).toBe('stand'); expect('hold' in d || 'talk' in d).toBe(false); });
});
