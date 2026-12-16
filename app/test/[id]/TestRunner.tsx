'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { PASS_LABELS, type Attempt, type Item } from '../../../lib/types';

export default function TestRunner({ initial }: { initial: Attempt }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Item[]>(initial.items);
  const [cur, setCur] = useState(() => Math.max(0, initial.items.findIndex((i) => !i.chosen)));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);

  // Server time offset so the countdown matches the server's clock.
  const deadline = useMemo(() => {
    if (!initial.time_limit_minutes) return null;
    const skew = Date.now() - new Date(initial.now).getTime();
    return new Date(initial.started_at).getTime() + initial.time_limit_minutes * 60000 + skew;
  }, [initial]);
  const [left, setLeft] = useState<number | null>(deadline ? deadline - Date.now() : null);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    const { error } = await supabase.rpc('submit_attempt', { p_attempt: initial.id });
    if (error) { setError(error.message); setSubmitting(false); submittedRef.current = false; return; }
    router.replace(`/results/${initial.id}`);
  }, [supabase, initial.id, router]);

  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => {
      const ms = deadline - Date.now();
      setLeft(ms);
      if (ms <= 0) { clearInterval(t); submit(); }
    }, 1000);
    return () => clearInterval(t);
  }, [deadline, submit]);

  async function save(pos: number, patch: { chosen?: string | null; flagged?: boolean }) {
    const before = items;
    setItems((list) => list.map((i) => (i.position === pos ? { ...i, ...patch } : i)));
    const { error } = await supabase.rpc('save_answer', {
      p_attempt: initial.id,
      p_position: pos,
      p_choice: patch.chosen === undefined ? null : patch.chosen ?? '',
      p_flagged: patch.flagged ?? null,
    });
    if (error) { setItems(before); setError(`Your answer was not saved: ${error.message}`); }
    else setError('');
  }

  const item = items[cur];
  const answered = items.filter((i) => i.chosen).length;
  const fmt = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
  };

  function confirmSubmit() {
    const blank = items.length - answered;
    const msg = blank ? `You have ${blank} unanswered question${blank > 1 ? 's' : ''}. Submit anyway?` : 'Submit your test for grading?';
    if (window.confirm(msg)) submit();
  }

  return (
    <div className="runner">
      <div className="card">
        <div className="row small muted">
          <span>Question {cur + 1} of {items.length}</span>
          <span className="pill">{item.category}</span>
          <span className="pill">{PASS_LABELS[item.pass_level] ?? item.pass_level}</span>
        </div>
        <div className="stem">{item.stem}</div>
        {item.options.map((o) => (
          <button key={o.key} className={`opt ${item.chosen === o.key ? 'sel' : ''}`}
            onClick={() => save(item.position, { chosen: item.chosen === o.key ? null : o.key })}>
            <span className="k">{o.key}</span><span>{o.text}</span>
          </button>
        ))}
        {error && <div className="error">{error}</div>}
        <div className="row" style={{ marginTop: 14 }}>
          <button className="ghost" disabled={cur === 0} onClick={() => setCur(cur - 1)}>Previous</button>
          <button className="ghost" onClick={() => save(item.position, { flagged: !item.flagged })}>
            {item.flagged ? 'Unflag' : 'Flag for review'}</button>
          <span className="spacer" />
          {cur < items.length - 1
            ? <button onClick={() => setCur(cur + 1)}>Next</button>
            : <button onClick={confirmSubmit} disabled={submitting}>{submitting ? 'Grading…' : 'Submit test'}</button>}
        </div>
      </div>
      <aside className="card">
        {left !== null && (<>
          <div className="small muted">Time left</div>
          <div className={`timer ${left < 5 * 60000 ? 'low' : ''}`}>{fmt(left)}</div>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />
        </>)}
        <div className="small muted" style={{ marginBottom: 8 }}>{answered} of {items.length} answered</div>
        <div className="navgrid">
          {items.map((i, idx) => (
            <button key={i.position} onClick={() => setCur(idx)} title={i.flagged ? 'Flagged' : undefined}
              className={`${i.chosen ? 'ans' : ''} ${idx === cur ? 'cur' : ''} ${i.flagged ? 'flg' : ''}`}>{idx + 1}</button>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <button onClick={confirmSubmit} disabled={submitting} style={{ width: '100%' }}>{submitting ? 'Grading…' : 'Submit test'}</button>
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>Answers save as you go. You can close this page and pick up later from My tests.</p>
      </aside>
    </div>
  );
}
