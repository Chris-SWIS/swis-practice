import Link from 'next/link';
import { getProfile } from '../../lib/supabase/server';
import JoinClass from './JoinClass';
import StartTest from './StartTest';
import { fmtDate, isStaff, pct, type MyTest } from '../../lib/types';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const { supabase, user, profile } = await getProfile();
  const [{ data: tests }, { data: attempts }, { data: progress }] = await Promise.all([
    supabase.rpc('my_tests'),
    supabase.from('attempts').select('id, title, question_count, started_at, submitted_at, correct_count')
      .eq('user_id', user!.id).order('started_at', { ascending: false }).limit(50),
    supabase.rpc('my_progress'),
  ]);
  const list = (tests ?? []) as MyTest[];
  const prog = (progress ?? []) as { category: string; answered: number; correct: number }[];
  const firstName = (profile?.full_name || '').split(' ')[0];
  const now = Date.now();

  return (
    <>
      <h1>{firstName ? `Welcome, ${firstName}` : 'Welcome'}</h1>
      {isStaff(profile?.role) && (
        <div className="notice">You're an instructor. Make tests and classes on the <Link href="/instructor">Instructor page</Link>.</div>
      )}
      <div className="card">
        <h2>Your tests</h2>
        {list.length === 0 ? (
          <p className="muted">No tests yet. Your instructor will send you a test link and password, or a class code to enter below.</p>
        ) : (
          <table>
            <thead><tr><th>Test</th><th>Questions</th><th>Time</th><th>Best score</th><th></th></tr></thead>
            <tbody>{list.map((t) => {
              const notOpen = t.opens_at && new Date(t.opens_at).getTime() > now;
              const closed = t.closes_at && new Date(t.closes_at).getTime() <= now;
              const usedUp = t.max_attempts !== null && t.attempts_used >= t.max_attempts && !t.in_progress;
              return (
                <tr key={t.id}>
                  <td><strong>{t.title}</strong>{t.class_names && <div className="small muted">{t.class_names}</div>}
                    {t.closes_at && <div className="small muted">Due {fmtDate(t.closes_at)}</div>}</td>
                  <td>{t.question_count}</td>
                  <td>{t.time_limit_minutes ? `${t.time_limit_minutes} min` : 'Untimed'}</td>
                  <td>{t.best_pct !== null ? `${t.best_pct}%` : '—'}</td>
                  <td style={{ textAlign: 'right' }}>
                    {t.in_progress ? <Link className="btn" href={`/test/${t.in_progress}`}>Resume</Link>
                      : notOpen ? <span className="pill">Opens {fmtDate(t.opens_at!)}</span>
                      : closed ? <span className="pill">Closed</span>
                      : usedUp ? <span className="pill">Done</span>
                      : <StartTest testId={t.id} label={t.attempts_used ? 'Retake' : 'Start'} />}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        )}
        <div style={{ marginTop: 18 }}><JoinClass /></div>
      </div>
      <div className="grid2">
        <div className="card">
          <h2>Past results</h2>
          {!attempts?.filter((a) => a.submitted_at).length ? <p className="muted">Nothing submitted yet.</p> : (
            <table><tbody>{attempts.filter((a) => a.submitted_at).map((a) => (
              <tr key={a.id}>
                <td>{a.title}<div className="small muted">{fmtDate(a.submitted_at!)}</div></td>
                <td>{pct(a.correct_count ?? 0, a.question_count)}%</td>
                <td><Link href={`/results/${a.id}`}>Review</Link></td>
              </tr>))}</tbody></table>
          )}
        </div>
        <div className="card">
          <h2>How you're doing by topic</h2>
          {prog.length === 0 ? <p className="muted">Shows up after your first test.</p> : (
            <table><tbody>{prog.map((p) => (
              <tr key={p.category}>
                <td>{p.category}</td>
                <td>{p.correct}/{p.answered}</td>
                <td style={{ width: 110 }}><div className="bar"><span style={{ width: `${pct(p.correct, p.answered)}%` }} /></div></td>
              </tr>))}</tbody></table>
          )}
        </div>
      </div>
    </>
  );
}
