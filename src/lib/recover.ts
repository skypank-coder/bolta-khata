import { api, ApiError, type GroupSummary, type User } from './api';
import { verifyChain } from './ledger';
import { loadData, saveData, type AppData } from './store';

/**
 * The phone is the group's first copy; the server is the second. If the server loses its
 * copy (a free host restarting with an empty disk, a crash, a new server), the phone puts
 * it back: the same group id, the same hash-chained ledger, re-verified by the server.
 *
 * This file remembers, per account on this phone, which groups this phone owns, and
 * the last account seen, so a meeting can still open offline and a guest trial survives
 * a server restart.
 */

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const OWNED = 'bk:owned';
const LAST_USER = 'bk:lastUser';

function browserKV(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function read<T>(kv: KV | null, key: string, fallback: T): T {
  try {
    const raw = kv?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(kv: KV | null, key: string, value: unknown) {
  try {
    kv?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: recovery is a convenience, the app works without it.
  }
}

/** Guests get a new id and no phone after a restart, so all guest groups on this phone share one key. */
export const accountKey = (u: User) => (u.guest ? 'guest' : `p:${u.phone}`);

export function ownedGroups(u: User, kv = browserKV()): string[] {
  return read<Record<string, string[]>>(kv, OWNED, {})[accountKey(u)] ?? [];
}

export function rememberOwned(u: User, ids: string[], kv = browserKV()) {
  if (!ids.length) return;
  const all = read<Record<string, string[]>>(kv, OWNED, {});
  const key = accountKey(u);
  all[key] = [...new Set([...(all[key] ?? []), ...ids])];
  write(kv, OWNED, all);
}

export function forgetOwned(u: User, ids: string[], kv = browserKV()) {
  const all = read<Record<string, string[]>>(kv, OWNED, {});
  const key = accountKey(u);
  all[key] = (all[key] ?? []).filter((id) => !ids.includes(id));
  write(kv, OWNED, all);
}

/** The last account this phone signed in as, so a meeting opens even with no signal. */
export const lastUser = (kv = browserKV()): User | null => read<User | null>(kv, LAST_USER, null);
export const rememberUser = (u: User, kv = browserKV()) => write(kv, LAST_USER, u);
export function forgetUser(kv = browserKV()) {
  try {
    kv?.removeItem(LAST_USER);
  } catch {
    // ignore
  }
}

export interface RestoreDeps {
  load: (key: string) => Promise<AppData | null>;
  save: (data: AppData, key: string) => Promise<void>;
  create: typeof api.createGroup;
  kv: KV | null;
}

const defaultDeps = (): RestoreDeps => ({ load: loadData, save: saveData, create: api.createGroup, kv: browserKV() });

/**
 * Put back every group this phone owns that the server no longer has. Only a ledger whose
 * chain still verifies on the phone is sent, and the server verifies it again. Returns how
 * many groups were restored.
 */
export async function restoreMissing(user: User, onServer: GroupSummary[], deps: RestoreDeps = defaultDeps()): Promise<number> {
  rememberOwned(user, onServer.filter((g) => g.role === 'owner').map((g) => g.id), deps.kv);
  const present = new Set(onServer.map((g) => g.id));
  const missing = ownedGroups(user, deps.kv).filter((id) => !present.has(id));
  let restored = 0;
  for (const id of missing) {
    const data = await deps.load(`g:${id}`);
    if (!data || data.role === 'viewer' || !data.ledger.length || data.tamperBackup) {
      forgetOwned(user, [id], deps.kv);
      continue;
    }
    if (!(await verifyChain(data.ledger)).ok) continue;
    try {
      const r = await deps.create({
        id, name: data.group.name, village: data.group.village, members: data.group.members, entries: data.ledger,
      });
      await deps.save({ ...data, syncedSeq: r.lastSeq, role: 'owner' }, `g:${id}`);
      restored += 1;
    } catch (e) {
      // Someone else's group with this id, or a ledger the server refuses: leave the phone's copy alone.
      if (e instanceof ApiError && (e.code === 'group_exists' || e.status === 400)) forgetOwned(user, [id], deps.kv);
      else throw e;
    }
  }
  return restored;
}

let restoredNotice = 0;
/** How many groups the last heal put back, once, for the dashboard to say so. */
export function takeRestoredNotice(): number {
  const n = restoredNotice;
  restoredNotice = 0;
  return n;
}

/**
 * After sign-in, or when the app opens: make sure the server has every group this phone owns.
 * Never throws: if the server cannot be reached, the phone's copy is still there for next time.
 */
export async function healAccount(user: User): Promise<number> {
  rememberUser(user);
  try {
    const { groups } = await api.groups();
    const n = await restoreMissing(user, groups);
    restoredNotice += n;
    return n;
  } catch {
    return 0;
  }
}

/**
 * Mid-meeting, the server stopped knowing this session or this group (it restarted empty).
 * Get a session back if we can (a guest comes back by itself; a real account must sign in
 * again) and restore the phone's groups. True when this group is on the server again.
 */
export async function reconnect(groupId: string): Promise<boolean> {
  let me: User | null = null;
  try {
    me = (await api.me()).user;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) return false;
    me = await recoverGuest().catch(() => null);
  }
  if (!me) return false;
  await healAccount(me);
  try {
    await api.group(groupId);
    return true;
  } catch {
    return false;
  }
}

/**
 * The server answered "who are you?" with "nobody": the session is gone. If this phone was in a
 * guest trial, start a fresh guest so the trial group comes back instead of a login page.
 */
export async function recoverGuest(): Promise<User | null> {
  const last = lastUser();
  if (!last?.guest || !ownedGroups(last).length) return null;
  const { user } = await api.guest(last.name);
  return user;
}
