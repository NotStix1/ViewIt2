import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'crypto';
import { env } from '../../shared/env.js';

const ALGO = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit nonce recommended for GCM
const AUTH_TAG_LENGTH = 16; // 128-bit tag

export type EncryptedPayload = {
  iv: string; // base64
  tag: string; // base64
  ct: string; // base64
};

function ensureKey(): Buffer {
  // Prefer IPTV_ENC_KEY_BYTES (validated as 32 bytes). Fallback to JWT_SECRET-derived bytes for dev ergonomics.
  const keyBytes = (env as any).IPTV_ENC_KEY_BYTES as Uint8Array | undefined;
  if (keyBytes && keyBytes.length === 32) return Buffer.from(keyBytes);

  // Fallback: derive 32 bytes from JWT_SECRET via SHA-256.
  return createHash('sha256').update(env.JWT_SECRET).digest();
}

/**
 * Encrypts a UTF-8 string with AES-256-GCM.
 * Returns a compact base64-encoded JSON payload.
 */
export function encryptToBase64(plain: string): string {
  const key = ensureKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  const payload: EncryptedPayload = {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ciphertext.toString('base64'),
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
}

/**
 * Decrypts a base64-encoded JSON payload produced by encryptToBase64.
 */
export function decryptFromBase64(payloadB64: string): string {
  const key = ensureKey();
  const decoded = Buffer.from(payloadB64, 'base64').toString('utf8');
  const parsed = JSON.parse(decoded) as EncryptedPayload;

  const iv = Buffer.from(parsed.iv, 'base64');
  const tag = Buffer.from(parsed.tag, 'base64');
  const ct = Buffer.from(parsed.ct, 'base64');

  const decipher = createDecipheriv(ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  return plain.toString('utf8');
}