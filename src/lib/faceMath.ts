/** Pure helpers for the face check, kept apart from the camera so they can be unit-tested. */

export interface Pt { x: number; y: number }

/** Two faces closer than this (128-number face descriptors) are taken as the same person. Stricter than face-api's 0.6. */
export const MATCH_DISTANCE = 0.5;
/** Frames that must match before a face counts, so one lucky frame is not enough. */
export const MATCH_FRAMES = 3;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Eye aspect ratio from the 6 points of one eye (68-point layout): high when open, low when closed. */
export function eyeAspectRatio(eye: Pt[]): number {
  const [p1, p2, p3, p4, p5, p6] = eye;
  const h = dist(p1, p4);
  return h ? (dist(p2, p6) + dist(p3, p5)) / (2 * h) : 0;
}

/** Both eyes from the 68 face landmarks (points 36–41 and 42–47). */
export function bothEyes(points: Pt[]): number {
  if (points.length < 48) return 0;
  return (eyeAspectRatio(points.slice(36, 42)) + eyeAspectRatio(points.slice(42, 48))) / 2;
}

export function euclidean(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

/** Average several descriptors into one (enrolment takes a few frames). */
export function meanDescriptor(list: ArrayLike<number>[]): number[] {
  const out = new Array(list[0].length).fill(0);
  for (const d of list) for (let i = 0; i < d.length; i++) out[i] += d[i] / list.length;
  return out;
}

/**
 * A basic liveness check: the eyes must be seen open, then closed, then open again.
 * Thresholds adapt to this face's own open-eye level, so small and large eyes both work.
 */
export function blinkTracker() {
  let openLevel = 0;
  let sawOpen = false;
  let sawClosed = false;
  let done = false;
  return {
    push(ear: number) {
      if (done || !ear) return;
      openLevel = openLevel ? Math.max(openLevel * 0.98, ear) : ear;
      const closed = ear < openLevel * 0.7 && ear < 0.24;
      const open = ear > openLevel * 0.85;
      if (!sawOpen && open) sawOpen = true;
      else if (sawOpen && !sawClosed && closed) sawClosed = true;
      else if (sawClosed && open) done = true;
    },
    blinked: () => done,
  };
}
