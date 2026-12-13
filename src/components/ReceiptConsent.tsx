import { setReceiptConsent, useFeatures, useReceiptConsent } from '../lib/features';
import type { Lang } from '../lib/store';

const T: Record<Lang, { title: string; body: string; yes: string; no: string }> = {
  hi: {
    title: '🎙 आवाज़ की रसीद: क्या समूह राज़ी है?',
    body: 'जब कोई "सही है" या नेता "मंज़ूर" बोलेगी, वह कुछ सेकंड की आवाज़ एंट्री के साथ इसी फ़ोन में रखी जाएगी, ताकि बाद में सुनी जा सके। कहीं भेजी नहीं जाती, और सेटिंग से मिटाई जा सकती है।',
    yes: 'हाँ, सब राज़ी हैं', no: 'नहीं',
  },
  mr: {
    title: '🎙 आवाजाची पावती: गट तयार आहे का?',
    body: 'कोणी "बरोबर" किंवा अध्यक्ष "मंजूर" म्हणतील, तो काही सेकंदांचा आवाज नोंदीसोबत याच फोनवर ठेवला जाईल, म्हणजे नंतर ऐकता येईल. कुठेही पाठवला जात नाही, आणि सेटिंगमधून पुसता येतो.',
    yes: 'हो, सगळे तयार', no: 'नको',
  },
  en: {
    title: '🎙 Voice receipt: does the group agree?',
    body: 'When someone says "sahi hai" or the leader says "manzoor", those few seconds of sound are kept with the entry on this phone, so they can be played back later. Never sent anywhere, and can be deleted in settings.',
    yes: 'Yes, everyone agrees', no: 'No',
  },
};

/** Asked once per group, on the meeting screen: nothing is recorded until the group says yes. */
export function ReceiptConsent({ lang, group }: { lang: Lang; group: string }) {
  const features = useFeatures();
  const answer = useReceiptConsent(group);
  if (!features.voiceReceipt || answer !== null) return null;
  const t = T[lang];
  return (
    <div role="region" aria-label={t.title} data-testid="receipt-consent" className="mb-4 rounded-xl bg-patra p-4 text-neel shadow-lg ring-2 ring-haldi">
      <p className="font-display text-xl text-bahi">{t.title}</p>
      <p className="mt-1 text-neel-soft">{t.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setReceiptConsent(group, 'yes')} className="min-h-[44px] rounded-lg bg-mohar px-4 font-semibold text-patra">✓ {t.yes}</button>
        <button type="button" onClick={() => setReceiptConsent(group, 'no')} className="min-h-[44px] rounded-lg px-4 font-semibold ring-1 ring-neel/40">{t.no}</button>
      </div>
    </div>
  );
}
