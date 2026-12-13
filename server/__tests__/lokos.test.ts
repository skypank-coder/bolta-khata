// The LokOS-style SANDBOX (a simulation): one-click link, sync, no duplicates ever, kept on disk.
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appendEntries, computeBalances, type LedgerEntry } from '../../src/lib/ledger';
import { buildDemoData } from '../../src/lib/store';
import { createHandler } from '../app';
import { openDb, type DB } from '../db';
import { connect, sandboxApi, syncGroup, toTxns } from '../lokos';

let server: Server;
let base = '';
const db = openDb(':memory:');
beforeAll(async () => {
  server = createServer(createHandler(db, 'does-not-exist'));
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

function phone() {
  let cookie = '';
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, json: await res.json().catch(() => null) as any };
  };
}

let n = 0;
async function groupWithLeader() {
  const leader = phone();
  await leader('POST', '/api/auth/signup', { phone: `98765${String(30000 + ++n).padStart(5, '0')}`, name: 'Meena', pin: '1357' });
  const demo = await buildDemoData();
  const g = await leader('POST', '/api/groups', { name: demo.group.name, village: demo.group.village, members: demo.group.members, entries: demo.ledger });
  return { leader, id: g.json.id as string, demo, ledger: demo.ledger as LedgerEntry[] };
}
const txnCount = (d: DB, code: string) => (d.prepare('SELECT COUNT(*) AS n FROM sandbox_txns WHERE shg_code = ?').get(code) as { n: number }).n;
const expected = (ledger: LedgerEntry[]) => toTxns(ledger, 0, () => 'x').length;

