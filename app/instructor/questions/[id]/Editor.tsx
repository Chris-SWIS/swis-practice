'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';
import type { Option } from '../../../../lib/types';

type Q = { id: string; stem: string; options: Option[]; answer: string; citation: string; explanation: string;
  reference: string; category: string; pass_level: string; active: boolean };
const ta = { width: '100%', padding: 10, fontSize: 16, border: '1px solid var(--line)', borderRadius: 8, fontFamily: 'inherit' } as const;

export default function Editor({ q }: { q: Q }) {
  const router = useRouter();
  const [stem, setStem] = useState(q.stem);
  const [options, setOptions] = useState<Option[]>(q.options);
  const [answer, setAnswer] = useState(q.answer);
  const [citation, setCitation] = useState(q.citation);
  const [explanation, setExplanation] = useState(q.explanation);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const changes: Record<string, unknown> = {};
  if (stem !== q.stem) changes.stem = stem;
  if (JSON.stringify(options) !== JSON.stringify(q.options)) changes.options = options;
  if (answer !== q.answer) changes.answer = answer;
  if (citation !== q.citation) changes.citation = citation;
  if (explanation !== q.explanation) changes.explanation = explanation;
  const dirty = Object.keys(changes).length > 0;

  async function save(extra?: Record<string, unknown>, why?: string) {
    const { error } = await createClient().rpc('edit_question', { p_id: q.id, p_changes: extra ?? changes, p_reason: why ?? reason });
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: 'Saved. Tests started from now on use this version.' }); setReason(''); router.refresh(); }
  }
  function toggleActive() {
    const why = window.prompt(q.active ? 'Why turn this question off?' : 'Why turn this question back on?');
    if (why) save({ active: !q.active }, why);
  }

  return (
    <div className="card">
      <div className="row"><h2 style={{ margin: 0 }}>Edit</h2>
        <span className={`pill ${q.active ? 'good' : 'bad'}`}>{q.active ? 'On' : 'Off: left out of new tests'}</span>
        <span className="spacer" /><button className="ghost" onClick={toggleActive}>{q.active ? 'Turn off' : 'Turn back on'}</button></div>
      <label htmlFor="stem">Question</label>
      <textarea id="stem" rows={5} style={ta} value={stem} onChange={(e) => setStem(e.target.value)} />
      <label>Choices <span className="small muted">(select the correct one)</span></label>
      {options.map((o, i) => (
        <div key={o.key} className="row" style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
          <label className={`chip ${answer === o.key ? 'on' : ''}`} style={{ minWidth: 60 }}>
            <input type="radio" name="answer" checked={answer === o.key} onChange={() => setAnswer(o.key)} />{o.key}</label>
          <input type="text" value={o.text} onChange={(e) => setOptions(options.map((x, k) => k === i ? { ...x, text: e.target.value } : x))} />
        </div>))}
      <label htmlFor="cit">NEC citation</label>
      <input id="cit" type="text" value={citation} onChange={(e) => setCitation(e.target.value)} />
      <label htmlFor="exp">Explanation students see</label>
      <textarea id="exp" rows={6} style={ta} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      <label htmlFor="why">Reason for the change</label>
      <input id="why" type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Reworded explanation for students" />
      {msg && <div className={msg.ok ? 'notice' : 'error'}>{msg.text}</div>}
      <div className="row" style={{ marginTop: 14 }}>
        <button onClick={() => save()} disabled={!dirty || !reason.trim()}>Save changes</button>
        {dirty && <button className="ghost" onClick={() => { setStem(q.stem); setOptions(q.options); setAnswer(q.answer); setCitation(q.citation); setExplanation(q.explanation); }}>Undo</button>}
        <span className="small muted">Past test results keep the version students saw.</span>
      </div>
    </div>
  );
}
