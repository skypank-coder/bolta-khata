import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type SandboxShg, type SandboxShgSummary, type User } from '../lib/api';

/**
 * The LokOS-style SANDBOX dashboard: what a government SHG register would hold after Bolta Khata
 * synced a group. A SIMULATION, labelled as one on every screen: not LokOS, not connected to any
 * government system, fictional codes. Neutral look on purpose, so it cannot pass for the real thing.
 */

const TYPE_LABEL: Record<string, string> = {
  OPENING_BALANCE: 'Opening balance',
  SAVINGS_DEPOSIT: 'Savings deposit',
  LOAN_DISBURSEMENT: 'Loan disbursed',
  LOAN_REPAYMENT: 'Loan repayment',
  REVERSAL: 'Reversal',
  CASH_VERIFICATION: 'Cash count',
  MEETING: 'Meeting held',
};
const TYPE_STYLE: Record<string, string> = {
  SAVINGS_DEPOSIT: 'bg-emerald-100 text-emerald-900',
  LOAN_REPAYMENT: 'bg-sky-100 text-sky-900',
  LOAN_DISBURSEMENT: 'bg-orange-100 text-orange-900',
  REVERSAL: 'bg-rose-100 text-rose-900',
};

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const REFRESH_MS = 5000;

function Banner() {
  return (
    <div
      role="note"
      className="sticky top-0 z-20 border-b-4 border-amber-700 bg-amber-300 px-4 py-2 text-center text-sm font-bold text-amber-950"
      style={{ backgroundImage: 'repeating-linear-gradient(-45deg, rgba(0,0,0,.07) 0 14px, transparent 14px 28px)' }}
    >
      ⚠ SIMULATION · SANDBOX ONLY · Not LokOS. Not connected to any government system. All SHG and member codes are fictional.
      <span className="block font-semibold">⚠ नकली सिस्टम: यह असली LokOS नहीं है, किसी सरकारी सिस्टम से नहीं जुड़ा। सभी कोड काल्पनिक हैं।</span>
    </div>
  );
}

function Watermark() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden">
      <span className="-rotate-[24deg] select-none text-[18vw] font-black tracking-widest text-slate-900/[0.04]">SIMULATION</span>
    </div>
  );
}

