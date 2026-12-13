import { useEffect, useState, type ReactNode } from 'react';
import { setFeature, setReceiptConsent, useFeatures, useReceiptConsent, type Features } from '../lib/features';
import { deleteMedia, mediaCounts, type MediaKind } from '../lib/media';
import { FaceCheck } from './FaceCheck';
import type { Lang } from '../lib/store';

type Item = { key: keyof Features; title: string; body: string; consent?: string; media?: MediaKind };

const T: Record<Lang, {
  title: string; intro: string; on: string; off: string; del: string; deleted: string; none: string;
  count: (n: number) => string; faceSaved: string; enrol: string; reEnrol: string; needEnrol: string; receiptWait: string; receiptAsk: string; items: Item[];
}> = {
  hi: {
    title: 'नई सुविधाएँ',
    intro: 'पासबुक, बुलावा और सरकारी रिकॉर्ड सैंडबॉक्स चालू हैं। आवाज़ की रसीद, चेहरा और आवाज़ पहचान अपने आप बंद हैं; ज़रूरत हो तो यहीं से चालू कीजिए। आवाज़ और चेहरा तभी इस्तेमाल होते हैं जब वह व्यक्ति या समूह हाँ कहे। वे सिर्फ़ इसी फ़ोन में रहते हैं, कहीं भेजे नहीं जाते, और यहीं से मिटाए जा सकते हैं।',
    on: 'चालू', off: 'बंद', del: 'मिटाइए', deleted: 'मिटा दिया', none: 'कुछ सहेजा नहीं है',
    count: (n) => `${n} सहेजी हुई`, faceSaved: 'नेता का चेहरा सहेजा है', enrol: 'नेता का चेहरा जोड़िए', reEnrol: 'चेहरा दोबारा जोड़िए', needEnrol: 'लोन की जाँच तभी होगी जब नेता का चेहरा जुड़ा हो।', receiptWait: 'समूह के हाँ कहने तक कुछ रिकॉर्ड नहीं होता।', receiptAsk: 'समूह से पूछिए',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'आवाज़ की रसीद', body: '"सही है" और "मंज़ूर" की आवाज़ एंट्री के साथ रखी जाती है। खाता पेज पर सुनी जा सकती है।', consent: 'समूह की सहमति: "सही है" और "मंज़ूर" बोलते समय कुछ सेकंड की आवाज़ इसी फ़ोन में रिकॉर्ड होगी। कहीं भेजी नहीं जाएगी। सब सदस्य राज़ी हैं?' },
      { key: 'passbook', title: 'मेरी पासबुक', body: 'हर सदस्य का अपना पन्ना: बचत, लोन, हाज़िरी और हाल की एंट्री, सिर्फ़ खाते से बना। यह क्रेडिट स्कोर नहीं है।' },
      { key: 'faceCheck', media: 'face', title: 'लोन से पहले चेहरे की जाँच', body: 'नेता के "मंज़ूर" के बाद कैमरा खुलता है। चेहरा मिलने और एक बार पलक झपकाने पर ही लोन लिखा जाता है। 2 बार न मिले तो नेता का PIN।', consent: 'नेता की सहमति ज़रूरी है: नेता के चेहरे का गणितीय निशान (फ़ोटो नहीं) सिर्फ़ इसी फ़ोन में रहेगा। चालू करें?' },
      { key: 'voiceId', media: 'voices', title: 'आवाज़ से पहचान', body: 'नाम न बोला जाए तो आवाज़ से अंदाज़ा: "आवाज़ से लगा: मीना देवी"। ऐप हमेशा नाम पढ़कर "सही है" का इंतज़ार करता है; सिर्फ़ आवाज़ से कभी कुछ नहीं लिखता। साफ़ मिलान न हो तो पूछता है: आपका नाम?', consent: 'सदस्यों की सहमति: जिनकी आवाज़ जोड़ी जाएगी, उनकी आवाज़ का गणितीय निशान सिर्फ़ इसी फ़ोन में रहेगा। मीटिंग में हर वाक्य फ़ोन पर ही जाँचा जाएगा। आवाज़ का मॉडल (लगभग 100 MB) पहली बार इंटरनेट से आएगा। चालू करें?' },
      { key: 'debug', title: 'जाँच के लिए: मिलान के अंक', body: 'आवाज़ मिलान के अंक और सीमाएँ दिखाता है, ताकि असली फ़ोन पर ठीक की जा सकें।' },
      { key: 'memberInvite', title: 'सदस्यों को बुलाइए', body: 'नेता हर सदस्य को WhatsApp लिंक या QR से बुलाती है। सदस्य "हाँ" कहकर जुड़ती है और अपने फ़ोन पर अपनी पासबुक देखती है। सिर्फ़ देखना; खाता वैसा ही रहता है।' },
      { key: 'lokosSandbox', title: 'सरकारी रिकॉर्ड सैंडबॉक्स (LokOS जैसा, नकली)', body: 'एक क्लिक में समूह को एक नकली सरकारी रिकॉर्ड सिस्टम से जोड़िए। फिर हर "सही है" वाली एंट्री अपने आप वहाँ जाती है, हर एंट्री सिर्फ़ एक बार। कोड काल्पनिक हैं। यह असली LokOS या किसी सरकारी सिस्टम से नहीं जुड़ा है।' },
    ],
  },
  mr: {
    title: 'नवीन सुविधा',
    intro: 'पासबुक, आमंत्रण आणि सरकारी नोंद सँडबॉक्स चालू आहेत. आवाजाची पावती, चेहरा आणि आवाज ओळख आपोआप बंद आहेत; गरज असल्यास इथूनच चालू करा. आवाज आणि चेहरा तेव्हाच वापरले जातात जेव्हा ती व्यक्ती किंवा गट हो म्हणतो. ते फक्त याच फोनवर राहतात, कुठेही पाठवले जात नाहीत, आणि इथूनच पुसता येतात.',
    on: 'चालू', off: 'बंद', del: 'पुसा', deleted: 'पुसलं', none: 'काही जतन केलेलं नाही',
    count: (n) => `${n} जतन`, faceSaved: 'अध्यक्षांचा चेहरा जतन आहे', enrol: 'अध्यक्षांचा चेहरा जोडा', reEnrol: 'चेहरा पुन्हा जोडा', needEnrol: 'अध्यक्षांचा चेहरा जोडल्यावरच कर्जाची तपासणी होईल.', receiptWait: 'गट हो म्हणेपर्यंत काहीही रेकॉर्ड होत नाही.', receiptAsk: 'गटाला विचारा',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'आवाजाची पावती', body: '"बरोबर" आणि "मंजूर" चा आवाज नोंदीसोबत ठेवला जातो. खाते पानावर ऐकता येतो.', consent: 'गटाची संमती: "बरोबर" आणि "मंजूर" म्हणताना काही सेकंदांचा आवाज याच फोनवर रेकॉर्ड होईल. कुठेही पाठवला जाणार नाही. सर्व सदस्य तयार आहेत का?' },
      { key: 'passbook', title: 'माझं पासबुक', body: 'प्रत्येक सदस्याचं स्वतःचं पान: बचत, कर्ज, हजेरी आणि अलीकडच्या नोंदी, फक्त खात्यातून बनलेलं. हा क्रेडिट स्कोर नाही.' },
      { key: 'faceCheck', media: 'face', title: 'कर्जाआधी चेहऱ्याची तपासणी', body: 'अध्यक्षांच्या "मंजूर" नंतर कॅमेरा उघडतो. चेहरा जुळल्यावर आणि एकदा पापणी मिटल्यावरच कर्ज लिहिलं जातं. 2 वेळा न जुळल्यास अध्यक्षांचा PIN.', consent: 'अध्यक्षांची संमती आवश्यक: अध्यक्षांच्या चेहऱ्याची गणिती खूण (फोटो नाही) फक्त याच फोनवर राहील. चालू करायचं?' },
      { key: 'voiceId', media: 'voices', title: 'आवाजावरून ओळख', body: 'नाव न सांगितल्यास आवाजावरून अंदाज: "आवाजावरून वाटलं: मीना देवी". अॅप नेहमी नाव वाचून "बरोबर" ची वाट पाहतं; फक्त आवाजावरून कधीच काही लिहित नाही. स्पष्ट जुळलं नाही तर विचारतं: तुमचं नाव?', consent: 'सदस्यांची संमती: ज्यांचा आवाज जोडला जाईल, त्यांच्या आवाजाची गणिती खूण फक्त याच फोनवर राहील. बैठकीत प्रत्येक वाक्य फोनवरच तपासलं जाईल. आवाजाचं मॉडेल (सुमारे 100 MB) पहिल्यांदा इंटरनेटवरून येईल. चालू करायचं?' },
      { key: 'debug', title: 'तपासणीसाठी: जुळण्याचे गुण', body: 'आवाज जुळण्याचे गुण आणि मर्यादा दाखवतं, म्हणजे खऱ्या फोनवर ठीक करता येतील.' },
      { key: 'memberInvite', title: 'सदस्यांना बोलवा', body: 'अध्यक्ष प्रत्येक सदस्याला WhatsApp लिंक किंवा QR ने बोलावतात. सदस्य "हो" म्हणून सामील होते आणि तिच्या फोनवर तिचं पासबुक पाहते. फक्त पाहणे; खातं तसंच राहतं.' },
      { key: 'lokosSandbox', title: 'सरकारी नोंद सँडबॉक्स (LokOS सारखं, नकली)', body: 'एका क्लिकमध्ये गट एका नकली सरकारी नोंद प्रणालीशी जोडा. मग प्रत्येक "बरोबर" झालेली नोंद आपोआप तिथे जाते, प्रत्येक नोंद फक्त एकदाच. कोड काल्पनिक आहेत. हे खऱ्या LokOS किंवा कोणत्याही सरकारी प्रणालीशी जोडलेलं नाही.' },
    ],
  },
  en: {
    title: 'New features',
    intro: 'Passbook, invites and the govt records sandbox are on. Voice receipts, face check and voice ID start off; switch them on here if you need them. Voice and face are used only after the person, or the group, says yes. They stay on this phone, are never sent anywhere, and can be deleted here.',
    on: 'On', off: 'Off', del: 'Delete', deleted: 'Deleted', none: 'Nothing saved',
    count: (n) => `${n} saved`, faceSaved: 'Leader\'s face is saved', enrol: 'Add the leader\'s face', reEnrol: 'Add the face again', needEnrol: 'Loans are checked only once the leader\'s face is added.', receiptWait: 'Nothing is recorded until the group says yes.', receiptAsk: 'Ask the group',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'Voice receipt', body: 'The "sahi hai" and "manzoor" replies are kept with the entries they confirmed, and can be played on the Ledger page.', consent: 'Group consent: a few seconds of audio will be recorded on this phone while members say "sahi hai" or "manzoor". It is never sent anywhere. Do all members agree?' },
      { key: 'passbook', title: 'My Passbook', body: 'A page for each member: savings, loans, attendance and recent entries, built only from the ledger. It is not a credit score.' },
      { key: 'faceCheck', media: 'face', title: 'Face check before a loan', body: 'After the leader says "manzoor", the camera opens. The loan is written only when her face matches and she blinks once. After 2 misses, her PIN.', consent: 'The leader must agree: a mathematical signature of her face (not a photo) stays on this phone only. Turn on?' },
      { key: 'voiceId', media: 'voices', title: 'Know the speaker by voice', body: 'If no name is said, a guess from the voice: "from the voice it sounds like Meena Devi". The app always reads the name back and waits for "sahi hai"; it never writes anything on a voice match alone. If the match is not clear, it asks: your name?', consent: 'Member consent: for each enrolled member, a mathematical signature of her voice stays on this phone only. In meetings every sentence is checked on the phone. The voice model (about 100 MB) is downloaded once from the internet. Turn on?' },
      { key: 'debug', title: 'For testing: match scores', body: 'Shows voice-match scores and thresholds so they can be tuned on a real phone.' },
      { key: 'memberInvite', title: 'Invite members', body: 'The leader invites each member by WhatsApp link or QR. She says yes to join and sees her own passbook on her own phone. View only; the ledger is unchanged.' },
      { key: 'lokosSandbox', title: 'Govt records sandbox (LokOS-style, simulated)', body: 'Link the group to a pretend government records system in one click. After that every entry confirmed with "sahi hai" goes there on its own, each one only once. The codes are fictional. This is not connected to the real LokOS or any government system.' },
    ],
  },
};

