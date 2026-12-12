// Phrases a mentor might say off-script, in English, Hinglish, Hindi and Marathi. Each must do the right thing.
import { expect, it } from 'vitest';
import { appendEntries, type LedgerEntry } from '../ledger';
import { initialState, step, type MeetingState, type Reply } from '../meeting';
import { buildDemoData, DEMO_GROUP } from '../store';

type Case = [string, string[], string]; // [phrase, setup lines before it, expected reply key(s) joined by |]
const START = ['meeting shuru karo'];
const ENTRIES = ['meeting shuru karo', 'main Meena hoon', 'haazri poori'];
const RB = [...ENTRIES, 'Meena 200 bachat'];
const LOAN = [...ENTRIES, 'Radha ko 2000 loan'];

const cases: Case[] = [
  ['start meeting', [], 'started'], ["let's start the meeting", [], 'started'], ['chalo meeting shuru karte hain', [], 'started'],
  ['meeting chalu karo', [], 'started'], ['बैठक सुरू करा', [], 'started'], ['begin the meeting', [], 'started'],
  ['Meena present', START, 'present'], ['Meena is here', START, 'present'], ['Radha aayi hai', START, 'present'],
  ['Rekha bhi hai', START, 'present'], ['present Meena', START, 'present'], ['मीना हाजिर है', START, 'present'],
  ['everyone is present', START, 'attendanceDone'], ['sab aa gaye', START, 'attendanceDone'], ['attendance done', START, 'attendanceDone'],
  ['haziri ho gayi', START, 'attendanceDone'], ['attendance complete', START, 'attendanceDone'], ['हजेरी पूर्ण झाली', START, 'attendanceDone'],
  ['Meena deposited 500', ENTRIES, 'readback'], ['Meena saved 500 rupees', ENTRIES, 'readback'],
  ["add 500 to Meena's savings", ENTRIES, 'readback'], ['Meena ne 500 jama kiye', ENTRIES, 'readback'],
  ['Meena ki 500 ki bachat', ENTRIES, 'readback'], ['500 rupees savings from Meena', ENTRIES, 'readback'],
  ['मीना ने पांच सौ रुपये जमा किए', ENTRIES, 'readback'], ['Meena saving two hundred', ENTRIES, 'readback'],
  ['Meena savings 1500', ENTRIES, 'readback'], ['Meena dedh hazaar bachat', ENTRIES, 'readback'],
  ['Rekha paid 1000 installment', ENTRIES, 'readback'], ['Rekha ne 1000 kist di', ENTRIES, 'readback'],
  ['Rekha repaid 500 of her loan', ENTRIES, 'readback'], ['Rekha loan repayment 500', ENTRIES, 'readback'],
  ['रेखा का हप्ता 500', ENTRIES, 'readback'],
  ['Radha needs a loan of 2000', ENTRIES, 'loanAsk'], ['Radha ko 2000 ka loan chahiye', ENTRIES, 'loanAsk'],
  ['give Radha a loan of 2000', ENTRIES, 'loanAsk'], ['loan 2000 for Radha', ENTRIES, 'loanAsk'], ['राधा ला दोन हजार कर्ज', ENTRIES, 'loanAsk'],
  ['Sunita 300 bachat', ENTRIES, 'pick'], ['Meena 500', ENTRIES, 'needType'], ['500 bachat', ENTRIES, 'needMember|readback'],
  ['yes', RB, 'saved'], ["yes that's right", RB, 'saved'], ['correct', RB, 'saved'], ['haan bilkul', RB, 'saved'],
  ['theek hai likh lo', RB, 'saved'], ['ha sahi', RB, 'saved'], ['yeah', RB, 'saved'], ['yes correct', RB, 'saved'],
  ['right', RB, 'saved'], ['okay', RB, 'saved'], ['haan ji likh dijiye', RB, 'saved'], ['सही है लिख लो', RB, 'saved'],
  ['yes save it', RB, 'saved'], ['ho barobar', RB, 'saved'], ['bilkul theek', RB, 'saved'], ['yup', RB, 'saved'], ['sure', RB, 'saved'],
  ['no', RB, 'rejected'], ['nahi', RB, 'rejected'], ["no it's 600", RB, 'readback'], ['nahi 600 hai', RB, 'readback|needType|rejected'],
  ['galat, 600 bachat', RB, 'readback'], ['wrong', RB, 'rejected'], ['nahi galat hai', RB, 'rejected'],
  ['approved', LOAN, 'loanSaved'], ['manzoor hai', LOAN, 'loanSaved'], ['haan manzoor', LOAN, 'loanSaved'], ['I approve', LOAN, 'loanSaved'],
  ['मंजूर', LOAN, 'loanSaved'], ['loan approved', LOAN, 'loanSaved'], ['not approved', LOAN, 'rejected'], ['nahi', LOAN, 'rejected'],
  ["what is Meena's balance", ENTRIES, 'selfBalance'], ['how much has Meena saved', ENTRIES, 'selfBalance'],
  ['Meena ka kitna jama hai', ENTRIES, 'selfBalance'], ['group mein kitna paisa hai', ENTRIES, 'groupBalance'],
  ['how much money does the group have', ENTRIES, 'groupBalance'], ['total kitna hai', ENTRIES, 'groupBalance'],
  ['undo', [...RB, 'sahi hai'], 'undone'], ['cancel last entry', [...RB, 'sahi hai'], 'undone'], ['pichli entry hatao', [...RB, 'sahi hai'], 'undone'],
  ['end meeting', ENTRIES, 'summary'], ['close the meeting', ENTRIES, 'summary'], ['meeting khatam karo', ENTRIES, 'summary'],
  ['stop the meeting', ENTRIES, 'summary'], ['बैठक बंद करा', ENTRIES, 'summary'],
  ['cash in hand is 20000', ENTRIES, 'cashCount'], ['haath mein 20000 hai', ENTRIES, 'cashCount'], ['we have 20000 cash', ENTRIES, 'cashCount'],
  ['help', ENTRIES, 'help'], ['what can I say', ENTRIES, 'help'], ['repeat', [...RB], 'readback'],
  ['hello', ENTRIES, 'notUnderstood'], ['what is this app', ENTRIES, 'notUnderstood'], ['kya haal hai', ENTRIES, 'notUnderstood'],
  ['new member Pushpa', ENTRIES, 'addMemberAsk'], ['add a new member named Kavita', ENTRIES, 'addMemberAsk'],
];

it('98 off-script phrases each get the right answer', async () => {
  const base = await buildDemoData();
  const fails: string[] = [];
  for (const [phrase, setup, expect] of cases) {
    let ledger: LedgerEntry[] = base.ledger;
    let state: MeetingState = initialState;
    let last: Reply = { key: 'notStarted' };
    for (const t of [...setup, phrase]) {
      const r = step(state, { text: t }, { members: DEMO_GROUP.members, ledger });
      state = r.state; ledger = await appendEntries(ledger, r.drafts); last = r.reply;
    }
    const ok = expect.split('|').includes(last.key);
    if (!ok) fails.push(`${phrase.padEnd(40)} got ${last.key.padEnd(14)} want ${expect}  ${JSON.stringify(last).slice(0, 120)}`);
  }
  expect(fails).toEqual([]);
});
