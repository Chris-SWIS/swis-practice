import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/supabase/server';
import { pct, PASS_LABELS, type Attempt } from '../../../lib/types';

export const dynamic = 'force-dynamic';

export default async function Results({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ show?: string }>;
}) {
  const { id } = await params;
  const { show } = await searchParams;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('get_attempt', { p_attempt: id });
  if (error || !data) return <p className="error">That test could not be found.</p>;
  const a = data as Attempt;
  if (!a.submitted_at) redirect(`/test/${id}`);

  const byCat = new Map<string, { n: number; ok: number }>();
  for (const i of a.items) {
    const c = byCat.get(i.category) ?? { n: 0, ok: 0 };
    c.n++; if (i.is_correct) c.ok++;
    byCat.set(i.category, c);
  }
  const missedOnly = show !== 'all';
  const list = missedOnly ? a.items.filter((i) => !i.is_correct) : a.items;
  const score = pct(a.correct_count ?? 0, a.question_count);

  return (
    <>
      <div className="grid2">
        <div className="card">
          <div className="muted small">{a.title} · {new Date(a.submitted_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })}</div>
          <div className="score">{score}%</div>
          <div>{a.correct_count} of {a.question_count} correct</div>
          <div className="row" style={{ marginTop: 16 }}><Link className="btn" href="/dashboard">Back to my tests</Link></div>
        </div>
        <div className="card">
          <h2>By topic</h2>
          <table><tbody>{[...byCat].map(([cat, c]) => (
            <tr key={cat}><td>{cat}</td><td>{c.ok}/{c.n}</td>
              <td style={{ width: 110 }}><div className="bar"><span style={{ width: `${pct(c.ok, c.n)}%` }} /></div></td></tr>
          ))}</tbody></table>
        </div>
      </div>
      <div className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>{missedOnly ? 'Questions you missed' : 'All questions'}</h2>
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
                <span className="k">{o.key}</span><span>{o.text}{o.key === i.chosen ? '  (your answer)' : ''}</span>
              </div>
            ))}
            <div className="explain">
              <div><strong>NEC 2023 {i.citation}</strong>{i.reference ? <span className="muted small"> · {i.reference}</span> : null}</div>
              {i.explanation && <div>{i.explanation}</div>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
