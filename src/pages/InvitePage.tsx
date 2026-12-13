import { useEffect, useState } from 'react';
import { LangSwitch } from '../components/LangSwitch';
import { api, ApiError, type InviteInfo, type User } from '../lib/api';
import { SPEECH_LANG } from '../lib/phrases';
import { useDeviceLang } from '../lib/prefs';
import { SITE } from '../lib/site';
import { speak } from '../lib/speech';
import type { Lang } from '../lib/store';

const T: Record<Lang, {
  loading: string; notFound: string; invited: (name: string) => string; from: string; youWillSee: string; see: string[];
  accept: string; acceptAs: (n: string) => string; decline: string; declined: string; notMe: string; listen: string;
  newAcc: string; haveAcc: string; phone: string; name: string; pin: string; pin2: string; join: string;
  states: Record<'accepted' | 'declined' | 'revoked' | 'expired', string>; errors: Record<string, string>; home: string; myGroups: string;
  say: (member: string, group: string) => string;
}> = {
  hi: {
    loading: 'बुलावा खोल रहे हैं…', notFound: 'यह बुलावा नहीं मिला। लिंक या कोड जाँचिए, या नेता से नया बुलावा माँगिए।',
    invited: (n) => `${n} जी, आपको बुलाया गया है`, from: 'समूह', youWillSee: 'जुड़ने के बाद आप अपने फ़ोन पर देख सकेंगी:',
    see: ['अपनी बचत, लोन और हाज़िरी: आपकी अपनी पासबुक', 'समूह का खाता, जिसमें कोई चुपके से बदलाव करे तो पकड़ा जाता है', 'सिर्फ़ देखना: एंट्री मीटिंग में ही होती है', 'कभी भी छोड़ सकती हैं'],
    accept: 'हाँ, जुड़िए', acceptAs: (n) => `${n} के खाते से जुड़िए`, decline: 'नहीं, धन्यवाद', declined: 'ठीक है, आपने मना कर दिया। नेता को पता चल जाएगा।',
    notMe: 'दूसरे नंबर से जुड़िए', listen: 'सुनिए', newAcc: 'नया खाता', haveAcc: 'पहले से खाता है',
    phone: 'मोबाइल नंबर', name: 'आपका नाम', pin: 'PIN चुनिए (4 से 6 अंक)', pin2: 'PIN दोबारा', join: 'जुड़िए',
    states: { accepted: 'यह बुलावा पहले ही इस्तेमाल हो चुका है।', declined: 'इस बुलावे को मना किया जा चुका है। नेता से नया बुलावा माँगिए।', revoked: 'यह बुलावा अब काम नहीं करता: नेता ने नया लिंक भेजा है या रद्द किया है।', expired: 'यह बुलावा 7 दिन बाद ख़त्म हो गया। नेता से नया बुलावा माँगिए।' },
    errors: { leader_cannot_accept: 'आप इस समूह की नेता हैं। यह लिंक सदस्य के अपने फ़ोन पर खोलिए।', member_taken: 'यह सदस्य पहले से दूसरे खाते से जुड़ी हैं। नेता से बात कीजिए।', pin_mismatch: 'दोनों PIN एक जैसे नहीं हैं।' },
    home: 'होम पेज', myGroups: 'मेरे समूह',
    say: (m, g) => `${m} जी, ${g} ने आपको बोलता खाता पर बुलाया है। जुड़ने के बाद आप अपनी बचत, लोन और हाज़िरी अपने फ़ोन पर देख सकेंगी। सिर्फ़ देख सकेंगी, बदल नहीं सकेंगी। जुड़ना है तो, हाँ जुड़िए, दबाइए।`,
  },
  mr: {
    loading: 'निमंत्रण उघडत आहे…', notFound: 'हे निमंत्रण सापडलं नाही. लिंक किंवा कोड तपासा, किंवा अध्यक्षांकडे नवीन निमंत्रण मागा.',
    invited: (n) => `${n} ताई, तुम्हाला बोलावलं आहे`, from: 'गट', youWillSee: 'सामील झाल्यावर तुम्ही तुमच्या फोनवर पाहू शकाल:',
    see: ['तुमची बचत, कर्ज आणि हजेरी: तुमचं स्वतःचं पासबुक', 'गटाचं खातं, ज्यात कोणी गुपचूप बदल केला तर पकडला जातो', 'फक्त पाहणे: नोंदी बैठकीतच होतात', 'कधीही सोडू शकता'],
    accept: 'हो, सामील व्हा', acceptAs: (n) => `${n} या खात्याने सामील व्हा`, decline: 'नको, धन्यवाद', declined: 'ठीक आहे, तुम्ही नकार दिला. अध्यक्षांना कळेल.',
    notMe: 'दुसऱ्या नंबरने सामील व्हा', listen: 'ऐका', newAcc: 'नवीन खाते', haveAcc: 'आधीच खाते आहे',
    phone: 'मोबाइल नंबर', name: 'तुमचं नाव', pin: 'PIN निवडा (4 ते 6 अंक)', pin2: 'PIN पुन्हा', join: 'सामील व्हा',
    states: { accepted: 'हे निमंत्रण आधीच वापरलं गेलं आहे.', declined: 'या निमंत्रणाला नकार दिला गेला आहे. अध्यक्षांकडे नवीन निमंत्रण मागा.', revoked: 'हे निमंत्रण आता चालत नाही: अध्यक्षांनी नवीन लिंक पाठवली किंवा रद्द केलं.', expired: 'हे निमंत्रण 7 दिवसांनी संपलं. अध्यक्षांकडे नवीन निमंत्रण मागा.' },
    errors: { leader_cannot_accept: 'तुम्ही या गटाच्या अध्यक्ष आहात. ही लिंक सदस्याच्या फोनवर उघडा.', member_taken: 'ही सदस्य आधीच दुसऱ्या खात्याने जोडलेली आहे. अध्यक्षांशी बोला.', pin_mismatch: 'दोन्ही PIN सारखे नाहीत.' },
    home: 'मुख्य पान', myGroups: 'माझे गट',
    say: (m, g) => `${m} ताई, ${g} ने तुम्हाला बोलता खात्यावर बोलावलं आहे. सामील झाल्यावर तुम्ही तुमची बचत, कर्ज आणि हजेरी तुमच्या फोनवर पाहू शकाल. फक्त पाहू शकाल, बदलू शकणार नाही. सामील व्हायचं असेल तर, हो सामील व्हा, दाबा.`,
  },
  en: {
    loading: 'Opening the invite…', notFound: 'This invite was not found. Check the link or code, or ask the leader for a new one.',
    invited: (n) => `${n}, you are invited`, from: 'Group', youWillSee: 'Once you join, you can see on your own phone:',
    see: ['Your savings, loans and attendance: your own passbook', 'The group ledger, where any quiet change is caught', 'View only: entries are made in the meeting', 'You can leave at any time'],
    accept: 'Yes, join', acceptAs: (n) => `Join as ${n}`, decline: 'No, thank you', declined: 'Okay, you said no. The leader will see it.',
    notMe: 'Join with another number', listen: 'Listen', newAcc: 'New account', haveAcc: 'I have an account',
    phone: 'Mobile number', name: 'Your name', pin: 'Choose a PIN (4 to 6 digits)', pin2: 'PIN again', join: 'Join',
    states: { accepted: 'This invite has already been used.', declined: 'This invite was declined. Ask the leader for a new one.', revoked: 'This invite no longer works: the leader sent a new link or cancelled it.', expired: 'This invite ended after 7 days. Ask the leader for a new one.' },
    errors: { leader_cannot_accept: 'You are the leader of this group. Open this link on the member\'s own phone.', member_taken: 'This member is already joined from another account. Talk to the leader.', pin_mismatch: 'The two PINs do not match.' },
    home: 'Home', myGroups: 'My groups',
    say: (m, g) => `${m}, ${g} has invited you to Bolta Khata. Once you join, you can see your savings, loans and attendance on your own phone. You can only view, not change anything. To join, press: yes, join.`,
  },
};

