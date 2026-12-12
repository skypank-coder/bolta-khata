import { useCallback, useEffect, useRef, useState } from 'react';
import { LangSwitch } from '../components/LangSwitch';
import { Understood } from '../components/Understood';
import type { Intent } from '../lib/intent';
import type { MatchResult } from '../lib/phonetic';
import { appendEntries, verifyChain, type EntryType, type LedgerEntry } from '../lib/ledger';
import { initialState, step, type MeetingState } from '../lib/meeting';
import { render, SPEECH_LANG } from '../lib/phrases';
import { useDeviceLang } from '../lib/prefs';
import { listen, speak, sttSupported, type ListenHandle } from '../lib/speech';
import { buildDemoData, DEMO_GROUP, type Lang, type Member } from '../lib/store';
import { xray, type Rule, type XRay } from '../lib/xray';

/**
 * "Try to break it": anyone can throw a sentence at the real meeting engine and see how it was
 * understood, what it decided and which safety rule decided it. Runs on a demo group held in
 * memory only: nothing here is ever saved, synced or mixed with a real group's khata.
 */

type Scenario = 'fresh' | 'entries' | 'readback' | 'loan';
const ENTRIES = ['meeting shuru karo', 'main Meena hoon', 'haazri poori'];
const SETUP: Record<Scenario, string[]> = {
  fresh: [],
  entries: ENTRIES,
  readback: [...ENTRIES, 'Meena 200 bachat'],
  loan: [...ENTRIES, 'Radha ko 2000 loan'],
};
const TRY: Record<Scenario, string[]> = {
  fresh: ["let's start the meeting", 'बैठक सुरू करा', 'Meena 500 bachat'],
  entries: ['Meena deposited 500', 'Sunita 300 bachat', 'Munni 200 bachat', 'Rekha repaid 500 of her loan', 'Meena 50000 bachat',
    'Radha ko 5 lakh loan', 'group mein kitna paisa hai', 'kya haal hai'],
  readback: ['haan ruko ek minute', 'nahi 600 hai', 'haan lekin Rekha ka bhi', 'no', 'yes save it', 'ho barobar'],
  loan: ['not approved', 'ek minute', 'haan nahi', 'I approve', 'मंज़ूर'],
};

const TYPE: Record<Lang, Record<EntryType, string>> = {
  hi: { savings: 'बचत', repayment: 'किस्त', loan: 'लोन', reversal: 'उलटी एंट्री', attendance: 'हाज़िर', meeting_open: 'मीटिंग शुरू',
    meeting_close: 'मीटिंग बंद', cash_count: 'नकद गिनती', member_join: 'नया सदस्य', opening: 'पुराना हिसाब' },
  mr: { savings: 'बचत', repayment: 'हप्ता', loan: 'कर्ज', reversal: 'उलट नोंद', attendance: 'हजर', meeting_open: 'मीटिंग सुरू',
    meeting_close: 'मीटिंग बंद', cash_count: 'रोख मोजणी', member_join: 'नवीन सदस्य', opening: 'जुना हिशोब' },
  en: { savings: 'savings', repayment: 'repayment', loan: 'loan', reversal: 'reversal', attendance: 'present', meeting_open: 'meeting opened',
    meeting_close: 'meeting closed', cash_count: 'cash count', member_join: 'new member', opening: 'carried over' },
};

