import type { Session, Usage } from '../lib/backend';
import { backendEnabled } from '../lib/env';
import { usageLabel } from '../lib/limits';

type Props = { session: Session | null; usage: Usage | null; onSignOut: () => void };

export default function Header({ session, usage, onSignOut }: Props) {
  return (
    <header className="topbar">
      <a className="brand" href="#/">SplitInvoice</a>
      <nav>
        <a href="#/">Invoices</a>
        <a href="#/settings">Settings</a>
        {backendEnabled() && (session ? (
          <button type="button" onClick={onSignOut}>Sign out</button>
        ) : (
          <a href="#/login">Sign in</a>
        ))}
      </nav>
      {usage && <span className="usage" aria-label="Usage">{usageLabel(usage.count, usage.unlocked, usage.limit)}</span>}
      {!backendEnabled() && <div className="banner">Demo mode: data stays in this browser</div>}
    </header>
  );
}
