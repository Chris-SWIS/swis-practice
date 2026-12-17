import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import { fmtDate, pct, STATUS_LABELS } from '../../../lib/types';

export default async function Students({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const { class: classId } = await searchParams;
  const supabase = await createClient();
  const [{ data: classes }, { data: members }, { data: people }, { data: attempts }, { data: records }] = await Promise.all([
    supabase.from('classes').select('id, name').eq('archived', false).order('name'),
    classId ? supabase.from('class_members').select('user_id').eq('class_id', classId) : Promise.resolve({ data: null }),
    supabase.from('profiles').select('id, full_name, email, role').eq('role', 'student').order('full_name'),
    supabase.from('attempts').select('user_id, submitted_at, correct_count, question_count, test_id').not('submitted_at', 'is', null),
    supabase.from('student_records').select('user_id, status'),
  ]);
  const status = new Map((records ?? []).map((r) => [r.user_id, r.status]));
  const inClass = members ? new Set(members.map((m) => m.user_id)) : null;
  const stats = new Map<string, { tests: number; right: number; total: number; last: string }>();
  for (const a of attempts ?? []) {
    const s = stats.get(a.user_id) ?? { tests: 0, right: 0, total: 0, last: '' };
    s.tests++; s.right += a.correct_count ?? 0; s.total += a.question_count;
    if (a.submitted_at! > s.last) s.last = a.submitted_at!;
    stats.set(a.user_id, s);
  }
  const list = (people ?? []).filter((p) => !inClass || inClass.has(p.id));
  return (
    <div className="card">
      <div className="row">
        <h2 style={{ margin: 0 }}>Students</h2><span className="spacer" />
        <span className="small muted">Class:</span>
        <Link href="/instructor/students" className={!classId ? 'pill good' : 'pill'}>All</Link>
        {(classes ?? []).map((c) => <Link key={c.id} href={`?class=${c.id}`} className={classId === c.id ? 'pill good' : 'pill'}>{c.name}</Link>)}
        <a href={`/instructor/students/export${classId ? `?class=${classId}` : ''}`}>Download roster (CSV)</a>
      </div>
      {!list.length ? <p className="muted">No students yet.</p> : (
        <table style={{ marginTop: 12 }}>
          <thead><tr><th>Student</th><th>Status</th><th>Tests submitted</th><th>Overall</th><th>Last test</th></tr></thead>
          <tbody>{list.map((p) => {
            const s = stats.get(p.id);
            return (
              <tr key={p.id}>
                <td><Link href={`/instructor/students/${p.id}`}>{p.full_name || p.email}</Link><div className="small muted">{p.email}</div></td>
                <td className="small">{STATUS_LABELS[status.get(p.id) ?? 'active']}</td>
                <td>{s?.tests ?? 0}</td>
                <td>{s ? <div className="row" style={{ flexWrap: 'nowrap' }}><span style={{ width: 44 }}>{pct(s.right, s.total)}%</span>
                  <div className="bar" style={{ flex: 1 }}><span style={{ width: `${pct(s.right, s.total)}%` }} /></div></div> : '—'}</td>
                <td>{s ? fmtDate(s.last) : '—'}</td>
              </tr>);
          })}</tbody>
        </table>
      )}
    </div>
  );
}