/** The page a member's invite link opens. Works before she has an account. */
export function InvitePage({ code, user, onUser, go }: { code: string; user: User | null | undefined; onUser: (u: User | null) => void; go: (to: string) => void }) {
  const [lang] = useDeviceLang();
  const t = T[lang];
  const auth = SITE[lang].auth;
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [missing, setMissing] = useState(false);
  const [mode, setMode] = useState<'new' | 'have'>('new');
  const [form, setForm] = useState({ phone: '', name: '', pin: '', pin2: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    api.inviteInfo(code).then((i) => {
      setInfo(i);
      setForm((f) => ({ ...f, name: f.name || (lang === 'en' ? i.member?.name : i.member?.nameLocal ?? i.member?.name) || '' }));
    }).catch(() => setMissing(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const memberName = info?.member ? (lang === 'en' ? info.member.name : info.member.nameLocal ?? info.member.name) : '';
  const errText = (e: unknown) => {
    const c = e instanceof ApiError ? e.code : 'default';
    if (c.startsWith('invite_')) return t.states[c.slice(7) as keyof typeof t.states] ?? auth.errors.default;
    return t.errors[c] ?? auth.errors[c] ?? auth.errors.default;
  };

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.acceptInvite(code);
      go(`/g/${r.groupId}`);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const signInAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'new' && form.pin !== form.pin2) { setError(t.errors.pin_mismatch); return; }
    setBusy(true);
    try {
      const r = mode === 'new' ? await api.signup(form.phone, form.name, form.pin) : await api.login(form.phone, form.pin);
      onUser(r.user);
      const a = await api.acceptInvite(code);
      go(`/g/${a.groupId}`);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    try { await api.declineInvite(code); setDeclined(true); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };

  const switchAccount = async () => {
    await api.logout().catch(() => {});
    onUser(null);
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k.startsWith('pin') ? e.target.value.replace(/\D/g, '') : e.target.value }));

  return (
    <div className="cloth flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
        <button type="button" onClick={() => go('/')} className="flex flex-1 items-center gap-3 text-left">
          <img src="/icon.svg" alt="" className="h-10 w-10 rounded-lg ring-2 ring-patra/30" />
          <span className="font-display text-2xl text-patra">{SITE[lang].hero.title}</span>
        </button>
        <LangSwitch />
      </header>

      <main className="grid flex-1 place-items-center px-4 pb-12">
        <section className="ledger-paper bound page-turn w-full max-w-lg rounded-xl py-7 pl-14 pr-5 shadow-[0_24px_60px_rgba(0,0,0,.45)] sm:pl-16 sm:pr-6">
          {missing && <p className="font-display text-2xl text-bahi" role="alert">{t.notFound}</p>}
          {!missing && !info && <p className="font-display text-2xl text-neel">{t.loading}</p>}

          {info && (
            <>
              <p className="text-sm uppercase tracking-[0.2em] text-neel-soft">{t.from}</p>
              <p className="font-display text-2xl text-neel">{info.group.name}{info.group.village ? `, ${info.group.village}` : ''}</p>
              <h1 className="mt-3 font-display text-4xl leading-tight text-bahi">{t.invited(memberName)}</h1>

              {declined ? (
                <p className="mt-5 rounded-lg bg-patra-deep/70 p-4 text-lg text-neel" role="status">{t.declined}</p>
              ) : info.status !== 'pending' ? (
                <>
                  <p className="mt-5 rounded-lg bg-haldi/90 p-4 text-lg font-semibold text-bahi-dark" role="alert">{t.states[info.status]}</p>
                  <button type="button" onClick={() => go(user ? '/groups' : '/')} className="mt-4 min-h-[48px] rounded-xl bg-neel px-5 font-display text-xl text-patra">
                    {user ? t.myGroups : t.home}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => void speak(t.say(memberName, info.group.name), SPEECH_LANG[lang])}
                    className="mt-3 min-h-[44px] rounded-full bg-bahi px-4 font-display text-lg text-patra shadow-[0_3px_0_#4a0a0c]">
                    🔊 {t.listen}
                  </button>
                  <p className="mt-4 font-semibold text-neel">{t.youWillSee}</p>
                  <ul className="mt-2 space-y-1.5 text-lg text-neel">
                    {t.see.map((s) => <li key={s} className="flex gap-2"><span aria-hidden className="text-mohar">✓</span>{s}</li>)}
                  </ul>

                  {error && <p role="alert" className="mt-4 rounded-lg bg-bahi p-3 font-semibold text-patra">{error}</p>}

                  {user ? (
                    <div className="mt-6 space-y-3">
                      <button type="button" disabled={busy} onClick={() => void accept()}
                        className="min-h-[56px] w-full rounded-xl bg-mohar px-6 font-display text-2xl text-patra shadow-[0_4px_0_#0b3d24] disabled:opacity-60">
                        {busy ? '…' : `✓ ${user.guest ? t.accept : t.acceptAs(user.name)}`}
                      </button>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => void switchAccount()} className="min-h-[44px] rounded-lg px-4 text-neel ring-1 ring-neel/40">{t.notMe}</button>
                        <button type="button" disabled={busy} onClick={() => void decline()} className="min-h-[44px] rounded-lg px-4 text-bahi ring-1 ring-bahi/50">{t.decline}</button>
                      </div>
                    </div>
                  ) : user === null ? (
                    <form onSubmit={signInAndAccept} className="mt-6 space-y-3" noValidate>
                      <div role="tablist" className="flex gap-2">
                        {(['new', 'have'] as const).map((m) => (
                          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(null); }}
                            className={`min-h-[44px] flex-1 rounded-lg px-3 font-semibold ${mode === m ? 'bg-neel text-patra' : 'text-neel ring-1 ring-neel/40'}`}>
                            {m === 'new' ? t.newAcc : t.haveAcc}
                          </button>
                        ))}
                      </div>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-neel">{t.phone}</span>
                        <span className="flex items-center gap-2">
                          <span className="grid min-h-[52px] place-items-center rounded-lg bg-neel px-3 text-xl font-semibold text-patra">+91</span>
                          <input className="field" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} required placeholder="98765 43210" value={form.phone} onChange={set('phone')} />
                        </span>
                      </label>
                      {mode === 'new' && (
                        <label className="block">
                          <span className="mb-1 block font-semibold text-neel">{t.name}</span>
                          <input className="field" type="text" autoComplete="name" required value={form.name} onChange={set('name')} />
                        </label>
                      )}
                      <label className="block">
                        <span className="mb-1 block font-semibold text-neel">{mode === 'new' ? t.pin : auth.pin}</span>
                        <input className="field tracking-[0.6em]" type="password" inputMode="numeric" autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
                          maxLength={6} required placeholder="••••" value={form.pin} onChange={set('pin')} />
                      </label>
                      {mode === 'new' && (
                        <label className="block">
                          <span className="mb-1 block font-semibold text-neel">{t.pin2}</span>
                          <input className="field tracking-[0.6em]" type="password" inputMode="numeric" autoComplete="new-password"
                            maxLength={6} required placeholder="••••" value={form.pin2} onChange={set('pin2')} />
                        </label>
                      )}
                      <button type="submit" disabled={busy}
                        className="min-h-[56px] w-full rounded-xl bg-mohar px-6 font-display text-2xl text-patra shadow-[0_4px_0_#0b3d24] disabled:opacity-60">
                        {busy ? '…' : `✓ ${t.join}`}
                      </button>
                      <button type="button" disabled={busy} onClick={() => void decline()} className="min-h-[44px] w-full rounded-lg px-4 text-bahi ring-1 ring-bahi/50">{t.decline}</button>
                    </form>
                  ) : null}
                </>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
