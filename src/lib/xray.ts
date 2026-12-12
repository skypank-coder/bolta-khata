import { parseIntent, type Intent } from './intent';
import { step, type Ctx, type MeetingState, type Pending, type StepResult } from './meeting';
import { tokenize } from './numbers';
import type { EntryDraft } from './ledger';

/**
 * "X-ray" of one sentence: how the engine read it, what it decided, and which safety rule
 * shaped that decision. Pure, so the "try to break it" page and the tests see the same thing.
 * It never writes anywhere: the caller decides what to do with the drafts.
 */
export type Rule =
  | 'cleanYesOnly'  // waiting for a yes, and this was not a clean yes: nothing saved
  | 'noMeansNo'     // a no / galat / not approved: nothing saved
  | 'waitNeverYes'  // "ruko", "ek minute": hold, never a yes
  | 'correction'    // "nahi, 600 hai": the read-back is corrected, still not saved
  | 'readBackFirst' // money is read back before it is written
  | 'largeTwice'    // big amounts are read back twice
  | 'overpay'       // more than the loan left: warned
  | 'askNotGuess'   // two names sound alike: ask, never guess
  | 'askMissing'    // name, amount or type missing: ask for it
  | 'noCash'        // loan bigger than the cash box: refused
  | 'leaderMust'    // a loan waits for the leader's "manzoor"
  | 'unknownNothing'// not understood: nothing written
  | 'chained';      // written, and chained to the entry before it

const MONEY = new Set(['savings', 'repayment', 'loan', 'reversal']);
const AWAITING_YES: Array<Pending['kind']> = ['confirm', 'approveLoan', 'confirmClose', 'confirmNewMember'];

export interface XRay {
  text: string;
  tokens: string[];
  intent: Intent;
  result: StepResult;
  /** Drafts that move money (savings, repayment, loan, reversal). */
  money: EntryDraft[];
  rules: Rule[];
}

export function xray(state: MeetingState, text: string, ctx: Ctx): XRay {
  const tokens = tokenize(text);
  const intent = parseIntent(text, ctx.members);
  const result = step(state, { text }, ctx);
  const money = result.drafts.filter((d) => MONEY.has(d.type));
  const r = result.reply;
  const rules: Rule[] = [];
  const waited = state.pending && AWAITING_YES.includes(state.pending.kind);

  if (intent.kind === 'wait') rules.push('waitNeverYes');
  if (waited && !result.drafts.length && intent.kind !== 'wait') {
    if (r.key === 'rejected' || r.key === 'stillOpen') rules.push('noMeansNo');
    else if (r.key === 'readback' && intent.kind === 'reject') rules.push('correction');
    else rules.push('cleanYesOnly');
  } else if (!waited && intent.kind === 'reject') {
    rules.push('noMeansNo');
  }
  if (r.key === 'readback') {
    if (!rules.includes('correction')) rules.push('readBackFirst');
    if (r.warn === 'large') rules.push('largeTwice');
    if (r.warn === 'overpay') rules.push('overpay');
  }
  if (r.key === 'pick') rules.push('askNotGuess');
  if (r.key === 'needMember' || r.key === 'needAmount' || r.key === 'needType') rules.push('askMissing');
  if (r.key === 'loanNoCash') rules.push('noCash');
  if (r.key === 'loanAsk') rules.push('leaderMust');
  if (r.key === 'notUnderstood' || r.key === 'notHeard') rules.push('unknownNothing');
  if (result.drafts.length) rules.push('chained');

  return { text, tokens, intent, result, money, rules };
}
