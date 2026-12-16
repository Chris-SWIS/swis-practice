import Link from 'next/link';
import { createClient } from '../../lib/supabase/server';
import { fmtDate } from '../../lib/types';
import NewClass from './NewClass';

export default async function Instructor() {
  const supabase = await createClient();
  const [{ data: tests }, { data: classes }, { data: attempts }] = await Promise.all([
    supabase.from('tests').select('id, title, question_ids, time_limit_minutes, access_password, created_at, archived, test_assignments(class_id)')
      .order('created_at', { ascending: false }),
    supabase.from('classes').select('id, name, join_code, archived, class_members(count)').order('created_at', { ascending: false }),
    supabase.from('attempts').select('test_id, submitted_at').not('test_id', 'is', null),
  ]);
  const counts = new Map<string, number>();
  for (const a of attempts ?? []) if (a.submitted_at) counts.set(a.test_id!, (counts.get(a.test_id!) ?? 0) + 1);
  const active = (tests ?? []).filter((t) => !t.archived);
  const archived = (tests ?? []).filter((t) => t.archived);

  return (
    <>
      <div className="card">
        <div className="row"><h2 style={{ margin: 0 }}>Tests</h2><span className="spacer" />
          <Link className="btn" href="/instructor/tests/new">New test</Link></div>
        {active.length === 0 ? <p className="muted">No tests yet. Make one with New test.</p> : (
          <table style={{ marginTop: 12 }}>
            <thead><tr><th>Test</th><th>Questions</th><th>Time</th><th>Access</th><th>Submitted</th></tr></thead>
            <tbody>{active.map((t) => (
              <tr key={t.id}>
                <td><Link href={`/instructor/tests/${t.id}`}><strong>{t.title}</strong></Link>
                  <div className="small muted">{fmtDate(t.created_at)}</div></td>
                <td>{t.question_ids.length}</td>
                <td>{t.time_limit_minutes ? `${t.time_limit_minutes} min` : 'Untimed'}</td>
                <td className="small">{[t.access_password ? 'Link + password' : '',
                  t.test_assignments?.length ? `${t.test_assignments.length} class${t.test_assignments.length > 1 ? 'es' : ''}` : '']
                  .filter(Boolean).join(', ') || <span className="muted">Not shared</span>}</td>
                <td>{counts.get(t.id) ?? 0}</td>
              </tr>))}</tbody>
          </table>
        )}
        {archived.length > 0 && <p className="small muted">Archived: {archived.map((t, i) => (
          <span key={t.id}>{i ? ', ' : ''}<Link href={`/instructor/tests/${t.id}`}>{t.title}</Link></span>))}</p>}
      </div>
      <div className="card">
        <h2>Classes</h2>
        <p className="small muted">Optional. Students who enter a class code see every test assigned to that class, without needing each test's password.</p>
        {(classes ?? []).length > 0 && (
          <table style={{ marginBottom: 16 }}>
            <thead><tr><th>Class</th><th>Code</th><th>Students</th></tr></thead>
            <tbody>{(classes ?? []).map((c) => (
              <tr key={c.id} style={c.archived ? { opacity: 0.5 } : undefined}>
                <td><Link href={`/instructor/classes/${c.id}`}>{c.name}</Link>{c.archived && ' (archived)'}</td>
                <td><code style={{ fontSize: 17, letterSpacing: 2 }}>{c.join_code}</code></td>
                <td>{(c.class_members as unknown as { count: number }[])?.[0]?.count ?? 0}</td>
              </tr>))}</tbody>
          </table>
        )}
        <NewClass />
      </div>
    </>
  );
}