const T = {
  hi: {
    title: 'परखिए: इसे तोड़कर देखिए',
    intro: 'कुछ भी बोलिए या लिखिए: अंग्रेज़ी, हिंदी, मराठी, मिली-जुली। असली इंजन दिखाएगा कि उसने क्या समझा, क्या फ़ैसला किया, और किस नियम से। यह नमूना समूह है, कुछ भी सेव नहीं होता।',
    back: '← वापस', scenario: 'अभी की हालत', reset: 'फिर से',
    scen: { fresh: 'मीटिंग शुरू नहीं हुई', entries: 'हिसाब चल रहा है', readback: 'मीना ₹200 पढ़कर सुनाया, हाँ का इंतज़ार', loan: 'राधा ₹2000 लोन, नेता की मंज़ूरी बाकी' },
    placeholder: 'जैसे: not approved', send: 'परखिए', mic: '🎙 बोलिए', stop: '■ रुकिए', tryThese: 'ये आज़माइए',
    heard: 'सुना', words: 'इंजन के शब्द', understood: 'समझा', decided: 'फ़ैसला', reply: 'जवाब', book: 'बही में', nothing: 'कुछ नहीं लिखा गया',
    written: 'लिखा गया', chainNote: 'हर एंट्री पिछली एंट्री के हैश से जुड़ी है',
    tamper: 'बही में छेड़छाड़ करके देखिए', tamperDone: (n: number, s: number) => `एंट्री #${s} की रकम ₹${n} बढ़ाई। जाँच वहीं रुकी: छेड़छाड़ पकड़ी गई।`,
    tamperOk: 'चेन सही है।', history: 'पहले के वाक्य', listen: 'सुनाइए',
    tests: 'ऐसे 98 अनजाने वाक्य हर बदलाव पर ऑटोमैटिक टेस्ट में चलते हैं।',
    noMic: 'इस ब्राउज़र में माइक नहीं चलता, लिखकर परखिए।', member: 'सदस्य', match: 'मेल', exact: 'हूबहू', sound: 'आवाज़ से',
  },
  mr: {
    title: 'तपासा: हे तोडून पाहा',
    intro: 'काहीही बोला किंवा लिहा: इंग्रजी, हिंदी, मराठी, मिसळलेलं. खरं इंजिन दाखवेल की त्याने काय समजलं, काय ठरवलं, आणि कोणत्या नियमाने. हा नमुना गट आहे, काहीही सेव्ह होत नाही.',
    back: '← मागे', scenario: 'आत्ताची स्थिती', reset: 'पुन्हा',
    scen: { fresh: 'मीटिंग सुरू झाली नाही', entries: 'हिशोब चालू आहे', readback: 'मीना ₹200 वाचून दाखवलं, होकाराची वाट', loan: 'राधा ₹2000 कर्ज, अध्यक्षांची मंजुरी बाकी' },
    placeholder: 'उदा: not approved', send: 'तपासा', mic: '🎙 बोला', stop: '■ थांबा', tryThese: 'हे करून पाहा',
    heard: 'ऐकलं', words: 'इंजिनचे शब्द', understood: 'समजलं', decided: 'निर्णय', reply: 'उत्तर', book: 'वहीत', nothing: 'काहीही लिहिलं नाही',
    written: 'लिहिलं', chainNote: 'प्रत्येक नोंद मागच्या नोंदीच्या हॅशशी जोडलेली आहे',
    tamper: 'वहीत फेरफार करून पाहा', tamperDone: (n: number, s: number) => `नोंद #${s} ची रक्कम ₹${n} वाढवली. तपासणी तिथेच थांबली: फेरफार पकडला.`,
    tamperOk: 'साखळी बरोबर आहे.', history: 'आधीची वाक्यं', listen: 'ऐकवा',
    tests: 'अशी 98 अनपेक्षित वाक्यं प्रत्येक बदलावर आपोआप तपासली जातात.',
    noMic: 'या ब्राउझरमध्ये माइक चालत नाही, लिहून तपासा.', member: 'सदस्य', match: 'जुळणी', exact: 'तंतोतंत', sound: 'आवाजावरून',
  },
  en: {
    title: 'Try to break it',
    intro: 'Say or type anything: English, Hindi, Marathi, or a mix. The real engine shows what it understood, what it decided, and which rule decided it. This is a sample group; nothing is saved.',
    back: '← Back', scenario: 'Where the meeting is', reset: 'Reset',
    scen: { fresh: 'Meeting not started', entries: 'Entries open', readback: "Meena's ₹200 read back, waiting for a yes", loan: "Radha's ₹2000 loan, waiting for the leader" },
    placeholder: 'e.g. not approved', send: 'Test it', mic: '🎙 Speak', stop: '■ Stop', tryThese: 'Try these',
    heard: 'Heard', words: 'Engine words', understood: 'Understood', decided: 'Decision', reply: 'Reply', book: 'In the khata', nothing: 'Nothing written',
    written: 'Written', chainNote: 'Each entry is chained to the hash of the one before',
    tamper: 'Try to tamper with the khata', tamperDone: (n: number, s: number) => `Raised entry #${s} by ₹${n}. The check stopped right there: tampering caught.`,
    tamperOk: 'Chain is intact.', history: 'Earlier sentences', listen: 'Play',
    tests: '98 off-script sentences like these run in the automated tests on every change.',
    noMic: 'This browser has no speech input; type instead.', member: 'Member', match: 'match', exact: 'exact', sound: 'by sound',
  },
} as const;

