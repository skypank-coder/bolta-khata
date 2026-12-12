/**
 * A short voice clip recorded while the group answers "sahi hai" or "manzoor".
 * Every failure is silent: no clip is simply no receipt, and speech recognition carries on.
 */

export interface Clip {
  /** Stop and get the audio (null if nothing usable was recorded). */
  stop: () => Promise<Blob | null>;
  cancel: () => void;
}

/** Longest clip we keep: a yes is short, and a phone has little space. */
const MAX_MS = 8000;

function pickMime(): string | undefined {
  const MR = (globalThis as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (!MR?.isTypeSupported) return undefined;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MR.isTypeSupported(m));
}

export function recordingSupported(): boolean {
  return typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
}

export async function startClip(maxMs = MAX_MS): Promise<Clip | null> {
  if (!recordingSupported()) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    return null;
  }
  const release = () => stream.getTracks().forEach((t) => t.stop());
  let rec: MediaRecorder;
  try {
    const mime = pickMime();
    rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : undefined);
  } catch {
    release();
    return null;
  }
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); rec.onerror = () => resolve(); });
  try {
    rec.start(250);
  } catch {
    release();
    return null;
  }
  const cap = setTimeout(() => { try { if (rec.state !== 'inactive') rec.stop(); } catch { /* ignore */ } }, maxMs);
  let done = false;

  const finish = async (): Promise<Blob | null> => {
    if (done) return null;
    done = true;
    clearTimeout(cap);
    try { if (rec.state !== 'inactive') rec.stop(); } catch { /* ignore */ }
    await Promise.race([stopped, new Promise((r) => setTimeout(r, 1500))]);
    release();
    const blob = new Blob(chunks, { type: rec.mimeType || chunks[0]?.type || 'audio/webm' });
    return blob.size > 1200 ? blob : null; // a few hundred bytes is just a header: nothing was said
  };

  return {
    stop: finish,
    cancel: () => { void finish(); },
  };
}

/** Play a stored clip. Returns a function that stops it. */
export function playBlob(blob: Blob, onEnd?: () => void): () => void {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  const end = () => { URL.revokeObjectURL(url); onEnd?.(); };
  audio.onended = end;
  audio.onerror = end;
  void audio.play().catch(end);
  return () => { audio.pause(); end(); };
}
