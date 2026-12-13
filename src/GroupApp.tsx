import { useEffect, useState } from 'react';
import { BrowserNotice } from './components/BrowserNotice';
import type { Lang } from './lib/store';
import { SPEECH_LANG } from './lib/phrases';
import { voiceAvailable } from './lib/speech';
import { LANG_NAMES, UI } from './lib/ui';
import { Khata } from './screens/Khata';
import { Report } from './screens/Report';
import { Sabha } from './screens/Sabha';
import { Passbook } from './screens/Passbook';
import { useFeatures } from './lib/features';
import { Welcome } from './components/Welcome';
import { HelpSheet } from './components/HelpSheet';
import { Petals } from './components/Petals';
import { VoiceSettings } from './components/VoiceSettings';
import { Labs } from './components/Labs';
import { InviteSheet } from './components/InviteSheet';
import { SandboxPanel } from './components/SandboxPanel';
import { api, type SandboxStatus } from './lib/api';
import { FaceCheck } from './components/FaceCheck';
import { VoiceDebug, VoiceEnrol } from './components/VoiceEnrol';
import { SakhiButton, Tour } from './components/Tour';
import { MEETING_TOUR, markTourSeen, tourSeen } from './lib/tours';
import type { Milestone } from './lib/coach';
import { useBoltaKhata, type KhataOptions, type SyncStatus } from './useBoltaKhata';

type Tab = 'sabha' | 'khata' | 'report' | 'passbook';
const PASSBOOK_TAB: Record<Lang, string> = { hi: 'पासबुक', mr: 'पासबुक', en: 'Passbook' };
/** The top-bar button for the SIMULATED LokOS-style records sandbox (shown only while its switch is on). */
const SANDBOX_BTN: Record<Lang, { label: string; aria: (pending: number) => string }> = {
  hi: { label: 'सरकारी रिकॉर्ड', aria: (p) => `सरकारी रिकॉर्ड सैंडबॉक्स (नकली)${p ? `, ${p} एंट्री भेजनी बाकी` : ''}` },
  mr: { label: 'सरकारी नोंद', aria: (p) => `सरकारी नोंद सँडबॉक्स (नकली)${p ? `, ${p} नोंदी पाठवायच्या बाकी` : ''}` },
  en: { label: 'Govt records', aria: (p) => `Govt records sandbox (simulated)${p ? `, ${p} entries waiting to send` : ''}` },
};

const MEMBER_TEXT: Record<Lang, { banner: (n: string) => string; leave: string; leaveConfirm: string; invite: string; inviteOpen: string }> = {
  hi: { banner: (n) => `आप ${n} के रूप में जुड़ी हैं। आपकी पासबुक सिर्फ़ देखने के लिए है; एंट्री मीटिंग में होती है।`, leave: 'यह समूह छोड़िए', leaveConfirm: 'यह समूह आपके फ़ोन से हट जाएगा। नेता दोबारा बुला सकती हैं। छोड़ें?', invite: 'बुलाइए', inviteOpen: '📲 सदस्यों की सूची खोलिए' },
  mr: { banner: (n) => `तुम्ही ${n} म्हणून सामील आहात. तुमचं पासबुक फक्त पाहण्यासाठी आहे; नोंदी बैठकीत होतात.`, leave: 'हा गट सोडा', leaveConfirm: 'हा गट तुमच्या फोनवरून निघून जाईल. अध्यक्ष पुन्हा बोलावू शकतात. सोडायचा?', invite: 'बोलवा', inviteOpen: '📲 सदस्यांची यादी उघडा' },
  en: { banner: (n) => `You joined as ${n}. Your passbook is view-only; entries are made in the meeting.`, leave: 'Leave this group', leaveConfirm: 'This group will be removed from your phone. The leader can invite you again. Leave?', invite: 'Invite', inviteOpen: '📲 Open the member list' },
};