const RULE: Record<Lang, Record<Rule, string>> = {
  hi: {
    cleanYesOnly: 'साफ़ "हाँ" नहीं मिला, इसलिए कुछ नहीं लिखा। पैसा सिर्फ़ साफ़ हाँ पर लिखा जाता है।',
    noMeansNo: '"नहीं / ग़लत / not" मिला: कुछ नहीं लिखा, कोई पैसा नहीं गया।',
    waitNeverYes: '"रुको / एक मिनट" कभी हाँ नहीं माना जाता। सवाल वहीं रुका है।',
    correction: 'सुधार मिला: नई रकम फिर से पढ़कर सुनाई, अभी लिखा नहीं।',
    readBackFirst: 'पहले पढ़कर सुनाया। "सही है" के बिना नहीं लिखा जाएगा।',
    largeTwice: 'बड़ी रकम: दो बार पक्का किया जाएगा।',
    overpay: 'बाकी लोन से ज़्यादा किस्त: चेतावनी दी।',
    askNotGuess: 'दो नाम मिलते-जुलते हैं: अंदाज़ा नहीं लगाया, पूछा।',
    askMissing: 'कुछ अधूरा है: अंदाज़ा नहीं लगाया, पूछा।',
    noCash: 'ग्रुप के पास इतना पैसा नहीं: लोन रोका।',
    leaderMust: 'लोन नेता के "मंज़ूर" बोलने तक रुका है।',
    unknownNothing: 'समझ नहीं आया, इसलिए कुछ नहीं लिखा।',
    chained: 'बही में लिखा और पिछली एंट्री से जोड़ा।',
  },
  mr: {
    cleanYesOnly: 'स्पष्ट "हो" मिळालं नाही, म्हणून काहीही लिहिलं नाही. पैसे फक्त स्पष्ट होकारावरच लिहिले जातात.',
    noMeansNo: '"नाही / चूक / not" मिळालं: काहीही लिहिलं नाही, पैसे गेले नाहीत.',
    waitNeverYes: '"थांबा / एक मिनिट" कधीच होकार मानला जात नाही. प्रश्न तिथेच थांबला आहे.',
    correction: 'दुरुस्ती मिळाली: नवी रक्कम पुन्हा वाचून दाखवली, अजून लिहिलं नाही.',
    readBackFirst: 'आधी वाचून दाखवलं. "बरोबर" शिवाय लिहिलं जाणार नाही.',
    largeTwice: 'मोठी रक्कम: दोनदा खात्री केली जाईल.',
    overpay: 'बाकी कर्जापेक्षा जास्त हप्ता: इशारा दिला.',
    askNotGuess: 'दोन नावं सारखी: अंदाज न करता विचारलं.',
    askMissing: 'काहीतरी अपूर्ण: अंदाज न करता विचारलं.',
    noCash: 'गटाकडे एवढे पैसे नाहीत: कर्ज थांबवलं.',
    leaderMust: 'अध्यक्ष "मंजूर" म्हणेपर्यंत कर्ज थांबलं आहे.',
    unknownNothing: 'समजलं नाही, म्हणून काहीही लिहिलं नाही.',
    chained: 'वहीत लिहिलं आणि मागच्या नोंदीशी जोडलं.',
  },
  en: {
    cleanYesOnly: 'No clean "yes", so nothing was written. Money is written only on a clean yes.',
    noMeansNo: 'Heard "no / galat / not": nothing written, no money moved.',
    waitNeverYes: '"Ruko / one minute" is never a yes. The question stays open.',
    correction: 'A correction: the new amount is read back again, not written yet.',
    readBackFirst: 'Read back first. Nothing is written without "sahi hai".',
    largeTwice: 'Large amount: it will be confirmed twice.',
    overpay: 'More than the loan left: warned.',
    askNotGuess: 'Two names sound alike: asked instead of guessing.',
    askMissing: 'Something is missing: asked instead of guessing.',
    noCash: 'The group does not have that much cash: loan stopped.',
    leaderMust: 'The loan waits until the leader says "manzoor".',
    unknownNothing: 'Not understood, so nothing was written.',
    chained: 'Written in the khata and chained to the entry before.',
  },
};
const SAFE: Rule[] = ['cleanYesOnly', 'noMeansNo', 'waitNeverYes', 'noCash', 'askNotGuess', 'unknownNothing'];

