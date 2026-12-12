/**
 * Deciding who spoke from voice embeddings. Pure functions, unit-tested.
 * A voice match is only ever a HINT: the name is read back and the group must still say "sahi hai".
 */

/**
 * Defaults chosen from a test set (3 enrolled voices, 2 not enrolled, short phrases like "do sau rupaye bachat"):
 * women vs men separated with margins of 0.25 to 0.45; two similar male voices came within 0.06 of each other.
 * So a name is filled only when the best score is high AND clearly ahead of the next member.
 */
export const DEFAULT_TUNE = { minScore: 0.8, minMargin: 0.1 };
export type Tune = typeof DEFAULT_TUNE;

const KEY = 'bk.voiceTune';

export function getTune(): Tune {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Tune> | null;
    const ok = (x: unknown, lo: number, hi: number) => typeof x === 'number' && x >= lo && x <= hi;
    return {
      minScore: ok(v?.minScore, 0.5, 0.99) ? v!.minScore! : DEFAULT_TUNE.minScore,
      minMargin: ok(v?.minMargin, 0.01, 0.6) ? v!.minMargin! : DEFAULT_TUNE.minMargin,
    };
  } catch {
    return DEFAULT_TUNE;
  }
}

export function setTune(t: Tune): void {
  try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* ignore */ }
}

export function normalize(v: ArrayLike<number>): number[] {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  return Array.from(v, (x) => x / n);
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? s / Math.sqrt(na * nb) : 0;
}

export function meanEmbedding(list: ArrayLike<number>[]): number[] {
  const out = new Array(list[0].length).fill(0);
  for (const v of list) { const n = normalize(v); for (let i = 0; i < n.length; i++) out[i] += n[i] / list.length; }
  return normalize(out);
}

export interface VoiceDecision {
  /** Filled only when the match is clearly ahead; otherwise the app asks for the name. */
  memberId: string | null;
  scores: Array<{ memberId: string; score: number }>;
  top: number;
  margin: number;
  reason: 'match' | 'low' | 'close' | 'none';
}

export function decideSpeaker(embedding: ArrayLike<number>, enrolled: Array<{ memberId: string; embedding: ArrayLike<number> }>, tune: Tune = DEFAULT_TUNE): VoiceDecision {
  const scores = enrolled.map((e) => ({ memberId: e.memberId, score: cosine(embedding, e.embedding) })).sort((a, b) => b.score - a.score);
  if (!scores.length) return { memberId: null, scores, top: 0, margin: 0, reason: 'none' };
  const top = scores[0].score;
  // With a single enrolled member there is nobody to be "ahead" of: require a much higher score instead.
  const margin = scores.length > 1 ? top - scores[1].score : top - tune.minScore;
  if (top < tune.minScore) return { memberId: null, scores, top, margin, reason: 'low' };
  if (scores.length > 1 ? margin < tune.minMargin : top < Math.min(0.95, tune.minScore + 0.1)) {
    return { memberId: null, scores, top, margin, reason: 'close' };
  }
  return { memberId: scores[0].memberId, scores, top, margin, reason: 'match' };
}
