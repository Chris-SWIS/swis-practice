'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

type Session = { session_id: string; title: string; class_date: string; hours: number; location: string;
  municipality: string; attestations: string[]; already_signed: boolean };

export default function SignIn({ initialCode, fullName, licenses }: { initialCode: string; fullName: string; licenses: Record<string, string> }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [session, setSession] = useState<Session | null>(null);
  const [name, setName] = useState(fullName);
  const [license, setLicense] = useState('');
  const [checks, setChecks] = useState<boolean[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function look(c = code) {
    setMsg(null);
    const { data, error } = await createClient().rpc('ceu_session_by_code', { p_code: c });
    if (error || !data) { setSession(null); setMsg({ ok: false, text: 'That code is not open for sign-in. Check it with your instructor.' }); return; }
    const s = data as Session;
    setSession(s);
    setChecks(s.attestations.map(() => false));
    setLicense(licenses[s.municipality] ?? '');
  }
  useEffect(() => { if (initialCode) look(initialCode); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function sign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().rpc('ceu_sign_in', {
      p_code: code, p_signed_name: name, p_license_no: license, p_attested: checks.every(Boolean),
    });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setSession(null); setCode('');
    setMsg({ ok: true, text: "You're signed in. Your certificate will be ready to download here once your instructor approves attendance." });
    router.refresh();
  }

  if (!session) return (
    <form onSubmit={(e) => { e.preventDefault(); look(); }} className="row">
      <input type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Class code"
        style={{ width: 160, textTransform: 'uppercase' }} maxLength={12} />
      <button type="submit" disabled={!code.trim()}>Continue</button>
      {msg && <span className={msg.ok ? 'notice' : 'error'} style={{ margin: 0 }}>{msg.text}</span>}
    </form>
  );

  const date = new Date(`${session.class_date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  if (session.already_signed) return <p className="notice">You already signed in to {session.title} on {date}. See it in the list below.</p>;
  return (
    <form onSubmit={sign} style={{ maxWidth: 620 }}>
      <table className="small" style={{ marginBottom: 12 }}><tbody>
        <tr><td className="muted">Course</td><td><strong>{session.title}</strong></td></tr>
        <tr><td className="muted">Date</td><td>{date}</td></tr>
        <tr><td className="muted">Duration</td><td>{session.hours} hours</td></tr>
        <tr><td className="muted">Location</td><td>{session.location}</td></tr>
        <tr><td className="muted">Provider</td><td>SWIS Training</td></tr>
      </tbody></table>
      <p>By my electronic signature below I attest that I have:</p>
      {session.attestations.map((a, i) => (
        <label key={i} className="row" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
          <input type="checkbox" checked={checks[i] ?? false} onChange={(e) => setChecks(checks.map((c, j) => (j === i ? e.target.checked : c)))} />
          <span>{a}</span>
        </label>
      ))}
      <div className="grid2" style={{ marginTop: 12 }}>
        <label>Your full name, typed as your signature
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} />
        </label>
        <label>{session.municipality} license #
          <input type="text" value={license} onChange={(e) => setLicense(e.target.value)} required placeholder="Number, or NONE-taking" />
        </label>
      </div>
      {name.trim().length >= 3 && <p className="small muted">Signature: <span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 20, color: '#20468c' }}>{name}</span></p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button type="submit" disabled={busy || !checks.every(Boolean) || name.trim().length < 3 || !license.trim()}>Sign and submit</button>
        <button type="button" className="ghost" onClick={() => setSession(null)}>Cancel</button>
      </div>
      {msg && <p className={msg.ok ? 'notice' : 'error'}>{msg.text}</p>}
    </form>
  );
}
