'use client';
import { useState } from 'react';
import { createClient } from '../../lib/supabase/client';

type Mode = 'signin' | 'signup' | 'forgot';

function nextPath() {
  const n = new URLSearchParams(window.location.search).get('next') || '';
  return n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard';
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const supabase = createClient();
    const origin = window.location.origin;
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign(nextPath());
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath())}` },
        });
        if (error) throw error;
        if (data.session) window.location.assign(nextPath());
        else setNotice('Check your email for a link to confirm your account, then sign in.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/auth/reset` });
        if (error) throw error;
        setNotice('If that email has an account, a reset link is on its way.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 440, margin: '30px auto' }}>
      <h1>{mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create your account' : 'Reset your password'}</h1>
      <form onSubmit={submit}>
        {mode === 'signup' && (<><label htmlFor="name">Full name</label>
          <input id="name" type="text" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></>)}
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        {mode !== 'forgot' && (<><label htmlFor="pw">Password</label>
          <input id="pw" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></>)}
        {error && <div className="error">{error}</div>}
        {notice && <div className="notice">{notice}</div>}
        <div style={{ marginTop: 18 }}>
          <button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
          </button>
        </div>
      </form>
      <p className="small muted" style={{ marginTop: 18 }}>
        {mode !== 'signin' && <><button className="link" onClick={() => setMode('signin')}>Back to sign in</button><br /></>}
        {mode !== 'signup' && <><button className="link" onClick={() => setMode('signup')}>New student? Create an account</button><br /></>}
        {mode === 'signin' && <button className="link" onClick={() => setMode('forgot')}>Forgot password?</button>}
      </p>
    </div>
  );
}
