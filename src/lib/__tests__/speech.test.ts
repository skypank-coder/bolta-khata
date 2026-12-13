import { describe, expect, it } from 'vitest';
import { sentences, speechSupportFor, voiceScore } from '../speech';

describe('clear voice', () => {
  it('prefers neural Hindi voices, then Google, then plain system voices', () => {
    const voices = [
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN' },
      { name: 'Google हिन्दी', lang: 'hi-IN' },
      { name: 'Microsoft Swara Online (Natural) - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Ravi - English (India)', lang: 'en-IN' },
      { name: 'Samantha', lang: 'en-US' },
    ];
    const ranked = [...voices].sort((a, b) => voiceScore(b, 'hi-IN') - voiceScore(a, 'hi-IN')).map((v) => v.name);
    expect(ranked[0]).toContain('Swara');
    expect(ranked[1]).toContain('Google');
    expect(voiceScore({ name: 'Samantha', lang: 'en-US' }, 'hi-IN')).toBe(0);
    // Marathi text falls back to a Hindi voice, not an English one.
    expect(voiceScore({ name: 'Google हिन्दी', lang: 'hi-IN' }, 'mr-IN')).toBeGreaterThan(voiceScore({ name: 'Microsoft Ravi', lang: 'en-IN' }, 'mr-IN'));
  });

  it('speaks a reply sentence by sentence', () => {
    expect(sentences('मीना देवी: बचत ₹100। बाकी लोन ₹1,500। सही है?')).toEqual(['मीना देवी: बचत ₹100।', 'बाकी लोन ₹1,500।', 'सही है?']);
    expect(sentences('Saved.')).toEqual(['Saved.']);
  });
});

describe('which browsers can hear', () => {
  const UA = {
    androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  };

  it('trusts Chrome and Edge, warns on Apple browsers and Brave, and says plainly when there is no recognition', () => {
    expect(speechSupportFor(true, UA.androidChrome)).toBe('full');
    expect(speechSupportFor(true, UA.winEdge)).toBe('full');
    expect(speechSupportFor(true, UA.macSafari)).toBe('partial');
    expect(speechSupportFor(true, UA.iphoneSafari)).toBe('partial');
    expect(speechSupportFor(true, UA.iphoneChrome)).toBe('partial');
    // An iPad asks for the desktop site and calls itself a Mac; touch gives it away.
    expect(speechSupportFor(true, UA.macSafari, 5)).toBe('partial');
    expect(speechSupportFor(true, UA.androidChrome, 0, true)).toBe('partial');
    expect(speechSupportFor(false, UA.firefox)).toBe('none');
  });
});

describe('sharing the microphone', () => {
  it('never opens a second mic stream on phones, where it would silence speech recognition', async () => {
    const { sharedMicOkFor } = await import('../speech');
    expect(sharedMicOkFor('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe(false);
    expect(sharedMicOkFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1')).toBe(false);
    expect(sharedMicOkFor('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 5)).toBe(false);
    expect(sharedMicOkFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')).toBe(true);
  });
});
