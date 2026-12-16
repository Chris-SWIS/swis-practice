'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function JoinClass() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function join(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await createClient().rpc('join_class', { p_code: code });
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: `You joined ${data}.` }); setCode(''); router.refresh(); }
  }
  return (
    <form onSubmit={join} className="row">
      <span className="small muted">Have a class code?</span>
      <input type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123"
        style={{ width: 130, textTransform: 'uppercase' }} maxLength={12} />
      <button className="ghost" type="submit" disabled={!code.trim()}>Join class</button>
      {msg && <span className={msg.ok ? 'notice' : 'error'} style={{ margin: 0 }}>{msg.text}</span>}
    </form>
  );
}
