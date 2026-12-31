import type { Invoice, Payee } from '../types';
import { emptyPayee } from './storage';
import { normalizeInvoice } from './invoice';
import { portalPath } from './token';

export type SharePayload = { invoice: Invoice; payee: Payee };

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The logo is dropped from share links: a base64 image would make the URL too long to send. */
export const encodeInvoice = (p: SharePayload): string =>
  toBase64Url(JSON.stringify({ ...p, payee: { ...p.payee, logoDataUrl: '' } }));

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Returns the payload, or null if the data is malformed. */
export function decodeInvoice(encoded: string): SharePayload | null {
  try {
    const raw = JSON.parse(fromBase64Url(encoded));
    const inv = raw?.invoice;
    if (
      !inv ||
      typeof inv.id !== 'string' ||
      typeof inv.clientName !== 'string' ||
      typeof inv.currency !== 'string' ||
      !isNum(inv.taxRate) ||
      !['draft', 'sent', 'paid'].includes(inv.status) ||
      typeof inv.createdAt !== 'string' ||
      !Array.isArray(inv.lineItems) ||
      !inv.lineItems.every(
        (l: unknown) =>
          !!l &&
          typeof (l as { description?: unknown }).description === 'string' &&
          isNum((l as { quantity?: unknown }).quantity) &&
          isNum((l as { unitPrice?: unknown }).unitPrice),
      )
    ) {
      return null;
    }
    const payee: Payee = { ...emptyPayee };
    for (const k of Object.keys(emptyPayee) as (keyof Payee)[]) {
      if (k !== 'plan' && typeof raw.payee?.[k] === 'string') (payee[k] as string) = raw.payee[k];
    }
    return { invoice: normalizeInvoice(inv as Invoice), payee };
  } catch {
    return null;
  }
}

export function shareUrl(p: SharePayload): string {
  const base = location.href.split('#')[0];
  return `${base}#/view/${encodeInvoice(p)}`;
}

/**
 * Link to send to the client. With a backend the short token route is used (the portal loads the
 * invoice from the database). In demo mode the invoice is embedded in the link so it works on any device.
 */
export function clientLink(p: SharePayload, backendOn: boolean): string {
  if (backendOn) return `${location.href.split('#')[0]}${portalPath(p.invoice.publicToken)}`;
  return shareUrl(p);
}
