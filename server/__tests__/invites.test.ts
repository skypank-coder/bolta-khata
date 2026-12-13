// The leader invites each member by a personal link; she accepts and sees the group read-only, as herself.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appendEntries } from '../../src/lib/ledger';
import { buildDemoData } from '../../src/lib/store';
import { createHandler } from '../app';
import { openDb } from '../db';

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
  await leader('POST', '/api/auth/signup', { phone: `98765${String(20000 + ++n).padStart(5, '0')}`, name: 'Meena', pin: '1357' });
  const demo = await buildDemoData();
  const g = await leader('POST', '/api/groups', { name: demo.group.name, village: demo.group.village, members: demo.group.members, entries: demo.ledger });
  return { leader, id: g.json.id as string, demo };
}
async function member(name = 'Rekha') {
  const p = phone();
  await p('POST', '/api/auth/signup', { phone: `97765${String(20000 + ++n).padStart(5, '0')}`, name, pin: '2468' });
  return p;
}

describe('member invites', () => {
  it('invite, open the link without an account, accept, and see the group as herself, read-only', async () => {
    const { leader, id, demo } = await groupWithLeader();
    const inv = await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm04' });
    expect(inv.status).toBe(201);
    expect(inv.json.code).toMatch(/^[A-Z2-9]{8}$/);

    const stranger = phone();
    const info = await stranger('GET', `/api/invites/${inv.json.code}`);
    expect(info.status).toBe(200);
    expect(info.json).toMatchObject({ group: { name: demo.group.name }, member: { name: 'Rekha' }, status: 'pending' });
    expect(JSON.stringify(info.json)).not.toMatch(/phone|joinCode|entries/);
    expect((await stranger('POST', `/api/invites/${inv.json.code}/accept`)).status).toBe(401);

    const rekha = await member();
    const ok = await rekha('POST', `/api/invites/${inv.json.code.toLowerCase()}/accept`);
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ groupId: id, memberId: 'm04' });

    const view = await rekha('GET', `/api/groups/${id}`);
    expect(view.json).toMatchObject({ role: 'viewer', memberId: 'm04' });
    expect(view.json.joinCode).toBeUndefined();
    expect((await rekha('GET', '/api/groups')).json.groups[0]).toMatchObject({ id, role: 'viewer', memberId: 'm04' });
    // Read-only: she cannot write to the ledger or invite others.
    const more = await appendEntries(demo.ledger, [{ type: 'savings', memberId: 'm04', amount: 100, meetingId: 'x' }]);
    expect((await rekha('POST', `/api/groups/${id}/sync`, { baseSeq: demo.ledger.at(-1)!.seq, entries: more.slice(-1) })).status).toBe(403);
    expect((await rekha('POST', `/api/groups/${id}/invites`, { memberId: 'm05' })).status).toBe(403);

    // The leader sees who joined; the link cannot be used twice.
    const list = await leader('GET', `/api/groups/${id}/invites`);
    expect(list.json.invites).toHaveLength(12);
    expect(list.json.invites.find((x: any) => x.memberId === 'm04')).toMatchObject({ status: 'joined', joinedAs: 'Rekha' });
    expect(list.json.invites.find((x: any) => x.memberId === 'm05')).toMatchObject({ status: 'none' });
    expect((await (await member('Other'))('POST', `/api/invites/${inv.json.code}/accept`)).status).toBe(410);
  });

  it('decline, a fresh link replacing an old one, and leader removing access', async () => {
    const { leader, id } = await groupWithLeader();
    const first = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm06' })).json.code;
    const second = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm06' })).json.code;
    const radha = await member('Radha');
    expect((await radha('POST', `/api/invites/${first}/accept`)).json.error).toBe('invite_revoked');
    expect((await radha('GET', `/api/invites/${first}`)).json.status).toBe('revoked');

    expect((await phone()('POST', `/api/invites/${second}/decline`)).status).toBe(200);
    expect((await leader('GET', `/api/groups/${id}/invites`)).json.invites.find((x: any) => x.memberId === 'm06').status).toBe('declined');
    expect((await radha('POST', `/api/invites/${second}/accept`)).json.error).toBe('invite_declined');

    const third = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm06' })).json.code;
    expect((await radha('POST', `/api/invites/${third}/accept`)).status).toBe(200);
    expect((await leader('POST', `/api/groups/${id}/invites/m06/revoke`)).status).toBe(200);
    expect((await radha('GET', `/api/groups/${id}`)).status).toBe(404);
    expect((await radha('GET', '/api/groups')).json.groups).toHaveLength(0);
  });

  it('refuses: the leader accepting her own invite, unknown members, outsiders, expired links, a taken member', async () => {
    const { leader, id } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm02' })).json.code;
    expect((await leader('POST', `/api/invites/${code}/accept`)).json.error).toBe('leader_cannot_accept');
    expect((await leader('POST', `/api/groups/${id}/invites`, { memberId: 'nobody' })).status).toBe(400);
    const outsider = await member('Outsider');
    expect((await outsider('POST', `/api/groups/${id}/invites`, { memberId: 'm02' })).status).toBe(404);
    expect((await outsider('GET', `/api/groups/${id}/invites`)).status).toBe(404);
    expect((await outsider('GET', '/api/invites/ZZZZZZZZ')).status).toBe(404);

    db.prepare('UPDATE member_invites SET expires_at = ? WHERE code = ?').run(Date.now() - 1000, code);
    expect((await outsider('GET', `/api/invites/${code}`)).json.status).toBe('expired');
    expect((await outsider('POST', `/api/invites/${code}/accept`)).json.error).toBe('invite_expired');

    const a = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm03' })).json.code;
    expect((await (await member('Sunita'))('POST', `/api/invites/${a}/accept`)).status).toBe(200);
    db.prepare("UPDATE member_invites SET status = 'pending' WHERE code = ?").run(a); // as if a second link leaked
    expect((await outsider('POST', `/api/invites/${a}/accept`)).json.error).toBe('member_taken');
  });

  it('a member can leave; the leader cannot', async () => {
    const { leader, id } = await groupWithLeader();
    const code = (await leader('POST', `/api/groups/${id}/invites`, { memberId: 'm07' })).json.code;
    const geeta = await member('Geeta');
    await geeta('POST', `/api/invites/${code}/accept`);
    expect((await geeta('POST', `/api/groups/${id}/leave`)).status).toBe(200);
    expect((await geeta('GET', `/api/groups/${id}`)).status).toBe(404);
    expect((await leader('POST', `/api/groups/${id}/leave`)).status).toBe(409);
    expect((await leader('GET', `/api/groups/${id}/invites`)).json.invites.find((x: any) => x.memberId === 'm07').status).toBe('accepted');
  });

  it('guessing codes is cut off after 60 misses from one address', async () => {
    const p = phone();
    let last = 0;
    for (let i = 0; i < 62; i++) last = (await p('GET', `/api/invites/QQQQQQ${String(i).padStart(2, '2').replace(/[01]/g, '9')}`)).status;
    expect(last).toBe(429);
  });
});
