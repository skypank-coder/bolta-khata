import type * as FaceApi from '@vladmandic/face-api';
import { bothEyes } from './faceMath';

/**
 * On-device face matching with @vladmandic/face-api. The library and its models (served from
 * this app's own /models/face) load only when the face check is first used. No image leaves the phone:
 * only a 128-number face descriptor of the enrolled leader is kept, in IndexedDB.
 */

type Api = typeof FaceApi;
let loading: Promise<Api> | null = null;

export function loadFaceApi(): Promise<Api> {
  loading ??= (async () => {
    const faceapi = await import('@vladmandic/face-api');
    const tf = faceapi.tf as unknown as { setBackend(b: string): Promise<boolean>; ready(): Promise<void> };
    try { await tf.setBackend('webgl'); } catch { /* falls back to the CPU backend */ }
    await tf.ready();
    const url = '/models/face';
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(url),
      faceapi.nets.faceLandmark68Net.loadFromUri(url),
      faceapi.nets.faceRecognitionNet.loadFromUri(url),
    ]);
    return faceapi;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

export interface Seen {
  /** Faces in the frame: exactly one is needed. */
  count: number;
  descriptor?: Float32Array;
  /** Eye openness, for the blink check. */
  ear?: number;
}

export async function look(faceapi: Api, video: HTMLVideoElement): Promise<Seen> {
  const found = await faceapi
    .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors();
  if (found.length !== 1) return { count: found.length };
  const f = found[0];
  return { count: 1, descriptor: f.descriptor, ear: bothEyes(f.landmarks.positions) };
}

export async function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
}
