import { useEffect, useRef, useState } from 'react';
import { deleteVoice, saveVoice, voicesOf, type VoiceEnrolment } from '../lib/media';
import { startClip, type Clip } from '../lib/recorder';
import { DEFAULT_TUNE, getTune, setTune, type VoiceDecision } from '../lib/speakerMath';
import type { Lang, Member } from '../lib/store';

const SECONDS = 30;

const T: Record<Lang, {
  pick: string; consent: string; record: string; recording: (s: number) => string; read: string; passage: string;
  model: (p: number) => string; saved: string; failed: string; tooShort: string; enrolled: string; none: string; del: string;
  hint: string; stop: string; again: string;
}> = {
  hi: {
    pick: 'किस सदस्य की आवाज़ जोड़ें?', consent: 'इस सदस्य ने अपनी आवाज़ इस फ़ोन में रखने की सहमति दी है',
    record: '30 सेकंड रिकॉर्ड कीजिए', recording: (s) => `रिकॉर्ड हो रहा है… ${s} सेकंड बाकी`, read: 'यह ज़ोर से, आराम से पढ़िए:',
    passage: 'नमस्ते, मैं इस समूह की सदस्य हूँ। हर हफ़्ते हम मीटिंग करते हैं। मैं बचत जमा करती हूँ और किस्त भी देती हूँ। हमारे समूह में सब एक दूसरे की मदद करते हैं। आज मैं दो सौ रुपये बचत और पाँच सौ रुपये किस्त दूँगी। मेरा कितना जमा है, यह मैं कभी भी पूछ सकती हूँ।',
    model: (p) => `आवाज़ का मॉडल तैयार हो रहा है… ${p}% (पहली बार लगभग 100 MB, फिर फ़ोन में रहता है)`,
    saved: 'आवाज़ जुड़ गई', failed: 'आवाज़ नहीं जुड़ी। माइक की अनुमति और इंटरनेट देखिए, फिर से कोशिश कीजिए।',
    tooShort: 'आवाज़ बहुत कम आई। पूरे 30 सेकंड बोलिए।', enrolled: 'जुड़ी हुई आवाज़ें', none: 'अभी कोई आवाज़ नहीं जुड़ी', del: 'हटाइए',
    hint: 'कम से कम 3 सदस्य जोड़िए। आवाज़ से नाम सिर्फ़ अंदाज़ा है: ऐप हमेशा नाम पढ़कर "सही है" का इंतज़ार करता है।', stop: 'रोकिए', again: 'दोबारा',
  },
  mr: {
    pick: 'कोणत्या सदस्याचा आवाज जोडायचा?', consent: 'या सदस्याने आपला आवाज या फोनवर ठेवायला संमती दिली आहे',
    record: '30 सेकंद रेकॉर्ड करा', recording: (s) => `रेकॉर्ड होत आहे… ${s} सेकंद बाकी`, read: 'हे मोठ्याने, सावकाश वाचा:',
    passage: 'नमस्कार, मी या गटाची सदस्य आहे. दर आठवड्याला आमची बैठक होते. मी बचत जमा करते आणि हप्ताही देते. आमच्या गटात सगळे एकमेकांना मदत करतात. आज मी दोनशे रुपये बचत आणि पाचशे रुपये हप्ता देणार आहे. माझे किती जमा आहेत, हे मी कधीही विचारू शकते.',
    model: (p) => `आवाजाचं मॉडेल तयार होत आहे… ${p}% (पहिल्यांदा सुमारे 100 MB, मग फोनवर राहतं)`,
    saved: 'आवाज जोडला', failed: 'आवाज जोडला नाही. माइकची परवानगी आणि इंटरनेट तपासा, पुन्हा प्रयत्न करा.',
    tooShort: 'आवाज खूप कमी आला. पूर्ण 30 सेकंद बोला.', enrolled: 'जोडलेले आवाज', none: 'अजून कोणताही आवाज जोडलेला नाही', del: 'काढा',
    hint: 'किमान 3 सदस्य जोडा. आवाजावरून नाव हा फक्त अंदाज आहे: अॅप नेहमी नाव वाचून "बरोबर" ची वाट पाहतं.', stop: 'थांबवा', again: 'पुन्हा',
  },
  en: {
    pick: 'Whose voice to add?', consent: 'This member agreed to keep her voice on this phone',
    record: 'Record 30 seconds', recording: (s) => `Recording… ${s} seconds left`, read: 'Read this aloud, calmly:',
    passage: 'Namaste, I am a member of this group. We meet every week. I deposit my savings and pay my instalment. Everyone in our group helps each other. Today I will give two hundred rupees savings and five hundred rupees instalment. I can ask how much I have saved at any time.',
    model: (p) => `Preparing the voice model… ${p}% (about 100 MB the first time, then kept on the phone)`,
    saved: 'Voice added', failed: 'The voice was not added. Check microphone permission and internet, then try again.',
    tooShort: 'Too little speech was heard. Speak for the full 30 seconds.', enrolled: 'Enrolled voices', none: 'No voices enrolled yet', del: 'Remove',
    hint: 'Enrol at least 3 members. A name from the voice is only a guess: the app always reads it back and waits for "sahi hai".', stop: 'Stop', again: 'Again',
  },
};

