import { useEffect, useState } from 'react';

/**
 * New features, each with its own switch, saved on this phone only. Most start ON. They are
 * safe that way because nothing personal happens until someone agrees: the face check waits
 * for the leader to add her face (with her consent), voice ID waits for each member to record
 * her voice (with her consent), and voice receipts wait for the group to say yes once.
 * With every switch off the app behaves exactly as before.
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

/** What a phone gets before anyone touches a switch. Only the tuning screen starts off. */
// Demo-safe defaults: passbook, invites and the govt records sandbox on; voice receipt, face check and voice ID stay off until switched on in the menu.
export const DEFAULT_FEATURES: Features = { voiceReceipt: false, passbook: true, faceCheck: false, voiceId: false, debug: false, memberInvite: true, lokosSandbox: true };

const KEY = 'bk.features.v3'; // v3: older saved switches are ignored so every phone starts with the demo defaults (sandbox on)
const EVENT = 'bk-features';

export function getFeatures(): Features {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_FEATURES;
    const v = JSON.parse(raw) as Partial<Record<keyof Features, unknown>>;
    // A switch someone flipped keeps their choice; any other switch takes the default.
    const pick = (k: keyof Features) => (typeof v[k] === 'boolean' ? (v[k] as boolean) : DEFAULT_FEATURES[k]);
    return {
      voiceReceipt: pick('voiceReceipt'),
      passbook: pick('passbook'),
      faceCheck: pick('faceCheck'),
      voiceId: pick('voiceId'),
      debug: pick('debug'),
      memberInvite: pick('memberInvite'),
      lokosSandbox: pick('lokosSandbox'),
    };
  } catch {
    return DEFAULT_FEATURES;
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

/** The group's answer to "may we keep the sound of 'sahi hai'?", per group, on this phone. */
export type ReceiptConsent = 'yes' | 'no' | null;
const CONSENT = 'bk.receiptOk.';

export function getReceiptConsent(group: string): ReceiptConsent {
  try {
    const v = localStorage.getItem(CONSENT + group);
    return v === 'yes' || v === 'no' ? v : null;
  } catch {
    return null;
  }
}

export function setReceiptConsent(group: string, v: 'yes' | 'no'): void {
  try { localStorage.setItem(CONSENT + group, v); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useReceiptConsent(group: string): ReceiptConsent {
  const [c, setC] = useState<ReceiptConsent>(() => getReceiptConsent(group));
  useEffect(() => {
    const on = () => setC(getReceiptConsent(group));
    on();
    window.addEventListener(EVENT, on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, [group]);
  return c;
}
