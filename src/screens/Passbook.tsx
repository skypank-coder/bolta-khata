import { useMemo, useState } from 'react';
import { useFeatures } from '../lib/features';
import { cleanPhone, whatsappUrl } from '../lib/invite';
import { formatRupees } from '../lib/numbers';
import { buildPassbook, type Passbook as PB } from '../lib/passbook';
import { SPEECH_LANG, typeLabel } from '../lib/phrases';
import { speak } from '../lib/speech';
import type { Lang, Member } from '../lib/store';
import { ReceiptBits, usePlayer, useReceipts } from '../components/Receipt';
import type { useBoltaKhata } from '../useBoltaKhata';

type App = ReturnType<typeof useBoltaKhata>;

const T: Record<Lang, {
  title: string; pick: string; demo: string; carried: string; months: string; meetings: string; savings: string; loans: string;
  repaid: string; outstanding: string; recent: string; none: string; chainOk: string; chainBad: string; listen: string;
  disclaimer: string; since: string; carriedTag: string; fullyRepaid: (n: number) => string; loanCount: (n: number) => string;
  of: string; say: (name: string, p: PB) => string;
}> = {
  hi: {
    title: 'मेरी पासबुक', pick: 'किसकी पासबुक देखें?', demo: 'डेमो डेटा: असली सदस्य नहीं', carried: 'कुछ आँकड़े पुराने कागज़ी रजिस्टर से लाए गए हैं।',
    months: 'समूह में महीने', meetings: 'मीटिंग में हाज़िर', savings: 'कुल बचत', loans: 'लोन लिए', repaid: 'वापस किया',
    outstanding: 'बाकी लोन', recent: 'हाल की एंट्री', none: 'अभी कोई एंट्री नहीं', chainOk: 'खाता सुरक्षित: किसी ने चुपके से बदलाव नहीं किया',
    chainBad: 'खाते में छेड़छाड़ मिली: ये आँकड़े अभी भरोसे लायक नहीं', listen: 'सुनिए',
    disclaimer: 'यह पासबुक सिर्फ़ समूह के खाते से बनी है, जिसमें हर एंट्री समूह ने "सही है" बोलकर पक्की की। यह क्रेडिट स्कोर नहीं है।',
    since: 'से', carriedTag: 'पुराना रजिस्टर', fullyRepaid: (n) => `${n} पूरा चुकाया`, loanCount: (n) => `${n} बार`, of: 'में से',
    say: (name, p) => `${name} की पासबुक। ${p.monthsActive} महीने से समूह में। ${p.meetingsHeld} में से ${p.meetingsAttended} मीटिंग में हाज़िर। कुल बचत ${p.totalSavings} रुपये। ${p.outstanding ? `बाकी लोन ${p.outstanding} रुपये।` : 'कोई लोन बाकी नहीं।'}`,
  },
  mr: {
    title: 'माझं पासबुक', pick: 'कोणाचं पासबुक पाहायचं?', demo: 'डेमो माहिती: खरे सदस्य नाहीत', carried: 'काही आकडे जुन्या कागदी रजिस्टरमधून आणले आहेत.',
    months: 'गटात महिने', meetings: 'बैठकींना हजर', savings: 'एकूण बचत', loans: 'कर्ज घेतलं', repaid: 'परत केलं',
    outstanding: 'बाकी कर्ज', recent: 'अलीकडच्या नोंदी', none: 'अजून नोंदी नाहीत', chainOk: 'खाते सुरक्षित: कोणी गुपचूप बदल केला नाही',
    chainBad: 'खात्यात छेडछाड आढळली: हे आकडे सध्या विश्वासार्ह नाहीत', listen: 'ऐका',
    disclaimer: 'हे पासबुक फक्त गटाच्या खात्यातून बनलं आहे, ज्यातली प्रत्येक नोंद गटाने "बरोबर" म्हणून पक्की केली. हा क्रेडिट स्कोर नाही.',
    since: 'पासून', carriedTag: 'जुनं रजिस्टर', fullyRepaid: (n) => `${n} पूर्ण फेडलं`, loanCount: (n) => `${n} वेळा`, of: 'पैकी',
    say: (name, p) => `${name} यांचं पासबुक. ${p.monthsActive} महिने गटात. ${p.meetingsHeld} पैकी ${p.meetingsAttended} बैठकींना हजर. एकूण बचत ${p.totalSavings} रुपये. ${p.outstanding ? `बाकी कर्ज ${p.outstanding} रुपये.` : 'कोणतं कर्ज बाकी नाही.'}`,
  },
  en: {
    title: 'My Passbook', pick: 'Whose passbook?', demo: 'Demo data: not real members', carried: 'Some figures were carried over from the old paper register.',
    months: 'months in the group', meetings: 'meetings attended', savings: 'Total savings', loans: 'Loans taken', repaid: 'Repaid',
    outstanding: 'Loan outstanding', recent: 'Recent entries', none: 'No entries yet', chainOk: 'Ledger intact: nothing was quietly changed',
    chainBad: 'Ledger tampering found: these figures cannot be trusted right now', listen: 'Listen',
    disclaimer: 'This passbook is built only from the group\'s ledger, where the group confirmed every entry by saying "sahi hai". It is not a credit score.',
    since: 'since', carriedTag: 'paper register', fullyRepaid: (n) => `${n} repaid in full`, loanCount: (n) => `${n}×`, of: 'of',
    say: (name, p) => `${name}'s passbook. ${p.monthsActive} months in the group. Attended ${p.meetingsAttended} of ${p.meetingsHeld} meetings. Total savings ${p.totalSavings} rupees. ${p.outstanding ? `Loan outstanding ${p.outstanding} rupees.` : 'No loan outstanding.'}`,
  },
};

