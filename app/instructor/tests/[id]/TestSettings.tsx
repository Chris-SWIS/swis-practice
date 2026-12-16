'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';

type T = { id: string; title: string; instructions: string; time_limit_minutes: number | null; max_attempts: number | null;
  review_mode: 'full' | 'score_only'; access_password: string | null; archived: boolean };

export default function TestSettings({ test }: { test: T }) {
  const router = useRouter();
  const [title, setTitle] = useState(test.title);
  const [instructions, setInstructions] = useState(test.instructions);
  const [minutes, setMinutes] = useState(test.time_limit_minutes?.toString() ?? '');
  const [attempts, setAttempts] = useState(test.max_attempts?.toString() ?? '');
  const [review, setReview] = useState(test.review_mode);
  const [password, setPassword] = useState(test.access_password ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(patch?: Partial<T>) {
    const { error } = await createClient().from('tests').update(patch ?? {
      title: title.trim(), instructions: instructions.trim(),
      time_limit_minutes: minutes ? Number(minutes) : null, max_attempts: attempts ? Number(attempts) : null,
      review_mode: review, access_password: password.trim() || null,
    }).eq('id', test.id);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Saved.' });
    if (!error) router.refresh();
  }

  return (
    <div className="card">
      <h2>Settings</h2>
      <p className="small muted">Changes apply to tests started from now on. The question list is fixed once saved.</p>
      <label htmlFor="t">Title</label>
      <input id="t" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label htmlFor="i">Instructions</label>
      <textarea id="i" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2}
        style={{ width: '100%', padding: 10, fontSize: 15, border: '1px solid var(--line)', borderRadius: 8, fontFamily: 'inherit' }} />
      <div className="grid2" style={{ gap: 12 }}>
        <div><label htmlFor="m">Minutes (blank = untimed)</label>
          <input id="m" type="text" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} /></div>
        <div><label htmlFor="a">Attempts (blank = unlimited)</label>
          <input id="a" type="text" inputMode="numeric" value={attempts} onChange={(e) => setAttempts(e.target.value.replace(/\D/g, ''))} /></div>
      </div>
      <label htmlFor="r">After submitting, students see</label>
      <select id="r" value={review} onChange={(e) => setReview(e.target.value as T['review_mode'])}>
        <option value="full">Score, answers and explanations</option>
        <option value="score_only">Score and topics only</option>
      </select>
      <label htmlFor="p">Password (blank = classes only)</label>
      <input id="p" type="text" value={password} onChange={(e) => setPassword(e.target.value)} />
      {msg && <div className={msg.ok ? 'notice' : 'error'}>{msg.text}</div>}
      <div className="row" style={{ marginTop: 14 }}>
        <button onClick={() => save()}>Save settings</button>
        <span className="spacer" />
        <button className="ghost" onClick={() => save({ archived: !test.archived })}>{test.archived ? 'Restore test' : 'Archive test'}</button>
      </div>
    </div>
  );
}
