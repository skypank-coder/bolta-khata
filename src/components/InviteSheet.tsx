import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type InviteStatus, type MemberInvite } from '../lib/api';
import { cleanPhone, inviteMessage, inviteUrl, STATUS, STATUS_STYLE, whatsappUrl } from '../lib/invite';
import { startTrial } from '../lib/trial';
import type { Lang, Member } from '../lib/store';

const T: Record<Lang, {
  title: string; intro: string; joined: (n: number, of: number) => string; invite: string; again: string; cancel: string; remove: string;
  removeConfirm: (name: string) => string; whatsapp: string; copy: string; copied: string; share: string; scan: string; code: string;
  phone: string; phoneHint: string; close: string; offline: string; demoOnly: string; until: string; joinedAs: string; makeOnline: string; making: string;
}> = {
  hi: {
    title: 'सदस्यों को बुलाइए', intro: 'हर सदस्य को उसका अपना लिंक भेजिए। वह "हाँ" कहकर जुड़ेगी और अपने फ़ोन पर सिर्फ़ देख सकेगी: अपनी बचत, लोन और हाज़िरी। एंट्री मीटिंग में ही होगी।',
    joined: (n, of) => `${of} में से ${n} सदस्य जुड़ गईं`, invite: 'बुलाइए', again: 'नया लिंक', cancel: 'रद्द कीजिए', remove: 'हटाइए',
    removeConfirm: (n) => `${n} अब इस समूह को अपने फ़ोन पर नहीं देख पाएँगी। हटाएँ?`, whatsapp: 'WhatsApp पर भेजिए', copy: 'लिंक कॉपी', copied: 'कॉपी हो गया',
    share: 'और तरीके से भेजिए', scan: 'या सदस्य अपने फ़ोन के कैमरे से यह QR स्कैन करें', code: 'कोड', phone: 'सदस्य का मोबाइल (WhatsApp के लिए)',
    phoneHint: 'नंबर कहीं सहेजा नहीं जाता।', close: 'बंद कीजिए', offline: 'इंटरनेट नहीं है। जुड़ने पर दोबारा कोशिश कीजिए।',
    demoOnly: 'यह डेमो इसी फ़ोन में है, इसलिए यहाँ से लिंक नहीं भेजा जा सकता। एक टैप में ऑनलाइन समूह बनाइए, फिर हर सदस्य को उसका लिंक भेजिए।', until: 'तक', joinedAs: 'खाता', makeOnline: 'एक टैप में ऑनलाइन समूह बनाइए', making: 'समूह बन रहा है…',
  },
  mr: {
    title: 'सदस्यांना बोलवा', intro: 'प्रत्येक सदस्याला तिची स्वतःची लिंक पाठवा. ती "हो" म्हणून सामील होईल आणि तिच्या फोनवर फक्त पाहू शकेल: तिची बचत, कर्ज आणि हजेरी. नोंदी बैठकीतच होतील.',
    joined: (n, of) => `${of} पैकी ${n} सदस्य सामील झाल्या`, invite: 'बोलवा', again: 'नवीन लिंक', cancel: 'रद्द करा', remove: 'काढा',
    removeConfirm: (n) => `${n} आता हा गट त्यांच्या फोनवर पाहू शकणार नाहीत. काढायचं?`, whatsapp: 'WhatsApp वर पाठवा', copy: 'लिंक कॉपी', copied: 'कॉपी झाले',
    share: 'दुसऱ्या मार्गाने पाठवा', scan: 'किंवा सदस्याने तिच्या फोनच्या कॅमेऱ्याने हा QR स्कॅन करावा', code: 'कोड', phone: 'सदस्याचा मोबाइल (WhatsApp साठी)',
    phoneHint: 'नंबर कुठेही जतन होत नाही.', close: 'बंद करा', offline: 'इंटरनेट नाही. जोडल्यावर पुन्हा प्रयत्न करा.',
    demoOnly: 'हा डेमो फक्त याच फोनवर आहे, म्हणून इथून लिंक पाठवता येत नाही. एका टॅपमध्ये ऑनलाइन गट बनवा, मग प्रत्येक सदस्याला तिची लिंक पाठवा.', until: 'पर्यंत', joinedAs: 'खाते', makeOnline: 'एका टॅपमध्ये ऑनलाइन गट बनवा', making: 'गट बनत आहे…',
  },
  en: {
    title: 'Invite members', intro: 'Send each member her own link. She says yes to join, and can then only view, on her own phone: her savings, loans and attendance. Entries are still made in the meeting.',
    joined: (n, of) => `${n} of ${of} members have joined`, invite: 'Invite', again: 'New link', cancel: 'Cancel', remove: 'Remove',
    removeConfirm: (n) => `${n} will no longer see this group on her phone. Remove?`, whatsapp: 'Send on WhatsApp', copy: 'Copy link', copied: 'Copied',
    share: 'Send another way', scan: 'Or the member scans this QR with her phone camera', code: 'Code', phone: 'Member\'s mobile (for WhatsApp)',
    phoneHint: 'The number is not saved anywhere.', close: 'Close', offline: 'No internet. Try again once connected.',
    demoOnly: 'This demo lives only on this phone, so links cannot be sent from it. Make an online group in one tap, then send each member her link.', until: 'until', joinedAs: 'account', makeOnline: 'Make an online group in one tap', making: 'Making the group…',
  },
};