const SYNC: Record<Lang, Record<SyncStatus, string>> = {
  hi: { local: 'सिर्फ़ इस फ़ोन पर', saved: 'सुरक्षित, ऑनलाइन', syncing: 'भेज रहे हैं…', offline: 'ऑफ़लाइन, फ़ोन पर सुरक्षित', error: 'भेजने में दिक्कत' },
  mr: { local: 'फक्त या फोनवर', saved: 'सुरक्षित, ऑनलाइन', syncing: 'पाठवत आहे…', offline: 'ऑफलाइन, फोनवर सुरक्षित', error: 'पाठवताना अडचण' },
  en: { local: 'On this phone only', saved: 'Saved online', syncing: 'Saving…', offline: 'Offline, safe on this phone', error: 'Could not save online' },
};
const SYNC_DOT: Record<SyncStatus, string> = { local: 'bg-patra/60', saved: 'bg-mohar', syncing: 'bg-haldi animate-pulse', offline: 'bg-patra/50', error: 'bg-haldi' };

const G_TEXT: Record<Lang, { back: string; demoBadge: string; viewer: string; share: string; shareHint: string; copy: string; copied: string; notFound: string; conflict: string }> = {
  hi: { back: 'सभी समूह', demoBadge: 'डेमो', viewer: 'आप यह समूह सिर्फ़ देख सकते हैं। एंट्री समूह के फ़ोन से होती है।', share: 'समूह से जोड़ने का कोड', shareHint: 'NGO कार्यकर्ता या बैंक अधिकारी इस कोड से समूह देख सकते हैं, बदल नहीं सकते।', copy: 'कॉपी', copied: 'कॉपी हो गया', notFound: 'यह समूह नहीं मिला, या आपके खाते में नहीं है।', conflict: 'दूसरे फ़ोन से नई एंट्री आई थीं। ऑनलाइन वाला खाता रखा गया है।' },
  mr: { back: 'सर्व गट', demoBadge: 'डेमो', viewer: 'तुम्ही हा गट फक्त पाहू शकता. नोंदी गटाच्या फोनवरून होतात.', share: 'गटात सामील होण्याचा कोड', shareHint: 'NGO कार्यकर्ते किंवा बँक अधिकारी या कोडने गट पाहू शकतात, बदलू शकत नाहीत.', copy: 'कॉपी', copied: 'कॉपी झाले', notFound: 'हा गट सापडला नाही, किंवा तुमच्या खात्यात नाही.', conflict: 'दुसऱ्या फोनवरून नवीन नोंदी आल्या होत्या. ऑनलाइन खाते ठेवले आहे.' },
  en: { back: 'All groups', demoBadge: 'Demo', viewer: 'You can view this group only. Entries are made on the group\'s own phone.', share: 'Code to follow this group', shareHint: 'An NGO worker or bank officer can follow the group with this code, read-only.', copy: 'Copy', copied: 'Copied', notFound: 'This group was not found, or is not in your account.', conflict: 'Another phone had newer entries. The online ledger was kept.' },
};