/** Switches for the new features (most ON by default), with consent and a delete button for their data. */
export function Labs({ lang, group, extra }: { lang: Lang; group: string; extra?: Partial<Record<keyof Features, ReactNode>> }) {
  const t = T[lang];
  const f = useFeatures();
  const [counts, setCounts] = useState<{ receipts: number; face: boolean; voices: number } | null>(null);
  const [done, setDone] = useState<MediaKind | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const refresh = () => { void mediaCounts(group).then(setCounts).catch(() => setCounts(null)); };
  useEffect(refresh, [group, f]);

  const receiptOk = useReceiptConsent(group);
  const flip = (it: Item) => {
    const on = !f[it.key];
    if (on && it.consent && !window.confirm(it.consent)) return;
    // Turning voice receipts on here, after the consent question, is the group's yes.
    if (on && it.key === 'voiceReceipt') setReceiptConsent(group, 'yes');
    setFeature(it.key, on);
  };
  const remove = async (kind: MediaKind) => {
    await deleteMedia(group, kind);
    setDone(kind);
    refresh();
  };
  const saved = (kind: MediaKind) => {
    if (!counts) return null;
    if (kind === 'receipts') return counts.receipts ? t.count(counts.receipts) : null;
    if (kind === 'face') return counts.face ? t.faceSaved : null;
    return counts.voices ? t.count(counts.voices) : null;
  };

  return (
    <fieldset className="space-y-3 rounded-lg p-3 ring-1 ring-haldi/50">
      {enrolling && <FaceCheck lang={lang} mode="enrol" group={group} onDone={() => { setEnrolling(false); refresh(); }} />}
      <legend className="px-1 font-semibold text-haldi-light">✨ {t.title}</legend>
      <p className="text-sm text-patra/85">{t.intro}</p>
      <a href="#/parkho" className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-semibold text-haldi-light ring-1 ring-haldi/60">🔍 {PARKHO[lang]}</a>
      {t.items.map((it) => {
        const on = f[it.key];
        const info = it.media ? saved(it.media) : null;
        return (
          <div key={it.key} className="space-y-2 rounded-lg bg-bahi/40 p-3">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{it.title}</p>
                <p className="text-sm text-patra/80">{it.body}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={it.title}
                onClick={() => flip(it)}
                className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-semibold ${on ? 'bg-mohar text-patra' : 'bg-patra/20 text-patra ring-1 ring-patra/40'}`}
              >
                {on ? t.on : t.off}
              </button>
            </div>
            {on && extra?.[it.key]}
            {on && it.key === 'voiceReceipt' && receiptOk !== 'yes' && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-haldi-light">{t.receiptWait}</span>
                <button type="button" onClick={() => { if (window.confirm(it.consent!)) setReceiptConsent(group, 'yes'); }} className="min-h-[40px] rounded-lg bg-haldi px-3 font-semibold text-bahi-dark">
                  ✓ {t.receiptAsk}
                </button>
              </div>
            )}
            {on && it.key === 'faceCheck' && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <button type="button" onClick={() => setEnrolling(true)} className="min-h-[40px] rounded-lg bg-haldi px-3 font-semibold text-bahi-dark">
                  📷 {counts?.face ? t.reEnrol : t.enrol}
                </button>
                {!counts?.face && <span className="text-haldi-light">{t.needEnrol}</span>}
              </div>
            )}
            {it.media && (info || done === it.media) && (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-patra/80">{done === it.media && !info ? t.deleted : info}</span>
                {info && (
                  <button type="button" onClick={() => void remove(it.media!)} className="min-h-[36px] rounded-lg px-3 ring-1 ring-haldi/70">
                    🗑 {t.del}
                  </button>
                )}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

const PARKHO: Record<Lang, string> = { hi: 'परखिए: इंजन को तोड़कर देखिए', mr: 'तपासा: इंजिन तोडून पाहा', en: 'Try to break the engine' };

export type { Item as LabsItem };
export const LABS_TEXT = T;
