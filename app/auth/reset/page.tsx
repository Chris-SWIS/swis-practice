'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export default function ResetPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().auth.updateUser({ password });
    if (error) setError(error.message);
    else router.replace('/dashboard');
  }
  return (
    <div className="card" style={{ maxWidth: 440, margin: '30px auto' }}>
      <h1>Choose a new password</h1>
      <form onSubmit={submit}>
        <label htmlFor="pw">New password</label>
        <input id="pw" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        {error && <div className="error">{error}</div>}
        <div style={{ marginTop: 18 }}><button type="submit">Save password</button></div>
      </form>
    </div>
  );
}
