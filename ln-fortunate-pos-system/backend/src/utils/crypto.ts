import crypto from 'crypto';
import { env } from '../config/env.js';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Menghasilkan token acak kriptografis (192-bit entropy, URL-safe)
 * untuk QR Code masing-masing meja dan token sesi nota aktif.
 */
export function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function signSessionId(sessionId: string): string {
  return crypto
    .createHmac('sha256', env.sessionSecret)
    .update(sessionId)
    .digest('hex');
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeTableNumber(raw: string | number): string {
  const cleaned = String(raw)
    .trim()
    .toUpperCase()
    .replace(/^M/, '');
  const numeric = parseInt(cleaned, 10);
  if (!Number.isNaN(numeric) && numeric > 0) {
    return String(numeric).padStart(2, '0');
  }
  return cleaned.padStart(2, '0');
}

export function toTableCode(tableNumber: string): string {
  return `M${normalizeTableNumber(tableNumber)}`;
}

export function buildTableQrUrl(tableCode: string, qrToken: string): string {
  const url = new URL(env.qrMenuBaseUrl);
  url.searchParams.set('table', tableCode);
  url.searchParams.set('token', qrToken);
  return url.toString();
}

export function formatWibTime(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

export function formatWibDateStamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const yy = parts.find((p) => p.type === 'year')?.value ?? '26';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '01';
  const dd = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${yy}${mm}${dd}`;
}

export function formatWibYear(date = new Date()): number {
  const yearStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
  }).format(date);
  return Number(yearStr);
}

export function formatOrderNumber(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return String(safeSeq).padStart(5, '0');
}
