import { describe, expect, it } from 'vitest';
import { appendEntries, type LedgerEntry } from '../ledger';
import { initialState, step, type MeetingState } from '../meeting';
import { render } from '../phrases';
import { cosine, decideSpeaker, meanEmbedding } from '../speakerMath';
import { buildDemoData, DEMO_GROUP } from '../store';

const v = (...x: number[]) => x;
const enrolled = [
  { memberId: 'm01', embedding: v(1, 0, 0) },
  { memberId: 'm04', embedding: v(0, 1, 0) },
  { memberId: 'm06', embedding: v(0, 0, 1) },
];

describe('who spoke: only a clear winner fills the name', () => {
  it('fills the name when the best is high and clearly ahead', () => {
    const d = decideSpeaker(v(0.95, 0.2, 0.1), enrolled);
    expect(d).toMatchObject({ memberId: 'm01', reason: 'match' });
    expect(d.scores[0].score).toBeGreaterThan(0.9);
  });
  it('asks the name when two members are close (similar voices)', () => {
    const similar = [{ memberId: 'm07', embedding: v(1, 0, 0) }, { memberId: 'm08', embedding: v(0.9, 0.436, 0) }];
    const d = decideSpeaker(v(0.98, 0.2, 0), similar);
    expect(d.top).toBeGreaterThan(0.8);
    expect(d).toMatchObject({ memberId: null, reason: 'close' });
  });
  it('asks the name when nobody is a strong match', () => {
    expect(decideSpeaker(v(0.5, 0.45, 0.5), enrolled)).toMatchObject({ memberId: null, reason: 'low' });
  });
  it('with nobody enrolled there is no guess', () => {
    expect(decideSpeaker(v(1, 0, 0), [])).toMatchObject({ memberId: null, reason: 'none' });
  });
  it('averages enrolment windows into one unit vector', () => {
    const m = meanEmbedding([v(1, 0), v(0.9, 0.1)]);
    expect(Math.hypot(...m)).toBeCloseTo(1, 5);
    expect(cosine(m, v(1, 0))).toBeGreaterThan(0.99);
  });
});

describe('a voice guess is never saved on its own', () => {
  async function meeting() {
    const data = await buildDemoData();
    let ledger: LedgerEntry[] = data.ledger;
    let state: MeetingState = initialState;
    const say = async (text: string, speakerHint?: string) => {
      const r = step(state, { text }, { members: DEMO_GROUP.members, ledger, speakerHint });
      state = r.state;
      ledger = await appendEntries(ledger, r.drafts);
      return r;
    };
    await say('meeting shuru karo');
    await say('haazri poori');
    const saved = () => ledger.filter((e) => e.type === 'savings' && e.meetingId !== 'history');
    return { say, saved };
  }

  it('no name and no voice match: asks "Aapka naam?"', async () => {
    const m = await meeting();
    const r = await m.say('do sau rupaye bachat');
    expect(r.reply.key).toBe('needMember');
    expect(render(r.reply, 'hi', DEMO_GROUP.members).say).toContain('आपका नाम');
  });

  it('no name but a clear voice match: fills it, reads it back saying so, and waits for "sahi hai"', async () => {
    const m = await meeting();
    const r = await m.say('do sau rupaye bachat', 'm04');
    expect(r.reply).toMatchObject({ key: 'readback', byVoice: 'm04', drafts: [{ memberId: 'm04', amount: 200 }] });
    expect(render(r.reply, 'hi', DEMO_GROUP.members).say).toMatch(/^नाम नहीं बोला, आवाज़ से लगा: रेखा।/);
    expect(m.saved()).toHaveLength(0);
    expect((await m.say('sahi hai')).reply.key).toBe('saved');
    expect(m.saved()).toHaveLength(1);
  });

  it('a wrong voice guess is corrected by "galat" and nothing is saved', async () => {
    const m = await meeting();
    await m.say('do sau rupaye bachat', 'm04');
    expect((await m.say('galat hai')).reply.key).toBe('rejected');
    expect(m.saved()).toHaveLength(0);
  });

  it('a spoken name always beats the voice guess', async () => {
    const m = await meeting();
    const r = await m.say('Meena do sau rupaye bachat', 'm04');
    expect(r.reply).toMatchObject({ key: 'readback', drafts: [{ memberId: 'm01' }] });
    expect((r.reply as { byVoice?: string }).byVoice).toBeUndefined();
  });
});
