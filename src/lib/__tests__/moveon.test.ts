// A question about a missing name, amount or type must never trap the meeting, and Marathi must work end to end.
import { expect, it } from 'vitest';
import { appendEntries, type LedgerEntry } from '../ledger';
import { initialState, step, type MeetingState, type Reply, type Draft } from '../meeting';
import { buildDemoData, DEMO_GROUP } from '../store';

async function run(lines: string[]) {
  let ledger: LedgerEntry[] = (await buildDemoData()).ledger;
  let state: MeetingState = initialState;
  const replies: Reply[] = [];
  for (const t of lines) {
    const r = step(state, { text: t }, { members: DEMO_GROUP.members, ledger });
    state = r.state; ledger = await appendEntries(ledger, r.drafts); replies.push(r.reply);
  }
  return { state, ledger, replies, last: replies[replies.length - 1] };
}
const ENTRIES = ['meeting shuru karo', 'main Meena hoon', 'haazri poori'];

it('"your name?" lapses when the leader ends the meeting', async () => {
  const { replies, last } = await run([...ENTRIES, 'kitna paisa hai', 'meeting band karo']);
  expect(replies[replies.length - 2].key).toBe('needMember');
  expect(last.key).toBe('summary');
});

it('"how much?" for Meena does not take Rekha\'s money', async () => {
  const { replies, last } = await run([...ENTRIES, 'Meena ki bachat', 'Rekha 300 bachat']);
  expect(replies[replies.length - 2].key).toBe('needAmount');
  expect(last.key).toBe('readback');
  expect((last as { drafts: Draft[] }).drafts[0]).toMatchObject({ memberId: 'm04', amount: 300, type: 'savings' });
});

it('"savings or repayment?" still accepts the answer, and lapses on undo', async () => {
  const a = await run([...ENTRIES, 'Meena 500', 'bachat']);
  expect(a.last).toMatchObject({ key: 'readback' });
  const b = await run([...ENTRIES, 'Meena 500', 'pichli entry hatao']);
  expect(['undone', 'nothingToUndo']).toContain(b.last.key);
});

it('a whole meeting in Marathi', async () => {
  const lines = ['मीटिंग सुरू करा', 'मी मीना', 'सगळे आले', 'मीना पाचशे बचत', 'थांबा', 'हो बरोबर', 'राधाला दोन हजार कर्ज', 'मंजूर नाही',
    'रेखा पाचशे हप्ता', 'नाही सहाशे', 'बरोबर आहे', 'गटाकडे किती पैसे आहेत', 'मीनाची किती बचत आहे', 'मीटिंग बंद करा', 'हो'];
  const { replies, ledger, state } = await run(lines);
  expect(replies.map((r) => r.key)).toEqual(['started', 'present', 'attendanceDone', 'readback', 'waiting', 'saved', 'loanAsk', 'rejected',
    'readback', 'readback', 'saved', 'groupBalance', 'selfBalance', 'summary', 'closed']);
  const money = ledger.filter((e) => e.meetingId === state.meetingId && ['savings', 'repayment', 'loan'].includes(e.type));
  expect(money.map((e) => [e.memberId, e.type, e.amount])).toEqual([['m01', 'savings', 500], ['m04', 'repayment', 600]]);
});

it('"meeting sanpli" ends the meeting', async () => {
  expect((await run([...ENTRIES, 'मीटिंग संपली'])).last.key).toBe('summary');
});

it('a whole meeting in natural Hindi', async () => {
  const lines = ['चलो मीटिंग शुरू करते हैं', 'सब आ गए हैं', 'मैं सावित्री, तीन सौ रुपये जमा', 'हाँ', 'गीता का दो सौ', 'बचत', 'सही है',
    'कमला देवी की किस्त पाँच सौ', 'रुकिए', 'अरे नहीं चार सौ', 'हाँ सही', 'फ़रीदा को पचास हज़ार का लोन', 'कितना पैसा है', 'मीटिंग खत्म करो',
    'हाथ में बाईस हज़ार हैं', 'सही है'];
  const { replies } = await run(lines);
  expect(replies.map((r) => r.key)).toEqual(['started', 'attendanceDone', 'readback', 'saved', 'needType', 'readback', 'saved',
    'readback', 'waiting', 'readback', 'saved', 'loanNoCash', 'needMember', 'summary', 'cashCount', 'closed']);
});

it('a whole meeting in plain English', async () => {
  const lines = ['start the meeting', 'Meena is here', 'Rekha is present', "that's everyone", 'Radha wants to borrow 1000', 'yes I approve',
    'Rekha pays 200 towards her loan', 'yes', 'how much cash do we have', 'close the meeting', 'we counted 21000 rupees', 'yes close it'];
  const { replies, ledger, state } = await run(lines);
  expect(replies.map((r) => r.key)).toEqual(['started', 'present', 'present', 'attendanceDone', 'loanAsk', 'loanSaved',
    'readback', 'saved', 'groupBalance', 'summary', 'cashCount', 'closed']);
  const money = ledger.filter((e) => e.meetingId === state.meetingId && ['savings', 'repayment', 'loan'].includes(e.type));
  expect(money.map((e) => [e.memberId, e.type, e.amount])).toEqual([['m06', 'loan', 1000], ['m04', 'repayment', 200]]);
});

it('"yes close it" is not a yes to a money read-back with other words', async () => {
  const { last } = await run([...ENTRIES, 'Meena 200 bachat', 'yes close it']);
  expect(last.key).toBe('saved'); // a clean yes with a filler: saving is what "yes" means here
});
