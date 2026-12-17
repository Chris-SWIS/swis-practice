import Link from 'next/link';
import { createClient } from '../../../../lib/supabase/server';
import { fmtDate, pct, PASS_LABELS, MUNICIPALITIES, STATUS_LABELS } from '../../../../lib/types';
import RecordPanel from './RecordPanel';

type Row = { is_correct: boolean | null; category: string; pass_level: string };

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: p }, { data: attempts }, { data: items }, { data: classes }, { data: record }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, licenses, created_at').eq('id', id).single(),
    supabase.from('attempts').select('id, title, started_at, submitted_at, correct_count, question_count')
      .eq('user_id', id).order('started_at', { ascending: false }),
    supabase.from('attempt_items').select('is_correct, category:snapshot->>category, pass_level:snapshot->>pass_level, attempts!inner(user_id, submitted_at)')
      .eq('attempts.user_id', id).not('attempts.submitted_at', 'is', null).range(0, 9999),
    supabase.from('class_members').select('classes(name)').eq('user_id', id),
    supabase.from('student_records').select('status, exam_date, notes').eq('user_id', id).maybeSingle(),
  ]);
  if (!p) return <p className="error">Student not found.</p>;
  const group = (key: 'category' | 'pass_level') => {
    const m = new Map<string, { n: number; ok: number }>();
    for (const r of (items ?? []) as unknown as Row[]) {
      const g = m.get(r[key]) ?? { n: 0, ok: 0 }; g.n++; if (r.is_correct) g.ok++; m.set(r[key], g);
    }
    return [...m].sort((a, b) => pct(a[1].ok, a[1].n) - pct(b[1].ok, b[1].n));
  };
  const cats = group('category'); const passes = group('pass_level');
  const total = (items ?? []).length; const right = ((items ?? []) as unknown as Row[]).filter((r) => r.is_correct).length;
  const classNames = (classes ?? []).map((c) => (c.classes as unknown as { name: string })?.name).filter(Boolean).join(', ');
  const Table = ({ rows, label }: { rows: [string, { n: number; ok: number }][]; label: (k: string) => string }) => (
    <table><tbody>{rows.map(([k, v]) => (
      <tr key={k}><td>{label(k)}</td><td style={{ width: 70 }}>{v.ok}/{v.n}</td><td style={{ width: 50 }}>{pct(v.ok, v.n)}%</td>
        <td style={{ width: 120 }}><div className="bar"><span style={{ width: `${pct(v.ok, v.n)}%`,
          background: pct(v.ok, v.n) < 70 ? 'var(--bad)' : undefined }} /></div></td></tr>))}</tbody></table>);

  return (
    <>
      <div className="row"><h1 style={{ margin: 0 }}>{p.full_name || p.email}</h1><span className="spacer" />
        <Link href="/instructor/students">All students</Link></div>
      <p className="muted">{p.email}{p.phone && ` · ${p.phone}`} · joined {fmtDate(p.created_at)}{classNames && ` · ${classNames}`}
        {record && <span className="pill" style={{ marginLeft: 8 }}>{STATUS_LABELS[record.status]}</span>}</p>
      <div className="grid2">
        <div className="card">
          <h2>License numbers</h2>
          {Object.keys((p.licenses ?? {}) as object).length === 0 ? <p className="muted">None entered yet. Students add them under My account.</p> : (
            <table><tbody>{MUNICIPALITIES.concat(Object.keys(p.licenses as object).filter((k) => !MUNICIPALITIES.includes(k)))
              .filter((m) => (p.licenses as Record<string, string>)[m]).map((m) => (
              <tr key={m}><td>{m}</td><td>{(p.licenses as Record<string, string>)[m]}</td></tr>))}</tbody></table>)}
        </div>
        <RecordPanel userId={p.id} record={record} />
      </div>
      <div className="grid2">
        <div className="card">
          <h2>By topic <span className="small muted">(weakest first)</span></h2>
          {total ? <Table rows={cats} label={(k) => k} /> : <p className="muted">No submitted tests yet.</p>}
          {total > 0 && <p className="small muted">Overall {pct(right, total)}% across {total} questions. Red bars are below 70%.</p>}
        </div>
        <div className="card">
          <h2>By difficulty</h2>
          {total ? <Table rows={passes} label={(k) => PASS_LABELS[k] ?? k} /> : <p className="muted">—</p>}
        </div>
      </div>
      <div className="card">
        <h2>Tests</h2>
        {!attempts?.length ? <p className="muted">None yet.</p> : (
          <table><thead><tr><th>Test</th><th>Started</th><th>Score</th><th></th></tr></thead>
            <tbody>{attempts.map((a) => (
              <tr key={a.id}><td>{a.title}</td><td>{fmtDate(a.started_at)}</td>
                <td>{a.submitted_at ? `${pct(a.correct_count ?? 0, a.question_count)}% (${a.correct_count}/${a.question_count})` : <span className="pill">In progress</span>}</td>
                <td>{a.submitted_at && <Link href={`/results/${a.id}`}>View</Link>}</td></tr>))}</tbody></table>
        )}
      </div>
    </>
  );
}