const nameOf = (m: Member, lang: Lang) => (lang === 'en' ? m.name : m.nameLocal ?? m.name);

const SHARE: Record<Lang, {
  whatsapp: string; other: string; copy: string; copied: string; inviteHer: (n: string) => string; pdf: string; excel: string; all: string;
  cols: [string, string, string, string];
  text: (name: string, group: string, p: PB, ok: boolean, demo: boolean) => string;
}> = {
  hi: {
    whatsapp: 'WhatsApp पर भेजिए', other: 'और तरीके से', copy: 'कॉपी', copied: 'कॉपी हो गया', inviteHer: (n) => `${n} को उनका अपना लिंक भेजिए`,
    pdf: 'PDF डाउनलोड', excel: 'Excel डाउनलोड', all: 'सारी एंट्री', cols: ['तारीख़', 'किस्म', 'रकम', 'कहाँ से'],
    text: (name, group, p, ok, demo) => [
      `📒 ${name} की पासबुक · ${group}${demo ? ' (डेमो)' : ''}`,
      `समूह में ${p.monthsActive} महीने · ${p.meetingsHeld} में से ${p.meetingsAttended} मीटिंग में हाज़िर`,
      `कुल बचत: ${formatRupees(p.totalSavings)}`,
      `लोन लिए: ${p.loansTaken} बार, ${formatRupees(p.loanAmountTaken)} · वापस किया: ${formatRupees(p.amountRepaid)}`,
      `बाकी लोन: ${formatRupees(p.outstanding)}`,
      ok ? '✓ खाता सुरक्षित: हर एंट्री समूह ने "सही है" बोलकर पक्की की, चुपके से कोई बदलाव नहीं।' : '! खाते में छेड़छाड़ मिली: ये आँकड़े अभी भरोसे लायक नहीं।',
      'बोलता खाता से भेजा गया',
    ].join('\n'),
  },
  mr: {
    whatsapp: 'WhatsApp वर पाठवा', other: 'दुसऱ्या मार्गाने', copy: 'कॉपी', copied: 'कॉपी झाले', inviteHer: (n) => `${n} यांना त्यांची लिंक पाठवा`,
    pdf: 'PDF डाउनलोड', excel: 'Excel डाउनलोड', all: 'सर्व नोंदी', cols: ['तारीख', 'प्रकार', 'रक्कम', 'कुठून'],
    text: (name, group, p, ok, demo) => [
      `📒 ${name} यांचं पासबुक · ${group}${demo ? ' (डेमो)' : ''}`,
      `गटात ${p.monthsActive} महिने · ${p.meetingsHeld} पैकी ${p.meetingsAttended} बैठकींना हजर`,
      `एकूण बचत: ${formatRupees(p.totalSavings)}`,
      `कर्ज घेतलं: ${p.loansTaken} वेळा, ${formatRupees(p.loanAmountTaken)} · परत केलं: ${formatRupees(p.amountRepaid)}`,
      `बाकी कर्ज: ${formatRupees(p.outstanding)}`,
      ok ? '✓ खाते सुरक्षित: प्रत्येक नोंद गटाने "बरोबर" म्हणून पक्की केली, गुपचूप बदल नाही.' : '! खात्यात छेडछाड आढळली: हे आकडे सध्या विश्वासार्ह नाहीत.',
      'बोलता खात्यातून पाठवलं',
    ].join('\n'),
  },
  en: {
    whatsapp: 'Send on WhatsApp', other: 'Share another way', copy: 'Copy', copied: 'Copied', inviteHer: (n) => `Send ${n} her own link`,
    pdf: 'Download PDF', excel: 'Download Excel', all: 'All entries', cols: ['Date', 'Type', 'Amount', 'Source'],
    text: (name, group, p, ok, demo) => [
      `📒 ${name}'s passbook · ${group}${demo ? ' (demo)' : ''}`,
      `${p.monthsActive} months in the group · attended ${p.meetingsAttended} of ${p.meetingsHeld} meetings`,
      `Total savings: ${formatRupees(p.totalSavings)}`,
      `Loans taken: ${p.loansTaken}, ${formatRupees(p.loanAmountTaken)} · repaid: ${formatRupees(p.amountRepaid)}`,
      `Loan outstanding: ${formatRupees(p.outstanding)}`,
      ok ? '✓ Ledger intact: the group confirmed every entry by saying "sahi hai"; nothing was quietly changed.' : '! Ledger tampering found: these figures cannot be trusted right now.',
      'Sent from Bolta Khata',
    ].join('\n'),
  },
};

