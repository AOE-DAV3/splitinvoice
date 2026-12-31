import type { SupabaseClient } from '@supabase/supabase-js';
import type { Invoice, Payee, Plan } from '../types';
import { backendEnabled, readEnv } from './env';
import { FREE_LIMIT, isUnlocked, mapLimitError, type SaveResult } from './limits';
import { markInvoicePaid, normalizeInvoice } from './invoice';
import { isValidToken } from './token';
import {
  deleteInvoice as localDelete,
  emptyPayee,
  loadInvoices,
  loadPayee,
  monthlyCount,
  savePayee,
  saveInvoice as localSave,
} from './storage';

export type Session = { userId: string; email: string; demo: boolean };
export type Subscription = { plan: Plan; active: boolean };
export type Usage = { count: number; limit: number; unlocked: boolean };
export type PublicInvoice = { invoice: Invoice; payee: Payee };
export type AuthResult = { ok: true } | { ok: false; message: string };

export interface Backend {
  readonly kind: 'local' | 'supabase';
  signInWithMagicLink(email: string): Promise<AuthResult>;
  signInWithPassword(email: string, password: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  getSession(): Promise<Session | null>;
  listInvoices(): Promise<Invoice[]>;
  saveInvoice(inv: Invoice, now?: Date): Promise<SaveResult>;
  deleteInvoice(id: string): Promise<void>;
  /** Public (anonymous) fetch for the client portal. */
  getInvoiceByToken(token: string): Promise<PublicInvoice | null>;
  /** Public (anonymous) "I have paid" action from the portal. */
  markPaid(token: string): Promise<boolean>;
  loadProfile(): Promise<Payee>;
  saveProfile(p: Payee): Promise<SaveResult>;
  getSubscription(): Promise<Subscription>;
  getUsage(now?: Date): Promise<Usage>;
}

/** Demo backend: everything stays in this browser's localStorage. */
export class LocalBackend implements Backend {
  readonly kind = 'local' as const;
  async signInWithMagicLink() {
    return { ok: true } as const;
  }
  async signInWithPassword() {
    return { ok: true } as const;
  }
  async signOut() {}
  async getSession(): Promise<Session> {
    return { userId: 'demo', email: 'demo@local', demo: true };
  }
  async listInvoices() {
    return loadInvoices();
  }
  async saveInvoice(inv: Invoice, now: Date = new Date()): Promise<SaveResult> {
    return localSave(inv, now) ? { ok: true } : { ok: false, reason: 'limit' };
  }
  async deleteInvoice(id: string) {
    localDelete(id);
  }
  async getInvoiceByToken(token: string): Promise<PublicInvoice | null> {
    if (!isValidToken(token)) return null;
    const invoice = loadInvoices().find((i) => i.publicToken === token);
    return invoice ? { invoice, payee: loadPayee() } : null;
  }
  async markPaid(token: string) {
    const inv = loadInvoices().find((i) => i.publicToken === token);
    if (!inv || inv.status !== 'sent') return false;
    localSave(markInvoicePaid(inv));
    return true;
  }
  async loadProfile() {
    return loadPayee();
  }
  async saveProfile(p: Payee): Promise<SaveResult> {
    savePayee(p);
    return { ok: true };
  }
  async getSubscription(): Promise<Subscription> {
    const pro = isUnlocked();
    return { plan: pro ? 'pro' : 'free', active: pro };
  }
  async getUsage(now: Date = new Date()): Promise<Usage> {
    return { count: monthlyCount(now), limit: FREE_LIMIT, unlocked: isUnlocked() };
  }
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

export function rowToInvoice(r: Row, items: Row[]): Invoice {
  return normalizeInvoice({
    id: str(r.number),
    clientName: str(r.client_name),
    clientEmail: str(r.client_email) || undefined,
    lineItems: items.map((i) => ({ description: str(i.description), quantity: num(i.quantity), unitPrice: num(i.unit_price) })),
    taxRate: num(r.tax_rate),
    currency: str(r.currency) || 'USD',
    status: (['draft', 'sent', 'paid'].includes(str(r.status)) ? r.status : 'draft') as Invoice['status'],
    createdAt: str(r.created_at),
    dueDate: str(r.due_date),
    depositPercent: num(r.deposit_percent),
    publicToken: str(r.public_token),
    notes: str(r.notes),
    recurring: str(r.recurring) as Invoice['recurring'],
    ...(str(r.paid_at) ? { paidAt: str(r.paid_at) } : {}),
  });
}

export function rowToPayee(r: Row | null | undefined): Payee {
  const p: Payee = { ...emptyPayee };
  if (!r) return p;
  p.name = str(r.name);
  p.upiId = str(r.upi_id);
  p.bankName = str(r.bank_name);
  p.accountName = str(r.account_name);
  p.accountNumber = str(r.account_number);
  p.routing = str(r.routing);
  p.paystackLink = str(r.paystack_link);
  p.flutterwaveLink = str(r.flutterwave_link);
  p.stripeLink = str(r.stripe_link);
  p.paypalLink = str(r.paypal_link);
  p.wiseLink = str(r.wise_link);
  p.logoDataUrl = str(r.logo_data_url);
  return p;
}

const profileToRow = (p: Payee): Row => ({
  name: p.name,
  upi_id: p.upiId,
  bank_name: p.bankName,
  account_name: p.accountName,
  account_number: p.accountNumber,
  routing: p.routing,
  paystack_link: p.paystackLink,
  flutterwave_link: p.flutterwaveLink,
  stripe_link: p.stripeLink,
  paypal_link: p.paypalLink,
  wise_link: p.wiseLink,
  logo_data_url: p.logoDataUrl,
});

const monthStartUtc = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;

/** Supabase backend. supabase-js is loaded lazily so demo mode never pays for it. */
export class SupabaseBackend implements Backend {
  readonly kind = 'supabase' as const;
  private client?: Promise<SupabaseClient>;
  constructor(
    private url: string,
    private anonKey: string,
  ) {}

