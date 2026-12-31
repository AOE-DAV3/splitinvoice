import { useState } from 'react';
import { getBackend, type Session } from '../lib/backend';
import { backendEnabled } from '../lib/env';

export default function Login({ session, onDone }: { session: Session | null; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (!backendEnabled()) {
    return (
      <section>
        <h2>Sign in</h2>
        <p className="muted">Demo mode: data stays in this browser. No account is needed.</p>
        <a className="btn" href="#/">Back to invoices</a>
      </section>
    );
  }
  if (session) {
    return (
      <section>
        <h2>Signed in</h2>
        <p>{session.email}</p>
        <button type="button" onClick={onDone}>Continue</button>
      </section>
    );
  }

  const run = async (fn: () => Promise<{ ok: boolean; message?: string }>, okMsg: string) => {
    setBusy(true);
    setMsg('');
    const r = await fn();
    setBusy(false);
    if (r.ok) {
      setMsg(okMsg);
      if (okMsg === '') onDone();
    } else setMsg(r.message ?? 'Sign in failed.');
  };
  const b = getBackend();

  return (
    <section>
      <h2>Sign in</h2>
      <form onSubmit={(e) => e.preventDefault()}>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="button" disabled={busy || !email} onClick={() => run(() => b.signInWithMagicLink(email), 'Check your email for the sign-in link.')}>
          Email me a magic link
        </button>
        <h3>Or use a password</h3>
        <label>
          Password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || !email || !password} onClick={() => run(() => b.signInWithPassword(email, password), '')}>
          Sign in
        </button>
      </form>
      {msg && <div className="notice" role="status">{msg}</div>}
    </section>
  );
}
