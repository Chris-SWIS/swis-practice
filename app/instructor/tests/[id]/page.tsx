import Link from 'next/link';
import { headers } from 'next/headers';
import { createClient } from '../../../../lib/supabase/server';
import { fmtDate, pct } from '../../../../lib/types';
import TestSettings from './TestSettings';
import Assign from './Assign';
import ShareBox from './ShareBox';

export default async function TestDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: t }, { data: classes }, { data: assigns }, { data: attempts }] = await Promise.all([
    supabase.from('tests').select('*').eq('id', id).single(),
    supabase.from('classes').select('id, name').eq('archived', false).order('name'),
    supabase.from('test_assignments').select('class_id, closes_at').eq('test_id', id),
    supabase.from('attempts').select('id, user_id, started_at, submitted_at, correct_count, question_count')
      .eq('test_id', id).order('started_at', { ascending: false }),
  ]);
  if (!t) return <p className="error">Test not found.</p>;
  const userIds = [...new Set((attempts ?? []).map((a) => a.user_id))];
  const { data: people } = userIds.length
    ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  const done = (attempts ?? []).filter((a) => a.submitted_at);
  const avg = done.length ? Math.round(done.reduce((s, a) => s + pct(a.correct_count ?? 0, a.question_count), 0) / done.length) : null;

  return (
    <>
      <div className="row"><h1 style={{ margin: 0 }}>{t.title}{t.archived && <span className="pill" style={{ marginLeft: 10 }}>Archived</span>}</h1>
        <span className="spacer" /><Link className="btn ghost" href={`/instructor/tests/${t.id}/present`}>Show in class</Link></div>
      <p className="muted">{t.question_ids.length} questions · {t.time_limit_minutes ? `${t.time_limit_minutes} min` : 'untimed'} ·
        {' '}{t.max_attempts ? `${t.max_attempts} attempt${t.max_attempts > 1 ? 's' : ''}` : 'unlimited attempts'} ·
        {' '}{t.review_mode === 'full' ? 'students see answers after' : 'students see score only'}</p>
      <div className="grid2">
        <div className="card">
          <h2>Send to students</h2>
          {t.access_password
            ? <ShareBox link={`${origin}/t/${t.id}`} password={t.access_password} title={t.title} />
            : <p className="muted">No password set, so only classes below can take it. Add a password in Settings to send a link.</p>}
          <h2 style={{ marginTop: 20 }}>Assign to classes</h2>
          <Assign testId={t.id} classes={classes ?? []} assigned={assigns ?? []} />
        </div>
        <TestSettings test={t} />
      </div>
      <div className="card">
        <div className="row"><h2 style={{ margin: 0 }}>Results</h2><span className="spacer" />
          {avg !== null && <span className="muted">{done.length} submitted · average {avg}%</span>}
          {!!attempts?.length && <a href={`/instructor/tests/${t.id}/export`}>Download CSV</a>}</div>
        {!attempts?.length ? <p className="muted">Nobody has started this test yet.</p> : (
          <table style={{ marginTop: 12 }}>
            <thead><tr><th>Student</th><th>Started</th><th>Status</th><th>Score</th><th></th></tr></thead>
            <tbody>{attempts.map((a) => {
              const p = who.get(a.user_id);
              return (
                <tr key={a.id}>
                  <td>{p?.full_name || '—'}<div className="small muted">{p?.email}</div></td>
                  <td>{fmtDate(a.started_at)}</td>
                  <td>{a.submitted_at ? `Submitted ${fmtDate(a.submitted_at)}` : <span className="pill">In progress</span>}</td>
                  <td>{a.submitted_at ? `${pct(a.correct_count ?? 0, a.question_count)}% (${a.correct_count}/${a.question_count})` : ''}</td>
                  <td>{a.submitted_at && <Link href={`/results/${a.id}`}>View</Link>}</td>
                </tr>);
            })}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
