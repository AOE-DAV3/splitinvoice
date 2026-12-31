// Prints a SplitInvoice license code (SI-XXXX-XXXX-XXXX). Usage: node scripts/make-license.mjs [count]
// Mirrors makeLicenseCode in src/lib/limits.ts. Codes are validated client-side only and are NOT secure.
import { randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function checksum(body) {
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

const count = Math.max(1, Number(process.argv[2]) || 1);
for (let n = 0; n < count; n++) {
  let body = '';
  for (let i = 0; i < 8; i++) body += ALPHABET[randomInt(ALPHABET.length)];
  console.log(`SI-${body.slice(0, 4)}-${body.slice(4)}-${checksum(body)}`);
}