describe('LokOS-style sandbox (simulated)', () => {
  it('one click registers a fictional SHG, codes every member and sends every money entry once', async () => {
    const { leader, id, demo, ledger } = await groupWithLeader();
    expect((await leader('GET', `/api/groups/${id}/lokos`)).json).toMatchObject({ linked: false, simulated: true });

    const r = await leader('POST', `/api/groups/${id}/lokos/connect`);
    expect(r.status).toBe(200);
    expect(r.json.status).toMatchObject({ linked: true, simulated: true, pendingEntries: 0, members: demo.group.members.length, matches: true });
    expect(r.json.status.shgCode).toMatch(/^SBX-\d{6}$/);
    expect(r.json.status.notice).toMatch(/Not LokOS/);
    expect(r.json.receipt).toMatchObject({ accepted: expected(ledger), duplicates: 0, conflicts: [] });

    const code = r.json.status.shgCode;
    const dash = await leader('GET', `/api/lokos-sandbox/shgs/${code}`);
    expect(dash.status).toBe(200);
    expect(dash.json).toMatchObject({ simulated: true, shg: { shgCode: code, state: 'Sandbox State' }, transactionCount: expected(ledger) });
    expect(dash.json.members[0].memberCode).toBe(`${code}-M01`);
    const b = computeBalances(ledger);
    expect(dash.json.totals).toEqual({ cash: b.groupCash, savings: b.totalSavings, outstanding: b.totalOutstanding });
    expect(dash.json.reconciliation.ok).toBe(true);
    expect((await leader('GET', '/api/lokos-sandbox/shgs')).json.shgs.map((s: any) => s.shgCode)).toContain(code);

    // Connecting again changes nothing.
    const again = await leader('POST', `/api/groups/${id}/lokos/connect`);
    expect(again.json.status.shgCode).toBe(code);
    expect(again.json.receipt.accepted).toBe(0);
    expect(txnCount(db, code)).toBe(expected(ledger));
  });

  it('after linking, each new confirmed entry reaches the sandbox with the normal sync', async () => {
    const { leader, id, ledger } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/lokos/connect`)).json.status.shgCode;
    const before = txnCount(db, code);

    const more = await appendEntries(ledger, [
      { type: 'savings', memberId: 'm02', amount: 200, meetingId: 'new', spoken: 'radha do sau bachat' },
      { type: 'attendance', memberId: 'm02', amount: 0, meetingId: 'new' },
    ]);
    expect((await leader('POST', `/api/groups/${id}/sync`, { baseSeq: ledger.at(-1)!.seq, entries: more.slice(-2) })).status).toBe(200);

    expect(txnCount(db, code)).toBe(before + 1); // attendance is not a transaction
    const dash = (await leader('GET', `/api/lokos-sandbox/shgs/${code}`)).json;
    expect(dash.transactions[0]).toMatchObject({ type: 'SAVINGS_DEPOSIT', amount: 200, memberCode: `${code}-M02`, sourceRef: more.at(-2)!.id });
    expect(dash.reconciliation.ok).toBe(true);
    expect((await leader('GET', `/api/groups/${id}/lokos`)).json).toMatchObject({ pendingEntries: 0, matches: true });
  });

  it('never stores a duplicate: repeat taps, a lost cursor, a replayed batch, or five syncs at once', async () => {
    const { leader, id, ledger } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/lokos/connect`)).json.status.shgCode;
    const all = expected(ledger);

    // Tapping "sync" again sends nothing.
    expect((await leader('POST', `/api/groups/${id}/lokos/sync`)).json.receipt).toMatchObject({ accepted: 0, duplicates: 0 });

    // The connector forgets how far it got: the same range again is the same batch, replayed.
    db.prepare('UPDATE lokos_links SET synced_seq = 0 WHERE group_id = ?').run(id);
    const replay = (await leader('POST', `/api/groups/${id}/lokos/sync`)).json.receipt;
    expect(replay).toMatchObject({ accepted: all, replayed: true });
    expect(txnCount(db, code)).toBe(all);

    // Even a brand-new batch of already-sent entries is refused row by row.
    const fresh = sandboxApi(db).post(code, 'a-new-key', toTxns(ledger, 0, (m) => `${code}-M${m.slice(1)}`));
    expect(fresh).toMatchObject({ accepted: 0, duplicates: all, replayed: false });
    expect(txnCount(db, code)).toBe(all);

    // New entries, then five syncs at the same moment: each is stored exactly once.
    const more = await appendEntries(ledger, [1, 2, 3].map((k) => ({ type: 'savings' as const, memberId: 'm03', amount: 100 * k, meetingId: 'race' })));
    for (const e of more.slice(-3)) {
      db.prepare('INSERT INTO entries (group_id, seq, id, hash, prev_hash, data) VALUES (?, ?, ?, ?, ?, ?)').run(id, e.seq, e.id, e.hash, e.prevHash, JSON.stringify(e));
    }
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => leader('POST', `/api/groups/${id}/lokos/sync`)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(results.reduce((s, r) => s + r.json.receipt.accepted, 0)).toBe(3);
    expect(txnCount(db, code)).toBe(all + 3);
    expect((await leader('GET', `/api/lokos-sandbox/shgs/${code}`)).json.reconciliation.ok).toBe(true);
  });

  it('a changed entry is reported as a conflict and never overwrites the sandbox record', async () => {
    const { leader, id } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/lokos/connect`)).json.status.shgCode;
    const row = db.prepare("SELECT source_ref FROM sandbox_txns WHERE shg_code = ? AND txn_type = 'SAVINGS_DEPOSIT' LIMIT 1").get(code) as { source_ref: string };
    db.prepare('UPDATE sandbox_txns SET source_hash = ? WHERE shg_code = ? AND source_ref = ?').run('f'.repeat(64), code, row.source_ref);
    db.prepare('UPDATE lokos_links SET synced_seq = 0 WHERE group_id = ?').run(id);
    db.prepare('DELETE FROM sandbox_batches WHERE shg_code = ?').run(code);

    const r = (await leader('POST', `/api/groups/${id}/lokos/sync`)).json.receipt;
    expect(r.accepted).toBe(0);
    expect(r.conflicts).toEqual([{ sourceRef: row.source_ref, reason: 'same_entry_different_content' }]);
    expect((db.prepare('SELECT source_hash FROM sandbox_txns WHERE shg_code = ? AND source_ref = ?').get(code, row.source_ref) as any).source_hash).toBe('f'.repeat(64));
  });

  it('reversals cancel the original in the sandbox too, and totals still match', async () => {
    const { leader, id, ledger } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/lokos/connect`)).json.status.shgCode;
    const withLoan = await appendEntries(ledger, [{ type: 'loan', memberId: 'm05', amount: 2500, meetingId: 'r' }]);
    const withRev = await appendEntries(withLoan, [{ type: 'reversal', memberId: 'm05', amount: 2500, meetingId: 'r', reverses: withLoan.at(-1)!.id }]);
    expect((await leader('POST', `/api/groups/${id}/sync`, { baseSeq: ledger.at(-1)!.seq, entries: withRev.slice(-2) })).status).toBe(200);

    const dash = (await leader('GET', `/api/lokos-sandbox/shgs/${code}`)).json;
    const [rev, loan] = dash.transactions;
    expect(rev).toMatchObject({ type: 'REVERSAL', amount: 2500, reversesVoucher: loan.voucherNo });
    expect(loan).toMatchObject({ type: 'LOAN_DISBURSEMENT', reversed: true });
    expect(dash.reconciliation.ok).toBe(true);
  });

  it('only the leader can link or sync; outsiders cannot see the sandbox SHG', async () => {
    const { leader, id } = await groupWithLeader();
    const outsider = phone();
    await outsider('POST', '/api/auth/signup', { phone: `97765${String(30000 + ++n).padStart(5, '0')}`, name: 'Asha', pin: '2468' });
    expect((await outsider('POST', `/api/groups/${id}/lokos/connect`)).status).toBe(404);
    expect((await phone()('POST', `/api/groups/${id}/lokos/connect`)).status).toBe(401);
    expect((await leader('POST', `/api/groups/${id}/lokos/sync`)).status).toBe(409); // not linked yet

    const code = (await leader('POST', `/api/groups/${id}/lokos/connect`)).json.status.shgCode;
    expect((await outsider('GET', `/api/lokos-sandbox/shgs/${code}`)).status).toBe(404);
    expect((await outsider('GET', '/api/lokos-sandbox/shgs')).json.shgs).toEqual([]);

    // Disconnect wipes the sandbox records so a demo can start over.
    expect((await leader('POST', `/api/groups/${id}/lokos/disconnect`)).json.linked).toBe(false);
    expect(txnCount(db, code)).toBe(0);
  });

  it('a broken chain is never sent', async () => {
    const { leader, id } = await groupWithLeader();
    const row = db.prepare('SELECT seq, data FROM entries WHERE group_id = ? AND seq = 5').get(id) as { seq: number; data: string };
    db.prepare('UPDATE entries SET data = ? WHERE group_id = ? AND seq = 5').run(JSON.stringify({ ...JSON.parse(row.data), amount: 99999 }), id);
    const r = await leader('POST', `/api/groups/${id}/lokos/connect`);
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('chain_broken');
  });

  it('survives a server restart: links, codes and transactions are on disk', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'saakshi-sbx-'));
    try {
      const file = join(dir, 'db.sqlite');
      let d = openDb(file);
      const demo = await buildDemoData();
      d.prepare("INSERT INTO users (id, phone, name, pin_hash, created_at) VALUES ('u1', '9000000001', 'Meena', 'x', '2026-01-01')").run();
      d.prepare("INSERT INTO groups (id, name, village, owner_id, join_code, members_json, created_at, updated_at) VALUES ('g1', ?, ?, 'u1', 'J1', ?, '', '')")
        .run(demo.group.name, demo.group.village, JSON.stringify(demo.group.members));
      for (const e of demo.ledger) d.prepare('INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?)').run('g1', e.seq, e.id, e.hash, e.prevHash, JSON.stringify(e));
      const { status } = await connect(d, 'g1', 'u1');
      const code = (status as { shgCode: string }).shgCode;
      d.close();

      d = openDb(file);
      expect(txnCount(d, code)).toBe(expected(demo.ledger));
      expect(await syncGroup(d, 'g1')).toMatchObject({ accepted: 0 });
      expect(txnCount(d, code)).toBe(expected(demo.ledger));
      d.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
