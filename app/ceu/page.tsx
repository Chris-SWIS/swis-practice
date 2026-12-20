import { getProfile } from '../../lib/supabase/server';
import { longDateShort } from '../../lib/types';
import SignIn from './SignIn';

export const dynamic = 'force-dynamic';

type Row = { id: string; title: string; class_date: string; hours: number; status: string; certificate_no: string | null };

export default async function CeuPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const { supabase, user } = await getProfile();
  const [{ data: rows }, { data: me }] = await Promise.all([
    supabase.rpc('my_ceu'),
    supabase.from('profiles').select('full_name, licenses').eq('id', user!.id).single(),
  ]);
  const list = (rows ?? []) as Row[];
  return (
    <>
      <h1>CEU classes</h1>
      <div className="card">
        <h2>Sign in to today's class</h2>
        <p className="small muted">Enter the code your instructor gives you in class. This takes the place of the Dropbox Sign form.</p>
        <SignIn initialCode={code ?? ''} fullName={me?.full_name ?? ''} licenses={(me?.licenses ?? {}) as Record<string, string>} />
      </div>
      <div className="card">
        <h2>Your CEU classes and certificates</h2>
        {list.length === 0 ? <p className="muted">Nothing yet. Classes you sign in to show up here.</p> : (
          <table>
            <thead><tr><th>Class</th><th>Date</th><th>Hours</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.title}</strong>{r.certificate_no && <div className="small muted">Certificate No. {r.certificate_no}</div>}</td>
                <td>{longDateShort(r.class_date)}</td>
                <td>{r.hours}</td>
                <td>{r.status === 'approved' ? <span className="pill">Approved</span>
                  : r.status === 'rejected' ? <span className="pill">Not approved, call the office</span>
                  : <span className="pill">Waiting for instructor</span>}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <a href={`/ceu/${r.id}/sign-in-sheet`}>Sign-in sheet</a>
                  {r.status === 'approved' && <> · <a className="btn" href={`/ceu/${r.id}/certificate`}>Download certificate</a></>}
                </td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
