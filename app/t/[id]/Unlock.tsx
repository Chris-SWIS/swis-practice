'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export default function Unlock({ testId, hasAccess }: { testId: string; hasAccess: boolean }) {
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const supabase = createClient();
    if (!hasAccess) {
      const { error } = await supabase.rpc('unlock_test', { p_test: testId, p_password: pw });
      if (error) { setError(error.message); setBusy(false); return; }
    }
    const { data, error } = await supabase.rpc('start_test', { p_test: testId });
    if (error) { setError(error.message); setBusy(false); return; }
    router.push(`/test/${data}`);
  }
  return (
    <form onSubmit={go}>
      {!hasAccess && (<><label htmlFor="pw">Test password</label>
        <input id="pw" type="text" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" /></>)}
      {error && <div className="error">{error}</div>}
      <div style={{ marginTop: 16 }}><button type="submit" disabled={busy}>{busy ? 'Opening…' : 'Start test'}</button></div>
      <p className="small muted" style={{ marginTop: 12 }}>Answers save as you go. If you close the page, open this link again to pick up where you left off.</p>
    </form>
  );
}
