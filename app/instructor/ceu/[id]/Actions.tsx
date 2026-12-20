'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';

export function Review({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function review(approve: boolean) {
    setBusy(true);
    const { error } = await createClient().rpc('ceu_review', { p_attendance: id, p_approve: approve });
    setBusy(false);
    if (error) setError(error.message); else router.refresh();
  }
  return (
    <div className="row" style={{ gap: 6 }}>
      {status !== 'approved' && <button disabled={busy} onClick={() => review(true)}>Approve</button>}
      {status !== 'rejected' && <button className="ghost" disabled={busy} onClick={() => review(false)}>Reject</button>}
      {error && <span className="error">{error}</span>}
    </div>
  );
}

export function SessionActions({ sessionId, open, pending }: { sessionId: string; open: boolean; pending: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    setBusy(true);
    const { error } = await createClient().from('ceu_sessions').update({ sign_in_open: !open }).eq('id', sessionId);
    setBusy(false);
    if (error) setError(error.message); else router.refresh();
  }
  async function approveAll() {
    setBusy(true);
    const supabase = createClient();
    for (const id of pending) {
      const { error } = await supabase.rpc('ceu_review', { p_attendance: id, p_approve: true });
      if (error) { setError(error.message); break; }
    }
    setBusy(false);
    router.refresh();
  }
  return (
    <div className="row">
      <button className="ghost" disabled={busy} onClick={toggle}>{open ? 'Close sign-in' : 'Reopen sign-in'}</button>
      {pending.length > 0 && <button disabled={busy} onClick={approveAll}>Approve all {pending.length} waiting</button>}
      {error && <span className="error">{error}</span>}
    </div>
  );
}
