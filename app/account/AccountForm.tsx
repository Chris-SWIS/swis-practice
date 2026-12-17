'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { MUNICIPALITIES } from '../../lib/types';

type P = { full_name: string; email: string; phone: string; licenses: Record<string, string> };

export default function AccountForm({ initial }: { initial: P }) {
  const router = useRouter();
  const [name, setName] = useState(initial.full_name);
  const [phone, setPhone] = useState(initial.phone);
  const [lic, setLic] = useState<Record<string, string>>(initial.licenses);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const cleaned = Object.fromEntries(Object.entries(lic).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim(), licenses: cleaned }).eq('id', u.user!.id);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Saved.' });
    if (!error) router.refresh();
  }
  return (
    <form onSubmit={save} className="card">
      <label htmlFor="n">Full name <span className="small muted">(as it should appear on certificates)</span></label>
      <input id="n" type="text" required value={name} onChange={(e) => setName(e.target.value)} />
      <label>Email</label>
      <div className="muted">{initial.email}</div>
      <label htmlFor="ph">Phone</label>
      <input id="ph" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
      <h2 style={{ marginTop: 24 }}>License numbers</h2>
      <p className="small muted">For CEU classes. Fill in each place where you hold a license. If you're taking the CEU but don't have that license yet, enter NONE-taking. Leave the rest blank.</p>
      <div className="grid2" style={{ gap: 12 }}>
        {MUNICIPALITIES.map((m) => (
          <div key={m}><label htmlFor={`l-${m}`}>{m}</label>
            <input id={`l-${m}`} type="text" value={lic[m] ?? ''} onChange={(e) => setLic({ ...lic, [m]: e.target.value })} /></div>))}
      </div>
      {msg && <div className={msg.ok ? 'notice' : 'error'}>{msg.text}</div>}
      <div style={{ marginTop: 16 }}><button type="submit">Save</button></div>
    </form>
  );
}
