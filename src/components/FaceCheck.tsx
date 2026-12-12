import { useEffect, useRef, useState } from 'react';
import { loadFaceApi, look, openCamera } from '../lib/face';
import { blinkTracker, euclidean, MATCH_DISTANCE, MATCH_FRAMES, meanDescriptor } from '../lib/faceMath';
import { useFeatures } from '../lib/features';
import { getFace, getPin, saveFace, savePin, type Verified } from '../lib/media';
import { checkPin, hashPin, validLeaderPin } from '../lib/pin';
import { SPEECH_LANG } from '../lib/phrases';
import { speak } from '../lib/speech';
import type { Lang } from '../lib/store';

export type FaceResult = { ok: true; method: Verified } | { ok: false };

const T: Record<Lang, {
  enrolTitle: string; verifyTitle: string; consent: string; agree: string; start: string; loading: string; noCamera: string;
  look: string; blink: string; oneFace: string; many: string; matched: string; noMatch: string; tryAgain: string; capturing: string;
  pinTitle: string; pinSet: string; pinAgain: string; pinWeak: string; pinMismatch: string; pinWrong: string; usePin: string;
  saveEnrol: string; enrolDone: string; cancel: string; notEnrolled: string; attempt: (n: number) => string; check: string;
}> = {
  hi: {
    enrolTitle: 'नेता का चेहरा जोड़िए', verifyTitle: 'लोन से पहले नेता की पहचान',
    consent: 'नेता की सहमति: आपके चेहरे का एक गणितीय निशान (फ़ोटो नहीं) सिर्फ़ इसी फ़ोन में रखा जाएगा, ताकि लोन आपकी पहचान के बाद ही दिया जाए। कहीं भेजा नहीं जाएगा, और सेटिंग से कभी भी मिटाया जा सकता है।',
    agree: 'मैं, समूह की नेता, सहमत हूँ', start: 'कैमरा खोलिए', loading: 'तैयारी हो रही है… (पहली बार थोड़ा समय लगता है)',
    noCamera: 'कैमरा नहीं खुला। कैमरे की अनुमति दीजिए, या PIN से आगे बढ़िए।', look: 'कैमरे की ओर सीधे देखिए', blink: 'अब एक बार पलक झपकाइए',
    oneFace: 'चेहरा मिल गया', many: 'फ़्रेम में सिर्फ़ एक चेहरा हो', matched: 'पहचान हो गई', noMatch: 'चेहरा मेल नहीं खाया',
    tryAgain: 'फिर से कोशिश', capturing: 'चेहरा सहेज रहे हैं… सीधे देखते रहिए', pinTitle: 'नेता का PIN',
    pinSet: 'बैकअप PIN बनाइए (4 से 6 अंक)', pinAgain: 'वही PIN दोबारा', pinWeak: 'यह PIN आसान है। कोई और चुनिए।',
    pinMismatch: 'दोनों PIN एक जैसे नहीं हैं', pinWrong: 'PIN ग़लत है', usePin: 'PIN से पक्का कीजिए', saveEnrol: 'सहेजिए',
    enrolDone: 'नेता का चेहरा और PIN सहेज लिया। अब लोन से पहले पहचान होगी।', cancel: 'रद्द कीजिए',
    notEnrolled: 'पहले सेटिंग में नेता का चेहरा जोड़िए।', attempt: (n) => `कोशिश ${n} / 2`, check: 'जाँचिए',
  },
  mr: {
    enrolTitle: 'अध्यक्षांचा चेहरा जोडा', verifyTitle: 'कर्जाआधी अध्यक्षांची ओळख',
    consent: 'अध्यक्षांची संमती: तुमच्या चेहऱ्याची एक गणिती खूण (फोटो नाही) फक्त याच फोनवर ठेवली जाईल, म्हणजे कर्ज तुमची ओळख पटल्यावरच दिलं जाईल. कुठेही पाठवली जाणार नाही, आणि सेटिंगमधून कधीही पुसता येईल.',
    agree: 'मी, गटाची अध्यक्षा, सहमत आहे', start: 'कॅमेरा उघडा', loading: 'तयारी होत आहे… (पहिल्यांदा थोडा वेळ लागतो)',
    noCamera: 'कॅमेरा उघडला नाही. कॅमेऱ्याची परवानगी द्या, किंवा PIN ने पुढे जा.', look: 'कॅमेऱ्याकडे सरळ पाहा', blink: 'आता एकदा पापणी मिटा',
    oneFace: 'चेहरा सापडला', many: 'फ्रेममध्ये एकच चेहरा असावा', matched: 'ओळख पटली', noMatch: 'चेहरा जुळला नाही',
    tryAgain: 'पुन्हा प्रयत्न', capturing: 'चेहरा जतन करत आहे… सरळ पाहत राहा', pinTitle: 'अध्यक्षांचा PIN',
    pinSet: 'बॅकअप PIN बनवा (4 ते 6 अंक)', pinAgain: 'तोच PIN पुन्हा', pinWeak: 'हा PIN सोपा आहे. दुसरा निवडा.',
    pinMismatch: 'दोन्ही PIN सारखे नाहीत', pinWrong: 'PIN चुकीचा आहे', usePin: 'PIN ने पक्के करा', saveEnrol: 'जतन करा',
    enrolDone: 'अध्यक्षांचा चेहरा आणि PIN जतन केला. आता कर्जाआधी ओळख होईल.', cancel: 'रद्द करा',
    notEnrolled: 'आधी सेटिंगमध्ये अध्यक्षांचा चेहरा जोडा.', attempt: (n) => `प्रयत्न ${n} / 2`, check: 'तपासा',
  },
  en: {
    enrolTitle: 'Add the leader\'s face', verifyTitle: 'Leader check before the loan',
    consent: 'Leader consent: a mathematical signature of your face (not a photo) is kept on this phone only, so a loan is released only after you are recognised. It is never sent anywhere and can be deleted from settings at any time.',
    agree: 'I, the group leader, agree', start: 'Open camera', loading: 'Getting ready… (the first time takes a little while)',
    noCamera: 'The camera did not open. Allow camera access, or continue with the PIN.', look: 'Look straight at the camera', blink: 'Now blink once',
    oneFace: 'Face found', many: 'Only one face in the frame, please', matched: 'Recognised', noMatch: 'The face did not match',
    tryAgain: 'Try again', capturing: 'Saving your face… keep looking straight', pinTitle: 'Leader PIN',
    pinSet: 'Create a backup PIN (4 to 6 digits)', pinAgain: 'Same PIN again', pinWeak: 'That PIN is too easy. Choose another.',
    pinMismatch: 'The two PINs are different', pinWrong: 'Wrong PIN', usePin: 'Confirm with PIN', saveEnrol: 'Save',
    enrolDone: 'The leader\'s face and PIN are saved. Loans now need the leader\'s check.', cancel: 'Cancel',
    notEnrolled: 'First add the leader\'s face in settings.', attempt: (n) => `Attempt ${n} of 2`, check: 'Check',
  },
};

