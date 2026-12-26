const PBKDF2_ITERATIONS = 120000;
const SALT_BYTE_LENGTH = 16;

export interface AdminLockPayload {
  saltHex: string;
  hashHex: string;
  iterations: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim().toLowerCase();
  const buffer = new ArrayBuffer(Math.floor(clean.length / 2));
  const out = new Uint8Array(buffer);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function deriveHashHex(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(derived));
}

export async function createAdminLockHash(password: string): Promise<AdminLockPayload> {
  const saltBuffer = new ArrayBuffer(SALT_BYTE_LENGTH);
  const salt = new Uint8Array(saltBuffer);
  crypto.getRandomValues(salt);
  const hashHex = await deriveHashHex(password, salt, PBKDF2_ITERATIONS);
  return {
    saltHex: bytesToHex(salt),
    hashHex,
    iterations: PBKDF2_ITERATIONS,
  };
}

export async function verifyAdminLockPassword(
  password: string,
  stored: AdminLockPayload,
): Promise<boolean> {
  if (!stored.saltHex || !stored.hashHex || !stored.iterations) return false;
  const salt = hexToBytes(stored.saltHex);
  const computed = await deriveHashHex(password, salt, stored.iterations);
  return timingSafeEqual(computed, stored.hashHex.toLowerCase());
}