export default function GroupApp({ options, onExit, startTour = false }: { options?: KhataOptions; onExit?: () => void; startTour?: boolean }) {
  const app = useBoltaKhata(options);
  const [copied, setCopied] = useState(false);
  const [touring, setTouring] = useState(false);
  const [tab, setTab] = useState<Tab>('sabha');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandbox, setSandbox] = useState<SandboxStatus | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [voiceOk, setVoiceOk] = useState(true);
  const [newGroup, setNewGroup] = useState({ name: '', village: '', cash: '' });
  const { data, lang } = app;
  const t = UI[lang];
  const features = useFeatures();
  // "?invite=1" comes from making an online group out of the demo's invite button.
  const [fromInvite] = useState(() => /[?&]invite=1/.test(window.location.hash));
  const [inviteOpen, setInviteOpen] = useState(fromInvite);
  const [inviteFocus, setInviteFocus] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (/[?&]invite=1/.test(window.location.hash)) history.replaceState(null, '', window.location.hash.split('?')[0]);
  }, []);
  // A member who joined through her invite opens straight on her own passbook (whatever the switches say).
  const asMember = !!app.memberId && app.readOnly;
  const tabs: Tab[] = asMember ? ['passbook', 'khata', 'report']
    : features.passbook ? ['sabha', 'khata', 'report', 'passbook'] : ['sabha', 'khata', 'report'];
  const canInvite = features.memberInvite && !app.readOnly;
  // Only the leader can link and send, so the button is hers alone.
  const showSandbox = features.lokosSandbox && !app.readOnly;
  const sandboxGroup = app.isDemo ? undefined : app.remoteId;
  const sandboxPending = sandbox?.linked ? sandbox.pendingEntries : 0;
  // Keep the badge current while the button is on screen (the open panel reports its own changes too).
  useEffect(() => {
    if (!showSandbox || !sandboxGroup) { setSandbox(null); return; }
    let live = true;
    const load = () => { api.sandboxStatus(sandboxGroup).then((s) => { if (live) setSandbox(s); }).catch(() => {}); };
    load();
    const timer = setInterval(load, 15_000);
    return () => { live = false; clearInterval(timer); };
  }, [showSandbox, sandboxGroup]);
  useEffect(() => { if (!showSandbox) setSandboxOpen(false); }, [showSandbox]);
  useEffect(() => { if (asMember) setTab('passbook'); }, [asMember]);
  // Switching the passbook off while it is open goes back to the meeting.
  useEffect(() => { if (tab === 'passbook' && !features.passbook && !asMember) setTab('sabha'); }, [features.passbook, tab, asMember]);

  useEffect(() => {
    document.documentElement.lang = lang;
    voiceAvailable(SPEECH_LANG[lang]).then(setVoiceOk);
  }, [lang]);

  // Sakhi shows the meeting screen the first time (or straight after a one-click trial).
  useEffect(() => {
    if (!data || app.readOnly) return;
    const welcomeFirst = app.isDemo && !data.settings.welcomed;
    if ((startTour || !tourSeen('meeting')) && !welcomeFirst && !fromInvite) {
      // Drop "?tour=1" so a reload does not start the tour again.
      if (window.location.hash.includes('?')) history.replaceState(null, '', window.location.hash.split('?')[0]);
      const t = setTimeout(() => setTouring(true), 700);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!data, data?.settings.welcomed, startTour]);

  // Leaving the meeting screen stops the microphone.
  useEffect(() => {
    if (tab !== 'sabha') app.stopLoop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  if (app.loadError) {
    const gt = G_TEXT[lang];
    return (
      <div className="cloth grid min-h-screen place-items-center p-6 text-center text-patra">
        <div>
          <p className="font-display text-3xl">{gt.notFound}</p>
          {onExit && <button type="button" onClick={onExit} className="mt-6 min-h-[48px] rounded-lg bg-patra px-5 font-display text-xl text-bahi">← {gt.back}</button>}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="cloth grid min-h-screen place-items-center">
        <p className="font-display text-4xl text-patra">बोलता खाता</p>
      </div>
    );
  }

  const groupName = lang === 'en' ? data.group.name : data.group.nameLocal;
  const me = data.group.members.find((m) => m.id === app.memberId);
  const memberName = me ? (lang === 'en' ? me.name : me.nameLocal ?? me.name) : '';
  const gt = G_TEXT[lang];

  return (
    <div className="min-h-screen">
      <header className="no-print cloth sticky top-0 z-30 border-b-4 border-haldi/70 shadow-[0_6px_20px_rgba(0,0,0,.3)]">
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-2 pt-3 sm:gap-3 sm:px-4">
          {onExit ? (
            <button type="button" onClick={onExit} aria-label={gt.back} title={gt.back} className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-lg text-2xl text-patra ring-1 ring-patra/30 hover:bg-bahi-dark/50">
              ←
            </button>
          ) : (
            <img src="/icon.svg" alt="" className="h-10 w-10 rounded-lg ring-2 ring-patra/30" />
          )}
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 break-words font-display text-lg leading-tight text-patra sm:truncate sm:text-2xl sm:leading-none">
              {groupName}
              {app.isDemo && <span className="ml-2 rounded bg-haldi px-1.5 align-middle font-body text-xs font-semibold text-bahi-dark">{gt.demoBadge}</span>}
            </p>
            <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-patra/80 sm:text-sm">
              <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${SYNC_DOT[app.syncStatus]}`} />
              {app.readOnly ? (
                <span className="flex items-center gap-1 rounded bg-bahi-dark/60 px-1.5 font-semibold text-haldi-light">
                  <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-haldi-light" />LIVE
                </span>
              ) : SYNC[lang][app.syncStatus]}{data.group.village ? `, ${data.group.village}` : ''}
            </p>
          </div>
          {canInvite && (
            <button type="button" onClick={() => { setInviteFocus(undefined); setInviteOpen(true); }} aria-label={MEMBER_TEXT[lang].invite}
              className="flex h-10 min-w-10 sm:h-11 sm:min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 font-display text-lg text-patra ring-1 ring-patra/40 hover:bg-bahi-dark/50 sm:px-3">
              📲<span className="hidden sm:inline">{MEMBER_TEXT[lang].invite}</span>
            </button>
          )}
          {showSandbox && (
            <button type="button" onClick={() => { setSandboxOpen((v) => !v); setSettingsOpen(false); }}
              aria-expanded={sandboxOpen} aria-label={SANDBOX_BTN[lang].aria(sandboxPending)} title={SANDBOX_BTN[lang].aria(sandboxPending)}
              className={`relative flex h-10 min-w-10 sm:h-11 sm:min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 font-display text-lg ring-1 sm:px-3 ${sandboxOpen ? 'bg-patra text-bahi ring-patra' : 'text-patra ring-patra/40 hover:bg-bahi-dark/50'}`}>
              <span aria-hidden>🏛</span><span className="hidden lg:inline">{SANDBOX_BTN[lang].label}</span>
              {sandboxPending > 0 && (
                <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-haldi px-1 font-body text-xs font-bold text-bahi-dark ring-2 ring-bahi">{sandboxPending > 99 ? '99+' : sandboxPending}</span>
              )}
            </button>
          )}
          <button
            type="button"
            data-tour="help"
            onClick={() => setHelpOpen(true)}
            aria-label={t.help}
            className="flex h-10 min-w-10 sm:h-11 sm:min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-patra px-2 font-display text-lg text-bahi shadow-[0_3px_0_#4a0a0c] sm:px-3"
          >
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-bahi text-sm text-patra">?</span>
            <span className="hidden min-[400px]:inline">{t.help}</span>
          </button>
          <button
            type="button"
            onClick={() => { setSettingsOpen((v) => !v); setSandboxOpen(false); }}
            aria-expanded={settingsOpen}
            aria-label={t.settings.title}
            className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-lg text-patra ring-1 ring-patra/30 hover:bg-bahi-dark/50"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-2 pt-2 sm:px-4" aria-label="Screens" data-tour="tabs">
          {tabs.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              aria-current={tab === k ? 'page' : undefined}
              className={`min-w-0 flex-1 truncate rounded-t-lg px-2 py-2 font-display text-base transition sm:flex-none sm:px-5 sm:text-lg ${
                tab === k ? 'bg-patra text-bahi' : 'text-patra/80 hover:text-patra'
              }`}
            >
              {k === 'passbook' ? PASSBOOK_TAB[lang] : t.tabs[k]}
              {k === 'khata' && !app.chain.ok && <span className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full bg-haldi" aria-hidden />}
            </button>
          ))}
        </nav>
        {sandboxOpen && showSandbox && (
          <div className="border-t border-patra/20 bg-bahi-dark/95 text-patra">
            <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-4">
              <div className="min-w-0 flex-1">
                <p className="mb-2 font-display text-lg">🏛 {SANDBOX_BTN[lang].label} · LokOS-style</p>
                <SandboxPanel lang={lang} groupId={sandboxGroup} onStatus={setSandbox} />
              </div>
              <button type="button" onClick={() => setSandboxOpen(false)} aria-label="✕" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xl ring-1 ring-patra/30 hover:bg-bahi/40">✕</button>
            </div>
          </div>
        )}
        {settingsOpen && (
          <div className="max-h-[calc(100vh-7.5rem)] overflow-y-auto overscroll-contain border-t border-patra/20 bg-bahi-dark/95 text-patra">
            <div className="mx-auto max-w-6xl space-y-4 px-4 py-4">
              <fieldset>
                <legend className="mb-2 font-semibold">{t.settings.language}</legend>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => app.updateSettings({ lang: l })}
                      aria-pressed={lang === l}
                      className={`rounded-lg px-4 py-2 text-lg ${lang === l ? 'bg-patra text-bahi' : 'ring-1 ring-patra/30'}`}
                    >
                      {LANG_NAMES[l]}
                    </button>
                  ))}
                </div>
                {!voiceOk && <p className="mt-2 text-sm text-haldi-light">{t.settings.voiceMissing}</p>}
              </fieldset>
              <VoiceSettings lang={lang} />
              {!app.readOnly && (
                <Labs
                  lang={lang}
                  group={app.storageKey}
                  extra={{
                    voiceId: <VoiceEnrol lang={lang} group={app.storageKey} members={data.group.members} />,
                    debug: <VoiceDebug lang={lang} decision={app.voiceDebug} members={data.group.members} />,
                    lokosSandbox: <SandboxPanel lang={lang} groupId={app.remoteId} />,
                    memberInvite: (
                      <button type="button" onClick={() => { setInviteOpen(true); setSettingsOpen(false); }}
                        className="min-h-[40px] rounded-lg bg-haldi px-3 text-sm font-semibold text-bahi-dark">
                        {MEMBER_TEXT[lang].inviteOpen}
                      </button>
                    ),
                  }}
                />
              )}
              {!app.isDemo && app.joinCode && (
                <div className="space-y-1 rounded-lg p-3 ring-1 ring-patra/25">
                  <p className="font-semibold">{gt.share}</p>
                  <p className="flex items-center gap-3">
                    <span className="font-mono text-3xl tracking-[0.3em] text-haldi-light">{app.joinCode}</span>
                    <button
                      type="button"
                      onClick={() => { void navigator.clipboard?.writeText(app.joinCode!).catch(() => {}); setCopied(true); }}
                      className="min-h-[40px] rounded-lg bg-patra px-3 text-sm font-semibold text-bahi"
                    >
                      {copied ? gt.copied : gt.copy}
                    </button>
                  </p>
                  <p className="text-sm text-patra/80">{gt.shareHint}</p>
                </div>
              )}
              {app.isDemo && <form
                className="space-y-2 rounded-lg p-3 ring-1 ring-patra/25"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newGroup.name.trim() || !window.confirm(t.settings.newGroupConfirm)) return;
                  void app.startNewGroup(newGroup.name.trim(), newGroup.village.trim(), Number(newGroup.cash) || 0);
                  setNewGroup({ name: '', village: '', cash: '' });
                  setSettingsOpen(false);
                  setTab('sabha');
                }}
              >
                <p className="font-semibold">{t.settings.newGroup}</p>
                <p className="text-sm text-patra/80">{t.settings.newGroupHint}</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {([['name', t.settings.groupName, 'text'], ['village', t.settings.village, 'text'], ['cash', t.settings.openingCash, 'number']] as const).map(([k, label, type]) => (
                    <label key={k} className="flex flex-col gap-1 text-sm">
                      {label}
                      <input
                        type={type}
                        inputMode={type === 'number' ? 'numeric' : undefined}
                        min={0}
                        required={k === 'name'}
                        value={newGroup[k]}
                        onChange={(e) => setNewGroup((g) => ({ ...g, [k]: e.target.value }))}
                        className="min-h-[44px] rounded-lg bg-patra px-3 text-base text-neel"
                      />
                    </label>
                  ))}
                </div>
                <button type="submit" className="min-h-[44px] rounded-lg bg-haldi px-4 font-semibold text-bahi-dark">{t.settings.create}</button>
              </form>}
              {app.readOnly && app.remoteId && (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(MEMBER_TEXT[lang].leaveConfirm)) return;
                    void api.leave(app.remoteId!).then(() => onExit?.()).catch(() => {});
                  }}
                  className="rounded-lg px-4 py-2 text-sm ring-1 ring-haldi/60"
                >
                  🚪 {MEMBER_TEXT[lang].leave}
                </button>
              )}
              <p className="text-sm text-patra/80">{t.settings.privacy}</p>
              {app.isDemo && (
                <button
                  type="button"
                  onClick={() => { if (window.confirm(t.settings.resetConfirm)) { void app.resetDemo(); setSettingsOpen(false); setTab('sabha'); } }}
                  className="rounded-lg px-4 py-2 text-sm ring-1 ring-haldi/60"
                >
                  {t.settings.reset}
                </button>
              )}
            </div>
          </div>
        )}
      </header>
      {tab === 'sabha' && <BrowserNotice lang={lang} where="meeting" />}

      {(app.readOnly || app.conflict) && (
        <p className="no-print bg-haldi px-4 py-2 text-center font-semibold text-bahi-dark" role="status">
          {app.readOnly ? (asMember ? MEMBER_TEXT[lang].banner(memberName) : gt.viewer) : gt.conflict}
        </p>
      )}

      {app.isDemo && !data.settings.welcomed && (
        <Welcome
          lang={lang}
          onLang={(l) => app.updateSettings({ lang: l })}
          onDemo={() => { app.updateSettings({ welcomed: true }); setTab('sabha'); void app.playDemo(); }}
          onStart={() => { app.updateSettings({ welcomed: true }); setTab('sabha'); setTouring(true); }}
        />
      )}

      <Petals trigger={app.petalKey} />

      {inviteOpen && canInvite && (
        <InviteSheet lang={lang} groupId={app.isDemo ? undefined : app.remoteId} groupName={groupName} members={data.group.members} focus={inviteFocus} onClose={() => setInviteOpen(false)} />
      )}

      {app.verifyReq && <FaceCheck lang={lang} mode="verify" group={app.storageKey} onDone={app.resolveVerify} />}

      {touring && (
        <Tour
          steps={MEETING_TOUR}
          lang={lang}
          onDone={() => { markTourSeen('meeting'); setTouring(false); }}
        />
      )}
      {!touring && tab === 'sabha' && !app.readOnly && (
        <div className="lg:block hidden">
          <SakhiButton onClick={() => { app.stopLoop(); setTouring(true); }} label={lang === 'en' ? 'Ask Sakhi' : lang === 'mr' ? 'सखीला विचारा' : 'सखी से पूछिए'} />
        </div>
      )}

      {helpOpen && (
        <HelpSheet
          lang={lang}
          learned={(data.settings.learned ?? []) as Milestone[]}
          onClose={() => setHelpOpen(false)}
          onTry={(ph) => { setHelpOpen(false); setTab('sabha'); void app.say(ph); }}
          onTour={() => { setHelpOpen(false); setTab('sabha'); setTouring(true); }}
          onDemo={() => {
            setHelpOpen(false);
            if (app.isDemo) { setTab('sabha'); void app.playDemo(); } else window.location.hash = '#/demo';
          }}
        />
      )}

      <main>
        {tab === 'sabha' && <Sabha app={app} onHelp={() => setHelpOpen(true)} />}
        {tab === 'khata' && <Khata app={app} />}
        {tab === 'report' && <Report app={app} />}
        {tab === 'passbook' && (features.passbook || asMember) && <Passbook app={app} only={asMember ? app.memberId : undefined} onInvite={canInvite ? (id) => { setInviteFocus(id); setInviteOpen(true); } : undefined} />}
      </main>
    </div>
  );
}
