import { describe, expect, it } from 'vitest';
import { AT_MEETING, heard, replyTo } from '../src/core/joinin';
import { EMOTES, REACTS } from '../src/entities/actions';

describe('joining in', () => {
  it('has an answer to every emote and reaction, using ones that exist', () => {
    for (const k of EMOTES) { const q = replyTo('e', k, false)!; expect(q, k).toBeTruthy(); expect(q.e ? EMOTES : REACTS).toContain(q.e || q.r); }
    for (const k of REACTS) expect(REACTS, k).toContain(replyTo('r', k, true)!.r);
    for (const k of Object.values(AT_MEETING)) expect(REACTS).toContain(k);
  });
  it('keeps people in their seats, and leaves knock-outs alone', () => { for (const k of EMOTES) expect(replyTo('e', k, true)?.e, k).toBeUndefined(); expect(replyTo('e', 'ko', false)).toBeNull(); });
});
describe('follow me', () => {
  const near = [{ id: 'b', name: 'Bella', d: 3, mine: false }, { id: 'r', name: 'Rex', d: 1, mine: true }, { id: 't', name: 'Thomas', d: 5, mine: false }];
  it('asks the nearest, whoever is named, or everyone', () => { expect(heard('Follow me!', near)).toEqual({ go: 'come', ids: ['r'] }); expect(heard('bella, follow me', near)!.ids).toEqual(['b']); expect(heard('everyone follow me', near)!.ids).toEqual(['b', 'r', 't']); });
  it('sends home only those who are with you', () => { expect(heard('stay here', near)).toEqual({ go: 'stay', ids: ['r'] }); expect(heard('Bella, stay here', near)!.ids).toEqual([]); });
  it('ignores other talk', () => { expect(heard('nice hat Bella', near)).toBeNull(); expect(heard('Follow me', [])!.ids).toEqual([]); });
});
