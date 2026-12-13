import { useEffect, useState } from 'react';

/**
 * New features, each with its own switch. All are OFF until someone turns them on,
 * so with every switch off the app behaves exactly as before. Saved on this phone only.
 */
export interface Features {
  /** Record the "sahi hai" / "manzoor" reply and keep it with the saved entries. */
  voiceReceipt: boolean;
  /** A passbook screen for each member, built only from the ledger. */
  passbook: boolean;
  /** The leader's face (with a blink) before a loan is released; PIN after 2 failures. */
  faceCheck: boolean;
  /** Guess who is speaking from the voice, then always read it back. Never saves on its own. */
  voiceId: boolean;
  /** Show voice-match scores so thresholds can be tuned. */
  debug: boolean;
  /** The leader invites each member (WhatsApp link or QR) to see her own passbook on her own phone. */
  memberInvite: boolean;
  /** Send confirmed entries to a SIMULATED LokOS-style records sandbox (fictional codes; not a government system). */
  lokosSandbox: boolean;
}

export const NO_FEATURES: Features = { voiceReceipt: false, passbook: false, faceCheck: false, voiceId: false, debug: false, memberInvite: false, lokosSandbox: false };

const KEY = 'bk.features';
const EVENT = 'bk-features';

export function getFeatures(): Features {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return NO_FEATURES;
    const v = JSON.parse(raw) as Partial<Features>;
    return {
      voiceReceipt: v.voiceReceipt === true,
      passbook: v.passbook === true,
      faceCheck: v.faceCheck === true,
      voiceId: v.voiceId === true,
      debug: v.debug === true,
      memberInvite: v.memberInvite === true,
      lokosSandbox: v.lokosSandbox === true,
    };
  } catch {
    return NO_FEATURES;
  }
}

export function setFeature(name: keyof Features, on: boolean): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...getFeatures(), [name]: on })); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useFeatures(): Features {
  const [f, setF] = useState<Features>(getFeatures);
  useEffect(() => {
    const on = () => setF(getFeatures());
    window.addEventListener(EVENT, on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, []);
  return f;
}
