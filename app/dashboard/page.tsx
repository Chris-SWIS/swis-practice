import Link from 'next/link';
import { requireUser } from '../../lib/supabase/server';
import NewTestForm from './NewTestForm';
import { pct, type Catalog } from '../../lib/types';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { data: catalog }, { data: attempts }, { data: progress }] = await Promise.all([
    supabase.from('profiles').select('full_name, role').eq('id', user!.id).single(),
    supabase.rpc('practice_catalog'),
    supabase.from('attempts').select('id, title, question_count, started_at, submitted_at, correct_count')
      .eq('user_id', user!.id).order('started_at', { ascending: false }).limit(25),
    supabase.rpc('my_progress'),
  ]);
  const prog = (progress ?? []) as { category: string; answered: number; correct: number }[];
  const firstName = (profile?.full_name || '').split(' ')[0];

  return (
    <>
      <h1>{firstName ? `Welcome back, ${firstName}` : 'Welcome'}</h1>
      <div className="grid2">
        <div className="card">
          <h2>Start a practice test</h2>
          {catalog ? <NewTestForm catalog={catalog as Catalog} /> : <p className="error">Could not load the question bank.</p>}
        </div>
        <div className="card">
          <h2>How you're doing</h2>
          {prog.length === 0 ? <p className="muted">Finish a test and your scores by topic show up here.</p> : (
            <table>
              <thead><tr><th>Topic</th><th>Right</th><th></th></tr></thead>
              <tbody>{prog.map((p) => (
                <tr key={p.category}>
                  <td>{p.category}</td>
                  <td>{p.correct}/{p.answered}</td>
                  <td style={{ width: 110 }}><div className="bar"><span style={{ width: `${pct(p.correct, p.answered)}%` }} /></div></td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="card">
        <h2>My tests</h2>
        {!attempts?.length ? <p className="muted">No tests yet.</p> : (
          <table>
            <thead><tr><th>Started</th><th>Test</th><th>Questions</th><th>Score</th><th></th></tr></thead>
            <tbody>{attempts.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.started_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })}</td>
                <td>{a.title}</td>
                <td>{a.question_count}</td>
                <td>{a.submitted_at ? `${pct(a.correct_count ?? 0, a.question_count)}%` : <span className="pill">In progress</span>}</td>
                <td>{a.submitted_at ? <Link href={`/results/${a.id}`}>Review</Link> : <Link href={`/test/${a.id}`}>Resume</Link>}</td>
              </tr>))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