function Card({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-300 bg-white/95 p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-slate-800">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const th = 'whitespace-nowrap border-b border-slate-300 px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600';
const td = 'whitespace-nowrap border-b border-slate-200 px-2 py-1.5';

export function SandboxDashboard({ user, go }: { user: User | null | undefined; go: (to: string) => void }) {
  const [shgs, setShgs] = useState<SandboxShgSummary[] | null>(null);
  const [code, setCode] = useState<string | null>(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('shg'));
  const [detail, setDetail] = useState<SandboxShg | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!user) return;
    void api.sandboxShgs().then((r) => {
      setShgs(r.shgs);
      setCode((c) => c ?? r.shgs[0]?.shgCode ?? null);
    }).catch(() => setError('Could not load the sandbox records.'));
  }, [user]);

  const load = useCallback(async () => {
    if (!code) return;
    try {
      const d = await api.sandboxShg(code);
      const vouchers = new Set(d.transactions.map((t) => t.voucherNo));
      if (seen.current) {
        const arrived = [...vouchers].filter((v) => !seen.current!.has(v));
        if (arrived.length) {
          setFresh(new Set(arrived));
          setTimeout(() => setFresh(new Set()), 6000);
        }
      }
      seen.current = vouchers;
      setDetail(d);
      setError(null);
      setCheckedAt(new Date());
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? 'This sandbox SHG was not found, or you are not in its group.' : 'Could not reach the sandbox. Retrying…');
    }
  }, [code]);

  useEffect(() => {
    seen.current = null;
    setDetail(null);
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const pick = (c: string) => {
    setCode(c);
    window.history.replaceState(null, '', `#/lokos-sandbox?shg=${c}`);
  };

  return (
    <div className="relative min-h-screen bg-slate-100 font-sans text-slate-900">
      <Banner />
      <Watermark />
      <main className="relative z-10 mx-auto max-w-6xl space-y-4 px-4 py-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-800">Sandbox · simulated</p>
            <h1 className="text-2xl font-bold">SHG records sandbox (LokOS-style)</h1>
            <p className="max-w-2xl text-sm text-slate-600">
              A pretend government SHG register, built by the Bolta Khata team to show how entries a group confirms out loud could reach
              official records without anyone typing them again.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 text-sm">
            <button type="button" onClick={() => go(user ? '/groups' : '/')} className="rounded-md border border-slate-400 bg-white px-3 py-1.5 font-semibold">
              ← Back to Bolta Khata
            </button>
            {checkedAt && (
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                Live · checked {checkedAt.toLocaleTimeString('en-IN')}
              </span>
            )}
          </div>
        </header>

        {user === undefined && <p>Loading…</p>}
        {user === null && (
          <Card title="Sign in to see your groups' sandbox records">
            <p className="mb-3 text-sm text-slate-600">Only the leader and members of a group can see its sandbox records.</p>
            <button type="button" onClick={() => go('/login')} className="rounded-md bg-slate-800 px-4 py-2 font-semibold text-white">Sign in</button>
          </Card>
        )}
        {user && shgs?.length === 0 && (
          <Card title="No group linked yet">
            <p className="text-sm text-slate-600">
              In Bolta Khata, open ☰ → ✨ New features → turn on <b>Govt records sandbox</b> → <b>Connect in one click</b>.
            </p>
          </Card>
        )}
        {user && shgs && shgs.length > 1 && (
          <nav className="flex flex-wrap gap-2" aria-label="Sandbox SHGs">
            {shgs.map((s) => (
              <button key={s.shgCode} type="button" onClick={() => pick(s.shgCode)}
                className={`rounded-md border px-3 py-1.5 text-sm font-semibold ${s.shgCode === code ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-400 bg-white'}`}>
                {s.name} · {s.shgCode}
              </button>
            ))}
          </nav>
        )}
        {error && <p role="alert" className="rounded-md bg-rose-100 p-3 font-semibold text-rose-900">{error}</p>}

        {user && detail && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card title="SHG profile">
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 break-words text-sm">
                  <dt className="text-slate-500">SHG code</dt><dd className="font-mono font-semibold">{detail.shg.shgCode} <span className="font-sans text-xs text-amber-800">(fictional)</span></dd>
                  <dt className="text-slate-500">Name</dt><dd className="font-semibold">{detail.shg.name}</dd>
                  <dt className="text-slate-500">Village</dt><dd>{detail.shg.village}</dd>
                  <dt className="text-slate-500">Block / District</dt><dd>{detail.shg.block} / {detail.shg.district} <span className="text-xs text-amber-800">(fictional)</span></dd>
                  <dt className="text-slate-500">State</dt><dd>{detail.shg.state} <span className="text-xs text-amber-800">(fictional)</span></dd>
                  <dt className="text-slate-500">Registered</dt><dd>{when(detail.shg.registeredAt)}</dd>
                  <dt className="text-slate-500">Members</dt><dd>{detail.members.length}</dd>
                  <dt className="text-slate-500">Transactions</dt><dd>{detail.transactionCount}</dd>
                </dl>
              </Card>

              <Card
                title="Check against the Bolta Khata ledger"
                right={(
                  <span className={`rounded px-2 py-0.5 text-sm font-bold ${detail.reconciliation.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
                    {detail.reconciliation.ok ? '✓ Matches' : '✗ Does not match'}
                  </span>
                )}
              >
                <div className="overflow-x-auto"><table className="w-full text-sm">
                  <thead><tr><th className={th} /><th className={`${th} text-right`}>Bolta Khata ledger</th><th className={`${th} text-right`}>Sandbox records</th></tr></thead>
                  <tbody>
                    {([['Cash with the group', 'cash'], ['Total savings', 'savings'], ['Loans outstanding', 'outstanding']] as const).map(([label, k]) => (
                      <tr key={k}>
                        <td className={td}>{label}</td>
                        <td className={`${td} text-right font-mono`}>{rupees(detail.reconciliation.saakshi[k])}</td>
                        <td className={`${td} text-right font-mono`}>{rupees(detail.reconciliation.sandbox[k])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
                <p className="mt-2 text-xs text-slate-500">Bolta Khata ledger up to entry #{detail.reconciliation.upToSeq}, summed separately on each side.</p>
              </Card>
            </div>

            <Card title={`Members (${detail.members.length})`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr><th className={th}>Member code</th><th className={th}>Name</th><th className={`${th} text-right`}>Savings</th><th className={`${th} text-right`}>Loan outstanding</th></tr></thead>
                  <tbody>
                    {detail.members.map((m) => (
                      <tr key={m.memberCode}>
                        <td className={`${td} font-mono`}>{m.memberCode}</td>
                        <td className={td}>{m.name}</td>
                        <td className={`${td} text-right font-mono`}>{rupees(m.savings)}</td>
                        <td className={`${td} text-right font-mono`}>{rupees(m.loanOutstanding)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card
              title={`Transactions (${detail.transactionCount})`}
              right={<span className="text-xs text-slate-500">Newest first · new rows light up as they arrive</span>}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className={th}>Voucher</th><th className={th}>Date</th><th className={th}>Type</th><th className={th}>Member</th>
                      <th className={`${th} text-right`}>Amount</th><th className={th}>Bolta Khata entry</th><th className={th}>Received</th><th className={th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(showAll ? detail.transactions : detail.transactions.slice(0, 50)).map((t) => (
                      <tr key={t.voucherNo} className={`transition-colors duration-1000 ${fresh.has(t.voucherNo) ? 'bg-emerald-200' : ''} ${t.reversed ? 'text-slate-400 line-through' : ''}`}>
                        <td className={`${td} font-mono text-xs`}>{t.voucherNo}</td>
                        <td className={td}>{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td className={td}><span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${TYPE_STYLE[t.type] ?? 'bg-slate-200 text-slate-800'}`}>{TYPE_LABEL[t.type] ?? t.type}</span></td>
                        <td className={td}>{t.memberCode ? <>{t.memberName} <span className="font-mono text-xs text-slate-500">{t.memberCode.split('-').pop()}</span></> : <span className="text-slate-500">{t.note ?? 'Group'}</span>}</td>
                        <td className={`${td} text-right font-mono`}>{t.type === 'MEETING' ? '—' : rupees(t.amount)}</td>
                        <td className={`${td} font-mono text-xs text-slate-500`} title={t.sourceHash}>#{t.sourceSeq} · {t.sourceHash.slice(0, 10)}</td>
                        <td className={`${td} text-xs text-slate-500`}>{when(t.receivedAt)}</td>
                        <td className={`${td} text-xs no-underline`}>
                          {t.reversed ? 'Reversed' : t.reversesVoucher ? `Cancels ${t.reversesVoucher.split('/').pop()}` : 'Active'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {detail.transactions.length > 50 && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 rounded-md border border-slate-400 bg-white px-3 py-1.5 text-sm font-semibold">
                  {showAll ? 'Show the latest 50' : `Show all ${detail.transactions.length}`}
                </button>
              )}
            </Card>

            <Card title="Sync log (batches received from Bolta Khata)">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr><th className={th}>Batch</th><th className={th}>Received</th><th className={`${th} text-right`}>New</th><th className={`${th} text-right`}>Duplicates skipped</th><th className={`${th} text-right`}>Conflicts</th></tr></thead>
                  <tbody>
                    {detail.batches.map((b) => (
                      <tr key={b.batchId}>
                        <td className={`${td} font-mono text-xs`}>{b.batchId}</td>
                        <td className={td}>{when(b.receivedAt)}</td>
                        <td className={`${td} text-right font-mono`}>{b.accepted}</td>
                        <td className={`${td} text-right font-mono`}>{b.duplicates}</td>
                        <td className={`${td} text-right font-mono ${b.conflicts ? 'font-bold text-rose-700' : ''}`}>{b.conflicts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="How this sandbox works">
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                <li>Only entries the group confirmed out loud ("sahi hai") are sent, and only after Bolta Khata re-checks the hash chain.</li>
                <li>Each entry is stored once, ever: Bolta Khata remembers how far it has sent, every batch has an idempotency key, and the sandbox keeps one row per entry.</li>
                <li>Mistakes are never edited here either: a reversal is its own voucher that cancels the original.</li>
                <li>Attendance is sent once per meeting, with the meeting record. Voice clips, faces and phone numbers are never sent.</li>
                <li>Connecting to the real LokOS would need State Livelihood Mission access. Only the connector's records interface would change.</li>
              </ul>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
