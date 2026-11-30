import { Student, AttendanceData, AttendanceRecordValue } from '../types';

const ENC_PREFIX = 'enc:v1:';
const APP_SALT = 'neis-attendance-e2ee-v1-salt-2026';

// Pure JS/TS SHA-256 implementation for synchronous key derivation (256-bit key)
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(n: number, x: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Words(data: Uint8Array): Uint32Array {
  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  return new Uint32Array([h0, h1, h2, h3, h4, h5, h6, h7]);
}

// RFC 8439 ChaCha20 quarter round
function quarterRound(x: Uint32Array, a: number, b: number, c: number, d: number) {
  x[a] = (x[a] + x[b]) >>> 0; x[d] = rotr(16, x[d] ^ x[a]);
  x[c] = (x[c] + x[d]) >>> 0; x[b] = rotr(12, x[b] ^ x[c]);
  x[a] = (x[a] + x[b]) >>> 0; x[d] = rotr(8, x[d] ^ x[a]);
  x[c] = (x[c] + x[d]) >>> 0; x[b] = rotr(7, x[b] ^ x[c]);
}

function chacha20Process(keyWords: Uint32Array, nonceWords: Uint32Array, input: Uint8Array): Uint8Array {
  const output = new Uint8Array(input.length);
  const state = new Uint32Array(16);
  const working = new Uint32Array(16);
  const keystream = new Uint8Array(64);
  const ksView = new DataView(keystream.buffer);

  let counter = 1;
  for (let offset = 0; offset < input.length; offset += 64) {
    state[0] = 0x61707865;
    state[1] = 0x3320646e;
    state[2] = 0x79622d32;
    state[3] = 0x6b206574;
    state.set(keyWords, 4);
    state[12] = counter++;
    state.set(nonceWords, 13);

    working.set(state);
    for (let i = 0; i < 10; i++) {
      quarterRound(working, 0, 4, 8, 12);
      quarterRound(working, 1, 5, 9, 13);
      quarterRound(working, 2, 6, 10, 14);
      quarterRound(working, 3, 7, 11, 15);
      quarterRound(working, 0, 5, 10, 15);
      quarterRound(working, 1, 6, 11, 12);
      quarterRound(working, 2, 7, 8, 13);
      quarterRound(working, 3, 4, 9, 14);
    }
    for (let i = 0; i < 16; i++) {
      ksView.setUint32(i * 4, (working[i] + state[i]) >>> 0, true);
    }

    const blockLen = Math.min(64, input.length - offset);
    for (let i = 0; i < blockLen; i++) {
      output[offset + i] = input[offset + i] ^ keystream[i];
    }
  }
  return output;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const keyCache = new Map<string, Uint32Array>();

function getKeyWords(scopeKey: string): Uint32Array {
  const id = scopeKey || 'local-device';
  let cached = keyCache.get(id);
  if (!cached) {
    cached = sha256Words(encoder.encode(`${APP_SALT}:${id}`));
    keyCache.set(id, cached);
  }
  return cached;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function isEncryptedText(value?: string | null): boolean {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

export function encryptText(plainText: string, scopeKey = 'local-device'): string {
  if (!plainText || isEncryptedText(plainText)) return plainText;
  const nonceBytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(nonceBytes);
  } else {
    for (let i = 0; i < 12; i++) nonceBytes[i] = Math.floor(Math.random() * 256);
  }
  const nonceView = new DataView(nonceBytes.buffer);
  const nonceWords = new Uint32Array([
    nonceView.getUint32(0, true),
    nonceView.getUint32(4, true),
    nonceView.getUint32(8, true),
  ]);
  const keyWords = getKeyWords(scopeKey);
  const inputBytes = encoder.encode(plainText);
  const cipherBytes = chacha20Process(keyWords, nonceWords, inputBytes);
  return `${ENC_PREFIX}${bytesToHex(nonceBytes)}:${bytesToHex(cipherBytes)}`;
}

export function decryptText(value: string, scopeKey = 'local-device'): string {
  if (!value || !isEncryptedText(value)) return value;
  try {
    const rest = value.slice(ENC_PREFIX.length);
    const sepIdx = rest.indexOf(':');
    if (sepIdx !== 24) return value;
    const nonceBytes = hexToBytes(rest.slice(0, 24));
    const cipherBytes = hexToBytes(rest.slice(25));
    const nonceView = new DataView(nonceBytes.buffer);
    const nonceWords = new Uint32Array([
      nonceView.getUint32(0, true),
      nonceView.getUint32(4, true),
      nonceView.getUint32(8, true),
    ]);
    const keyWords = getKeyWords(scopeKey);
    const plainBytes = chacha20Process(keyWords, nonceWords, cipherBytes);
    return decoder.decode(plainBytes);
  } catch {
    return value;
  }
}

export function encryptStudentList(students: Student[], scopeKey = 'local-device'): Student[] {
  return students.map(s => ({
    ...s,
    name: encryptText(s.name, scopeKey),
  }));
}

export function decryptStudentList(students: Student[], scopeKey = 'local-device'): Student[] {
  return students.map(s => ({
    ...s,
    name: decryptText(s.name, scopeKey),
  }));
}

export function isStudentListEncrypted(students: Student[]): boolean {
  return students.length > 0 && students.every(s => isEncryptedText(s.name));
}

export function encryptAttendanceData(records: AttendanceData, scopeKey = 'local-device'): AttendanceData {
  const result: AttendanceData = {};
  for (const [k, v] of Object.entries(records)) {
    if (!v) continue;
    result[k] = {
      ...v,
      ...(v.note ? { note: encryptText(v.note, scopeKey) } : {}),
    };
  }
  return result;
}

export function decryptAttendanceData(records: AttendanceData, scopeKey = 'local-device'): AttendanceData {
  const result: AttendanceData = {};
  for (const [k, v] of Object.entries(records)) {
    if (!v) continue;
    result[k] = {
      ...v,
      ...(v.note ? { note: decryptText(v.note, scopeKey) } : {}),
    };
  }
  return result;
}
