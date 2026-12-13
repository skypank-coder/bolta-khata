/**
 * LokOS-style SANDBOX: a SIMULATION for demos. It is NOT LokOS and is not connected to any
 * government system. Every SHG and member code it hands out is fictional ("SBX-...").
 *
 * Two halves, kept apart as if they were two separate systems:
 *   1. The sandbox records service: a pretend government SHG register with its own codes,
 *      vouchers and tables (sandbox_*). It only knows the RecordsApi below.
 *   2. Bolta Khata's connector: turns confirmed, chain-checked ledger entries into sandbox
 *      transactions and sends each one exactly once.
 * To talk to a real records system later, only the RecordsApi implementation changes.
 *
 * Duplicates are stopped three times over:
 *   - the connector remembers how far the ledger was sent (lokos_links.synced_seq);
 *   - every batch carries an idempotency key, and a retried batch gets its first receipt back;
 *   - the sandbox keeps one row per Bolta Khata entry, ever (UNIQUE shg_code + source_ref).
 * Syncs for one group also run one at a time, so a double tap cannot race.
 */
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { computeBalances, verifyChain, type EntryType, type LedgerEntry } from '../src/lib/ledger.ts';
import type { DB } from './db.ts';

export const NOTICE =
  'SIMULATION: a sandbox made by the Bolta Khata team. Not LokOS, not connected to any government system. All codes are fictional.';

const FICTIONAL = { block: 'Sandbox Block', district: 'Sandbox District', state: 'Sandbox State' };
const BATCH_SIZE = 500;

function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// =====================================================================
// 1. The sandbox records service (the pretend government system)
// =====================================================================

export type TxnType =
  | 'OPENING_BALANCE' | 'SAVINGS_DEPOSIT' | 'LOAN_DISBURSEMENT' | 'LOAN_REPAYMENT'
  | 'REVERSAL' | 'CASH_VERIFICATION' | 'MEETING';

const TXN_TYPES = new Set<TxnType>([
  'OPENING_BALANCE', 'SAVINGS_DEPOSIT', 'LOAN_DISBURSEMENT', 'LOAN_REPAYMENT', 'REVERSAL', 'CASH_VERIFICATION', 'MEETING',
]);
/** Records about the whole group rather than one member. */
const GROUP_LEVEL = new Set<TxnType>(['OPENING_BALANCE', 'CASH_VERIFICATION', 'MEETING']);

export interface TxnIn {
  sourceRef: string;
  sourceHash: string;
  sourceSeq: number;
  memberCode: string | null;
  type: TxnType;
  amount: number;
  date: string;
  meetingRef: string | null;
  reversesRef?: string | null;
  note?: string | null;
}

export interface Receipt {
  batchId: string;
  receivedAt: string;
  accepted: number;
  duplicates: number;
  conflicts: Array<{ sourceRef: string; reason: string }>;
  replayed: boolean;
}

export interface RecordsApi {
  /** Register the SHG once; registering the same group again returns its existing code. */
  register(shg: { groupId: string; name: string; village: string }): { shgCode: string };
  /** Give every member a member code (new ones get the next number). Returns source id → member code. */
  upsertMembers(shgCode: string, members: Array<{ sourceId: string; name: string }>): Map<string, string>;
  /** Post a batch of transactions. The same idempotency key twice returns the first receipt and changes nothing. */
  post(shgCode: string, idempotencyKey: string, txns: TxnIn[]): Receipt;
}

