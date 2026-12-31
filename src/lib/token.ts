/** Generates an unguessable public token: 128+ bits from crypto.getRandomValues, base64url. */
export function newPublicToken(bytes = 24): string {
  const buf = new Uint8Array(Math.max(16, bytes));
  crypto.getRandomValues(buf);
  let bin = '';
  buf.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const TOKEN_RE = /^[A-Za-z0-9_-]{22,}$/;

export const isValidToken = (t: string): boolean => TOKEN_RE.test(t);

/** Parses the canonical portal hash "#/invoice/<token>" into the token, or null. */
export function parsePortalHash(hash: string): string | null {
  const m = /^#\/invoice\/([^/?#]+)$/.exec(hash);
  return m && isValidToken(m[1]) ? m[1] : null;
}

export const portalPath = (token: string) => `#/invoice/${token}`;