const KIND: Record<Lang, Record<Intent['kind'], string>> = {
  hi: { start: 'मीटिंग शुरू', attendanceDone: 'हाज़िरी पूरी', end: 'मीटिंग बंद', confirm: 'साफ़ हाँ', reject: 'नहीं / सुधार', wait: 'रुकिए',
    approve: 'मंज़ूर', undo: 'पिछली एंट्री हटाओ', help: 'मदद', repeat: 'दोबारा', queryGroup: 'ग्रुप का हिसाब', cashCount: 'नकद गिनती',
    addMember: 'नया सदस्य', querySelf: 'सदस्य का हिसाब', entry: 'पैसे की एंट्री', name: 'सिर्फ़ नाम', amountOnly: 'सिर्फ़ रकम', unknown: 'समझ नहीं आया' },
  mr: { start: 'मीटिंग सुरू', attendanceDone: 'हजेरी पूर्ण', end: 'मीटिंग बंद', confirm: 'स्पष्ट हो', reject: 'नाही / दुरुस्ती', wait: 'थांबा',
    approve: 'मंजूर', undo: 'मागची नोंद काढा', help: 'मदत', repeat: 'पुन्हा', queryGroup: 'गटाचा हिशोब', cashCount: 'रोख मोजणी',
    addMember: 'नवीन सदस्य', querySelf: 'सदस्याचा हिशोब', entry: 'पैशाची नोंद', name: 'फक्त नाव', amountOnly: 'फक्त रक्कम', unknown: 'समजलं नाही' },
  en: { start: 'Start meeting', attendanceDone: 'Attendance done', end: 'End meeting', confirm: 'Clean yes', reject: 'No / correction', wait: 'Wait',
    approve: 'Approve', undo: 'Undo last entry', help: 'Help', repeat: 'Repeat', queryGroup: 'Group balance', cashCount: 'Cash count',
    addMember: 'New member', querySelf: "Member's balance", entry: 'Money entry', name: 'Name only', amountOnly: 'Amount only', unknown: 'Not understood' },
};

const money = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function nameOf(id: string, lang: Lang, members: Member[]) {
  const m = members.find((x) => x.id === id);
  return m ? (lang === 'en' ? m.name : m.nameLocal ?? m.name) : id;
}

function intentDetails(i: Intent, lang: Lang, members: Member[]): string[] {
  const t = T[lang];
  const out: string[] = [];
  const who = (m: MatchResult) => {
    if (m.ambiguous) out.push(`${t.member}: ${nameOf(m.ambiguous[0].memberId, lang, members)} / ${nameOf(m.ambiguous[1].memberId, lang, members)} ?`);
    else if (m.best) out.push(`${t.member}: ${nameOf(m.best.memberId, lang, members)} (${Math.round(m.best.score * 100)}% ${t.match}, ${m.best.exact ? t.exact : t.sound})`);
  };
  const entry = i.kind === 'entry' ? i : i.kind === 'reject' ? i.correction : undefined;
  if (entry) {
    who(entry.member);
    for (const it of entry.items) out.push(`${money(it.amount)} ${TYPE[lang][it.type]}`);
    for (const n of entry.unassigned) out.push(`${money(n)} ?`);
    for (const ty of entry.missingAmount) out.push(`${TYPE[lang][ty]}: ₹?`);
  }
  if (i.kind === 'name' || i.kind === 'querySelf') who(i.member);
  if (i.kind === 'amountOnly' || i.kind === 'cashCount') out.push(money(i.amount));
  if (i.kind === 'addMember') out.push(i.name);
  return out;
}

interface Turn { id: number; x: XRay; added: LedgerEntry[] }