const fileDate = () => new Date().toISOString().slice(0, 10);
const safe = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/** PDF: the phone's own print screen, where "Save as PDF" is the choice. The title becomes the file name. */
function printPassbook(name: string) {
  const old = document.title;
  document.title = `bolta-khata-passbook-${safe(name)}-${fileDate()}`;
  window.addEventListener('afterprint', () => { document.title = old; }, { once: true });
  window.print();
  setTimeout(() => { document.title = old; }, 3000);
}

/** Excel: a CSV file (opens in Excel and Google Sheets), every entry of hers, made on the phone. */
function downloadExcel(name: string, group: string, entries: PB['recent'], lang: Lang, cols: string[], carried: string) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [[`${name}, ${group}, ${fileDate()}`], cols, ...entries.map((e) => [
    e.ts.slice(0, 10), typeLabel(e.type, lang), e.amount, e.carriedOver ? carried : 'Bolta Khata',
  ])];
  const csv = '\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolta-khata-passbook-${safe(name)}-${fileDate()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Meri Passbook: one screen per member, made only from the ledger. */
export function Passbook({ app, only, onInvite }: { app: App; only?: string; onInvite?: (memberId: string) => void }) {
  const { data, lang, chain } = app;
  const t = T[lang];
  const features = useFeatures();
  const members = data?.group.members ?? [];
  const [picked, setSelected] = useState<string | null>(app.mstate.lastSpeaker ?? members[0]?.id ?? null);
  // A member who joined through her invite sees only her own page.
  const selected = only ?? picked;
  const pb = useMemo(() => (data && selected ? buildPassbook(data.ledger, selected) : null), [data, selected]);
  // Every entry of hers, for the PDF and the Excel file.
  const full = useMemo(() => (data && selected ? buildPassbook(data.ledger, selected, 100000).recent : []), [data, selected]);
  const { receipts, marks } = useReceipts(app.storageKey, app.receiptsVersion, features.voiceReceipt || features.faceCheck);
  const { playing, toggle } = usePlayer();
  const [copied, setCopied] = useState(false);
  if (!data) return null;
  const member = members.find((m) => m.id === selected);
  const dateFmt = (ts: string) => new Date(ts).toLocaleDateString(lang === 'en' ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const stats: Array<[string, string, string?]> = pb ? [
    [String(pb.monthsActive), t.months, pb.firstSeen ? `${dateFmt(pb.firstSeen)} ${t.since}` : undefined],
    [`${pb.meetingsAttended}/${pb.meetingsHeld}`, t.meetings],
    [formatRupees(pb.totalSavings), t.savings],
    [pb.loansTaken ? `${t.loanCount(pb.loansTaken)} · ${formatRupees(pb.loanAmountTaken)}` : '0', t.loans, pb.loansRepaidInFull ? t.fullyRepaid(pb.loansRepaidInFull) : undefined],
    [formatRupees(pb.amountRepaid), t.repaid],
    [formatRupees(pb.outstanding), t.outstanding],
  ] : [];

  return (
    <div className={`mx-auto max-w-5xl gap-5 px-4 pb-16 pt-4 ${only ? 'max-w-3xl' : 'lg:grid lg:grid-cols-[260px_1fr]'}`}>
      {!only && <nav aria-label={t.pick} className="no-print mb-4 lg:mb-0">
        <p className="mb-2 font-display text-lg text-patra">{t.pick}</p>
        <ul className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          {members.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setSelected(m.id)}
                aria-current={selected === m.id ? 'true' : undefined}
                className={`w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-lg ${selected === m.id ? 'bg-patra font-semibold text-bahi' : 'text-patra ring-1 ring-patra/30 hover:bg-bahi-dark/40'}`}
              >
                {nameOf(m, lang)}
              </button>
            </li>
          ))}
        </ul>
      </nav>}

      {member && pb && (
        <article className="overflow-hidden rounded-2xl bg-patra shadow-2xl ring-4 ring-bahi-dark/60">
          <header className="cloth flex flex-wrap items-center gap-3 px-5 py-4 text-patra">
            <div className="min-w-0 flex-1">
              <p className="text-sm uppercase tracking-[0.2em] text-haldi-light">{t.title}</p>
              <h1 className="font-display text-3xl leading-tight">{nameOf(member, lang)}</h1>
              <p className="text-sm text-patra/80">{lang === 'en' ? data.group.name : data.group.nameLocal}{data.group.village ? `, ${data.group.village}` : ''}</p>
            </div>
            {app.isDemo && <span className="rounded-full bg-haldi px-3 py-1 text-sm font-semibold text-bahi-dark">{t.demo}</span>}
            <button
              type="button"
              onClick={() => void speak(t.say(nameOf(member, lang), pb), SPEECH_LANG[lang])}
              className="min-h-[44px] rounded-full bg-patra px-4 font-display text-lg text-bahi shadow-[0_3px_0_#4a0a0c]"
            >
              🔊 {t.listen}
            </button>
          </header>

          {(() => {
            const sh = SHARE[lang];
            const group = lang === 'en' ? data.group.name : data.group.nameLocal ?? data.group.name;
            const text = sh.text(nameOf(member, lang), group, pb, chain.ok, app.isDemo);
            // The leader sends it to the member herself; a member sends it wherever she likes.
            const to = only ? undefined : cleanPhone(member.phone) ?? undefined;
            return (
              <div className="no-print flex flex-wrap gap-2 bg-patra-deep/60 px-5 py-3" data-testid="passbook-share">
                <button type="button" onClick={() => printPassbook(nameOf(member, lang))}
                  className="min-h-[44px] rounded-lg bg-bahi px-4 font-semibold text-patra">⬇ {sh.pdf}</button>
                <button type="button" onClick={() => downloadExcel(nameOf(member, lang), group, full, lang, sh.cols, t.carriedTag)}
                  className="min-h-[44px] rounded-lg px-4 font-semibold text-neel ring-1 ring-neel/40">⬇ {sh.excel}</button>
                <a href={whatsappUrl(text, to)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1f7a46] px-4 font-semibold text-white">💬 {sh.whatsapp}</a>
                {typeof navigator.share === 'function' && (
                  <button type="button" onClick={() => void navigator.share({ title: nameOf(member, lang), text }).catch(() => {})}
                    className="min-h-[44px] rounded-lg px-4 font-semibold text-neel ring-1 ring-neel/40">📤 {sh.other}</button>
                )}
                <button type="button" onClick={() => { void navigator.clipboard?.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                  className="min-h-[44px] rounded-lg px-4 font-semibold text-neel ring-1 ring-neel/40">{copied ? `✓ ${sh.copied}` : `📋 ${sh.copy}`}</button>
                {onInvite && !only && (
                  <button type="button" onClick={() => onInvite(member.id)}
                    className="min-h-[44px] rounded-lg bg-haldi px-4 font-semibold text-bahi-dark">📲 {sh.inviteHer(nameOf(member, lang))}</button>
                )}
              </div>
            );
          })()}

          <p className={`flex items-center gap-2 px-5 py-2.5 font-semibold ${chain.ok ? 'bg-mohar text-patra' : 'bg-bahi text-patra'}`} role="status">
            <span aria-hidden>{chain.ok ? '✓' : '!'}</span>{chain.ok ? t.chainOk : t.chainBad}
          </p>

          <dl className="grid grid-cols-2 gap-px bg-patra-line/60 sm:grid-cols-3">
            {stats.map(([value, label, sub]) => (
              <div key={label} className="bg-patra px-4 py-3">
                <dt className="text-sm text-neel-soft">{label}</dt>
                <dd className="font-display text-2xl text-neel num">{value}</dd>
                {sub && <dd className="text-xs text-neel-faint">{sub}</dd>}
              </div>
            ))}
          </dl>

          <section className="bg-patra px-5 pb-5 pt-3">
            <h2 className="font-display text-xl text-bahi">{t.recent}</h2>
            {pb.recent.length === 0 ? <p className="py-3 text-neel-soft">{t.none}</p> : (
              <ol className="mt-1">
                {pb.recent.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-patra-line/70 py-2 last:border-0">
                    <span className="w-28 text-sm text-neel-soft">{dateFmt(e.ts)}</span>
                    <span className="flex-1 text-lg">
                      {typeLabel(e.type, lang)}
                      {e.carriedOver && <span className="ml-2 rounded bg-patra-deep px-1.5 text-xs text-neel-soft">{t.carriedTag}</span>}
                    </span>
                    <span className={`font-display text-xl num ${e.type === 'loan' ? 'text-bahi' : 'text-neel'}`}>{formatRupees(e.amount)}</span>
                    <span className="basis-full sm:basis-auto">
                      <ReceiptBits
                        lang={lang} receipt={receipts.get(e.id)} mark={marks.get(e.id)} playing={playing} onToggle={toggle}
                        showVoice={features.voiceReceipt} showVerified={features.faceCheck}
                      />
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <section className="print-only mt-4">
              <h2 className="font-display text-xl text-bahi">{SHARE[lang].all} ({full.length})</h2>
              <table className="mt-1 w-full text-left text-sm">
                <thead><tr>{SHARE[lang].cols.map((c) => <th key={c} className="border-b py-1 pr-2">{c}</th>)}</tr></thead>
                <tbody>
                  {full.map((e) => (
                    <tr key={e.id}>
                      <td className="border-b py-1 pr-2">{dateFmt(e.ts)}</td>
                      <td className="border-b py-1 pr-2">{typeLabel(e.type, lang)}</td>
                      <td className="border-b py-1 pr-2">{formatRupees(e.amount)}</td>
                      <td className="border-b py-1 pr-2">{e.carriedOver ? t.carriedTag : 'Bolta Khata'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="pt-3 text-xs">Bolta Khata · {new Date().toLocaleString(lang === 'en' ? 'en-IN' : 'hi-IN')}</p>
            </section>
            {pb.hasCarriedOver && <p className="mt-3 text-sm text-neel-soft">{t.carried}</p>}
            <p className="mt-3 rounded-lg bg-patra-deep/70 p-3 text-sm text-neel">{t.disclaimer}</p>
          </section>
        </article>
      )}
    </div>
  );
}
