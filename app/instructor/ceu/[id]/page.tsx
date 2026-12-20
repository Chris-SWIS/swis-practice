import Link from 'next/link';
import { headers } from 'next/headers';
import { createClient } from '../../../../lib/supabase/server';
import { fmtDate, longDateShort } from '../../../../lib/types';
import { Review, SessionActions } from './Actions';

export const dynamic = 'force-dynamic';

export default async function CeuSession({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase.from('ceu_sessions').select('*, ceu_courses(title, hours)').eq('id', id).single();
  if (!s) return <p className="error">Class not found.</p>;
  const { data: rows } = await supabase.from('ceu_attendance').select('*').eq('session_id', id).order('signed_name');
  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name, email, phone').in('id', ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const course = s.ceu_courses as unknown as { title: string; hours: number };
  const h = await headers();
  const link = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}/ceu?code=${s.sign_in_code}`;
  const pending = (rows ?? []).filter((r) => r.status === 'pending').map((r) => r.id);
  return (
    <>
      <p className="small"><Link href="/instructor/ceu">← CEU classes</Link></p>
      <h1>{course.title}</h1>
      <p className="muted">{longDateShort(s.class_date)} · {s.location} · {course.hours} hours</p>
      <div className="grid2">
        <div className="card">
          <h2>Sign-in code</h2>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: 6 }}>{s.sign_in_code}</div>
          <p className="small muted">Students sign in to the site, open CEU, and enter this code. Or paste this link in the Zoom chat:</p>
          <p className="small"><code>{link}</code></p>
          <SessionActions sessionId={s.id} open={s.sign_in_open} pending={pending} />
        </div>
        <div className="card">
          <h2>Summary</h2>
          <p>{rows?.length ?? 0} signed in · {(rows ?? []).filter((r) => r.status === 'approved').length} approved · {pending.length} waiting</p>
          <p className="small muted">Approve only people who stayed for the whole class with their camera on. Approving issues a certificate number they can download and anyone can check at /verify.</p>
        </div>
      </div>
      <div className="card">
        <h2>Attendees</h2>
        {!rows?.length ? <p className="muted">Nobody has signed in yet.</p> : (
          <table>
            <thead><tr><th>Signed name</th><th>Account</th><th>License #</th><th>Signed</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((r) => {
              const p = who.get(r.user_id);
              return (
                <tr key={r.id}>
                  <td><strong>{r.signed_name}</strong></td>
                  <td className="small">{p?.full_name}<div className="muted">{p?.email}{p?.phone ? ` · ${p.phone}` : ''}</div></td>
                  <td>{r.license_no}</td>
                  <td className="small">{fmtDate(r.signed_at)}</td>
                  <td>{r.status === 'approved' ? <span className="pill">Approved</span> : r.status === 'rejected' ? <span className="pill">Rejected</span> : <span className="pill">Waiting</span>}
                    {r.certificate_no && <div className="small muted">{r.certificate_no}</div>}</td>
                  <td style={{ whiteSpace: 'nowrap' }} className="small">
                    <Review id={r.id} status={r.status} />
                    <div><a href={`/ceu/${r.id}/sign-in-sheet`}>Sheet</a>{r.status === 'approved' && <> · <a href={`/ceu/${r.id}/certificate`}>Certificate</a></>}</div>
                  </td>
                </tr>);
            })}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
