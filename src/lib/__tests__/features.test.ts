import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FEATURES, NO_FEATURES, getFeatures, getReceiptConsent, setFeature, setReceiptConsent } from '../features';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
vi.stubGlobal('window', { dispatchEvent: () => true });

describe('feature switches', () => {
  beforeEach(() => store.clear());

  it('a new phone starts with everything on except the tuning screen', () => {
    expect(getFeatures()).toEqual(DEFAULT_FEATURES);
    expect(DEFAULT_FEATURES.debug).toBe(false);
    expect(Object.entries(DEFAULT_FEATURES).filter(([, v]) => v).map(([k]) => k).sort())
      .toEqual(['faceCheck', 'memberInvite', 'passbook', 'voiceId', 'voiceReceipt']);
  });

  it('a switch someone turned off stays off; untouched ones take the default', () => {
    setFeature('faceCheck', false);
    const f = getFeatures();
    expect(f.faceCheck).toBe(false);
    expect(f.passbook).toBe(true);
    // An older phone that only ever turned one switch on.
    store.set('bk.features', JSON.stringify({ memberInvite: true }));
    expect(getFeatures()).toEqual(DEFAULT_FEATURES);
  });

  it('all switches off is still possible', () => {
    store.set('bk.features', JSON.stringify(NO_FEATURES));
    expect(getFeatures()).toEqual(NO_FEATURES);
  });

  it('broken storage falls back to the defaults', () => {
    store.set('bk.features', '{not json');
    expect(getFeatures()).toEqual(DEFAULT_FEATURES);
  });

  it('voice receipts wait for each group to say yes', () => {
    expect(getReceiptConsent('g:1')).toBeNull();
    setReceiptConsent('g:1', 'yes');
    setReceiptConsent('g:2', 'no');
    expect(getReceiptConsent('g:1')).toBe('yes');
    expect(getReceiptConsent('g:2')).toBe('no');
    expect(getReceiptConsent('g:3')).toBeNull();
  });
});
