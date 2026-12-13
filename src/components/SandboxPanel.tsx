import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type SandboxReceipt, type SandboxStatus } from '../lib/api';
import type { Lang } from '../lib/store';

/** The leader's controls for the LokOS-style SANDBOX (a simulation; not LokOS, not a government system). */

const LOCALE: Record<Lang, string> = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };

const T: Record<Lang, {
  badge: string; needOnline: string; connect: string; connecting: string; sync: string; syncing: string; open: string;
  remove: string; removeConfirm: string; linked: (code: string) => string; counts: (sent: number, pending: number) => string;
  last: (time: string) => string; matches: string; mismatch: string; auto: string;
  result: (r: SandboxReceipt) => string; chainBroken: string; failed: string;
}> = {
  hi: {
    badge: 'नकली सिस्टम: असली LokOS नहीं',
    needOnline: 'पहले समूह को ऑनलाइन सहेजिए (एक क्लिक में आज़माइए या लॉगिन), फिर जोड़िए।',
    connect: '🔗 एक क्लिक में जोड़िए', connecting: 'जोड़ रहे हैं…', sync: '⟳ अभी भेजिए', syncing: 'भेज रहे हैं…', open: '🏛 सैंडबॉक्स डैशबोर्ड खोलिए',
    remove: 'सैंडबॉक्स से हटाइए', removeConfirm: 'सैंडबॉक्स में भेजी गई सारी एंट्री मिट जाएँगी (आपका खाता वैसा ही रहेगा)। हटाएँ?',
    linked: (c) => `जुड़ा है: ${c}`, counts: (s, p) => `${s} लेन-देन भेजे गए · ${p} नई एंट्री बाकी`,
    last: (t) => `आख़िरी बार: ${t}`, matches: '✓ जोड़ खाते से मिलता है', mismatch: '✗ जोड़ खाते से नहीं मिलता',
    auto: 'अब हर "सही है" वाली एंट्री अपने आप जाती है। हर एंट्री सिर्फ़ एक बार।',
    result: (r) => `${r.accepted} नए भेजे, ${r.duplicates} पहले से थे${r.conflicts.length ? `, ${r.conflicts.length} में टकराव` : ''}।`,
    chainBroken: 'खाते की कड़ी टूटी है, इसलिए कुछ नहीं भेजा।', failed: 'नहीं हो पाया। फिर कोशिश कीजिए।',
  },
  mr: {
    badge: 'नकली प्रणाली: खरं LokOS नाही',
    needOnline: 'आधी गट ऑनलाइन जतन करा (एका क्लिकमध्ये वापरून पाहा किंवा लॉगिन), मग जोडा.',
    connect: '🔗 एका क्लिकमध्ये जोडा', connecting: 'जोडत आहे…', sync: '⟳ आता पाठवा', syncing: 'पाठवत आहे…', open: '🏛 सँडबॉक्स डॅशबोर्ड उघडा',
    remove: 'सँडबॉक्समधून काढा', removeConfirm: 'सँडबॉक्सला पाठवलेल्या सर्व नोंदी पुसल्या जातील (तुमचं खातं तसंच राहील). काढायचं?',
    linked: (c) => `जोडलेलं: ${c}`, counts: (s, p) => `${s} व्यवहार पाठवले · ${p} नवीन नोंदी बाकी`,
    last: (t) => `शेवटचं: ${t}`, matches: '✓ बेरीज खात्याशी जुळते', mismatch: '✗ बेरीज खात्याशी जुळत नाही',
    auto: 'आता प्रत्येक "बरोबर" झालेली नोंद आपोआप जाते. प्रत्येक नोंद फक्त एकदाच.',
    result: (r) => `${r.accepted} नवीन पाठवले, ${r.duplicates} आधीच होते${r.conflicts.length ? `, ${r.conflicts.length} मध्ये विसंगती` : ''}.`,
    chainBroken: 'खात्याची साखळी तुटली आहे, म्हणून काही पाठवलं नाही.', failed: 'झालं नाही. पुन्हा प्रयत्न करा.',
  },
  en: {
    badge: 'Simulated system: not the real LokOS',
    needOnline: 'Save the group online first (one-click trial or sign in), then link it.',
    connect: '🔗 Connect in one click', connecting: 'Connecting…', sync: '⟳ Sync now', syncing: 'Syncing…', open: '🏛 Open sandbox dashboard',
    remove: 'Remove from sandbox', removeConfirm: 'Every entry sent to the sandbox will be deleted there (your ledger stays as it is). Remove?',
    linked: (c) => `Linked: ${c}`, counts: (s, p) => `${s} transactions sent · ${p} new entries waiting`,
    last: (t) => `Last sync: ${t}`, matches: '✓ Totals match the ledger', mismatch: '✗ Totals do not match the ledger',
    auto: 'Every entry confirmed with "sahi hai" now goes there on its own, each one only once.',
    result: (r) => `${r.accepted} new sent, ${r.duplicates} already there${r.conflicts.length ? `, ${r.conflicts.length} conflicts` : ''}.`,
    chainBroken: 'The ledger chain is broken, so nothing was sent.', failed: 'That did not work. Try again.',
  },
};

