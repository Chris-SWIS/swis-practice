import Link from 'next/link';
import { createClient } from '../../../../lib/supabase/server';
import { fmtDate } from '../../../../lib/types';
import Editor from './Editor';

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: q }, { data: edits }] = await Promise.all([
    supabase.from('questions').select('*').eq('id', id).single(),
    supabase.from('question_edits').select('id, edited_by, edited_at, reason, before, after').eq('question_id', id).order('edited_at', { ascending: false }),
  ]);
  if (!q) return <p className="error">Question not found.</p>;
  const ids = [...new Set((edits ?? []).map((e) => e.edited_by).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name, email').in('id', ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]));
  const show = (v: unknown) => typeof v === 'string' ? v : Array.isArray(v) ? v.map((o: { key: string; text: string }) => `${o.key}. ${o.text}`).join('  |  ') : JSON.stringify(v);
  return (
    <>
      <div className="row"><h1 style={{ margin: 0 }}>{q.id}</h1><span className="spacer" /><Link href="/instructor/questions">Back to question bank</Link></div>
      <p className="small muted">Source: {q.source}{q.source_page ? `, page ${q.source_page}` : ''}{q.source_question ? `, question ${q.source_question}` : ''} · version {q.version_id}</p>
      <Editor q={q} />
      <div className="card">
        <h2>Change history</h2>
        {!edits?.length ? <p className="muted">No changes since it was loaded from the B78.2 bank.</p> : edits.map((e) => (
          <div key={e.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
            <div className="small"><strong>{fmtDate(e.edited_at)}</strong> · {who.get(e.edited_by!) ?? 'unknown'} · “{e.reason}”</div>
            {Object.keys(e.after as object).map((k) => (
              <div key={k} className="small" style={{ marginTop: 4 }}>
                <strong>{k}</strong>: <span style={{ textDecoration: 'line-through', color: 'var(--bad)' }}>{show((e.before as Record<string, unknown>)[k])}</span>
                {' → '}<span style={{ color: 'var(--good)' }}>{show((e.after as Record<string, unknown>)[k])}</span>
              </div>))}
          </div>))}
      </div>
    </>
  );
}