  private sb(): Promise<SupabaseClient> {
    this.client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(this.url, this.anonKey));
    return this.client;
  }
  private async uid(): Promise<string | null> {
    return (await this.getSession())?.userId ?? null;
  }

  async signInWithMagicLink(email: string): Promise<AuthResult> {
    const { error } = await (await this.sb()).auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.href.split('#')[0] },
    });
    return error ? { ok: false, message: error.message } : { ok: true };
  }
  async signInWithPassword(email: string, password: string): Promise<AuthResult> {
    const { error } = await (await this.sb()).auth.signInWithPassword({ email, password });
    return error ? { ok: false, message: error.message } : { ok: true };
  }
  async signOut() {
    await (await this.sb()).auth.signOut();
  }
  async getSession(): Promise<Session | null> {
    const { data } = await (await this.sb()).auth.getSession();
    const u = data.session?.user;
    return u ? { userId: u.id, email: u.email ?? '', demo: false } : null;
  }

  async listInvoices(): Promise<Invoice[]> {
    const sb = await this.sb();
    const { data, error } = await sb.from('invoices').select('*, invoice_items(*)').order('created_at', { ascending: false });
    if (error || !data) return [];
    return (data as Row[]).map((r) => {
      const items = ((r.invoice_items as Row[]) ?? []).slice().sort((a, b) => num(a.position) - num(b.position));
      return rowToInvoice(r, items);
    });
  }

  async saveInvoice(inv: Invoice): Promise<SaveResult> {
    const sb = await this.sb();
    const owner = await this.uid();
    if (!owner) return { ok: false, reason: 'error', message: 'Not signed in' };
    const row = {
      owner_id: owner,
      number: inv.id,
      client_name: inv.clientName,
      client_email: inv.clientEmail ?? '',
      tax_rate: inv.taxRate,
      currency: inv.currency,
      status: inv.status,
      due_date: inv.dueDate || null,
      deposit_percent: inv.depositPercent,
      public_token: inv.publicToken,
      notes: inv.notes,
      recurring: inv.recurring,
      paid_at: inv.status === 'paid' ? inv.paidAt || new Date().toISOString() : null,
    };
    // Existing invoices are updated; new ones are inserted so the BEFORE INSERT limit trigger runs.
    const existing = await sb.from('invoices').select('id').eq('number', inv.id).maybeSingle();
    let dbId = (existing.data as Row | null)?.id as string | undefined;
    if (dbId) {
      const { error } = await sb.from('invoices').update(row).eq('id', dbId);
      if (error) return mapLimitError(error);
    } else {
      const { data, error } = await sb.from('invoices').insert(row).select('id').single();
      if (error) return mapLimitError(error);
      dbId = (data as Row).id as string;
    }
    await sb.from('invoice_items').delete().eq('invoice_id', dbId);
    if (inv.lineItems.length) {
      const { error } = await sb.from('invoice_items').insert(
        inv.lineItems.map((l, position) => ({
          invoice_id: dbId,
          position,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unitPrice,
        })),
      );
      if (error) return mapLimitError(error);
    }
    return { ok: true };
  }

  async deleteInvoice(id: string) {
    await (await this.sb()).from('invoices').delete().eq('number', id);
  }

  async getInvoiceByToken(token: string): Promise<PublicInvoice | null> {
    if (!isValidToken(token)) return null;
    const { data, error } = await (await this.sb()).rpc('get_invoice_by_token', { p_token: token });
    const d = data as { invoice?: Row; items?: Row[]; payee?: Row } | null;
    if (error || !d?.invoice) return null;
    return { invoice: rowToInvoice(d.invoice, d.items ?? []), payee: rowToPayee(d.payee) };
  }
  async markPaid(token: string): Promise<boolean> {
    if (!isValidToken(token)) return false;
    const { data, error } = await (await this.sb()).rpc('mark_invoice_paid', { p_token: token });
    return !error && data === true;
  }

  async loadProfile(): Promise<Payee> {
    const owner = await this.uid();
    if (!owner) return { ...emptyPayee };
    const sb = await this.sb();
    const { data } = await sb.from('profiles').select('*').eq('id', owner).maybeSingle();
    const p = rowToPayee(data as Row | null);
    p.plan = (await this.getSubscription()).plan;
    return p;
  }
  async saveProfile(p: Payee): Promise<SaveResult> {
    const owner = await this.uid();
    if (!owner) return { ok: false, reason: 'error', message: 'Not signed in' };
    const { error } = await (await this.sb()).from('profiles').update(profileToRow(p)).eq('id', owner);
    return error ? { ok: false, reason: 'error', message: error.message } : { ok: true };
  }

  async getSubscription(): Promise<Subscription> {
    const owner = await this.uid();
    if (!owner) return { plan: 'free', active: false };
    const { data } = await (await this.sb()).from('subscriptions').select('status,current_period_end').eq('user_id', owner).maybeSingle();
    const r = data as Row | null;
    const end = r?.current_period_end ? Date.parse(str(r.current_period_end)) : Infinity;
    const active = !!r && ['active', 'trialing'].includes(str(r.status)) && end > Date.now();
    return { plan: active ? 'pro' : 'free', active };
  }
  async getUsage(now: Date = new Date()): Promise<Usage> {
    const owner = await this.uid();
    const unlocked = (await this.getSubscription()).active;
    if (!owner) return { count: 0, limit: FREE_LIMIT, unlocked };
    const { data } = await (await this.sb())
      .from('invoice_usage')
      .select('count')
      .eq('owner_id', owner)
      .eq('month', monthStartUtc(now))
      .maybeSingle();
    return { count: num((data as Row | null)?.count), limit: FREE_LIMIT, unlocked };
  }
}

/** Picks the backend from env. Never throws; falls back to the local demo backend. */
export function createBackend(env = readEnv()): Backend {
  if (backendEnabled(env)) {
    try {
      return new SupabaseBackend(env.supabaseUrl, env.supabaseAnonKey);
    } catch {
      /* fall through to demo */
    }
  }
  return new LocalBackend();
}

let shared: Backend | undefined;
export const getBackend = (): Backend => (shared ??= createBackend());