export function SandboxPanel({ lang, groupId, onStatus }: { lang: Lang; groupId?: string; onStatus?: (s: SandboxStatus) => void }) {
  const t = T[lang];
  const [status, setStatus] = useState<SandboxStatus | null>(null);
  const [busy, setBusy] = useState<'connect' | 'sync' | 'remove' | null>(null);
  const [receipt, setReceipt] = useState<SandboxReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (groupId) void api.sandboxStatus(groupId).then(setStatus).catch(() => {});
  }, [groupId]);
  useEffect(() => { if (status) onStatus?.(status); }, [status, onStatus]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  if (!groupId) return <p className="text-sm text-haldi-light">{t.needOnline}</p>;

  const run = async (kind: 'connect' | 'sync' | 'remove') => {
    if (kind === 'remove' && !window.confirm(t.removeConfirm)) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'remove') {
        setStatus(await api.sandboxDisconnect(groupId));
        setReceipt(null);
      } else {
        const r = kind === 'connect' ? await api.sandboxConnect(groupId) : await api.sandboxSync(groupId);
        setStatus(r.status);
        setReceipt(r.receipt);
      }
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'chain_broken' ? t.chainBroken : t.failed);
    } finally {
      setBusy(null);
    }
  };

  const time = (iso: string) => new Date(iso).toLocaleString(LOCALE[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const btn = 'min-h-[40px] rounded-lg px-3 text-sm font-semibold disabled:opacity-60';

  return (
    <div className="space-y-2 text-sm" aria-live="polite">
      <p className="inline-block rounded bg-haldi px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-bahi-dark">⚠ {t.badge}</p>
      {status?.linked ? (
        <>
          <p className="font-semibold">
            {t.linked(status.shgCode)}{' '}
            <span className={status.matches ? 'text-green-300' : 'text-red-300'}>{status.matches ? t.matches : t.mismatch}</span>
          </p>
          <p className="text-patra/85">{t.counts(status.transactions, status.pendingEntries)}</p>
          {status.lastSyncAt && <p className="text-patra/70">{t.last(time(status.lastSyncAt))}</p>}
          <p className="text-patra/85">{t.auto}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!!busy} onClick={() => void run('sync')} className={`${btn} bg-haldi text-bahi-dark`}>
              {busy === 'sync' ? t.syncing : t.sync}
            </button>
            <a href={`#/lokos-sandbox?shg=${status.shgCode}`} target="_blank" rel="noopener" className={`${btn} inline-flex items-center bg-patra text-bahi`}>
              {t.open}
            </a>
            <button type="button" disabled={!!busy} onClick={() => void run('remove')} className={`${btn} ring-1 ring-patra/40`}>
              {t.remove}
            </button>
          </div>
        </>
      ) : (
        <button type="button" disabled={!!busy || !status} onClick={() => void run('connect')} className={`${btn} bg-haldi text-bahi-dark`}>
          {busy === 'connect' ? t.connecting : t.connect}
        </button>
      )}
      {receipt && <p className="font-semibold text-haldi-light" role="status">{t.result(receipt)}</p>}
      {error && <p className="font-semibold text-red-300" role="alert">{error}</p>}
    </div>
  );
}
