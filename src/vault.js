// Locks the backup on the phone before it is uploaded.
//
// A random data key encrypts the planner (XChaCha20-Poly1305). That data key is then
// locked twice: once with a key made from the person's password (scrypt) and once with
// their recovery code. Only the locked copies and the encrypted planner are uploaded,
// so what's stored on the server can't be read without the password or the code.
import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { scryptAsync } from '@noble/hashes/scrypt';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha256';
import { getRandomBytes } from 'expo-crypto';

// UTF-8 by hand: not every phone's JavaScript engine has TextEncoder/TextDecoder.
const enc = {
  encode(str) {
    const u = unescape(encodeURIComponent(str));
    const out = new Uint8Array(u.length);
    for (let i = 0; i < u.length; i++) out[i] = u.charCodeAt(i);
    return out;
  },
};
const dec = {
  decode(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return decodeURIComponent(escape(s));
  },
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toB64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}
export function fromB64(s) {
  const clean = String(s).replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let acc = 0;
  let j = 0;
  for (let i = 0; i < clean.length; i++) {
    acc = (acc << 6) | B64.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (acc >> bits) & 255;
    }
  }
  return out.slice(0, j);
}

// Password keys: scrypt, settings saved with each locked copy so they can be raised later.
const PW = { N: 2 ** 15, r: 8, p: 1 };

// 20 characters without look-alikes (no I, L, O, U): about 100 bits.
const CODE_ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newRecoveryCode() {
  const bytes = getRandomBytes(20);
  let s = '';
  for (let i = 0; i < 20; i++) s += CODE_ABC[bytes[i] & 31];
  return s.match(/.{5}/g).join('-');
}
export function normaliseCode(c) {
  return String(c || '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V')
    .replace(/[^0-9A-Z]/g, '');
}

function seal(key, bytes, aad) {
  const nonce = getRandomBytes(24);
  const c = xchacha20poly1305(key, nonce, aad).encrypt(bytes);
  return { n: toB64(nonce), c: toB64(c) };
}
function open(key, box, aad) {
  return xchacha20poly1305(key, fromB64(box.n), aad).decrypt(fromB64(box.c));
}

async function passwordKey(password, salt, s = PW) {
  return scryptAsync(enc.encode(String(password).normalize('NFKC')), salt, { N: s.N, r: s.r, p: s.p, dkLen: 32, asyncTick: 20 });
}
function codeKey(code, salt) {
  return hkdf(sha256, enc.encode(normaliseCode(code)), salt, enc.encode('plumo recovery code'), 32);
}

const label = (what, uid) => enc.encode(`plumo:${what}:${uid}`);

export function newDataKey() {
  return getRandomBytes(32);
}

// The locked copies of the data key, stored with the backup.
export async function lockKey(dataKey, uid, { password, code }) {
  const keys = { v: 1 };
  if (password) {
    const salt = getRandomBytes(16);
    keys.pw = { kdf: 'scrypt', ...PW, salt: toB64(salt), ...seal(await passwordKey(password, salt), dataKey, label('pw', uid)) };
  }
  if (code) {
    const salt = getRandomBytes(16);
    keys.rc = { kdf: 'hkdf', salt: toB64(salt), ...seal(codeKey(code, salt), dataKey, label('rc', uid)) };
  }
  return keys;
}

// Returns the data key, or null when the password or code doesn't match.
export async function unlockWithPassword(keys, uid, password) {
  if (!keys || !keys.pw) return null;
  try {
    const k = await passwordKey(password, fromB64(keys.pw.salt), keys.pw);
    return open(k, keys.pw, label('pw', uid));
  } catch (e) {
    return null;
  }
}
export function unlockWithCode(keys, uid, code) {
  if (!keys || !keys.rc) return null;
  try {
    return open(codeKey(code, fromB64(keys.rc.salt)), keys.rc, label('rc', uid));
  } catch (e) {
    return null;
  }
}

export function encryptData(dataKey, uid, obj) {
  return JSON.stringify({ v: 1, alg: 'xchacha20poly1305', ...seal(dataKey, enc.encode(JSON.stringify(obj)), label('data', uid)) });
}
// Throws when the key is wrong or the data was changed.
export function decryptData(dataKey, uid, text) {
  const box = JSON.parse(text);
  return JSON.parse(dec.decode(open(dataKey, box, label('data', uid))));
}
