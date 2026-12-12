/**
 * Voice and face data for the new features. Kept in its OWN IndexedDB database, separate from
 * the ledger, linked to ledger entries only by entry id. Nothing here is ever sent to a server,
 * and all of it can be deleted from settings. The ledger's hash format is untouched.
 */

const DB = 'bolta-khata-media';
const VERSION = 1;

export type Verified = 'face' | 'pin';

export interface VoiceReceipt {
  id: string;
  /** The group's storage key on this phone ("app" for the demo, "g:<id>" for a cloud group). */
  group: string;
  /** Ledger entries this reply confirmed. */
  entryIds: string[];
  blob: Blob;
  mime: string;
  ts: string;
  /** What was being answered. */
  kind: 'confirm' | 'approve';
  /** How the leader proved it was her, for loan approvals. */
  verified?: Verified;
}

export interface FaceEnrolment { group: string; descriptor: number[]; ts: string }
export interface VoiceEnrolment { id: string; group: string; memberId: string; embedding: number[]; seconds: number; ts: string }
export interface PinRecord { group: string; salt: string; hash: string }
/** "face" or "PIN" for an approval that had no voice clip (e.g. recording was off). */
export interface ApprovalMark { entryId: string; group: string; verified: Verified; ts: string }

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const receipts = db.createObjectStore('receipts', { keyPath: 'id' });
      receipts.createIndex('byEntry', 'entryIds', { multiEntry: true });
      receipts.createIndex('byGroup', 'group');
      db.createObjectStore('faces', { keyPath: 'group' });
      const voices = db.createObjectStore('voices', { keyPath: 'id' });
      voices.createIndex('byGroup', 'group');
      db.createObjectStore('pins', { keyPath: 'group' });
      const marks = db.createObjectStore('marks', { keyPath: 'entryId' });
      marks.createIndex('byGroup', 'group');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve((req ? req.result : undefined) as T);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

function byGroup<T>(store: string, group: string): Promise<T[]> {
  return run<T[]>(store, 'readonly', (s) => s.index('byGroup').getAll(group)).catch(() => []);
}

function deleteByGroup(store: string, group: string): Promise<void> {
  return open().then((db) => new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).index('byGroup').openCursor(IDBKeyRange.only(group));
    req.onsuccess = () => { const c = req.result; if (c) { c.delete(); c.continue(); } };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  })).catch(() => undefined);
}

// ---- Voice receipts ----

export async function saveReceipt(r: VoiceReceipt): Promise<void> {
  try { await run('receipts', 'readwrite', (s) => s.put(r)); } catch { /* storage full or blocked: the entry is saved anyway */ }
}

/** Every receipt for a group, as entry id -> receipt. */
export async function receiptsByEntry(group: string): Promise<Map<string, VoiceReceipt>> {
  const all = await byGroup<VoiceReceipt>('receipts', group);
  const map = new Map<string, VoiceReceipt>();
  for (const r of all) for (const id of r.entryIds) map.set(id, r);
  return map;
}

export async function setMark(m: ApprovalMark): Promise<void> {
  try { await run('marks', 'readwrite', (s) => s.put(m)); } catch { /* ignore */ }
}

export async function marksByEntry(group: string): Promise<Map<string, ApprovalMark>> {
  const all = await byGroup<ApprovalMark>('marks', group);
  return new Map(all.map((m) => [m.entryId, m]));
}

// ---- Face and PIN ----

export const getFace = (group: string) => run<FaceEnrolment | undefined>('faces', 'readonly', (s) => s.get(group)).catch(() => undefined);
export const saveFace = (f: FaceEnrolment) => run('faces', 'readwrite', (s) => s.put(f));
export const getPin = (group: string) => run<PinRecord | undefined>('pins', 'readonly', (s) => s.get(group)).catch(() => undefined);
export const savePin = (p: PinRecord) => run('pins', 'readwrite', (s) => s.put(p));

// ---- Voice enrolment ----

export const voicesOf = (group: string) => byGroup<VoiceEnrolment>('voices', group);
export const saveVoice = (v: VoiceEnrolment) => run('voices', 'readwrite', (s) => s.put(v));
export const deleteVoice = (id: string) => run('voices', 'readwrite', (s) => s.delete(id)).catch(() => undefined);

// ---- Delete from settings ----

export type MediaKind = 'receipts' | 'face' | 'voices';

export async function deleteMedia(group: string, kind: MediaKind): Promise<void> {
  if (kind === 'receipts') { await deleteByGroup('receipts', group); await deleteByGroup('marks', group); }
  if (kind === 'face') {
    await run('faces', 'readwrite', (s) => s.delete(group)).catch(() => undefined);
    await run('pins', 'readwrite', (s) => s.delete(group)).catch(() => undefined);
  }
  if (kind === 'voices') await deleteByGroup('voices', group);
}

export async function mediaCounts(group: string): Promise<{ receipts: number; face: boolean; voices: number }> {
  const [r, f, v] = await Promise.all([byGroup('receipts', group), getFace(group), voicesOf(group)]);
  return { receipts: r.length, face: !!f, voices: v.length };
}
