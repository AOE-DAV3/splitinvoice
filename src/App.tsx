import { useCallback, useEffect, useState } from 'react';
import ClientView from './components/ClientView';
import Editor from './components/Editor';
import Header from './components/Header';
import Login from './components/Login';
import SettingsPage from './components/SettingsPage';
import { getBackend, type Session, type Usage } from './lib/backend';
import { backendEnabled } from './lib/env';
import { parsePortalHash } from './lib/token';
import './styles.css';

const VIEW_PREFIX = '#/view/';
const INVOICE_PREFIX = '#/invoice/';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [usage, setUsage] = useState<Usage | null>(null);
  const backend = getBackend();

  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const refreshSession = useCallback(async () => setSession(await backend.getSession()), [backend]);
  const [usageError, setUsageError] = useState('');
  const refreshUsage = useCallback(async () => {
    try {
      setUsage(await backend.getUsage());
      setUsageError('');
    } catch (e) {
      setUsage(null);
      setUsageError(e instanceof Error ? e.message : 'Could not load usage.');
    }
  }, [backend]);

  useEffect(() => {
    void refreshSession();
    void refreshUsage();
  }, [refreshSession, refreshUsage]);

  // Client-facing portal: no login, no owner chrome.
  if (hash.startsWith(VIEW_PREFIX)) return <ClientView encoded={hash.slice(VIEW_PREFIX.length)} />;
  if (hash.startsWith(INVOICE_PREFIX)) return <ClientView token={parsePortalHash(hash)} />;

  if (session === undefined) return <main><p className="muted">Loading...</p></main>;
  const needsLogin = backendEnabled() && !session;
  const route = needsLogin || hash === '#/login' ? 'login' : hash === '#/settings' ? 'settings' : 'home';

  return (
    <>
      <Header session={session} usage={usage} onSignOut={async () => {
        await backend.signOut();
        await refreshSession();
        location.hash = '#/login';
      }} />
      <main>
        {usageError && <div className="notice" role="alert">{usageError}. Your invoice count may be out of date.</div>}
        {route === 'login' && <Login session={session} onDone={async () => {
          await refreshSession();
          await refreshUsage();
          location.hash = '#/';
        }} />}
        {route === 'settings' && <SettingsPage />}
        {route === 'home' && <Editor usage={usage} onUsageChange={refreshUsage} />}
      </main>
    </>
  );
}
