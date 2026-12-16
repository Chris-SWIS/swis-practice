'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';
import { fmtDate } from '../../../../lib/types';

export default function Assign({ testId, classes, assigned }: {
  testId: string; classes: { id: string; name: string }[]; assigned: { class_id: string; closes_at: string | null }[];
}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const on = new Map(assigned.map((a) => [a.class_id, a]));
  if (!classes.length) return <p className="small muted">No classes yet. You can add one on the Tests and classes page.</p>;
  async function toggle(classId: string) {
    const supabase = createClient();
    const { error } = on.has(classId)
      ? await supabase.from('test_assignments').delete().eq('test_id', testId).eq('class_id', classId)
      : await supabase.from('test_assignments').insert({ test_id: testId, class_id: classId });
    if (error) setError(error.message); else router.refresh();
  }
  async function setDue(classId: string, v: string) {
    const { error } = await createClient().from('test_assignments')
      .update({ closes_at: v ? new Date(v).toISOString() : null }).eq('test_id', testId).eq('class_id', classId);
    if (error) setError(error.message); else router.refresh();
  }
  return (
    <div>
      {classes.map((c) => {
        const a = on.get(c.id);
        return (
          <div key={c.id} className="row" style={{ marginBottom: 8 }}>
            <label className={`chip ${a ? 'on' : ''}`}><input type="checkbox" checked={!!a} onChange={() => toggle(c.id)} />{c.name}</label>
            {a && <span className="small muted">Closes:</span>}
            {a && <input type="datetime-local" style={{ width: 220 }} defaultValue=""
              onBlur={(e) => setDue(c.id, e.target.value)} title="Leave blank to keep it open" />}
            {a?.closes_at && <span className="small">{fmtDate(a.closes_at)}</span>}
          </div>);
      })}
      {error && <div className="error">{error}</div>}
    </div>
  );
}
