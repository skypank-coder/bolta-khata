// "Sab aa gaye" means everyone came: every member is marked present. "Haziri poori" only closes attendance.
import { expect, it } from 'vitest';
import { appendEntries, meetingTotals, type LedgerEntry } from '../ledger';
import { initialState, step, type MeetingState, type Reply } from '../meeting';
import { render } from '../phrases';
import { buildDemoData, DEMO_GROUP } from '../store';

async function run(lines: string[]) {
  let ledger: LedgerEntry[] = (await buildDemoData()).ledger;
  let state: MeetingState = initialState;
  let last: Reply = { key: 'notStarted' };
  for (const t of lines) {
    const r = step(state, { text: t }, { members: DEMO_GROUP.members, ledger });
    state = r.state; ledger = await appendEntries(ledger, r.drafts); last = r.reply;
  }
  return { state, ledger, last };
}

for (const phrase of ['everyone is present', 'sab aa gaye', 'all present', 'sab hazir', 'sagle aale']) {
  it(`"${phrase}" marks all 12 members present, once each`, async () => {
    const { state, ledger, last } = await run(['meeting shuru karo', 'main Meena hoon', phrase]);
    expect(last).toMatchObject({ key: 'attendanceDone', presentCount: 12, absent: [] });
    expect(meetingTotals(ledger, state.meetingId!).present).toHaveLength(12);
    expect(ledger.filter((e) => e.type === 'attendance' && e.memberId === 'm01')).toHaveLength(1);
    expect(state.phase).toBe('entries');
  });
}

it('"haziri poori" still lists who did not come', async () => {
  const { last } = await run(['meeting shuru karo', 'main Meena hoon', 'haazri poori']);
  expect(last).toMatchObject({ key: 'attendanceDone', presentCount: 1 });
  expect((last as { absent: string[] }).absent).toHaveLength(11);
  expect(render(last, 'hi', DEMO_GROUP.members).show.startsWith('1 सदस्य हाज़िर।')).toBe(true);
});

it('"sab aa gaye" before the meeting starts does nothing', async () => {
  const { ledger, last } = await run(['sab aa gaye']);
  expect(last.key).toBe('notStarted');
  expect(ledger.some((e) => e.type === 'attendance')).toBe(false);
});
