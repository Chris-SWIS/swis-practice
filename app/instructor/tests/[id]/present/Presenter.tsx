'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { Option } from '../../../../../lib/types';

export type PQ = { id: string; stem: string; options: Option[]; answer: string; citation: string;
  explanation: string; reference: string; category: string; pass_level: string };

const SIZE_KEY = 'swis-present-size';

// Classroom display: one question at a time in large type, for a projector or a
// shared Zoom window. Answers stay hidden until the instructor reveals them, and
// every move to another question hides them again.
export default function Presenter({ testId, title, questions }: { testId: string; title: string; questions: PQ[] }) {
  const [i, setI] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [size, setSize] = useState(28);

  useEffect(() => { const s = Number(localStorage.getItem(SIZE_KEY)); if (s >= 18 && s <= 48) setSize(s); }, []);
  useEffect(() => { localStorage.setItem(SIZE_KEY, String(size)); }, [size]);

  const go = useCallback((n: number) => {
    setI(Math.max(0, Math.min(questions.length - 1, n)));
    setShowAnswer(false); setShowWhy(false);
  }, [questions.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(i + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(i - 1);
      else if (e.key.toLowerCase() === 'a') setShowAnswer((v) => !v);
      else if (e.key.toLowerCase() === 'e') { setShowAnswer(true); setShowWhy((v) => !v); }
      else if (e.key.toLowerCase() === 'f') toggleFull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, go]);

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.getElementById('stage')?.requestFullscreen();
  }

  if (!questions.length) return <p className="error">This test has no questions.</p>;
  const q = questions[i];

  return (
    <div>
      <div className="row small" style={{ marginBottom: 10 }}>
        <Link href={`/instructor/tests/${testId}`}>← Back to test</Link>
        <span className="spacer" />
        <span className="muted">Text size</span>
        <button className="ghost" onClick={() => setSize(Math.max(18, size - 2))}>A−</button>
        <button className="ghost" onClick={() => setSize(Math.min(48, size + 2))}>A+</button>
        <button className="ghost" onClick={toggleFull}>Full screen</button>
      </div>
      <div id="stage" style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 12, padding: '28px 36px',
        minHeight: '75vh', display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        <div className="row" style={{ fontSize: 16, color: 'var(--muted)' }}>
          <strong style={{ color: 'var(--ink)' }}>{title}</strong>
          <span>Question {i + 1} of {questions.length}</span>
          <span className="pill">{q.category}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: showWhy ? '3fr 2fr' : '1fr', gap: 32, flex: 1, marginTop: 18 }}>
          <div style={{ fontSize: size }}>
            <div style={{ whiteSpace: 'pre-wrap', marginBottom: '0.8em', lineHeight: 1.35 }}>{q.stem}</div>
            {q.options.map((o) => {
              const right = showAnswer && o.key === q.answer;
              return (
                <div key={o.key} style={{ display: 'flex', gap: '0.6em', padding: '0.35em 0.6em', marginBottom: '0.3em', borderRadius: 10,
                  border: `2px solid ${right ? 'var(--good)' : 'transparent'}`, background: right ? 'var(--good-bg)' : undefined,
                  opacity: showAnswer && !right ? 0.55 : 1 }}>
                  <strong>{o.key}.</strong><span>{o.text}</span>
                </div>
              );
            })}
          </div>
          {showWhy && (
            <div style={{ fontSize: Math.round(size * 0.75), borderLeft: '4px solid var(--brand)', paddingLeft: 20 }}>
              <div style={{ fontWeight: 700 }}>Answer {q.answer} · NEC 2023 {q.citation}</div>
              {q.reference && <div className="muted" style={{ fontSize: '0.75em' }}>{q.reference}</div>}
              <div style={{ marginTop: '0.6em', lineHeight: 1.4 }}>{q.explanation}</div>
            </div>
          )}
        </div>
        <div className="row" style={{ marginTop: 18 }}>
          <button className="ghost" onClick={() => go(i - 1)} disabled={i === 0}>← Previous</button>
          <button onClick={() => setShowAnswer(!showAnswer)}>{showAnswer ? 'Hide answer' : 'Reveal answer'}</button>
          <button className="ghost" onClick={() => { setShowAnswer(true); setShowWhy(!showWhy); }}>{showWhy ? 'Hide explanation' : 'Show explanation'}</button>
          <span className="spacer" />
          <button onClick={() => go(i + 1)} disabled={i === questions.length - 1}>Next →</button>
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>Keys: ← → move, A reveals the answer, E shows the explanation, F full screen.
        Share only this window on Zoom. Answers hide again when you move to another question.</p>
    </div>
  );
}
