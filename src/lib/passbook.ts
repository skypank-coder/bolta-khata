import { computeBalances, memberBalance, reversedIds, type LedgerEntry } from './ledger';

/**
 * Meri Passbook: one member's record, built ONLY from the group's ledger.
 * It is a summary of what the group wrote down and confirmed. It is not a credit score,
 * and nothing here claims a bank will accept it.
 */

export interface PassbookEntry {
  id: string;
  ts: string;
  type: 'savings' | 'repayment' | 'loan';
  amount: number;
  meetingId: string | null;
  /** Brought over from the paper register, not said in a voice meeting. */
  carriedOver: boolean;
}

export interface Passbook {
  memberId: string;
  /** Calendar months from her first entry to the latest entry in the ledger (at least 1). */
  monthsActive: number;
  firstSeen: string | null;
  meetingsHeld: number;
  meetingsAttended: number;
  totalSavings: number;
  loansTaken: number;
  loanAmountTaken: number;
  loansRepaidInFull: number;
  amountRepaid: number;
  outstanding: number;
  /** Savings, repayments and loans, newest first (reversed entries left out). */
  recent: PassbookEntry[];
  /** Some of her figures come from the paper register brought over when the group started. */
  hasCarriedOver: boolean;
}

const MONEY = new Set(['savings', 'repayment', 'loan']);

/** Calendar months she has been in the record, counting the first and the latest month. */
function monthsBetween(a: string, b: string): number {
  const x = new Date(a);
  const y = new Date(b);
  return Math.max(1, (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()) + 1);
}

export function buildPassbook(ledger: LedgerEntry[], memberId: string, recentCount = 10): Passbook {
  const reversed = reversedIds(ledger);
  const live = ledger.filter((e) => !reversed.has(e.id) && e.type !== 'reversal');
  const mine = live.filter((e) => e.memberId === memberId);
  const money = mine.filter((e) => MONEY.has(e.type));

  // Meetings: real voice meetings only (the paper-register carry-over is not a meeting).
  const meetings = new Set(live.filter((e) => e.type === 'meeting_open' && e.meetingId).map((e) => e.meetingId!));
  const attended = new Set(mine.filter((e) => e.type === 'attendance' && e.meetingId && meetings.has(e.meetingId)).map((e) => e.meetingId!));

  // Loans: walk her entries in order; a loan counts as repaid in full when her balance comes back to zero.
  let balance = 0;
  let loansRepaidInFull = 0;
  for (const e of money) {
    if (e.type === 'loan') balance += e.amount;
    if (e.type === 'repayment') {
      const before = balance;
      balance = Math.max(0, balance - e.amount);
      if (before > 0 && balance === 0) loansRepaidInFull += 1;
    }
  }

  const b = memberBalance(computeBalances(ledger), memberId);
  const firstSeen = mine[0]?.ts ?? null;
  const lastTs = ledger.at(-1)?.ts ?? firstSeen;

  return {
    memberId,
    monthsActive: firstSeen && lastTs ? monthsBetween(firstSeen, lastTs) : 0,
    firstSeen,
    meetingsHeld: meetings.size,
    meetingsAttended: attended.size,
    totalSavings: b.savings,
    loansTaken: money.filter((e) => e.type === 'loan').length,
    loanAmountTaken: b.borrowedTotal,
    loansRepaidInFull,
    amountRepaid: b.repaidTotal,
    outstanding: b.loanOutstanding,
    recent: money.slice(-recentCount).reverse().map((e) => ({
      id: e.id, ts: e.ts, type: e.type as PassbookEntry['type'], amount: e.amount, meetingId: e.meetingId,
      carriedOver: e.meetingId === 'history',
    })),
    hasCarriedOver: money.some((e) => e.meetingId === 'history'),
  };
}
