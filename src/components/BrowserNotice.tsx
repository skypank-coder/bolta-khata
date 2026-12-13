import { useState } from 'react';
import { speechSupport } from '../lib/speech';
import type { Lang } from '../lib/store';

/**
 * Said up front, before anyone presses the mic: if this browser cannot hear (Firefox) or hears
 * unreliably (iPhone, Safari, Brave), tell them, and point to what still works without a mic.
 */
const TEXT: Record<Lang, { none: string; partial: string; meeting: string; site: string; close: string }> = {
  hi: {
    none: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। बोलकर चलाने के लिए Chrome या Edge में खोलिए।',
    partial: 'इस ब्राउज़र में आवाज़ पहचान कभी-कभी रुक जाती है। सबसे अच्छा Chrome या Edge में चलता है।',
    meeting: 'तब तक "अब बोलिए" के नीचे वाले वाक्य दबाइए: वे बोलने जैसा ही काम करते हैं।',
    site: 'तब तक "एक क्लिक में आज़माइए" से मीटिंग खोलकर वाक्य दबाइए, या "इसे तोड़कर देखिए" में लिखकर आज़माइए।',
    close: 'ठीक है',
  },
  mr: {
    none: 'या ब्राउझरमध्ये आवाज ओळख नाही. बोलून वापरण्यासाठी Chrome किंवा Edge मध्ये उघडा.',
    partial: 'या ब्राउझरमध्ये आवाज ओळख कधी कधी थांबते. Chrome किंवा Edge मध्ये सर्वात चांगलं चालतं.',
    meeting: 'तोपर्यंत "आता बोला" खालची वाक्यं दाबा: ती बोलल्यासारखीच काम करतात.',
    site: 'तोपर्यंत "एका क्लिकमध्ये वापरून पाहा" ने मीटिंग उघडून वाक्यं दाबा, किंवा "हे तोडून पाहा" मध्ये लिहून पाहा.',
    close: 'ठीक आहे',
  },
  en: {
    none: 'This browser has no speech recognition. To run it by voice, open it in Chrome or Edge.',
    partial: 'Speech recognition in this browser can stop or miss words. It works best in Chrome or Edge.',
    meeting: 'Meanwhile, tap the sentences under "Now say": they work exactly like speaking them.',
    site: 'Meanwhile, use "Try it in one click" and tap the sentences, or type anything in "Try to break it".',
    close: 'OK',
  },
};

const DISMISSED = 'bk:browserNoticeSeen:';

export function BrowserNotice({ lang, where }: { lang: Lang; where: 'site' | 'meeting' }) {
  const [support] = useState(speechSupport);
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED + where) === '1';
    } catch {
      return false;
    }
  });
  if (support === 'full' || hidden) return null;
  const t = TEXT[lang];
  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(DISMISSED + where, '1');
    } catch {
      // ignore
    }
  };
  return (
    <div role="alert" className="no-print border-b-4 border-bahi/30 bg-haldi text-bahi-dark">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3">
        <span aria-hidden className="text-2xl leading-none">🎙️</span>
        <p className="flex-1 font-semibold">
          {support === 'none' ? t.none : t.partial} {where === 'meeting' ? t.meeting : t.site}
        </p>
        <button type="button" onClick={close} className="min-h-[44px] shrink-0 rounded-lg bg-bahi-dark px-4 font-display text-lg text-patra">
          {t.close}
        </button>
      </div>
    </div>
  );
}