export function Parkho({ go }: { go: (to: string) => void }) {
  const [lang] = useDeviceLang();
  const t = T[lang];
  const members = DEMO_GROUP.members;
  const [scenario, setScenario] = useState<Scenario>('readback');
  const [state, setState] = useState<MeetingState>(initialState);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [tamper, setTamper] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const listening = useRef<ListenHandle | null>(null);
  const [isListening, setIsListening] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async (s: Scenario) => {
    setReady(false);
    let l = (await buildDemoData(lang)).ledger;
    let st: MeetingState = initialState;
    for (const line of SETUP[s]) {
      const r = step(st, { text: line }, { members, ledger: l });
      st = r.state; l = await appendEntries(l, r.drafts);
    }
    setState(st); setLedger(l); setTurns([]); setTamper(null); setReady(true);
  }, [lang, members]);

  useEffect(() => { void load(scenario); }, [load, scenario]);
  useEffect(() => () => listening.current?.abort(), []);

  const test = async (sentence: string) => {
    const s = sentence.trim();
    if (!s || !ready) return;
    const x = xray(state, s, { members, ledger });
    const next = await appendEntries(ledger, x.result.drafts);
    setState(x.result.state);
    setLedger(next);
    setTurns((v) => [{ id: ++seq.current, x, added: next.slice(ledger.length) }, ...v].slice(0, 12));
    setTamper(null);
    setText('');
  };

  const mic = async () => {
    if (isListening) { listening.current?.stop(); return; }
    const h = listen(SPEECH_LANG[lang], setInterim);
    listening.current = h;
    setIsListening(true);
    try {
      const heard = await h.result;
      if (heard.text) await test(heard.text);
    } catch { /* mic refused or aborted: typing still works */ }
    setIsListening(false); setInterim('');
  };

  const tryTamper = async () => {
    // Pick the latest money entry and quietly raise it, the way someone might change a paper register.
    const idx = [...ledger].map((e, i) => [e, i] as const).reverse().find(([e]) => ['savings', 'repayment', 'loan'].includes(e.type))?.[1];
    if (idx === undefined) return;
    const forged = ledger.map((e, i) => (i === idx ? { ...e, amount: e.amount + 1000 } : e));
    const r = await verifyChain(forged);
    setTamper(r.ok ? t.tamperOk : t.tamperDone(1000, ledger[idx].seq));
  };

  const latest = turns[0];

  return (
    <div className="min-h-screen bg-bahi-dark">
      <header className="cloth sticky top-0 z-30 border-b-4 border-haldi/70">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <button type="button" onClick={() => go('/')} className="min-h-[44px] rounded-lg px-3 text-patra ring-1 ring-patra/40">{t.back}</button>
          <h1 className="flex-1 font-display text-xl leading-tight text-patra sm:text-2xl">🔍 {t.title}</h1>
          <LangSwitch />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-5 text-patra">
        <p className="text-lg text-patra/90">{t.intro}</p>

        <section aria-label={t.scenario} className="space-y-2">
          <p className="text-sm font-semibold text-haldi-light">{t.scenario}</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SETUP) as Scenario[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scenario === s}
                onClick={() => (scenario === s ? void load(s) : setScenario(s))}
                className={`min-h-[44px] rounded-lg px-3 text-left text-sm font-semibold ${scenario === s ? 'bg-patra text-bahi' : 'ring-1 ring-patra/40'}`}
              >
                {t.scen[s]}{scenario === s && <span className="ml-2 font-normal text-bahi/70">↺ {t.reset}</span>}
              </button>
            ))}
          </div>
        </section>

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); void test(text); }}
        >
          <input
            value={isListening ? interim : text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            className="min-h-[52px] min-w-0 flex-1 basis-full rounded-lg bg-patra px-3 text-lg sm:basis-auto text-neel placeholder:text-neel-faint"
          />
          <button type="submit" disabled={!ready} className="min-h-[52px] flex-1 rounded-lg sm:flex-none bg-haldi px-5 font-display text-xl text-bahi-dark disabled:opacity-50">{t.send}</button>
          {sttSupported() && (
            <button type="button" onClick={() => void mic()} disabled={!ready} className={`min-h-[52px] rounded-lg px-4 font-semibold ${isListening ? 'bg-mohar text-patra' : 'ring-1 ring-patra/50'}`}>
              {isListening ? t.stop : t.mic}
            </button>
          )}
        </form>
        {!sttSupported() && <p className="text-sm text-patra/70">{t.noMic}</p>}

        <section className="space-y-2">
          <p className="text-sm font-semibold text-haldi-light">{t.tryThese}</p>
          <div className="flex flex-wrap gap-2">
            {TRY[scenario].map((p) => (
              <button key={p} type="button" disabled={!ready} onClick={() => void test(p)} className="min-h-[40px] rounded-full bg-bahi px-3 text-sm ring-1 ring-patra/30 hover:bg-bahi/70">
                “{p}”
              </button>
            ))}
          </div>
        </section>

        {latest && <XRayCard turn={latest} lang={lang} members={members} big />}

        <section className="flex flex-wrap items-center gap-3 rounded-xl bg-bahi/50 p-4">
          <button type="button" onClick={() => void tryTamper()} disabled={!ready} className="min-h-[44px] rounded-lg bg-patra px-4 font-semibold text-bahi">🛠 {t.tamper}</button>
          {tamper && <p role="status" className="font-semibold text-haldi-light">{tamper}</p>}
        </section>

        {turns.length > 1 && (
          <section className="space-y-3">
            <h2 className="font-display text-xl text-haldi-light">{t.history}</h2>
            {turns.slice(1).map((tu) => <XRayCard key={tu.id} turn={tu} lang={lang} members={members} />)}
          </section>
        )}

        <p className="text-sm text-patra/70">✅ {t.tests}</p>
      </main>
    </div>
  );
}

