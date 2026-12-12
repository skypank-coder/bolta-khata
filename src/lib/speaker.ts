import { meanEmbedding, normalize } from './speakerMath';

/**
 * On-device speaker identification with Xenova/wavlm-base-plus-sv (@huggingface/transformers).
 * The ONNX runtime is served from this app (/models/ort); the model weights (about 100 MB) come once from
 * the free Hugging Face hub and are then cached by the browser. Audio never leaves the phone:
 * only a 512-number voice embedding per enrolled member is kept, in IndexedDB.
 */

const MODEL = 'Xenova/wavlm-base-plus-sv';
const RATE = 16000;

type Embedder = (audio: Float32Array) => Promise<number[]>;
let loading: Promise<Embedder> | null = null;

export function loadSpeakerModel(onProgress?: (pct: number) => void): Promise<Embedder> {
  loading ??= (async () => {
    const T = await import('@huggingface/transformers');
    T.env.allowLocalModels = false;
    T.env.useBrowserCache = true;
    const wasm = T.env.backends.onnx.wasm as { wasmPaths?: string; numThreads?: number; proxy?: boolean };
    wasm.wasmPaths = '/models/ort/';
    wasm.numThreads = 1;
    const progress = (p: { status?: string; progress?: number; file?: string }) => {
      if (p.status === 'progress' && typeof p.progress === 'number' && p.file?.endsWith('.onnx')) onProgress?.(Math.round(p.progress));
    };
    const processor = await T.AutoProcessor.from_pretrained(MODEL);
    const model = await T.AutoModel.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm', progress_callback: progress });
    onProgress?.(100);
    return async (audio: Float32Array) => {
      const inputs = await processor(audio);
      const out = (await model(inputs)) as { embeddings: { data: Float32Array } };
      return normalize(out.embeddings.data);
    };
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

/** Any recorded clip (webm/opus, mp4) to 16 kHz mono samples. */
export async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const bytes = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(bytes);
    const length = Math.max(1, Math.ceil(decoded.duration * RATE));
    const off = new OfflineAudioContext(1, length, RATE);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    void ctx.close();
  }
}

/** Trim leading and trailing silence so short phrases are not mostly quiet. */
export function trimSilence(a: Float32Array, threshold = 0.012): Float32Array {
  const win = 320;
  const loud = (i: number) => { let s = 0; for (let k = i; k < Math.min(a.length, i + win); k++) s += a[k] * a[k]; return Math.sqrt(s / win) > threshold; };
  let start = 0;
  while (start < a.length && !loud(start)) start += win;
  let end = a.length;
  while (end > start && !loud(Math.max(0, end - win))) end -= win;
  return end - start > RATE * 0.4 ? a.subarray(Math.max(0, start - win), Math.min(a.length, end + win)) : a;
}

/** One embedding for a short sentence. */
export async function embedClip(blob: Blob): Promise<{ embedding: number[]; seconds: number }> {
  const embed = await loadSpeakerModel();
  const audio = trimSilence(await decodeTo16k(blob));
  return { embedding: await embed(audio), seconds: audio.length / RATE };
}

/** Enrolment: ~30 seconds split into 3-second windows, averaged into one voice profile. */
export async function enrolClip(blob: Blob, onProgress?: (pct: number) => void): Promise<{ embedding: number[]; seconds: number }> {
  const embed = await loadSpeakerModel(onProgress);
  const audio = await decodeTo16k(blob);
  const win = RATE * 3;
  const vecs: number[][] = [];
  for (let s = 0; s + win / 2 <= audio.length; s += win) {
    const part = audio.subarray(s, Math.min(audio.length, s + win));
    if (trimSilence(part) !== part || part.length > RATE) vecs.push(await embed(part));
  }
  if (!vecs.length) throw new Error('too-short');
  return { embedding: meanEmbedding(vecs), seconds: audio.length / RATE };
}
