import Link from 'next/link';
import { createClient } from '../../../../lib/supabase/server';
import { fmtDate } from '../../../../lib/types';
import ClassActions from './ClassActions';

export default async function ClassDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: c }, { data: members }, { data: assigns }] = await Promise.all([
    supabase.from('classes').select('*').eq('id', id).single(),
    supabase.from('class_members').select('user_id, joined_at').eq('class_id', id).order('joined_at'),
    supabase.from('test_assignments').select('test_id, closes_at, tests(title)').eq('class_id', id),
  ]);
  if (!c) return <p className="error">Class not found.</p>;
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name, email').in('id', ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  return (
    <>
      <h1>{c.name}{c.archived && <span className="pill" style={{ marginLeft: 10 }}>Archived</span>}</h1>
      <div className="grid2">
        <div className="card">
          <h2>Class code</h2>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 4 }}>{c.join_code}</div>
          <p className="small muted">Students sign in, then enter this code on their My tests page.</p>
          <ClassActions classId={c.id} archived={c.archived} />
        </div>
        <div className="card">
          <h2>Tests assigned</h2>
          {!assigns?.length ? <p className="muted">None yet. Open a test to assign it to this class.</p> : (
            <ul>{assigns.map((a) => (
              <li key={a.test_id}><Link href={`/instructor/tests/${a.test_id}`}>{(a.tests as unknown as { title: string })?.title}</Link>
                {a.closes_at && <span className="small muted"> · closes {fmtDate(a.closes_at)}</span>}</li>))}</ul>
          )}
        </div>
      </div>
      <div className="card">
        <h2>Students ({members?.length ?? 0})</h2>
        {!members?.length ? <p className="muted">Nobody has joined yet.</p> : (
          <table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th></th></tr></thead>
            <tbody>{members.map((m) => (
              <tr key={m.user_id}>
                <td>{who.get(m.user_id)?.full_name || '—'}</td>
                <td>{who.get(m.user_id)?.email}</td>
                <td>{fmtDate(m.joined_at)}</td>
                <td><ClassActions classId={c.id} removeUser={m.user_id} /></td>
              </tr>))}</tbody></table>
        )}
      </div>
    </>
  );
}
