/**
 * Freemium limits and license codes.
 *
 * SECURITY NOTE: the license check below is purely client-side (format + checksum, flag in
 * localStorage). Anyone can read this code, generate a valid code, or edit localStorage, so it is
 * NOT secure. It only gates the demo/localStorage mode. With Supabase enabled, enforcement happens
 * in the database (BEFORE INSERT trigger on invoices, see supabase/schema.sql) and via the
 * subscriptions table, which only a server-side process should write.
 */
export const FREE_LIMIT = 3;
const LICENSE_KEY = 'splitinvoice.license';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars, no 0/O/1/I
const CODE_RE = /^SI-([A-Z2-9]{4})-([A-Z2-9]{4})-([A-Z2-9]{4})$/;

function checksum(body: string): string {
  let h = 2166136261;
  for (let i = 0; i < body.length; i++) {
    h ^= body.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += ALPHABET[h & 31];
    h >>>= 5;
  }
  return out;
}

export const normalizeLicenseCode = (code: string) => code.trim().toUpperCase();

/** Builds a code from an 8 character body of ALPHABET letters (used to issue codes and in tests). */
export function makeLicenseCode(body8: string): string {
  const b = body8.toUpperCase();
  return `SI-${b.slice(0, 4)}-${b.slice(4, 8)}-${checksum(b)}`;
}

export function isValidLicenseCode(code: string): boolean {
  const m = CODE_RE.exec(normalizeLicenseCode(code));
  return !!m && checksum(m[1] + m[2]) === m[3];
}

export function isUnlocked(): boolean {
  try {
    return isValidLicenseCode(localStorage.getItem(LICENSE_KEY) ?? '');
  } catch {
    return false;
  }
}

/** Stores the code when valid. Returns whether it was accepted. */
export function activateLicense(code: string): boolean {
  if (!isValidLicenseCode(code)) return false;
  localStorage.setItem(LICENSE_KEY, normalizeLicenseCode(code));
  return true;
}

export const clearLicense = () => localStorage.removeItem(LICENSE_KEY);

export function usageLabel(count: number, unlocked: boolean, limit: number = FREE_LIMIT): string {
  return unlocked ? 'Unlimited invoices (Pro)' : `${Math.min(count, limit)}/${limit} free invoices used this month`;
}

export type SaveResult = { ok: true } | { ok: false; reason: 'limit' | 'error'; message?: string };

/** Maps a database error (from the invoices BEFORE INSERT trigger) to a save result. */
export function mapLimitError(err: { message?: string; code?: string } | null | undefined): SaveResult {
  if (!err) return { ok: true };
  const msg = err.message ?? '';
  if (err.code === 'P0001' && /free_limit_reached/i.test(msg)) return { ok: false, reason: 'limit' };
  if (/free_limit_reached/i.test(msg)) return { ok: false, reason: 'limit' };
  return { ok: false, reason: 'error', message: msg };
}