const nameOf = (m: Member, lang: Lang) => (lang === 'en' ? m.name : m.nameLocal ?? m.name);

/** A QR code drawn as SVG, generated on the phone (no outside service). */
export function QrCode({ text, size = 200, label }: { text: string; size?: number; label: string }) {
  const [cells, setCells] = useState<boolean[][] | null>(null);
  useEffect(() => {
    let alive = true;
    void import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      if (alive) setCells(Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c))));
    });
    return () => { alive = false; };
  }, [text]);
  if (!cells) return <div style={{ width: size, height: size }} className="animate-pulse rounded-lg bg-white/80" />;
  const n = cells.length + 8;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} width={size} height={size} className="rounded-lg bg-white" shapeRendering="crispEdges">
      <path
        fill="#1D2766"
        d={cells.flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4},${r + 4}h1v1h-1z` : ''))).join('')}
      />
    </svg>
  );
}

/** The leader's list: every member, whether she has joined, and a personal link to send her. */
export function InviteSheet({ lang, groupId, groupName, members, onClose, focus }: {
  lang: Lang; groupId?: string; groupName: string; members: Member[]; onClose: () => void;
  /** Open straight on this member's link (making one if she has none). */
  focus?: string;
}) {
  const t = T[lang];
  const [invites, setInvites] = useState<Map<string, MemberInvite>>(new Map());
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [making, setMaking] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [focused, setFocused] = useState(false);

  /** From the offline demo: a real online group in one tap, opened on this list. */
  const makeOnline = async () => {
    setMaking(true);
    try {
      const r = await startTrial(lang);
      window.location.hash = `#/g/${r.groupId}?invite=1`;
      window.location.reload();
    } catch {
      setError(t.offline);
      setMaking(false);
    }
  };

  const load = useCallback(async () => {
    if (!groupId) return;
    try {
      const r = await api.invites(groupId);
      setInvites(new Map(r.invites.map((i) => [i.memberId, i])));
      setError(null);
      setLoaded(true);
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'offline' ? t.offline : t.offline);
    }
  }, [groupId, t.offline]);

  // Live: the leader sees "Joined" appear while the member accepts on her own phone.
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const act = async (memberId: string, fn: () => Promise<unknown>) => {
    setBusy(memberId);
    try { await fn(); await load(); } catch { setError(t.offline); } finally { setBusy(null); }
  };
  const invite = (m: Member) => act(m.id, async () => { await api.invite(groupId!, m.id); setOpen(m.id); setCopied(false); });
  const revoke = (m: Member, ask: boolean) => {
    if (ask && !window.confirm(t.removeConfirm(nameOf(m, lang)))) return;
    void act(m.id, async () => { await api.revokeInvite(groupId!, m.id); if (open === m.id) setOpen(null); });
  };

  const joinedCount = [...invites.values()].filter((i) => i.status === 'joined').length;

  // Opened from one member's passbook: show her link straight away.
  useEffect(() => {
    if (!focus || !loaded || focused || !groupId) return;
    setFocused(true);
    const m = members.find((x) => x.id === focus);
    if (!m) return;
    if (invites.get(focus)?.status === 'pending') setOpen(focus);
    else void invite(m);
    setTimeout(() => document.getElementById(`invite-${focus}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 300);
  });

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="invite-title" className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6" onClick={onClose}>
      <div className="mx-auto max-w-2xl rounded-2xl bg-bahi-dark text-patra shadow-2xl ring-1 ring-patra/20" onClick={(e) => e.stopPropagation()}>
        <header className="cloth sticky top-0 z-10 flex items-start gap-3 rounded-t-2xl px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="invite-title" className="font-display text-3xl">📲 {t.title}</h2>
            {groupId && <p className="mt-1 font-semibold text-haldi-light" aria-live="polite">{t.joined(joinedCount, members.length)}</p>}
          </div>
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg px-4 font-semibold ring-1 ring-patra/40">{t.close}</button>
        </header>
        <div className="space-y-3 p-4 sm:p-5">
          <p className="text-patra/85">{t.intro}</p>
          {!groupId && (
            <div className="space-y-3 rounded-lg bg-haldi p-4 text-bahi-dark">
              <p className="font-semibold">{t.demoOnly}</p>
              <button type="button" disabled={making} onClick={() => void makeOnline()}
                className="min-h-[52px] w-full rounded-xl bg-bahi px-4 font-display text-xl text-patra shadow-[0_4px_0_#4a0a0c] disabled:opacity-60 sm:w-auto">
                {making ? t.making : `▶ ${t.makeOnline}`}
              </button>
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-haldi p-3 font-semibold text-bahi-dark">{error}</p>}
          {groupId && (
            <ul className="space-y-2">
              {members.map((m) => {
                const inv = invites.get(m.id);
                const status: InviteStatus = inv?.status ?? 'none';
                const shown = open === m.id && status === 'pending' && inv?.code;
                const url = inv?.code ? inviteUrl(window.location.origin, inv.code) : '';
                const msg = inv?.code ? inviteMessage(lang, nameOf(m, lang), groupName, url, inv.code) : '';
                return (
                  <li key={m.id} id={`invite-${m.id}`} className={`scroll-mt-40 rounded-xl bg-bahi/50 p-3 ring-1 ${focus === m.id ? 'ring-2 ring-haldi' : 'ring-patra/15'}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-display text-xl">{nameOf(m, lang)}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${STATUS_STYLE[status]}`}>
                        {status === 'joined' ? '✓ ' : ''}{STATUS[lang][status]}
                      </span>
                      <span className="flex basis-full flex-wrap gap-2 sm:basis-auto">
                        {status === 'pending' && (
                          <>
                            <button type="button" disabled={busy === m.id} onClick={() => { setOpen(shown ? null : m.id); setCopied(false); }}
                              className="min-h-[40px] rounded-lg bg-patra px-3 text-sm font-semibold text-bahi">{shown ? '▲' : '📲'} {t.invite}</button>
                            <button type="button" disabled={busy === m.id} onClick={() => revoke(m, false)} className="min-h-[40px] rounded-lg px-3 text-sm ring-1 ring-patra/40">{t.cancel}</button>
                          </>
                        )}
                        {status === 'joined' && (
                          <button type="button" disabled={busy === m.id} onClick={() => revoke(m, true)} className="min-h-[40px] rounded-lg px-3 text-sm ring-1 ring-patra/40">{t.remove}</button>
                        )}
                        {status !== 'pending' && status !== 'joined' && (
                          <button type="button" disabled={busy === m.id} onClick={() => void invite(m)}
                            className="min-h-[40px] rounded-lg bg-haldi px-3 text-sm font-semibold text-bahi-dark">
                            {busy === m.id ? '…' : `📲 ${status === 'none' ? t.invite : t.again}`}
                          </button>
                        )}
                      </span>
                    </div>
                    {status === 'joined' && inv?.joinedAs && <p className="mt-1 text-sm text-patra/70">{t.joinedAs}: {inv.joinedAs}</p>}
                    {shown && (
                      <div className="mt-3 grid gap-4 rounded-lg bg-patra p-4 text-neel sm:grid-cols-[auto_1fr]">
                        <div className="flex flex-col items-center gap-1">
                          <QrCode text={url} size={180} label={`QR: ${nameOf(m, lang)}`} />
                          <p className="max-w-[180px] text-center text-xs text-neel-soft">{t.scan}</p>
                        </div>
                        <div className="min-w-0 space-y-3">
                          <p className="text-sm text-neel-soft">{t.code}</p>
                          <p className="font-mono text-3xl font-semibold tracking-[0.25em] text-bahi" data-testid="invite-code">{inv!.code}</p>
                          {inv?.expiresAt && (
                            <p className="text-xs text-neel-soft">
                              {new Date(inv.expiresAt).toLocaleDateString(lang === 'en' ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'short' })} {t.until}
                            </p>
                          )}
                          <label className="block text-sm">
                            {t.phone}
                            <input type="tel" inputMode="numeric" maxLength={14} placeholder="98765 43210" value={phones[m.id] ?? m.phone ?? ''}
                              onChange={(e) => setPhones((p) => ({ ...p, [m.id]: e.target.value }))} className="field mt-1 !min-h-[44px] !text-base" />
                            <span className="text-xs text-neel-soft">{t.phoneHint}</span>
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <a href={whatsappUrl(msg, cleanPhone(phones[m.id] ?? m.phone) ?? undefined)} target="_blank" rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1f7a46] px-4 font-semibold text-white">💬 {t.whatsapp}</a>
                            <button type="button" onClick={() => { void navigator.clipboard?.writeText(msg).catch(() => {}); setCopied(true); }}
                              className="min-h-[44px] rounded-lg px-4 font-semibold ring-1 ring-neel/40">{copied ? `✓ ${t.copied}` : t.copy}</button>
                            {typeof navigator.share === 'function' && (
                              <button type="button" onClick={() => void navigator.share({ title: groupName, text: msg }).catch(() => {})}
                                className="min-h-[44px] rounded-lg px-4 font-semibold ring-1 ring-neel/40">{t.share}</button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