/** The sandbox, running in this server's own database. */
export function sandboxApi(db: DB): RecordsApi {
  return {
    register({ groupId, name, village }) {
      const found = db.prepare('SELECT shg_code FROM sandbox_shgs WHERE group_id = ?').get(groupId) as { shg_code: string } | undefined;
      if (found) return { shgCode: found.shg_code };
      let code: string;
      do code = `SBX-${randomInt(100000, 1000000)}`;
      while (db.prepare('SELECT 1 FROM sandbox_shgs WHERE shg_code = ?').get(code));
      db.prepare('INSERT INTO sandbox_shgs (shg_code, group_id, name, village, block, district, state, registered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(code, groupId, name, village || '-', FICTIONAL.block, FICTIONAL.district, FICTIONAL.state, new Date().toISOString());
      return { shgCode: code };
    },

    upsertMembers(shgCode, members) {
      return tx(db, () => {
        const rows = db.prepare('SELECT member_code, source_member_id FROM sandbox_members WHERE shg_code = ?').all(shgCode) as
          Array<{ member_code: string; source_member_id: string }>;
        const codes = new Map(rows.map((r) => [r.source_member_id, r.member_code]));
        let next = rows.length;
        for (const m of members) {
          const code = codes.get(m.sourceId) ?? `${shgCode}-M${String(++next).padStart(2, '0')}`;
          db.prepare(`INSERT INTO sandbox_members (shg_code, member_code, source_member_id, name) VALUES (?, ?, ?, ?)
                      ON CONFLICT (shg_code, source_member_id) DO UPDATE SET name = excluded.name`).run(shgCode, code, m.sourceId, m.name);
          codes.set(m.sourceId, code);
        }
        return codes;
      });
    },

    post(shgCode, idempotencyKey, txns) {
      return tx(db, () => {
        const seen = db.prepare('SELECT receipt_json FROM sandbox_batches WHERE shg_code = ? AND idempotency_key = ?').get(shgCode, idempotencyKey) as
          { receipt_json: string } | undefined;
        if (seen) return { ...(JSON.parse(seen.receipt_json) as Receipt), replayed: true };

        const receipt: Receipt = { batchId: `B-${randomUUID().slice(0, 8).toUpperCase()}`, receivedAt: new Date().toISOString(), accepted: 0, duplicates: 0, conflicts: [], replayed: false };
        let vouchers = (db.prepare('SELECT COUNT(*) AS n FROM sandbox_txns WHERE shg_code = ?').get(shgCode) as { n: number }).n;
        const memberExists = db.prepare('SELECT 1 FROM sandbox_members WHERE shg_code = ? AND member_code = ?');
        const existing = db.prepare('SELECT source_hash FROM sandbox_txns WHERE shg_code = ? AND source_ref = ?');
        const insert = db.prepare(`INSERT INTO sandbox_txns (shg_code, voucher_no, source_ref, source_hash, source_seq, member_code, txn_type,
          amount, txn_date, meeting_ref, reverses_ref, note, batch_id, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

        for (const t of txns) {
          const conflict = (reason: string) => receipt.conflicts.push({ sourceRef: String(t.sourceRef), reason });
          const old = existing.get(shgCode, t.sourceRef) as { source_hash: string } | undefined;
          if (old) {
            if (old.source_hash === t.sourceHash) receipt.duplicates++;
            else conflict('same_entry_different_content');
            continue;
          }
          if (!TXN_TYPES.has(t.type)) { conflict('unknown_type'); continue; }
          if (typeof t.amount !== 'number' || !Number.isFinite(t.amount) || t.amount < 0) { conflict('bad_amount'); continue; }
          if (t.memberCode === null ? !GROUP_LEVEL.has(t.type) : !memberExists.get(shgCode, t.memberCode)) { conflict('unknown_member'); continue; }
          if (t.type === 'REVERSAL' && !(t.reversesRef && existing.get(shgCode, t.reversesRef))) { conflict('unknown_original'); continue; }
          insert.run(shgCode, `${shgCode}/V${String(++vouchers).padStart(6, '0')}`, t.sourceRef, t.sourceHash, t.sourceSeq, t.memberCode,
            t.type, t.amount, t.date, t.meetingRef, t.reversesRef ?? null, t.note ?? null, receipt.batchId, receipt.receivedAt);
          receipt.accepted++;
        }
        db.prepare('INSERT INTO sandbox_batches (shg_code, idempotency_key, batch_id, received_at, receipt_json) VALUES (?, ?, ?, ?, ?)')
          .run(shgCode, idempotencyKey, receipt.batchId, receipt.receivedAt, JSON.stringify(receipt));
        return receipt;
      });
    },
  };
}

// ---------- Sandbox read side (the dashboard) ----------

type TxnRow = {
  voucher_no: string; source_ref: string; source_hash: string; source_seq: number; member_code: string | null; txn_type: TxnType;
  amount: number; txn_date: string; meeting_ref: string | null; reverses_ref: string | null; note: string | null; batch_id: string; received_at: string;
};
export interface Totals { cash: number; savings: number; outstanding: number }

function sandboxTotals(txns: TxnRow[]) {
  const reversed = new Set(txns.filter((t) => t.txn_type === 'REVERSAL' && t.reverses_ref).map((t) => t.reverses_ref!));
  const members = new Map<string, { savings: number; outstanding: number }>();
  const totals: Totals = { cash: 0, savings: 0, outstanding: 0 };
  for (const t of txns) {
    if (t.txn_type === 'REVERSAL' || reversed.has(t.source_ref)) continue;
    const m = t.member_code ? members.get(t.member_code) ?? members.set(t.member_code, { savings: 0, outstanding: 0 }).get(t.member_code)! : null;
    switch (t.txn_type) {
      case 'OPENING_BALANCE': totals.cash += t.amount; break;
      case 'SAVINGS_DEPOSIT': totals.cash += t.amount; totals.savings += t.amount; if (m) m.savings += t.amount; break;
      case 'LOAN_REPAYMENT': totals.cash += t.amount; totals.outstanding -= t.amount; if (m) m.outstanding -= t.amount; break;
      case 'LOAN_DISBURSEMENT': totals.cash -= t.amount; totals.outstanding += t.amount; if (m) m.outstanding += t.amount; break;
      default: break;
    }
  }
  return { totals, members, reversed };
}

/** Sandbox SHGs whose Bolta Khata group this account belongs to (leader or member). */
export function shgsFor(db: DB, userId: string) {
  return db.prepare(`
    SELECT s.shg_code AS shgCode, s.name, s.village, s.registered_at AS registeredAt,
      (SELECT COUNT(*) FROM sandbox_members m WHERE m.shg_code = s.shg_code) AS members,
      (SELECT COUNT(*) FROM sandbox_txns t WHERE t.shg_code = s.shg_code) AS transactions,
      (SELECT MAX(received_at) FROM sandbox_txns t WHERE t.shg_code = s.shg_code) AS lastReceivedAt
    FROM sandbox_shgs s JOIN memberships ms ON ms.group_id = s.group_id
    WHERE ms.user_id = ? ORDER BY s.registered_at DESC`).all(userId);
}

export function groupOfShg(db: DB, shgCode: string): string | null {
  const r = db.prepare('SELECT group_id FROM sandbox_shgs WHERE shg_code = ?').get(shgCode) as { group_id: string } | undefined;
  return r?.group_id ?? null;
}

/** Everything the sandbox dashboard shows for one SHG, plus a check against the Bolta Khata ledger. */
export function shgDetail(db: DB, shgCode: string) {
  const shg = db.prepare('SELECT * FROM sandbox_shgs WHERE shg_code = ?').get(shgCode) as Record<string, string> | undefined;
  if (!shg) return null;
  const members = db.prepare('SELECT member_code, name, source_member_id FROM sandbox_members WHERE shg_code = ? ORDER BY member_code').all(shgCode) as
    Array<{ member_code: string; name: string; source_member_id: string }>;
  const txns = db.prepare('SELECT * FROM sandbox_txns WHERE shg_code = ? ORDER BY source_seq').all(shgCode) as TxnRow[];
  const batches = db.prepare('SELECT batch_id, received_at, receipt_json FROM sandbox_batches WHERE shg_code = ? ORDER BY received_at DESC LIMIT 50').all(shgCode) as
    Array<{ batch_id: string; received_at: string; receipt_json: string }>;
  const { totals, members: perMember, reversed } = sandboxTotals(txns);
  const nameOf = new Map(members.map((m) => [m.member_code, m.name]));
  const voucherOf = new Map(txns.map((t) => [t.source_ref, t.voucher_no]));

  return {
    simulated: true as const,
    notice: NOTICE,
    shg: {
      shgCode: shg.shg_code, name: shg.name, village: shg.village, block: shg.block, district: shg.district, state: shg.state,
      registeredAt: shg.registered_at,
    },
    members: members.map((m) => ({
      memberCode: m.member_code, name: m.name,
      savings: perMember.get(m.member_code)?.savings ?? 0, loanOutstanding: perMember.get(m.member_code)?.outstanding ?? 0,
    })),
    transactions: txns.slice().reverse().slice(0, 1000).map((t) => ({
      voucherNo: t.voucher_no, date: t.txn_date, type: t.txn_type, memberCode: t.member_code, memberName: t.member_code ? nameOf.get(t.member_code) ?? null : null,
      amount: t.amount, note: t.note, meetingRef: t.meeting_ref, sourceRef: t.source_ref, sourceHash: t.source_hash, sourceSeq: t.source_seq,
      batchId: t.batch_id, receivedAt: t.received_at, reversed: reversed.has(t.source_ref),
      reversesVoucher: t.reverses_ref ? voucherOf.get(t.reverses_ref) ?? null : null,
    })),
    transactionCount: txns.length,
    batches: batches.map((b) => {
      const r = JSON.parse(b.receipt_json) as Receipt;
      return { batchId: b.batch_id, receivedAt: b.received_at, accepted: r.accepted, duplicates: r.duplicates, conflicts: r.conflicts.length };
    }),
    totals,
    reconciliation: reconcile(db, shg.group_id, totals),
  };
}

// =====================================================================
// 2. Bolta Khata's connector
// =====================================================================

const TYPE_OF: Partial<Record<EntryType, TxnType>> = {
  opening: 'OPENING_BALANCE',
  savings: 'SAVINGS_DEPOSIT',
  loan: 'LOAN_DISBURSEMENT',
  repayment: 'LOAN_REPAYMENT',
  cash_count: 'CASH_VERIFICATION',
  meeting_close: 'MEETING',
};

/**
 * The ledger entries after `afterSeq`, as sandbox transactions. Attendance, meeting-open and
 * member-join entries are not transactions; a meeting is sent once, at its close, with its attendance.
 */
export function toTxns(ledger: LedgerEntry[], afterSeq: number, codeOf: (memberId: string) => string | null): TxnIn[] {
  const byId = new Map(ledger.map((e) => [e.id, e]));
  const reversed = new Set(ledger.filter((e) => e.type === 'reversal' && e.reverses).map((e) => e.reverses!));
  const base = (e: LedgerEntry) => ({ sourceRef: e.id, sourceHash: e.hash, sourceSeq: e.seq, date: e.ts, meetingRef: e.meetingId });
  const out: TxnIn[] = [];
  for (const e of ledger) {
    if (e.seq <= afterSeq) continue;
    if (e.type === 'reversal') {
      const orig = e.reverses ? byId.get(e.reverses) : undefined;
      if (!orig || !TYPE_OF[orig.type] || orig.type === 'meeting_close') continue;
      out.push({ ...base(e), type: 'REVERSAL', memberCode: orig.memberId ? codeOf(orig.memberId) : null, amount: orig.amount, reversesRef: orig.id, note: e.note ?? null });
      continue;
    }
    const type = TYPE_OF[e.type];
    if (!type) continue;
    let note = e.note ?? null;
    if (type === 'MEETING') {
      const present = new Set(ledger.filter((a) => a.type === 'attendance' && a.meetingId === e.meetingId && !reversed.has(a.id)).map((a) => a.memberId));
      note = `present: ${present.size}`;
    }
    out.push({
      ...base(e), type, amount: type === 'MEETING' ? 0 : e.amount, note,
      memberCode: GROUP_LEVEL.has(type) ? null : e.memberId ? codeOf(e.memberId) : null,
    });
  }
  return out;
}

function ledgerOf(db: DB, groupId: string): LedgerEntry[] {
  const rows = db.prepare('SELECT data FROM entries WHERE group_id = ? ORDER BY seq').all(groupId) as { data: string }[];
  return rows.map((r) => JSON.parse(r.data));
}

type LinkRow = { group_id: string; shg_code: string; synced_seq: number; linked_at: string; last_sync_at: string | null; last_receipt_json: string | null };
const linkOf = (db: DB, groupId: string) =>
  db.prepare('SELECT * FROM lokos_links WHERE group_id = ?').get(groupId) as LinkRow | undefined;

export class ConnectorError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

/** Bolta Khata's balances up to a point in the ledger, next to the sandbox's own sums. */
function reconcile(db: DB, groupId: string, sandbox: Totals) {
  const link = linkOf(db, groupId);
  const upToSeq = link?.synced_seq ?? 0;
  const b = computeBalances(ledgerOf(db, groupId), upToSeq);
  const saakshi: Totals = { cash: b.groupCash, savings: b.totalSavings, outstanding: b.totalOutstanding };
  const ok = saakshi.cash === sandbox.cash && saakshi.savings === sandbox.savings && saakshi.outstanding === sandbox.outstanding;
  return { upToSeq, saakshi, sandbox, ok };
}

export function linkStatus(db: DB, groupId: string) {
  const link = linkOf(db, groupId);
  const ledgerSeq = (db.prepare('SELECT COALESCE(MAX(seq), 0) AS s FROM entries WHERE group_id = ?').get(groupId) as { s: number }).s;
  if (!link) return { simulated: true as const, notice: NOTICE, linked: false as const, ledgerSeq };
  const detail = shgDetail(db, link.shg_code);
  return {
    simulated: true as const,
    notice: NOTICE,
    linked: true as const,
    shgCode: link.shg_code,
    linkedAt: link.linked_at,
    syncedSeq: link.synced_seq,
    ledgerSeq,
    pendingEntries: Math.max(0, ledgerSeq - link.synced_seq),
    members: detail?.members.length ?? 0,
    transactions: detail?.transactionCount ?? 0,
    lastSyncAt: link.last_sync_at,
    lastReceipt: link.last_receipt_json ? JSON.parse(link.last_receipt_json) as Receipt : null,
    matches: detail?.reconciliation.ok ?? false,
  };
}

const running = new Map<string, Promise<unknown>>();

/** One sync at a time per group: a second tap waits for the first, then sends only what is left. */
function serial<T>(groupId: string, job: () => Promise<T>): Promise<T> {
  const next = (running.get(groupId) ?? Promise.resolve()).catch(() => {}).then(job);
  running.set(groupId, next);
  void next.catch(() => {}).finally(() => { if (running.get(groupId) === next) running.delete(groupId); });
  return next;
}

/** Send every entry the sandbox has not seen yet. Returns null when the group is not linked. */
export function syncGroup(db: DB, groupId: string, api: RecordsApi = sandboxApi(db)): Promise<Receipt | null> {
  return serial(groupId, async () => {
    const link = linkOf(db, groupId);
    if (!link) return null;
    const ledger = ledgerOf(db, groupId);
    // Only a ledger whose chain checks out is ever sent.
    if (!(await verifyChain(ledger)).ok) throw new ConnectorError('chain_broken');

    const group = db.prepare('SELECT members_json FROM groups WHERE id = ?').get(groupId) as { members_json: string } | undefined;
    const members = (group ? JSON.parse(group.members_json) : []) as Array<{ id: string; name: string }>;
    const known = new Set(members.map((m) => m.id));
    const extra = [...new Set(ledger.map((e) => e.memberId).filter((id): id is string => !!id && !known.has(id)))];
    const codes = api.upsertMembers(link.shg_code, [
      ...members.map((m) => ({ sourceId: m.id, name: m.name })),
      ...extra.map((id) => ({ sourceId: id, name: id })),
    ]);

    const fresh = linkOf(db, groupId) ?? link; // another sync may have moved the cursor while we waited
    const toSeq = ledger.at(-1)?.seq ?? 0;
    const total: Receipt = { batchId: '', receivedAt: new Date().toISOString(), accepted: 0, duplicates: 0, conflicts: [], replayed: false };
    if (toSeq > fresh.synced_seq) {
      const txns = toTxns(ledger, fresh.synced_seq, (id) => codes.get(id) ?? null);
      const lastHash = ledger.at(-1)!.hash.slice(0, 16);
      const ids: string[] = [];
      for (let i = 0; i < txns.length; i += BATCH_SIZE) {
        // Same ledger range → same key, so a retry after a lost reply cannot post twice.
        const key = createHash('sha256').update(`${groupId}:${fresh.synced_seq}-${toSeq}:${lastHash}:${i}`).digest('hex').slice(0, 32);
        const r = api.post(link.shg_code, key, txns.slice(i, i + BATCH_SIZE));
        ids.push(r.batchId);
        total.accepted += r.accepted;
        total.duplicates += r.duplicates;
        total.conflicts.push(...r.conflicts);
        total.replayed ||= r.replayed;
      }
      total.batchId = ids.join(',');
    }
    db.prepare('UPDATE lokos_links SET synced_seq = MAX(synced_seq, ?), last_sync_at = ?, last_receipt_json = ? WHERE group_id = ?')
      .run(toSeq, total.receivedAt, JSON.stringify(total), groupId);
    return total;
  });
}

/** One click: register the SHG in the sandbox, give every member a code, and send the whole ledger. */
export async function connect(db: DB, groupId: string, userId: string, api: RecordsApi = sandboxApi(db)) {
  if (!linkOf(db, groupId)) {
    const g = db.prepare('SELECT name, village FROM groups WHERE id = ?').get(groupId) as { name: string; village: string } | undefined;
    if (!g) throw new ConnectorError('not_found');
    const { shgCode } = api.register({ groupId, name: g.name, village: g.village });
    db.prepare('INSERT INTO lokos_links (group_id, shg_code, synced_seq, linked_at, linked_by) VALUES (?, ?, 0, ?, ?) ON CONFLICT (group_id) DO NOTHING')
      .run(groupId, shgCode, new Date().toISOString(), userId);
  }
  const receipt = await syncGroup(db, groupId, api);
  return { receipt, status: linkStatus(db, groupId) };
}

/** Remove this group's sandbox records and link (sandbox only: lets a demo start over). */
export function disconnect(db: DB, groupId: string) {
  tx(db, () => {
    db.prepare('DELETE FROM lokos_links WHERE group_id = ?').run(groupId);
    db.prepare('DELETE FROM sandbox_shgs WHERE group_id = ?').run(groupId);
  });
}
