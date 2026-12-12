import { useEffect, useState, type ReactNode } from 'react';
import { setFeature, useFeatures, type Features } from '../lib/features';
import { deleteMedia, mediaCounts, type MediaKind } from '../lib/media';
import type { Lang } from '../lib/store';

type Item = { key: keyof Features; title: string; body: string; consent?: string; media?: MediaKind };

const T: Record<Lang, {
  title: string; intro: string; on: string; off: string; del: string; deleted: string; none: string;
  count: (n: number) => string; faceSaved: string; items: Item[];
}> = {
  hi: {
    title: 'नई सुविधाएँ',
    intro: 'हर सुविधा अपने आप बंद रहती है। आवाज़ और चेहरा सिर्फ़ इसी फ़ोन में रहते हैं, कहीं भेजे नहीं जाते, और यहीं से मिटाए जा सकते हैं।',
    on: 'चालू', off: 'बंद', del: 'मिटाइए', deleted: 'मिटा दिया', none: 'कुछ सहेजा नहीं है',
    count: (n) => `${n} सहेजी हुई`, faceSaved: 'नेता का चेहरा सहेजा है',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'आवाज़ की रसीद', body: '"सही है" और "मंज़ूर" की आवाज़ एंट्री के साथ रखी जाती है। खाता पेज पर सुनी जा सकती है।', consent: 'समूह की सहमति: "सही है" और "मंज़ूर" बोलते समय कुछ सेकंड की आवाज़ इसी फ़ोन में रिकॉर्ड होगी। कहीं भेजी नहीं जाएगी। सब सदस्य राज़ी हैं?' },
      { key: 'passbook', title: 'मेरी पासबुक', body: 'हर सदस्य का अपना पन्ना: बचत, लोन, हाज़िरी और हाल की एंट्री, सिर्फ़ खाते से बना। यह क्रेडिट स्कोर नहीं है।' },
    ],
  },
  mr: {
    title: 'नवीन सुविधा',
    intro: 'प्रत्येक सुविधा आपोआप बंद असते. आवाज आणि चेहरा फक्त याच फोनवर राहतात, कुठेही पाठवले जात नाहीत, आणि इथूनच पुसता येतात.',
    on: 'चालू', off: 'बंद', del: 'पुसा', deleted: 'पुसलं', none: 'काही जतन केलेलं नाही',
    count: (n) => `${n} जतन`, faceSaved: 'अध्यक्षांचा चेहरा जतन आहे',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'आवाजाची पावती', body: '"बरोबर" आणि "मंजूर" चा आवाज नोंदीसोबत ठेवला जातो. खाते पानावर ऐकता येतो.', consent: 'गटाची संमती: "बरोबर" आणि "मंजूर" म्हणताना काही सेकंदांचा आवाज याच फोनवर रेकॉर्ड होईल. कुठेही पाठवला जाणार नाही. सर्व सदस्य तयार आहेत का?' },
      { key: 'passbook', title: 'माझं पासबुक', body: 'प्रत्येक सदस्याचं स्वतःचं पान: बचत, कर्ज, हजेरी आणि अलीकडच्या नोंदी, फक्त खात्यातून बनलेलं. हा क्रेडिट स्कोर नाही.' },
    ],
  },
  en: {
    title: 'New features',
    intro: 'Every feature starts switched off. Voice and face data stay on this phone, are never sent anywhere, and can be deleted here.',
    on: 'On', off: 'Off', del: 'Delete', deleted: 'Deleted', none: 'Nothing saved',
    count: (n) => `${n} saved`, faceSaved: 'Leader\'s face is saved',
    items: [
      { key: 'voiceReceipt', media: 'receipts', title: 'Voice receipt', body: 'The "sahi hai" and "manzoor" replies are kept with the entries they confirmed, and can be played on the Ledger page.', consent: 'Group consent: a few seconds of audio will be recorded on this phone while members say "sahi hai" or "manzoor". It is never sent anywhere. Do all members agree?' },
      { key: 'passbook', title: 'My Passbook', body: 'A page for each member: savings, loans, attendance and recent entries, built only from the ledger. It is not a credit score.' },
    ],
  },
};

/** Switches for the new features, each OFF by default, with consent and a delete button for its data. */
export function Labs({ lang, group, extra }: { lang: Lang; group: string; extra?: Partial<Record<keyof Features, ReactNode>> }) {
  const t = T[lang];
  const f = useFeatures();
  const [counts, setCounts] = useState<{ receipts: number; face: boolean; voices: number } | null>(null);
  const [done, setDone] = useState<MediaKind | null>(null);
  const refresh = () => { void mediaCounts(group).then(setCounts).catch(() => setCounts(null)); };
  useEffect(refresh, [group, f]);

  const flip = (it: Item) => {
    const on = !f[it.key];
    if (on && it.consent && !window.confirm(it.consent)) return;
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
      <legend className="px-1 font-semibold text-haldi-light">✨ {t.title}</legend>
      <p className="text-sm text-patra/85">{t.intro}</p>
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

export type { Item as LabsItem };
export const LABS_TEXT = T;
