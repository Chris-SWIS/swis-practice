'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { PASS_LABELS, type Catalog } from '../../lib/types';

const COUNTS = [10, 25, 50, 100];

export default function NewTestForm({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const [count, setCount] = useState(25);
  const [cats, setCats] = useState<string[]>([]);
  const [passes, setPasses] = useState<string[]>([]);
  const [timed, setTimed] = useState(false);
  const [unseen, setUnseen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function start() {
    setBusy(true); setError('');
    const { data, error } = await createClient().rpc('start_attempt', {
      p_count: count,
      p_categories: cats.length ? cats : null,
      p_pass_levels: passes.length ? passes : null,
      // Two minutes per question.
      p_time_limit_minutes: timed ? Math.max(5, count * 2) : null,
      p_unseen_first: unseen,
    });
    if (error) { setError(error.message); setBusy(false); return; }
    router.push(`/test/${data}`);
  }

  return (
    <div>
      <label>Number of questions</label>
      <div className="checks">{COUNTS.map((n) => (
        <label key={n} className={`chip ${count === n ? 'on' : ''}`}>
          <input type="radio" name="count" checked={count === n} onChange={() => setCount(n)} /> {n}
        </label>))}
      </div>
      <label>Topics <span className="muted small">(none picked means all {catalog.total})</span></label>
      <div className="checks">{catalog.categories.map((c) => (
        <label key={c.name} className={`chip ${cats.includes(c.name) ? 'on' : ''}`}>
          <input type="checkbox" checked={cats.includes(c.name)} onChange={() => toggle(cats, setCats, c.name)} />
          {c.name} <span className="muted small">{c.count}</span>
        </label>))}
      </div>
      <label>Difficulty <span className="muted small">(none picked means all)</span></label>
      <div className="checks">{catalog.pass_levels.map((p) => (
        <label key={p.name} className={`chip ${passes.includes(p.name) ? 'on' : ''}`}>
          <input type="checkbox" checked={passes.includes(p.name)} onChange={() => toggle(passes, setPasses, p.name)} />
          {PASS_LABELS[p.name] ?? p.name} <span className="muted small">{p.count}</span>
        </label>))}
      </div>
      <label>Options</label>
      <div className="checks">
        <label className={`chip ${timed ? 'on' : ''}`}><input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} />
          Timed ({Math.max(5, count * 2)} min)</label>
        <label className={`chip ${unseen ? 'on' : ''}`}><input type="checkbox" checked={unseen} onChange={(e) => setUnseen(e.target.checked)} />
          New questions first</label>
      </div>
      {error && <div className="error">{error}</div>}
      <div style={{ marginTop: 18 }}><button onClick={start} disabled={busy}>{busy ? 'Building your test…' : 'Start test'}</button></div>
    </div>
  );
}
