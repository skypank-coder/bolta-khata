import { describe, expect, it } from 'vitest';
import { appendEntries, computeBalances, type LedgerEntry } from '../ledger';
import { completeVerification, initialState, step, type MeetingState } from '../meeting';
import { checkPin, hashPin, validLeaderPin } from '../pin';
import { blinkTracker, eyeAspectRatio } from '../faceMath';
import { buildDemoData, DEMO_GROUP } from '../store';

async function loanWaiting(verifyLoans: boolean) {
  const data = await buildDemoData();
  let ledger: LedgerEntry[] = data.ledger;
  let state: MeetingState = initialState;
  const ctx = () => ({ members: DEMO_GROUP.members, ledger, verifyLoans });
  const apply = async (r: ReturnType<typeof step>) => { state = r.state; ledger = await appendEntries(ledger, r.drafts); return r; };
  const say = async (text: string) => apply(step(state, { text }, ctx()));
  const camera = async (ok: boolean) => apply(completeVerification(state, ctx(), ok));
  await say('meeting shuru karo');
  await say('Radha ko dhai hazaar loan');
  const loans = () => ledger.filter((e) => e.type === 'loan' && e.meetingId !== 'history');
  return { say, camera, loans, get state() { return state; }, get ledger() { return ledger; } };
}

describe('face check before a loan', () => {
  it('with face check off, "manzoor" releases the loan as before', async () => {
    const m = await loanWaiting(false);
    expect((await m.say('manzoor')).reply.key).toBe('loanSaved');
    expect(m.loans()).toHaveLength(1);
  });

  it('with face check on, "manzoor" only opens the camera; a match releases the loan', async () => {
    const m = await loanWaiting(true);
    const cashBefore = computeBalances(m.ledger).groupCash;
    expect((await m.say('manzoor')).reply.key).toBe('faceAsk');
    expect(m.loans()).toHaveLength(0);
    // Nothing spoken can release the money while the camera is open.
    expect((await m.say('manzoor')).reply.key).toBe('faceAsk');
    expect((await m.say('haan sahi hai')).reply.key).toBe('faceAsk');
    expect(m.loans()).toHaveLength(0);
    expect((await m.camera(true)).reply.key).toBe('loanSaved');
    expect(m.loans()).toHaveLength(1);
    expect(computeBalances(m.ledger).groupCash).toBe(cashBefore - 2500);
  });

  it('a failed check leaves the money with the group', async () => {
    const m = await loanWaiting(true);
    await m.say('manzoor');
    expect((await m.camera(false)).reply.key).toBe('verifyFailed');
    expect(m.loans()).toHaveLength(0);
    expect(m.state.pending).toBeNull();
  });

  it('"nahi" while the camera is open cancels the loan', async () => {
    const m = await loanWaiting(true);
    await m.say('manzoor');
    expect((await m.say('nahi')).reply.key).toBe('rejected');
    expect((await m.camera(true)).reply.key).toBe('notUnderstood');
    expect(m.loans()).toHaveLength(0);
  });
});

describe('leader PIN', () => {
  it('stores only a salted hash and checks it', async () => {
    const rec = await hashPin('4826');
    expect(rec.hash).not.toContain('4826');
    expect(await checkPin('4826', rec)).toBe(true);
    expect(await checkPin('4827', rec)).toBe(false);
    const again = await hashPin('4826');
    expect(again.hash).not.toBe(rec.hash); // different salt every time
  });

  it('refuses weak PINs', () => {
    expect(validLeaderPin('1234')).toBe(false);
    expect(validLeaderPin('1111')).toBe(false);
    expect(validLeaderPin('12')).toBe(false);
    expect(validLeaderPin('4826')).toBe(true);
  });
});

describe('blink check', () => {
  const eye = (open: number) => [[0, 0], [1, -open], [2, -open], [3, 0], [2, open], [1, open]].map(([x, y]) => ({ x, y }));
  it('measures an open eye higher than a closed one', () => {
    expect(eyeAspectRatio(eye(0.6))).toBeGreaterThan(eyeAspectRatio(eye(0.1)));
  });
  it('needs open, then closed, then open again', () => {
    const t = blinkTracker();
    for (const v of [0.32, 0.31, 0.33]) t.push(v);
    expect(t.blinked()).toBe(false);
    for (const v of [0.15, 0.12]) t.push(v);
    expect(t.blinked()).toBe(false); // still closed: a photo with closed eyes is not a blink
    t.push(0.3);
    expect(t.blinked()).toBe(true);
  });
  it('a still photo (eyes never change) never blinks', () => {
    const t = blinkTracker();
    for (let i = 0; i < 60; i++) t.push(0.3);
    expect(t.blinked()).toBe(false);
  });
});
