/**
 * The leader's backup PIN for loan approval. Only a salted PBKDF2 hash is kept, on this phone.
 */

const ITERATIONS = 150_000;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');

export function validLeaderPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin) && !/^(\d)\1+$/.test(pin) && !['1234', '123456', '0123', '4321'].includes(pin);
}

async function derive(pin: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return hex(bits);
}

export async function hashPin(pin: string): Promise<{ salt: string; hash: string }> {
  const salt = hex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(pin, salt) };
}

export async function checkPin(pin: string, rec: { salt: string; hash: string }): Promise<boolean> {
  if (!/^\d{4,6}$/.test(pin)) return false;
  const h = await derive(pin, rec.salt);
  // Constant-time compare.
  let diff = h.length ^ rec.hash.length;
  for (let i = 0; i < Math.min(h.length, rec.hash.length); i++) diff |= h.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return diff === 0;
}
