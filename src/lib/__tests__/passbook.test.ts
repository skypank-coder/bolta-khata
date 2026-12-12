import { describe, expect, it } from 'vitest';
import { appendEntries } from '../ledger';
import { buildPassbook } from '../passbook';
import { buildDemoData } from '../store';

describe('Meri Passbook, built only from the ledger', () => {
  it('summarises one member across two meetings, leaving out reversed entries', async () => {
    const data = await buildDemoData();
    let ledger = data.ledger;
    const t1 = () => new Date('2026-12-01T10:00:00+05:30');
    ledger = await appendEntries(ledger, [
      { type: 'meeting_open', memberId: null, amount: 0, meetingId: 'mtg1' },
      { type: 'attendance', memberId: 'm04', amount: 0, meetingId: 'mtg1' },
      { type: 'repayment', memberId: 'm04', amount: 1000, meetingId: 'mtg1' },
      { type: 'savings', memberId: 'm04', amount: 200, meetingId: 'mtg1' },
      { type: 'meeting_close', memberId: null, amount: 0, meetingId: 'mtg1' },
    ], t1);
    const wrong = { type: 'savings' as const, memberId: 'm04', amount: 999, meetingId: 'mtg2' };
    ledger = await appendEntries(ledger, [
      { type: 'meeting_open', memberId: null, amount: 0, meetingId: 'mtg2' },
      wrong,
    ], () => new Date('2027-01-05T10:00:00+05:30'));
    const wrongId = ledger.at(-1)!.id;
    ledger = await appendEntries(ledger, [
      { type: 'reversal', memberId: 'm04', amount: 999, meetingId: 'mtg2', reverses: wrongId },
      { type: 'repayment', memberId: 'm04', amount: 500, meetingId: 'mtg2' },
    ], () => new Date('2027-01-05T10:05:00+05:30'));

    const p = buildPassbook(ledger, 'm04');
    expect(p.meetingsHeld).toBe(2);
    expect(p.meetingsAttended).toBe(1); // she was not marked present in the second meeting
    expect(p.totalSavings).toBe(2900 + 200);
    expect(p.loansTaken).toBe(1); // the 1,500 carried over from the paper register
    expect(p.loanAmountTaken).toBe(1500);
    expect(p.amountRepaid).toBe(1500);
    expect(p.outstanding).toBe(0);
    expect(p.loansRepaidInFull).toBe(1);
    expect(p.recent.some((e) => e.amount === 999)).toBe(false);
    expect(p.recent[0]).toMatchObject({ type: 'repayment', amount: 500 });
    expect(p.hasCarriedOver).toBe(true);
    expect(p.monthsActive).toBe(3); // Nov 2026 to Jan 2027
  });

  it('a member with no entries gets an empty passbook', async () => {
    const data = await buildDemoData();
    const p = buildPassbook(data.ledger, 'nobody');
    expect(p).toMatchObject({ meetingsAttended: 0, totalSavings: 0, outstanding: 0, recent: [], monthsActive: 0 });
  });
});
