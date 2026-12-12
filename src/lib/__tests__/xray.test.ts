// The "try to break it" page explains each decision. Its explanations must match what the engine really did.
import { describe, expect, it } from 'vitest';
import { appendEntries, verifyChain, type LedgerEntry } from '../ledger';
import { initialState, step, type MeetingState } from '../meeting';
import { buildDemoData, DEMO_GROUP } from '../store';
import { xray } from '../xray';

async function setup(lines: string[]) {
  let ledger: LedgerEntry[] = (await buildDemoData()).ledger;
  let state: MeetingState = initialState;
  for (const t of lines) {
    const r = step(state, { text: t }, { members: DEMO_GROUP.members, ledger });
    state = r.state; ledger = await appendEntries(ledger, r.drafts);
  }
  return { state, ctx: { members: DEMO_GROUP.members, ledger } };
}
const ENTRIES = ['meeting shuru karo', 'main Meena hoon', 'haazri poori'];
const RB = [...ENTRIES, 'Meena 200 bachat'];
const LOAN = [...ENTRIES, 'Radha ko 2000 loan'];

describe('xray', () => {
  it('"not approved" moves no money and says why', async () => {
    const { state, ctx } = await setup(LOAN);
    const x = xray(state, 'not approved', ctx);
    expect(x.money).toHaveLength(0);
    expect(x.rules).toContain('noMeansNo');
  });

  it('"ruko" is never a yes', async () => {
    const { state, ctx } = await setup(RB);
    const x = xray(state, 'haan ruko ek minute', ctx);
    expect(x.money).toHaveLength(0);
    expect(x.rules).toContain('waitNeverYes');
    expect(x.result.state.pending?.kind).toBe('confirm');
  });

  it('a yes with extra words is not a clean yes', async () => {
    const { state, ctx } = await setup(RB);
    const x = xray(state, 'haan lekin Rekha ka bhi', ctx);
    expect(x.money).toHaveLength(0);
    expect(x.rules).toContain('cleanYesOnly');
  });

  it('a correction is read back again, not saved', async () => {
    const { state, ctx } = await setup(RB);
    const x = xray(state, 'nahi 600 hai', ctx);
    expect(x.money).toHaveLength(0);
    expect(x.rules).toContain('correction');
  });

  it('a clean yes writes and chains the entry', async () => {
    const { state, ctx } = await setup(RB);
    const x = xray(state, 'sahi hai', ctx);
    expect(x.money).toHaveLength(1);
    expect(x.rules).toEqual(['chained']);
    const after = await appendEntries(ctx.ledger, x.result.drafts);
    expect((await verifyChain(after)).ok).toBe(true);
  });

  it('two similar names: asks instead of guessing', async () => {
    const { state, ctx } = await setup(ENTRIES);
    expect(xray(state, 'Sunita 300 bachat', ctx).rules).toContain('askNotGuess');
  });

  it('a loan bigger than the cash box is refused', async () => {
    const { state, ctx } = await setup(ENTRIES);
    const x = xray(state, 'Radha ko 5 lakh loan', ctx);
    expect(x.rules).toContain('noCash');
    expect(x.money).toHaveLength(0);
  });

  it('changing one old amount breaks the chain at that entry', async () => {
    const { ctx } = await setup(RB);
    const forged = ctx.ledger.map((e, i) => (i === 3 ? { ...e, amount: e.amount + 1000 } : e));
    expect(await verifyChain(forged)).toMatchObject({ ok: false, brokenAt: 3 });
  });
});
