'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';
import { STATUS_LABELS } from '../../../../lib/types';

type R = { status: string; exam_date: string | null; notes: string };

export default function RecordPanel({ userId, record }: { userId: string; record: R | null }) {
  const router = useRouter();
  const [status, setStatus] = useState(record?.status ?? 'active');
  const [examDate, setExamDate] = useState(record?.exam_date ?? '');
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [msg, setMsg] = useState('');
  async function save() {
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('student_records').upsert({
      user_id: userId, status, exam_date: examDate || null, notes, updated_by: u.user?.id, updated_at: new Date().toISOString() });
    setMsg(error ? error.message : 'Saved.');
    if (!error) router.refresh();
  }
  return (
    <div className="card">
      <h2>Instructor record <span className="small muted">(students never see this)</span></h2>
      <div className="grid2" style={{ gap: 12 }}>
        <div><label htmlFor="st">Status</label>
          <select id="st" value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></div>
        <div><label htmlFor="ed">County exam date</label>
          <input id="ed" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)}
            style={{ width: '100%', padding: '9px 12px', fontSize: 16, border: '1px solid var(--line)', borderRadius: 8 }} /></div>
      </div>
      <label htmlFor="nt">Notes</label>
      <textarea id="nt" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)}
        style={{ width: '100%', padding: 10, fontSize: 15, border: '1px solid var(--line)', borderRadius: 8, fontFamily: 'inherit' }} />
      <div className="row" style={{ marginTop: 12 }}><button onClick={save}>Save record</button>{msg && <span className="small">{msg}</span>}</div>
    </div>
  );
}
