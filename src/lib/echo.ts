import { findAmounts, tokenize } from './numbers';
import { fold } from './translit';

/**
 * A phone's microphone can pick up the phone's own voice. If what was just "heard" only repeats
 * the reply the app spoke a moment ago (with its amount), it is the app's echo, not a member:
 * it must never become an entry ("मीना देवी… कुल बचत 4100" would otherwise read as ₹4,100 savings).
 * Short answers like "sahi hai" are never treated as echo, even though replies end with "सही है?".
 */
export function isEcho(heard: string, spoken: string): boolean {
  const h = tokenize(heard);
  const s = tokenize(spoken);
  if (h.length < 2 || !s.length) return false;
  const said = new Set(s.map(fold));
  const words = h.filter((t) => !/\d/.test(t));
  const overlap = words.length ? words.filter((t) => said.has(fold(t))).length / words.length : 1;
  const heardAmounts = findAmounts(h).map((a) => a.value);
  const spokenAmounts = new Set(findAmounts(s).map((a) => a.value));
  if (heardAmounts.length) {
    // Every amount heard was in the reply, and the words around it were the reply's words too.
    return heardAmounts.every((v) => spokenAmounts.has(v)) && overlap >= 0.6;
  }
  // No amount: only a long sentence that is almost all the reply's own words.
  return h.length >= 4 && overlap >= 0.8;
}
