'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';
import { PASS_LABELS, type Option } from '../../../../lib/types';

export type Q = { id: string; stem: string; options: Option[]; answer: string; citation: string;
  pass_level: string; category: string; article: string; duplicate_group: string };

const WORDS = ['amp', 'volt', 'ohm', 'watt', 'arc', 'bond', 'feeder', 'service', 'conduit', 'neutral', 'branch', 'panel'];
const suggestPassword = () => WORDS[Math.floor(Math.random() * WORDS.length)] + Math.floor(100 + Math.random() * 900);

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export default function Builder({ questions }: { questions: Q[] }) {
  const router = useRouter();
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const categories = useMemo(() => [...new Set(questions.map((q) => q.category))].sort(), [questions]);
  const passes = useMemo(() => [...new Set(questions.map((q) => q.pass_level))].sort(), [questions]);

  const [cats, setCats] = useState<string[]>([]);
  const [pls, setPls] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [randomN, setRandomN] = useState(25);
  const [openId, setOpenId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [minutes, setMinutes] = useState('');
  const [review, setReview] = useState<'full' | 'score_only'>('full');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [password, setPassword] = useState(suggestPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pickedSet = new Set(picked);
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return questions.filter((q) => (!cats.length || cats.includes(q.category)) && (!pls.length || pls.includes(q.pass_level))
      && (!s || q.stem.toLowerCase().includes(s) || q.citation.toLowerCase().includes(s) || q.article.toLowerCase() === s || q.id.toLowerCase() === s));
  }, [questions, cats, pls, search]);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  function addRandom() {
    const usedGroups = new Set(picked.map((id) => byId.get(id)!.duplicate_group));
    const add: string[] = [];
    for (const q of shuffle(filtered)) {
      if (add.length >= randomN) break;
      if (pickedSet.has(q.id) || usedGroups.has(q.duplicate_group)) continue;
      usedGroups.add(q.duplicate_group); add.push(q.id);
    }
    setPicked([...picked, ...add]);
  }

  async function save() {
    setBusy(true); setError('');
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('tests').insert({
      title: title.trim(), instructions: instructions.trim(), question_ids: picked,
      time_limit_minutes: minutes ? Number(minutes) : null, review_mode: review,
      max_attempts: maxAttempts ? Number(maxAttempts) : null,
      access_password: password.trim() || null, created_by: u.user?.id,
    }).select('id').single();
    if (error) { setError(error.message); setBusy(false); return; }
    router.push(`/instructor/tests/${data.id}`);
  }

  return (
    <div className="runner" style={{ gridTemplateColumns: '1fr 360px' }}>
      <div className="card">
        <h2>Pick questions</h2>
        <label>Topics</label>
        <div className="checks">{categories.map((c) => (
          <label key={c} className={`chip ${cats.includes(c) ? 'on' : ''}`}><input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(cats, setCats, c)} />{c}</label>))}</div>
        <label>Difficulty</label>
        <div className="checks">{passes.map((p) => (
          <label key={p} className={`chip ${pls.includes(p) ? 'on' : ''}`}><input type="checkbox" checked={pls.includes(p)} onChange={() => toggle(pls, setPls, p)} />{PASS_LABELS[p] ?? p}</label>))}</div>
        <label htmlFor="search">Search question text, NEC section or article</label>
        <input id="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. 250.66 or box fill" />
        <div className="row" style={{ margin: '14px 0' }}>
          <span>{filtered.length} match</span><span className="spacer" />
          <span className="small">Add</span>
          <input type="text" inputMode="numeric" value={randomN} onChange={(e) => setRandomN(Number(e.target.value.replace(/\D/g, '')) || 0)} style={{ width: 70 }} />
          <button className="ghost" onClick={addRandom} disabled={!filtered.length || !randomN}>random from these</button>
        </div>
        <div style={{ maxHeight: 640, overflow: 'auto', borderTop: '1px solid var(--line)' }}>
          {filtered.slice(0, 300).map((q) => (
            <div key={q.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
              <div className="row small">
                <span className="pill">{q.category}</span><span className="pill">{q.pass_level}</span>
                <span className="muted">{q.citation}</span><span className="spacer" />
                {pickedSet.has(q.id) ? <button className="ghost" onClick={() => setPicked(picked.filter((x) => x !== q.id))}>Remove</button>
                  : <button className="ghost" onClick={() => setPicked([...picked, q.id])}>Add</button>}
              </div>
              <div style={{ cursor: 'pointer', marginTop: 4 }} onClick={() => setOpenId(openId === q.id ? null : q.id)}>{q.stem}</div>
              {openId === q.id && <ol type="A" style={{ margin: '6px 0' }}>{q.options.map((o) => (
                <li key={o.key} style={o.key === q.answer ? { fontWeight: 700, color: 'var(--good)' } : undefined}>{o.text}</li>))}</ol>}
            </div>
          ))}
          {filtered.length > 300 && <p className="small muted">Showing the first 300. Narrow the filters or search to see others.</p>}
        </div>
      </div>
      <aside className="card" style={{ position: 'sticky', top: 12 }}>
        <h2>New test</h2>
        <label htmlFor="title">Title</label>
        <input id="title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Week 3 quiz: grounding" />
        <label htmlFor="ins">Instructions for students <span className="muted small">(optional)</span></label>
        <textarea id="ins" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3}
          style={{ width: '100%', padding: 10, fontSize: 15, border: '1px solid var(--line)', borderRadius: 8, fontFamily: 'inherit' }} />
        <label htmlFor="min">Time limit in minutes <span className="muted small">(blank = untimed)</span></label>
        <input id="min" type="text" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
        <label htmlFor="att">Attempts allowed <span className="muted small">(blank = unlimited)</span></label>
        <input id="att" type="text" inputMode="numeric" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value.replace(/\D/g, ''))} />
        <label htmlFor="rev">After submitting, students see</label>
        <select id="rev" value={review} onChange={(e) => setReview(e.target.value as 'full' | 'score_only')}>
          <option value="full">Score, answers and explanations</option>
          <option value="score_only">Score and topics only</option>
        </select>
        <label htmlFor="pw">Test password <span className="muted small">(blank = classes only)</span></label>
        <input id="pw" type="text" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="small" style={{ marginTop: 14 }}><strong>{picked.length}</strong> questions picked
          {picked.length > 0 && <> · <button className="link" onClick={() => setPicked([])}>clear</button></>}</p>
        <div style={{ maxHeight: 200, overflow: 'auto' }} className="small">
          {picked.map((id, i) => (<div key={id} className="row" style={{ flexWrap: 'nowrap' }}>
            <span className="muted">{i + 1}.</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{byId.get(id)?.stem}</span>
            <button className="link" onClick={() => setPicked(picked.filter((x) => x !== id))}>×</button></div>))}
        </div>
        {error && <div className="error">{error}</div>}
        <div style={{ marginTop: 14 }}>
          <button onClick={save} disabled={busy || !title.trim() || !picked.length || picked.length > 300} style={{ width: '100%' }}>
            {busy ? 'Saving…' : 'Save test'}</button>
        </div>
      </aside>
    </div>
  );
}
