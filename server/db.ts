import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * SQLite built into Node: no native packages, no database server, no keys.
 * One file on a Docker volume holds every account and group.
 */

// Loaded through require so bundlers and test runners leave the built-in alone.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
export type DB = InstanceType<typeof DatabaseSync>;

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    phone TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    village TEXT NOT NULL DEFAULT '',
    owner_id TEXT NOT NULL REFERENCES users(id),
    join_code TEXT NOT NULL UNIQUE,
    members_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memberships (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('owner', 'viewer')),
    PRIMARY KEY (user_id, group_id)
  );

  -- Personal invites from the leader to one member. Kept apart from the ledger; never part of its hashes.
  CREATE TABLE IF NOT EXISTS member_invites (
    code TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    member_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    answered_at TEXT
  );

  -- Which member of the group an account is (after she accepted her invite). Read-only access.
  CREATE TABLE IF NOT EXISTS member_links (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    member_id TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (user_id, group_id)
  );

  -- The hash-chained ledger, append-only. Never updated, never deleted.
  CREATE TABLE IF NOT EXISTS entries (
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    id TEXT NOT NULL,
    hash TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (group_id, seq)
  );

  -- LokOS-style SANDBOX: a SIMULATED government SHG records service for demos.
  -- Not LokOS, not connected to any government system; every code here is fictional.
  CREATE TABLE IF NOT EXISTS sandbox_shgs (
    shg_code TEXT PRIMARY KEY,
    group_id TEXT NOT NULL UNIQUE REFERENCES groups(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    village TEXT NOT NULL,
    block TEXT NOT NULL,
    district TEXT NOT NULL,
    state TEXT NOT NULL,
    registered_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sandbox_members (
    shg_code TEXT NOT NULL REFERENCES sandbox_shgs(shg_code) ON DELETE CASCADE,
    member_code TEXT NOT NULL,
    source_member_id TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (shg_code, member_code),
    UNIQUE (shg_code, source_member_id)
  );
  -- One row per Bolta Khata entry, ever: UNIQUE (shg_code, source_ref) is the duplicate guard.
  CREATE TABLE IF NOT EXISTS sandbox_txns (
    shg_code TEXT NOT NULL REFERENCES sandbox_shgs(shg_code) ON DELETE CASCADE,
    voucher_no TEXT NOT NULL,
    source_ref TEXT NOT NULL,
    source_hash TEXT NOT NULL,
    source_seq INTEGER NOT NULL,
    member_code TEXT,
    txn_type TEXT NOT NULL,
    amount REAL NOT NULL,
    txn_date TEXT NOT NULL,
    meeting_ref TEXT,
    reverses_ref TEXT,
    note TEXT,
    batch_id TEXT NOT NULL,
    received_at TEXT NOT NULL,
    PRIMARY KEY (shg_code, voucher_no),
    UNIQUE (shg_code, source_ref)
  );
  -- A retried batch (same idempotency key) gets its first receipt back and changes nothing.
  CREATE TABLE IF NOT EXISTS sandbox_batches (
    shg_code TEXT NOT NULL REFERENCES sandbox_shgs(shg_code) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    received_at TEXT NOT NULL,
    receipt_json TEXT NOT NULL,
    PRIMARY KEY (shg_code, idempotency_key)
  );
  -- Bolta Khata's side of the link: which sandbox SHG a group is, and how far its ledger has been sent.
  CREATE TABLE IF NOT EXISTS lokos_links (
    group_id TEXT PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
    shg_code TEXT NOT NULL UNIQUE REFERENCES sandbox_shgs(shg_code) ON DELETE CASCADE,
    synced_seq INTEGER NOT NULL DEFAULT 0,
    linked_at TEXT NOT NULL,
    linked_by TEXT NOT NULL,
    last_sync_at TEXT,
    last_receipt_json TEXT
  );
`;

export function openDb(file: string): DB {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}