function XRayCard({ turn, lang, members, big = false }: { turn: Turn; lang: Lang; members: Member[]; big?: boolean }) {
  const t = T[lang];
  const { x, added } = turn;
  const shown = render(x.result.reply, lang, members);
  const details = intentDetails(x.intent, lang, members);
  const safe = x.rules.some((r) => SAFE.includes(r)) && !x.money.length;
  return (
    <article className={`space-y-3 rounded-xl bg-patra p-4 text-neel ${big ? 'shadow-[0_6px_0_#4a0a0c]' : 'opacity-90'}`}>
      <Row label={t.heard}>
        <span className={big ? 'font-display text-2xl' : 'text-lg'}>“<Understood text={x.text} members={members} />”</span>
      </Row>
      {big && (
        <Row label={t.words}>
          <span className="flex flex-wrap gap-1">
            {x.tokens.map((w, i) => <code key={i} className="rounded bg-neel/10 px-1.5 py-0.5 text-sm">{w}</code>)}
          </span>
        </Row>
      )}
      <Row label={t.understood}>
        <span className="font-semibold">{KIND[lang][x.intent.kind]}</span>
        {details.length > 0 && <span className="text-neel-soft"> · {details.join(' · ')}</span>}
      </Row>
      <Row label={t.decided}>
        <ul className="space-y-1">
          {x.rules.map((r) => (
            <li key={r} className={`rounded px-2 py-1 ${SAFE.includes(r) ? 'bg-bahi/10 font-semibold text-bahi' : r === 'chained' ? 'bg-mohar/15 font-semibold text-mohar' : 'bg-neel/5'}`}>
              {SAFE.includes(r) ? '🛡 ' : r === 'chained' ? '🔗 ' : '• '}{RULE[lang][r]}
            </li>
          ))}
        </ul>
      </Row>
      <Row label={t.reply}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xl">{shown.show}</span>
          {big && (
            <button type="button" onClick={() => void speak(shown.say, SPEECH_LANG[lang])} className="min-h-[36px] rounded-lg px-2 text-sm ring-1 ring-neel/40">🔊 {t.listen}</button>
          )}
        </span>
      </Row>
      <Row label={t.book}>
        {added.length === 0 ? (
          <span className={safe ? 'font-semibold text-bahi' : 'text-neel-soft'}>{t.nothing}</span>
        ) : (
          <span className="block space-y-1">
            {added.map((e) => (
              <span key={e.id} className="block text-sm">
                <span className="font-semibold">#{e.seq} {e.memberId ? nameOf(e.memberId, lang, members) : ''} {TYPE[lang][e.type]} {e.amount ? money(e.amount) : ''}</span>
                {big && (
                  <span className="block font-mono text-xs text-neel-soft">
                    🔗 {e.hash.slice(0, 12)}… ← {e.prevHash.slice(0, 12)}… ({t.chainNote})
                  </span>
                )}
              </span>
            ))}
          </span>
        )}
      </Row>
    </article>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[130px_1fr] sm:gap-3">
      <span className="text-sm font-semibold uppercase tracking-wide text-bahi/80">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
