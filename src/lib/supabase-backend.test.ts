import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalBackend, SupabaseBackend } from './backend';
import { newInvoice } from './invoice';
import { makeLicenseCode } from './limits';

beforeEach(() => localStorage.clear());

type Res = { data?: unknown; error?: { message: string; code?: string } | null };

/** Minimal chainable stand-in for the supabase-js client. */
function mockBackend(opts: { rpc?: Res; table?: Res } = {}) {
  const rpc = vi.fn(async () => opts.rpc ?? { data: null, error: null });
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'eq']) chain[m] = () => chain;
  chain.maybeSingle = async () => opts.table ?? { data: null, error: null };
  chain.then = (f: (r: Res) => unknown) => Promise.resolve(opts.table ?? { data: [], error: null }).then(f);
  const client = {
    rpc,
    from: vi.fn(() => chain),
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.c' } } } }) },
  };
  const b = new SupabaseBackend('https://x.supabase.co', 'k');
  (b as unknown as { client: Promise<unknown> }).client = Promise.resolve(client);
  return { b, rpc, client };
}

describe('SupabaseBackend.saveInvoice', () => {
  it('writes invoice and items with a single save_invoice RPC', async () => {
    const { b, rpc, client } = mockBackend();
    const inv = { ...newInvoice(), id: 'A1', lineItems: [{ description: 'x', quantity: 2, unitPrice: 5 }] };
    expect(await b.saveInvoice(inv)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0] as unknown as [string, { p_invoice: Record<string, unknown>; p_items: unknown[] }];
    expect(name).toBe('save_invoice');
    expect(args.p_invoice.number).toBe('A1');
    expect(args.p_invoice).not.toHaveProperty('owner_id');
    expect(args.p_items).toEqual([{ description: 'x', quantity: 2, unit_price: 5 }]);
    expect(client.from).not.toHaveBeenCalled(); // no separate delete/insert calls
  });
  it('maps limit and other errors', async () => {
    const lim = mockBackend({ rpc: { error: { message: 'free_limit_reached', code: 'P0001' } } });
    expect(await lim.b.saveInvoice(newInvoice())).toEqual({ ok: false, reason: 'limit' });
    const bad = mockBackend({ rpc: { error: { message: 'boom' } } });
    expect(await bad.b.saveInvoice(newInvoice())).toEqual({ ok: false, reason: 'error', message: 'boom' });
  });
});

describe('SupabaseBackend reads and portal', () => {
  it('throws instead of returning empty on list/usage errors', async () => {
    const { b } = mockBackend({ table: { data: null, error: { message: 'down' } } });
    await expect(b.listInvoices()).rejects.toThrow(/down/);
    await expect(b.getUsage()).rejects.toThrow(/down/);
  });
  it('markPaid is true only when the RPC returns true', async () => {
    const token = 'a'.repeat(32);
    expect(await mockBackend({ rpc: { data: true } }).b.markPaid(token)).toBe(true);
    expect(await mockBackend({ rpc: { data: false } }).b.markPaid(token)).toBe(false);
    expect(await mockBackend({ rpc: { error: { message: 'x' } } }).b.markPaid(token)).toBe(false);
  });
  it('redeemLicense relies on the RPC result', async () => {
    expect(await mockBackend({ rpc: { data: true } }).b.redeemLicense('c')).toBe(true);
    expect(await mockBackend({ rpc: { data: false } }).b.redeemLicense('c')).toBe(false);
  });
});

describe('LocalBackend portal', () => {
  it('hides drafts like the RPC', async () => {
    const b = new LocalBackend();
    const draft = { ...newInvoice(), id: 'D1', status: 'draft' as const };
    await b.saveInvoice(draft);
    expect(await b.getInvoiceByToken(draft.publicToken)).toBeNull();
    await b.saveInvoice({ ...draft, status: 'sent' });
    expect((await b.getInvoiceByToken(draft.publicToken))?.invoice.id).toBe('D1');
  });
});

describe('redeem_license SQL parity', () => {
  /** Same arithmetic as supabase/schema.sql redeem_license (bigint, xor via #). */
  function sqlChecksum(body: string) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let h = 2166136261n;
    for (const ch of body) {
      h = h ^ BigInt(ch.charCodeAt(0));
      h = (h * 16777619n) & 4294967295n;
    }
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += alphabet[Number(h & 31n)];
      h >>= 5n;
    }
    return out;
  }
  it('matches the client checksum', () => {
    for (const body of ['ABCD2345', 'ZZZZ9999', 'K7M2Q8XW']) {
      expect(makeLicenseCode(body).slice(-4)).toBe(sqlChecksum(body));
    }
  });
});