/** Enrol members' voices: consent, 30 seconds of reading, one voice profile kept on this phone. */
export function VoiceEnrol({ lang, group, members, onChange }: { lang: Lang; group: string; members: Member[]; onChange?: () => void }) {
  const t = T[lang];
  const [list, setList] = useState<VoiceEnrolment[]>([]);
  const [memberId, setMemberId] = useState(members[0]?.id ?? '');
  const [consent, setConsent] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const clipRef = useRef<Clip | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const refresh = () => { void voicesOf(group).then(setList); onChange?.(); };
  useEffect(() => { void voicesOf(group).then(setList); }, [group]);
  useEffect(() => () => { clipRef.current?.cancel(); if (timerRef.current) clearInterval(timerRef.current); }, []);
  const nameOf = (id: string) => { const m = members.find((x) => x.id === id); return m ? (lang === 'en' ? m.name : m.nameLocal ?? m.name) : id; };

  const finish = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setLeft(null);
    const clip = clipRef.current;
    clipRef.current = null;
    const blob = clip ? await clip.stop() : null;
    if (!blob) { setMsg(t.failed); return; }
    setBusy(true);
    try {
      const { enrolClip } = await import('../lib/speaker');
      const { embedding, seconds } = await enrolClip(blob, (p) => setMsg(t.model(p)));
      if (seconds < 12) { setMsg(t.tooShort); return; }
      await saveVoice({ id: `${group}:${memberId}`, group, memberId, embedding, seconds: Math.round(seconds), ts: new Date().toISOString() });
      setMsg(`✓ ${t.saved}: ${nameOf(memberId)}`);
      setConsent(false);
      refresh();
    } catch (e) {
      setMsg((e as Error).message === 'too-short' ? t.tooShort : t.failed);
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    setMsg('');
    const clip = await startClip((SECONDS + 2) * 1000);
    if (!clip) { setMsg(t.failed); return; }
    clipRef.current = clip;
    setLeft(SECONDS);
    const until = Date.now() + SECONDS * 1000;
    timerRef.current = setInterval(() => {
      const s = Math.ceil((until - Date.now()) / 1000);
      if (s <= 0) void finish(); else setLeft(s);
    }, 250);
  };

  return (
    <div className="space-y-3 rounded-lg bg-bahi-dark/40 p-3 text-sm">
      <p className="text-patra/85">{t.hint}</p>
      <label className="flex flex-col gap-1">
        {t.pick}
        <select value={memberId} onChange={(e) => setMemberId(e.target.value)} disabled={left !== null || busy} className="min-h-[44px] rounded-lg bg-patra px-3 text-base text-neel">
          {members.map((m) => <option key={m.id} value={m.id}>{nameOf(m.id)}{list.some((v) => v.memberId === m.id) ? ' ✓' : ''}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={left !== null || busy} className="h-5 w-5" />
        {t.consent}
      </label>
      {left !== null ? (
        <div className="space-y-2 rounded-lg bg-patra p-3 text-neel">
          <p className="font-semibold text-bahi" role="status">🔴 {t.recording(left)}</p>
          <p className="text-xs text-neel-soft">{t.read}</p>
          <p className="text-base leading-relaxed">{t.passage}</p>
          <button type="button" onClick={() => void finish()} className="min-h-[40px] rounded-lg px-3 ring-1 ring-neel/30">■ {t.stop}</button>
        </div>
      ) : (
        <button type="button" disabled={!consent || busy || !memberId} onClick={() => void start()} className="min-h-[44px] rounded-lg bg-haldi px-4 font-semibold text-bahi-dark disabled:opacity-40">
          🎙 {list.some((v) => v.memberId === memberId) ? `${t.again}: ` : ''}{t.record}
        </button>
      )}
      {msg && <p className="text-haldi-light" role="status">{msg}</p>}
      <div>
        <p className="font-semibold">{t.enrolled}</p>
        {list.length === 0 ? <p className="text-patra/70">{t.none}</p> : (
          <ul className="mt-1 space-y-1">
            {list.map((v) => (
              <li key={v.id} className="flex items-center gap-2">
                <span className="flex-1">{nameOf(v.memberId)} <span className="text-patra/60">({v.seconds}s)</span></span>
                <button type="button" onClick={() => void deleteVoice(v.id).then(refresh)} className="min-h-[34px] rounded px-2 ring-1 ring-haldi/60">🗑 {t.del}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Debug: the last voice match, every member's score, and the two thresholds to tune. */
export function VoiceDebug({ lang, decision, members }: { lang: Lang; decision: (VoiceDecision & { heard: string; ms: number; error?: string }) | null; members: Member[] }) {
  const [tune, setT] = useState(getTune);
  const nameOf = (id: string) => { const m = members.find((x) => x.id === id); return m ? (lang === 'en' ? m.name : m.nameLocal ?? m.name) : id; };
  const update = (k: keyof typeof tune, v: number) => { const next = { ...tune, [k]: v }; setT(next); setTune(next); };
  return (
    <div className="space-y-2 rounded-lg bg-neel/60 p-3 font-mono text-xs text-patra">
      <p className="font-sans text-sm font-semibold">Voice match debug</p>
      <div className="flex flex-wrap gap-3">
        {(['minScore', 'minMargin'] as const).map((k) => (
          <label key={k} className="flex items-center gap-1">
            {k}
            <input type="number" step={0.01} min={k === 'minScore' ? 0.5 : 0.01} max={k === 'minScore' ? 0.99 : 0.6} value={tune[k]}
              onChange={(e) => update(k, Number(e.target.value))} className="w-20 rounded bg-patra px-1 text-neel" />
          </label>
        ))}
        <button type="button" onClick={() => { setT(DEFAULT_TUNE); setTune(DEFAULT_TUNE); }} className="rounded px-2 ring-1 ring-patra/40">reset</button>
      </div>
      {!decision ? <p>No nameless entry heard yet.</p> : (
        <>
          <p>heard: “{decision.heard}” · {decision.ms} ms · decision: <b>{decision.memberId ? nameOf(decision.memberId) : 'ask name'}</b> ({decision.reason}{decision.error ? `: ${decision.error}` : ''})</p>
          <p>top {decision.top.toFixed(3)} · margin {decision.margin.toFixed(3)}</p>
          <ul>{decision.scores.map((s) => <li key={s.memberId}>{nameOf(s.memberId).padEnd(14, ' ')} {s.score.toFixed(3)}</li>)}</ul>
        </>
      )}
    </div>
  );
}
