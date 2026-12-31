/** Build-time configuration. Everything is optional: without it the app runs in demo/localStorage mode. */
type E = Record<string, string | undefined>;
const raw = (): E => (import.meta as unknown as { env?: E }).env ?? {};

export type AppEnv = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  demoMode: boolean;
  paystackPaymentLink: string;
  stripePaymentLink: string;
};

export function readEnv(e: E = raw()): AppEnv {
  return {
    supabaseUrl: (e.VITE_SUPABASE_URL ?? '').trim(),
    supabaseAnonKey: (e.VITE_SUPABASE_ANON_KEY ?? '').trim(),
    demoMode: ['1', 'true', 'yes'].includes((e.VITE_DEMO_MODE ?? '').trim().toLowerCase()),
    paystackPaymentLink: (e.VITE_PAYSTACK_PAYMENT_LINK ?? '').trim(),
    stripePaymentLink: (e.VITE_STRIPE_PAYMENT_LINK ?? '').trim(),
  };
}

/** True only when Supabase is configured and demo mode is not forced. */
export function backendEnabled(env: AppEnv = readEnv()): boolean {
  return !env.demoMode && !!env.supabaseUrl && !!env.supabaseAnonKey;
}
