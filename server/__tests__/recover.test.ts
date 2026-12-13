import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError, type GroupSummary, type User } from '../../src/lib/api';
import { appendEntries } from '../../src/lib/ledger';
import { accountKey, ownedGroups, rememberOwned, restoreMissing, type KV, type RestoreDeps } from '../../src/lib/recover';
import { buildDemoData, type AppData } from '../../src/lib/store';
import { createHandler } from '../app';
import { openDb } from '../db';

/**
 * A free host can restart with an empty disk. The phone still has the group, so it puts it back:
 * these tests wipe a real server and check the phone restores the same hash-chained ledger.
 */

class MemKV implements KV {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

let server: Server | null = null;
afterEach(() => { server?.close(); server = null; });

/** A fresh server with an empty database, as after a restart. */
async function emptyServer() {
  const db = openDb(':memory:');
  server = createServer(createHandler(db, 'does-not-exist'));
  await new Promise<void>((r) => server!.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const json = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) throw new ApiError(res.status, json.error ?? 'server_error');
    return json;
  };
  return { call, db };
}

function phoneStore(kv: KV, call: (m: string, p: string, b?: unknown) => Promise<any>) {
  const idb = new Map<string, AppData>();
  const deps: RestoreDeps = {
    load: async (k) => idb.get(k) ?? null,
    save: async (d, k) => { idb.set(k, d); },
    create: (g) => call('POST', '/api/groups', g),
    kv,
  };
  return { idb, deps };
}

const guest: User = { id: 'u_old', phone: '', name: 'Guest', guest: true };
const meena: User = { id: 'u_m', phone: '9876500001', name: 'Meena', guest: false };

describe('the phone puts back what the server lost', () => {
  it('restores a group with the same id and every entry, and the server re-verifies the chain', async () => {
    const kv = new MemKV();
    const { call, db } = await emptyServer();
    const { idb, deps } = phoneStore(kv, call);
    const data = await buildDemoData('hi');
    data.ledger = await appendEntries(data.ledger, [{ type: 'savings', memberId: 'm01', amount: 200, meetingId: 'mt1' }]);
    idb.set('g:g_durga', { ...data, role: 'owner', syncedSeq: data.ledger.length });
    rememberOwned(guest, ['g_durga'], kv);

    // The server restarted empty: a new guest session, no groups.
    const { user } = await call('POST', '/api/auth/guest', { name: 'Guest' });
    expect(await restoreMissing(user, [], deps)).toBe(1);

    const back = await call('GET', '/api/groups/g_durga');
    expect(back.entries).toHaveLength(data.ledger.length);
    expect(back.entries.at(-1).hash).toBe(data.ledger.at(-1)!.hash);
    expect(back.group.members).toHaveLength(12);
    expect(idb.get('g:g_durga')!.syncedSeq).toBe(data.ledger.length);
    expect((db.prepare('SELECT COUNT(*) AS n FROM entries').get() as { n: number }).n).toBe(data.ledger.length);
  });

  it('sends nothing when the server already has the group', async () => {
    const kv = new MemKV();
    let created = 0;
    rememberOwned(meena, ['g1'], kv);
    const deps: RestoreDeps = { load: async () => null, save: async () => {}, create: async () => { created += 1; return { id: 'g1', joinCode: 'X', lastSeq: 1 }; }, kv };
    const onServer = [{ id: 'g1', role: 'owner' } as GroupSummary];
    expect(await restoreMissing(meena, onServer, deps)).toBe(0);
    expect(created).toBe(0);
  });

  it('never uploads a follower copy, an edited ledger, or another account\'s groups', async () => {
    const kv = new MemKV();
    const { call } = await emptyServer();
    const { idb, deps } = phoneStore(kv, call);
    await call('POST', '/api/auth/guest', { name: 'Guest' });
    const data = await buildDemoData('en');
    const edited = structuredClone(data);
    edited.ledger[3] = { ...edited.ledger[3], amount: edited.ledger[3].amount + 1 };
    idb.set('g:g_view', { ...data, role: 'viewer' });
    idb.set('g:g_edit', { ...edited, role: 'owner' });
    idb.set('g:g_other', { ...data, role: 'owner' });
    rememberOwned(guest, ['g_view', 'g_edit'], kv);
    rememberOwned(meena, ['g_other'], kv);

    expect(await restoreMissing(guest, [], deps)).toBe(0);
    await expect(call('GET', '/api/groups/g_view')).rejects.toMatchObject({ status: 404 });
    await expect(call('GET', '/api/groups/g_edit')).rejects.toMatchObject({ status: 404 });
    await expect(call('GET', '/api/groups/g_other')).rejects.toMatchObject({ status: 404 });
    // The follower copy is forgotten; the edited one stays listed so its owner can still see it on the phone.
    expect(ownedGroups(guest, kv)).toEqual(['g_edit']);
  });

  it('forgets a group id that now belongs to someone else on the server', async () => {
    const kv = new MemKV();
    const { call } = await emptyServer();
    const data = await buildDemoData('hi');
    await call('POST', '/api/auth/guest', { name: 'Someone' });
    await call('POST', '/api/groups', { id: 'g_taken', name: 'X', village: '', members: [], entries: data.ledger });
    const { idb, deps } = phoneStore(kv, call);
    // Same browser, but a different account now signs in.
    await call('POST', '/api/auth/guest', { name: 'Guest' });
    idb.set('g:g_taken', { ...data, role: 'owner' });
    rememberOwned(guest, ['g_taken'], kv);
    expect(await restoreMissing(guest, [], deps)).toBe(0);
    expect(ownedGroups(guest, kv)).toEqual([]);
  });

  it('keeps each account\'s list apart, and remembers every group it owns on the server', () => {
    const kv = new MemKV();
    expect(accountKey(guest)).toBe('guest');
    expect(accountKey(meena)).toBe('p:9876500001');
    rememberOwned(meena, ['a', 'b'], kv);
    rememberOwned(meena, ['b', 'c'], kv);
    rememberOwned(guest, ['z'], kv);
    expect(ownedGroups(meena, kv)).toEqual(['a', 'b', 'c']);
    expect(ownedGroups(guest, kv)).toEqual(['z']);
    expect(ownedGroups({ ...meena, phone: '9876500002' }, kv)).toEqual([]);
  });
});
