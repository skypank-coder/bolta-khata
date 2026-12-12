import { describe, expect, it } from 'vitest';
import { appendEntries, type LedgerEntry } from '../ledger';
import { parseIntent } from '../intent';
import { initialState, step, type MeetingState } from '../meeting';
import { buildDemoData, DEMO_GROUP } from '../store';

const M = DEMO_GROUP.members;
const kind = (t: string) => parseIntent(t, M).kind;

/** A meeting with one read-back (Meena 200 savings) or one loan (Radha 2,500) waiting for an answer. */
async function waiting(what: 'readback' | 'loan') {
  const data = await buildDemoData();
  let ledger: LedgerEntry[] = data.ledger;
  let state: MeetingState = initialState;
  const say = async (text: string, alternatives?: string[]) => {
    const r = step(state, { text, alternatives }, { members: M, ledger });
    state = r.state;
    ledger = await appendEntries(ledger, r.drafts);
    return r;
  };
  await say('meeting shuru karo');
  await say('main Meena hoon');
  await say('haazri poori');
  await say(what === 'readback' ? 'main Meena 200 rupaye bachat' : 'Radha ko dhai hazaar loan');
  const moneyEntries = () => ledger.filter((e) => e.meetingId !== 'history' && ['savings', 'loan'].includes(e.type)).length;
  return { say, moneyEntries, get state() { return state; } };
}

describe('only a clean yes saves', () => {
  it.each(['ek minute ruko ji', 'haan ruko galat hai', 'ruko', 'ek minute', 'wait', 'haan ji ek minute', 'थांबा', 'रुको जी'])(
    '"%s" does not confirm a read-back',
    async (text) => {
      const m = await waiting('readback');
      const r = await m.say(text);
      expect(r.reply.key).not.toBe('saved');
      expect(m.moneyEntries()).toBe(0);
    },
  );

  it.each(['manzoor nahi hai', 'manzoor nahi', 'nahi manzoor', 'ruko manzoor', 'ek minute manzoor', 'मंज़ूर नहीं है'])(
    '"%s" does not approve a loan',
    async (text) => {
      const m = await waiting('loan');
      const r = await m.say(text);
      expect(r.reply.key).not.toBe('loanSaved');
      expect(m.moneyEntries()).toBe(0);
    },
  );

  it('a wait keeps the question open, and a clean yes afterwards still saves', async () => {
    const m = await waiting('readback');
    expect((await m.say('ek minute ruko ji')).reply.key).toBe('waiting');
    expect(m.state.pending?.kind).toBe('confirm');
    expect((await m.say('haan sahi hai')).reply.key).toBe('saved');
    expect(m.moneyEntries()).toBe(1);
  });

  it('a loan still waits for the leader after "ruko", then "manzoor" releases it', async () => {
    const m = await waiting('loan');
    expect((await m.say('ruko')).reply.key).toBe('waiting');
    expect((await m.say('manzoor')).reply.key).toBe('loanSaved');
  });

  it.each(['sahi hai', 'हाँ सही है', 'haan ji bilkul sahi hai', 'ho barobar aahe', 'yes correct', 'सही है दीदी', 'theek hai'])(
    'a clean yes "%s" saves',
    async (text) => {
      const m = await waiting('readback');
      expect((await m.say(text)).reply.key).toBe('saved');
    },
  );

  it.each(['haan haan dekho kya hua', 'haan woh chai bana do', 'sahi hai lekin pehle chai'])('chatter "%s" is not a yes', (text) => {
    expect(kind(text)).not.toBe('confirm');
  });

  it('a yes heard only in the recogniser\'s other guesses does not save chatter', async () => {
    const m = await waiting('readback');
    const r = await m.say('woh dekho kya ho raha hai', ['sahi hai', 'haan']);
    expect(r.reply.key).not.toBe('saved');
  });

  it('nahi or galat anywhere rejects', () => {
    expect(kind('haan ruko galat hai')).toBe('reject');
    expect(kind('manzoor nahi hai')).toBe('reject');
    expect(kind('sahi nahi hai')).toBe('reject');
  });
});
