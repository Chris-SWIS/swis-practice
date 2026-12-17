import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/supabase/server';
import { fmtDate, pct, PASS_LABELS, type Attempt } from '../../../lib/types';

export const dynamic = 'force-dynamic';

export default async function Results({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ show?: string }>;
}) {
  const { id } = await params;
  const { show } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.rpc('get_attempt', { p_attempt: id });
  if (error || !data) return <p className="error">That test could not be found.</p>;
  const a = data as Attempt;
  if (!a.submitted_at) redirect(`/test/${id}`);

  const someoneElse = a.student && user && a.student.email !== user.email;
  const missedOnly = show !== 'all';
  const list = missedOnly ? a.items.filter((i) => !i.is_correct) : a.items;
  const score = pct(a.correct_count ?? 0, a.question_count);
  const back = someoneElse ? (a.test_id ? `/instructor/tests/${a.test_id}` : '/instructor/students') : '/dashboard';

  return (
    <>
      <div className="grid2">
        <div className="card">
          {someoneElse && <div><strong>{a.student!.full_name || a.student!.email}</strong> <span className="muted small">{a.student!.email}</span></div>}
          <div className="muted small">{a.title} · {fmtDate(a.submitted_at)}</div>
          <div className="score">{score}%</div>
          <div>{a.correct_count} of {a.question_count} correct</div>
          <div className="row" style={{ marginTop: 16 }}><Link className="btn" href={back}>Back</Link></div>
        </div>
        <div className="card">
          <h2>By topic</h2>
          <table><tbody>{(a.by_category ?? []).map((c) => (
            <tr key={c.category}><td>{c.category}</td><td>{c.ok}/{c.n}</td>
              <td style={{ width: 110 }}><div className="bar"><span style={{ width: `${pct(c.ok, c.n)}%` }} /></div></td></tr>
          ))}</tbody></table>
        </div>
      </div>
      {a.review_mode === 'score_only' ? (
        <div className="card"><p className="muted">Your instructor will go over the answers for this test.</p></div>
      ) : (
        <div className="card">
          <div className="row">
            <h2 style={{ margin: 0 }}>{missedOnly ? 'Questions missed' : 'All questions'}</h2>
            <span className="spacer" />
            <Link href={missedOnly ? `?show=all` : `?show=missed`}>{missedOnly ? 'Show all questions' : 'Show only missed'}</Link>
          </div>
          {list.length === 0 && <p className="muted">Nothing missed. Nice work.</p>}
          {list.map((i) => (
            <div key={i.position} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 16 }}>
              <div className="row small">
                <strong>#{i.position}</strong>
                <span className={`pill ${i.is_correct ? 'good' : 'bad'}`}>{i.is_correct ? 'Correct' : i.chosen ? 'Wrong' : 'Not answered'}</span>
                {i.flagged && <span className="pill flag">Flagged</span>}
                <span className="pill">{i.category}</span>
                <span className="pill">{PASS_LABELS[i.pass_level] ?? i.pass_level}</span>
              </div>
              <div className="stem">{i.stem}</div>
              {i.options.map((o) => (
                <div key={o.key} className={`opt ${o.key === i.answer ? 'correct' : o.key === i.chosen ? 'wrong' : ''}`}>
                  <span className="k">{o.key}</span><span>{o.text}{o.key === i.chosen ? '  (chosen)' : ''}</span>
                </div>
              ))}
              <div className="explain">
                <div><strong>NEC 2023 {i.citation}</strong>{i.reference ? <span className="muted small"> · {i.reference}</span> : null}</div>
                {i.explanation && <div>{i.explanation}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
