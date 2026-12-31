import { useEffect, useState } from 'react';
import PayeeSettings from './PayeeSettings';
import { getBackend } from '../lib/backend';
import { emptyPayee } from '../lib/storage';
import type { Payee } from '../types';

export default function SettingsPage() {
  const [payee, setPayee] = useState<Payee>(emptyPayee);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState('');
  const backend = getBackend();

  useEffect(() => {
    backend.loadProfile().then((p) => {
      setPayee(p);
      setLoaded(true);
    });
  }, [backend]);

  const save = async () => {
    const r = await backend.saveProfile(payee);
    setMsg(r.ok ? 'Saved.' : r.message ?? 'Could not save settings.');
  };

  return (
    <section>
      <h2>Payment settings</h2>
      <p className="muted">
        {backend.kind === 'supabase'
          ? 'Shown to your clients on the invoice page.'
          : 'Stored in this browser only. Included in links you share, so clients can pay you.'}
      </p>
      {loaded && <PayeeSettings payee={payee} onChange={(p) => { setPayee(p); setMsg(''); }} />}
      <button type="button" onClick={save}>Save settings</button>
      {msg && <span role="status" className="muted">{msg}</span>}
    </section>
  );
}
