-- SplitInvoice schema for Supabase (Postgres). Run in the SQL editor of a fresh project.
-- Security model:
--   * Row Level Security on every table; owners only see their own rows.
--   * Anonymous users have NO table access. The client portal uses two SECURITY DEFINER RPCs
--     keyed by an unguessable public_token.
--   * Free tier (3 invoices per calendar month, UTC) is enforced by a BEFORE INSERT trigger.
--   * subscriptions can only be written server-side (service role / payment webhook).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  upi_id text not null default '',
  bank_name text not null default '',
  account_name text not null default '',
  account_number text not null default '',
  routing text not null default '',
  paystack_link text not null default '',
  flutterwave_link text not null default '',
  stripe_link text not null default '',
  paypal_link text not null default '',
  wise_link text not null default '',
  logo_data_url text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- invoices
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  number text not null,
  client_name text not null default '',
  client_email text not null default '',
  tax_rate numeric(6, 3) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  currency text not null default 'USD',
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid')),
  due_date date,
  deposit_percent numeric(5, 2) not null default 0 check (deposit_percent >= 0 and deposit_percent <= 100),
  notes text not null default '',
  recurring text not null default 'none' check (recurring in ('none', 'weekly', 'monthly')),
  paid_at timestamptz,
  -- 24 random bytes (192 bit) as base64url
  public_token text not null unique default
    translate(rtrim(encode(gen_random_bytes(24), 'base64'), '='), '+/', '-_'),
  created_at timestamptz not null default now(),
  unique (owner_id, number)
);
-- For projects created before paid_at existed:
alter table public.invoices add column if not exists paid_at timestamptz;
create index if not exists invoices_owner_idx on public.invoices (owner_id, created_at desc);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  position int not null default 0,
  description text not null default '',
  quantity numeric(12, 3) not null default 1,
  unit_price numeric(14, 2) not null default 0
);
create index if not exists invoice_items_invoice_idx on public.invoice_items (invoice_id);

-- Written only by the trigger below, so deleting invoices does not reset the monthly count.
create table if not exists public.invoice_usage (
  owner_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  count int not null default 0,
  primary key (owner_id, month)
);

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'inactive',
  provider text not null default '',
  provider_ref text not null default '',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_usage enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists invoices_select_own on public.invoices;
drop policy if exists invoices_insert_own on public.invoices;
drop policy if exists invoices_update_own on public.invoices;
drop policy if exists invoices_delete_own on public.invoices;
create policy invoices_select_own on public.invoices for select to authenticated using (owner_id = auth.uid());
create policy invoices_insert_own on public.invoices for insert to authenticated with check (owner_id = auth.uid());
create policy invoices_update_own on public.invoices for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy invoices_delete_own on public.invoices for delete to authenticated using (owner_id = auth.uid());

drop policy if exists items_all_own on public.invoice_items;
create policy items_all_own on public.invoice_items for all to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = auth.uid()))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = auth.uid()));

drop policy if exists usage_select_own on public.invoice_usage;
create policy usage_select_own on public.invoice_usage for select to authenticated using (owner_id = auth.uid());

drop policy if exists subs_select_own on public.subscriptions;
create policy subs_select_own on public.subscriptions for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies on subscriptions or invoice_usage: only service role / triggers write them.

revoke all on public.profiles, public.invoices, public.invoice_items, public.invoice_usage, public.subscriptions from anon;
revoke insert, delete on public.profiles from authenticated;
revoke insert, update, delete on public.invoice_usage, public.subscriptions from authenticated;

-- ---------------------------------------------------------------- free tier trigger
create or replace function public.enforce_invoice_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m date := date_trunc('month', (now() at time zone 'utc'))::date;
  used int;
  pro boolean;
begin
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = new.owner_id
      and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  ) into pro;

  insert into public.invoice_usage (owner_id, month, count) values (new.owner_id, m, 0)
    on conflict (owner_id, month) do nothing;
  select count into used from public.invoice_usage where owner_id = new.owner_id and month = m for update;

  if not pro and used >= 3 then
    raise exception 'free_limit_reached' using errcode = 'P0001',
      hint = 'Free plan allows 3 invoices per calendar month.';
  end if;
  update public.invoice_usage set count = count + 1 where owner_id = new.owner_id and month = m;
  return new;
end $$;

drop trigger if exists invoices_limit on public.invoices;
create trigger invoices_limit before insert on public.invoices
  for each row execute function public.enforce_invoice_limit();

-- ---------------------------------------------------------------- profile auto-create
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- public portal RPCs
-- Returns the invoice, its items and ONLY the payee's payment info. Drafts are not public.
create or replace function public.get_invoice_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'invoice', jsonb_build_object(
      'number', i.number, 'client_name', i.client_name, 'currency', i.currency,
      'tax_rate', i.tax_rate, 'status', i.status, 'created_at', i.created_at,
      'due_date', i.due_date, 'deposit_percent', i.deposit_percent, 'notes', i.notes,
      'recurring', i.recurring, 'public_token', i.public_token, 'paid_at', i.paid_at),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', it.description, 'quantity', it.quantity,
        'unit_price', it.unit_price, 'position', it.position) order by it.position)
      from public.invoice_items it where it.invoice_id = i.id), '[]'::jsonb),
    'payee', jsonb_build_object(
      'name', p.name, 'upi_id', p.upi_id, 'bank_name', p.bank_name,
      'account_name', p.account_name, 'account_number', p.account_number, 'routing', p.routing,
      'paystack_link', p.paystack_link, 'flutterwave_link', p.flutterwave_link,
      'stripe_link', p.stripe_link, 'paypal_link', p.paypal_link, 'wise_link', p.wise_link,
      'logo_data_url', p.logo_data_url))
  from public.invoices i
  join public.profiles p on p.id = i.owner_id
  where i.public_token = p_token and i.status <> 'draft'
  limit 1
$$;

-- Client self-reports payment. Only moves sent -> paid; the owner should still confirm receipt.
create or replace function public.mark_invoice_paid(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.invoices set status = 'paid', paid_at = now() where public_token = p_token and status = 'sent';
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function public.get_invoice_by_token(text), public.mark_invoice_paid(text) from public;
grant execute on function public.get_invoice_by_token(text), public.mark_invoice_paid(text) to anon, authenticated;
revoke all on function public.enforce_invoice_limit(), public.handle_new_user() from public;
