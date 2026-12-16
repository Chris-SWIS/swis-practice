'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function StartTest({ testId, label = 'Start' }: { testId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true); setError('');
    const { data, error } = await createClient().rpc('start_test', { p_test: testId });
    if (error) { setError(error.message); setBusy(false); return; }
    router.push(`/test/${data}`);
  }
  return (
    <>
      <button onClick={go} disabled={busy}>{busy ? 'Opening…' : label}</button>
      {error && <div className="error small">{error}</div>}
    </>
  );
}
