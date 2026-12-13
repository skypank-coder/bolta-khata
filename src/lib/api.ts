import type { LedgerEntry } from './ledger';
import type { Group, Member } from './store';

/** Thin client for the Bolta Khata server. The session lives in an HttpOnly cookie. */

export interface User { id: string; phone: string; name: string; guest?: boolean }
export type Role = 'owner' | 'viewer';

export interface GroupSummary {
  id: string; name: string; village: string; role: Role; joinCode?: string;
  members: number; entries: number; lastSeq: number; cash: number; savings: number; outstanding: number;
  lastMeeting: string | null; chainOk: boolean; updatedAt: string;
  /** Set when this account joined as one member (through her invite). */
  memberId?: string;
}

export interface RemoteGroup { group: Group & { id: string }; role: Role; joinCode?: string; memberId?: string; entries: LedgerEntry[] }

export type InviteStatus = 'none' | 'pending' | 'accepted' | 'joined' | 'declined' | 'revoked' | 'expired';
export interface MemberInvite { memberId: string; status: InviteStatus; code?: string; expiresAt?: string; joinedAt?: string; joinedAs?: string; answeredAt?: string }
export interface InviteInfo {
  group: { name: string; village: string }; member: { name: string; nameLocal?: string } | null;
  status: Exclude<InviteStatus, 'none' | 'joined'>; expiresAt: string;
}

/** LokOS-style SANDBOX (a simulation; not LokOS, not a government system). */
export interface SandboxReceipt { batchId: string; receivedAt: string; accepted: number; duplicates: number; conflicts: Array<{ sourceRef: string; reason: string }>; replayed: boolean }
export type SandboxStatus = { simulated: true; notice: string; ledgerSeq: number } & (
  | { linked: false }
  | {
    linked: true; shgCode: string; linkedAt: string; syncedSeq: number; pendingEntries: number; members: number; transactions: number;
    lastSyncAt: string | null; lastReceipt: SandboxReceipt | null; matches: boolean;
  });
export interface SandboxShgSummary { shgCode: string; name: string; village: string; registeredAt: string; members: number; transactions: number; lastReceivedAt: string | null }
export interface SandboxTotals { cash: number; savings: number; outstanding: number }
export interface SandboxShg {
  simulated: true; notice: string;
  shg: { shgCode: string; name: string; village: string; block: string; district: string; state: string; registeredAt: string };
  members: Array<{ memberCode: string; name: string; savings: number; loanOutstanding: number }>;
  transactions: Array<{
    voucherNo: string; date: string; type: string; memberCode: string | null; memberName: string | null; amount: number; note: string | null;
    meetingRef: string | null; sourceRef: string; sourceHash: string; sourceSeq: number; batchId: string; receivedAt: string; reversed: boolean; reversesVoucher: string | null;
  }>;
  transactionCount: number;
  batches: Array<{ batchId: string; receivedAt: string; accepted: number; duplicates: number; conflicts: number }>;
  totals: SandboxTotals;
  reconciliation: { upToSeq: number; saakshi: SandboxTotals; sandbox: SandboxTotals; ok: boolean };
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (json as { error?: string }).error ?? 'server_error');
  return json as T;
}

export const api = {
  me: () => call<{ user: User }>('GET', '/api/me'),
  signup: (phone: string, name: string, pin: string) => call<{ user: User }>('POST', '/api/auth/signup', { phone, name, pin }),
  login: (phone: string, pin: string) => call<{ user: User }>('POST', '/api/auth/login', { phone, pin }),
  logout: () => call<{ ok: true }>('POST', '/api/auth/logout'),
  guest: (name: string) => call<{ user: User }>('POST', '/api/auth/guest', { name }),
  claim: (phone: string, name: string, pin: string) => call<{ user: User }>('POST', '/api/auth/claim', { phone, name, pin }),
  groups: () => call<{ groups: GroupSummary[] }>('GET', '/api/groups'),
  createGroup: (g: { id: string; name: string; village: string; members: Member[]; entries: LedgerEntry[] }) =>
    call<{ id: string; joinCode: string; lastSeq: number }>('POST', '/api/groups', g),
  group: (id: string) => call<RemoteGroup>('GET', `/api/groups/${id}`),
  sync: (id: string, baseSeq: number, members: Member[], entries: LedgerEntry[]) =>
    call<{ lastSeq: number }>('POST', `/api/groups/${id}/sync`, { baseSeq, members, entries }),
  join: (code: string) => call<{ id: string; name: string; role: Role }>('POST', '/api/groups/join', { code }),
  leave: (id: string) => call<{ ok: true }>('POST', `/api/groups/${id}/leave`),
  invites: (id: string) => call<{ invites: MemberInvite[] }>('GET', `/api/groups/${id}/invites`),
  invite: (id: string, memberId: string) => call<{ code: string; memberId: string; expiresAt: string }>('POST', `/api/groups/${id}/invites`, { memberId }),
  revokeInvite: (id: string, memberId: string) => call<{ ok: true }>('POST', `/api/groups/${id}/invites/${encodeURIComponent(memberId)}/revoke`),
  inviteInfo: (code: string) => call<InviteInfo>('GET', `/api/invites/${encodeURIComponent(code)}`),
  acceptInvite: (code: string) => call<{ groupId: string; memberId: string }>('POST', `/api/invites/${encodeURIComponent(code)}/accept`),
  declineInvite: (code: string) => call<{ ok: true }>('POST', `/api/invites/${encodeURIComponent(code)}/decline`),
  sandboxStatus: (id: string) => call<SandboxStatus>('GET', `/api/groups/${id}/lokos`),
  sandboxConnect: (id: string) => call<{ receipt: SandboxReceipt | null; status: SandboxStatus }>('POST', `/api/groups/${id}/lokos/connect`),
  sandboxSync: (id: string) => call<{ receipt: SandboxReceipt; status: SandboxStatus }>('POST', `/api/groups/${id}/lokos/sync`),
  sandboxDisconnect: (id: string) => call<SandboxStatus>('POST', `/api/groups/${id}/lokos/disconnect`),
  sandboxShgs: () => call<{ shgs: SandboxShgSummary[] }>('GET', '/api/lokos-sandbox/shgs'),
  sandboxShg: (code: string) => call<SandboxShg>('GET', `/api/lokos-sandbox/shgs/${encodeURIComponent(code)}`),
};