const ATTEMPT_MS = 12000;
const ENROL_FRAMES = 5;

type Phase = 'consent' | 'loading' | 'camera' | 'pin' | 'setPin' | 'done' | 'error';

/**
 * Enrol: consent, camera (5 frames averaged), then a backup PIN.
 * Verify: the enrolled face must match on several frames AND blink once, within 12 seconds;
 * after 2 failed attempts the leader can use her PIN instead.
 */
export function FaceCheck({ lang, mode, group, onDone }: { lang: Lang; mode: 'enrol' | 'verify'; group: string; onDone: (r: FaceResult) => void }) {
  const t = T[lang];
  const { debug } = useFeatures();
  const [phase, setPhase] = useState<Phase>(mode === 'enrol' ? 'consent' : 'loading');
  const [agreed, setAgreed] = useState(false);
  const [hint, setHint] = useState('');
  const [attempt, setAttempt] = useState(1);
  const [dbg, setDbg] = useState('');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinTries, setPinTries] = useState(0);
  const [hasPin, setHasPin] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runRef = useRef(0);
  const enrolRef = useRef<number[] | null>(null);
  const say = (s: string) => void speak(s, SPEECH_LANG[lang]);

  const stopCamera = () => { runRef.current++; streamRef.current?.getTracks().forEach((tr) => tr.stop()); streamRef.current = null; };
  useEffect(() => stopCamera, []);
  const finish = (r: FaceResult) => { stopCamera(); onDone(r); };

  useEffect(() => { if (mode === 'verify') void getPin(group).then((p) => setHasPin(!!p)); }, [group, mode]);

  /** Start the camera and the detection loop for one attempt. */
  const begin = async () => {
    setPhase('loading');
    setHint(t.loading);
    let faceapi;
    try {
      const enrolled = mode === 'verify' ? await getFace(group) : undefined;
      if (mode === 'verify' && !enrolled) { setHint(t.notEnrolled); setPhase(hasPin ? 'pin' : 'error'); return; }
      [faceapi] = await Promise.all([loadFaceApi(), (async () => {
        streamRef.current ??= await openCamera();
        if (videoRef.current) { videoRef.current.srcObject = streamRef.current; await videoRef.current.play().catch(() => {}); }
      })()]);
      setPhase('camera');
      const run = ++runRef.current;
      const started = Date.now();
      const blink = blinkTracker();
      const captured: Float32Array[] = [];
      let matches = 0;
      let best = 9;
      setHint(t.look);
      say(mode === 'enrol' ? t.look : `${t.look}. ${t.blink}`);
      while (run === runRef.current) {
        const v = videoRef.current;
        if (!v || v.readyState < 2) { await new Promise((r) => setTimeout(r, 120)); continue; }
        const seen = await look(faceapi, v);
        if (run !== runRef.current) return;
        if (seen.count > 1) setHint(t.many);
        else if (seen.count === 1 && seen.descriptor) {
          if (mode === 'enrol') {
            captured.push(seen.descriptor);
            setHint(`${t.capturing} ${captured.length}/${ENROL_FRAMES}`);
            if (captured.length >= ENROL_FRAMES) {
              enrolRef.current = meanDescriptor(captured);
              stopCamera();
              setPhase('setPin');
              return;
            }
          } else {
            const d = euclidean(seen.descriptor, enrolled!.descriptor);
            best = Math.min(best, d);
            if (d < MATCH_DISTANCE) matches++;
            blink.push(seen.ear ?? 0);
            setHint(matches >= MATCH_FRAMES ? (blink.blinked() ? t.matched : t.blink) : t.oneFace);
            if (debug) setDbg(`distance ${d.toFixed(3)} (match < ${MATCH_DISTANCE}) · best ${best.toFixed(3)} · matches ${matches}/${MATCH_FRAMES} · eye ${(seen.ear ?? 0).toFixed(3)} · blink ${blink.blinked() ? 'yes' : 'no'}`);
            if (matches >= MATCH_FRAMES && blink.blinked()) {
              say(t.matched);
              finish({ ok: true, method: 'face' });
              return;
            }
          }
        } else setHint(t.look);
        if (mode === 'verify' && Date.now() - started > ATTEMPT_MS) {
          stopCamera();
          say(t.noMatch);
          setHint(t.noMatch);
          if (attempt >= 2) { setPhase(hasPin ? 'pin' : 'error'); if (hasPin) say(t.usePin); }
          else { setAttempt((a) => a + 1); setPhase('error'); }
          return;
        }
        await new Promise((r) => setTimeout(r, 60));
      }
    } catch {
      stopCamera();
      setHint(t.noCamera);
      setPhase(mode === 'verify' && hasPin ? 'pin' : 'error');
    }
  };

  // Verification starts straight away (the leader just said "manzoor").
  useEffect(() => { if (mode === 'verify') void begin(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const submitPin = async () => {
    const rec = await getPin(group);
    if (rec && await checkPin(pin1, rec)) { finish({ ok: true, method: 'pin' }); return; }
    const n = pinTries + 1;
    setPinTries(n);
    setPin1('');
    setPinMsg(t.pinWrong);
    if (n >= 3) finish({ ok: false });
  };

  const saveEnrolment = async () => {
    if (!validLeaderPin(pin1)) { setPinMsg(t.pinWeak); return; }
    if (pin1 !== pin2) { setPinMsg(t.pinMismatch); return; }
    if (!enrolRef.current) return;
    await saveFace({ group, descriptor: enrolRef.current, ts: new Date().toISOString() });
    await savePin({ group, ...(await hashPin(pin1)) });
    setPhase('done');
    say(t.enrolDone);
    setTimeout(() => finish({ ok: true, method: 'face' }), 1800);
  };

  const pinInput = (value: string, set: (v: string) => void, label: string) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={value}
        onChange={(e) => { set(e.target.value.replace(/\D/g, '')); setPinMsg(''); }}
        className="field min-h-[52px] rounded-lg px-3 text-center font-mono text-2xl tracking-[0.5em]"
      />
    </label>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label={mode === 'enrol' ? t.enrolTitle : t.verifyTitle} className="fixed inset-0 z-[70] grid place-items-center bg-[rgba(30,6,6,0.82)] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-patra text-neel shadow-2xl">
        <header className="cloth px-5 py-3 text-patra">
          <h2 className="font-display text-2xl">{mode === 'enrol' ? t.enrolTitle : t.verifyTitle}</h2>
          {mode === 'verify' && phase !== 'pin' && <p className="text-sm text-patra/80">{t.attempt(attempt)}</p>}
        </header>
        <div className="space-y-4 p-5">
          {phase === 'consent' && (
            <>
              <p className="text-lg">{t.consent}</p>
              <label className="flex items-center gap-3 text-lg font-semibold">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="h-6 w-6" />
                {t.agree}
              </label>
              <button type="button" disabled={!agreed} onClick={() => void begin()} className="min-h-[52px] w-full rounded-lg bg-bahi font-display text-xl text-patra disabled:opacity-40">
                📷 {t.start}
              </button>
            </>
          )}
          <div className={phase === 'camera' || phase === 'loading' ? 'block' : 'hidden'}>
            <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-xl bg-neel">
              <video ref={videoRef} playsInline muted className="h-full w-full scale-x-[-1] object-cover" />
              <div aria-hidden className="pointer-events-none absolute inset-[12%] rounded-[45%] border-4 border-dashed border-haldi/80" />
            </div>
          </div>
          {hint && phase !== 'consent' && <p className="text-center font-display text-xl text-bahi" role="status" aria-live="polite">{hint}</p>}
          {debug && dbg && <p className="rounded bg-neel/10 p-2 font-mono text-xs">{dbg}</p>}
          {phase === 'error' && mode === 'verify' && attempt <= 2 && (
            <button type="button" onClick={() => void begin()} className="min-h-[52px] w-full rounded-lg bg-bahi font-display text-xl text-patra">
              🔄 {t.tryAgain}
            </button>
          )}
          {phase === 'error' && mode === 'enrol' && (
            <button type="button" onClick={() => void begin()} className="min-h-[52px] w-full rounded-lg bg-bahi font-display text-xl text-patra">🔄 {t.tryAgain}</button>
          )}
          {phase === 'pin' && (
            <form onSubmit={(e) => { e.preventDefault(); void submitPin(); }} className="space-y-3">
              <p className="font-semibold">{t.usePin}</p>
              {pinInput(pin1, setPin1, t.pinTitle)}
              {pinMsg && <p className="text-bahi" role="alert">{pinMsg}</p>}
              <button type="submit" disabled={pin1.length < 4} className="min-h-[52px] w-full rounded-lg bg-bahi font-display text-xl text-patra disabled:opacity-40">{t.check}</button>
            </form>
          )}
          {phase === 'setPin' && (
            <form onSubmit={(e) => { e.preventDefault(); void saveEnrolment(); }} className="space-y-3">
              <p className="text-mohar font-semibold">✓ {t.oneFace}</p>
              {pinInput(pin1, setPin1, t.pinSet)}
              {pinInput(pin2, setPin2, t.pinAgain)}
              {pinMsg && <p className="text-bahi" role="alert">{pinMsg}</p>}
              <button type="submit" disabled={pin1.length < 4 || pin2.length < 4} className="min-h-[52px] w-full rounded-lg bg-mohar font-display text-xl text-patra disabled:opacity-40">{t.saveEnrol}</button>
            </form>
          )}
          {phase === 'done' && <p className="text-center text-lg font-semibold text-mohar">✓ {t.enrolDone}</p>}
          {phase !== 'done' && (
            <button type="button" onClick={() => finish({ ok: false })} className="min-h-[44px] w-full rounded-lg text-lg ring-1 ring-neel/30">{t.cancel}</button>
          )}
        </div>
      </div>
    </div>
  );
}
