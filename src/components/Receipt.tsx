import { useEffect, useRef, useState } from 'react';
import { marksByEntry, receiptsByEntry, type ApprovalMark, type VoiceReceipt } from '../lib/media';
import { playBlob } from '../lib/recorder';
import type { Lang } from '../lib/store';

export const RECEIPT_TEXT: Record<Lang, { play: string; stop: string; title: string; face: string; pin: string; hint: string }> = {
  hi: { play: 'आवाज़ सुनिए', stop: 'रोकिए', title: 'आवाज़ की रसीद', face: 'चेहरे से पक्का', pin: 'PIN से पक्का', hint: 'समूह ने जो "सही है" या "मंज़ूर" बोला, वही आवाज़ इस एंट्री के साथ फ़ोन में रखी है।' },
  mr: { play: 'आवाज ऐका', stop: 'थांबवा', title: 'आवाजाची पावती', face: 'चेहऱ्याने पक्के', pin: 'PIN ने पक्के', hint: 'गटाने जे "बरोबर" किंवा "मंजूर" म्हटलं, तोच आवाज या नोंदीसोबत फोनवर ठेवला आहे.' },
  en: { play: 'Hear it', stop: 'Stop', title: 'Voice receipt', face: 'Face-checked', pin: 'PIN-checked', hint: 'The group\'s own "sahi hai" or "manzoor" is kept on this phone with the entry it confirmed.' },
};

/** Entry id -> its voice receipt and approval mark for this group, reloaded when a new one is saved. */
export function useReceipts(group: string, version: number, on: boolean) {
  const [receipts, setReceipts] = useState<Map<string, VoiceReceipt>>(new Map());
  const [marks, setMarks] = useState<Map<string, ApprovalMark>>(new Map());
  useEffect(() => {
    if (!on) return;
    let live = true;
    void Promise.all([receiptsByEntry(group), marksByEntry(group)]).then(([r, m]) => { if (live) { setReceipts(r); setMarks(m); } });
    return () => { live = false; };
  }, [group, version, on]);
  return { receipts, marks };
}

/** One clip plays at a time; switching screens stops it. */
export function usePlayer() {
  const [playing, setPlaying] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);
  const toggle = (r: VoiceReceipt) => {
    stopRef.current?.();
    stopRef.current = null;
    if (playing === r.id) { setPlaying(null); return; }
    setPlaying(r.id);
    stopRef.current = playBlob(r.blob, () => setPlaying((p) => (p === r.id ? null : p)));
  };
  return { playing, toggle };
}

export function ReceiptBits({ lang, receipt, mark, playing, onToggle, showVoice, showVerified }: {
  lang: Lang;
  receipt?: VoiceReceipt;
  mark?: ApprovalMark;
  playing: string | null;
  onToggle: (r: VoiceReceipt) => void;
  showVoice: boolean;
  showVerified: boolean;
}) {
  const rt = RECEIPT_TEXT[lang];
  const verified = receipt?.verified ?? mark?.verified;
  const voice = receipt && showVoice;
  const badge = verified && showVerified;
  if (!voice && !badge) return null;
  return (
    <span className="flex flex-wrap items-center gap-2">
      {voice && (
        <button
          type="button"
          onClick={() => onToggle(receipt)}
          title={rt.hint}
          aria-label={`${rt.title}: ${playing === receipt.id ? rt.stop : rt.play}`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-mohar px-3 text-sm font-semibold text-patra"
        >
          <span aria-hidden>{playing === receipt.id ? '■' : '▶'}</span>
          {rt.title} · {playing === receipt.id ? rt.stop : rt.play}
        </button>
      )}
      {badge && (
        <span className="rounded-full bg-neel px-2.5 py-1 text-xs font-semibold text-patra">
          {verified === 'face' ? `🙂 ${rt.face}` : `🔢 ${rt.pin}`}
        </span>
      )}
    </span>
  );
}
