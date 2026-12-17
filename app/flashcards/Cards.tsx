'use client';
import { useEffect, useMemo, useState } from 'react';

export type Card = { id: string; front: string; back: string; categories: string[]; source: string };
type DeckName = 'articles' | 'definitions';

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export default function Cards({ decks }: { decks: Record<DeckName, Card[]> }) {
  const [deck, setDeck] = useState<DeckName>('articles');
  const [cat, setCat] = useState('');
  const [reverse, setReverse] = useState(false);
  const [order, setOrder] = useState<Card[]>([]);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);

  const cats = useMemo(() => [...new Set(decks[deck].flatMap((c) => c.categories))].sort(
    (a, b) => a.localeCompare(b, 'en', { numeric: true })), [deck, decks]);

  function restart(d = deck, c = cat) {
    setOrder(shuffle(decks[d].filter((x) => !c || x.categories.includes(c))));
    setI(0); setFlipped(false); setKnown(0);
  }
  useEffect(() => { restart(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const card = order[i];
  const front = card && (reverse && deck === 'articles' ? card.back : card.front);
  const back = card && (reverse && deck === 'articles' ? card.front : card.back);

  function next(gotIt: boolean) {
    if (!card) return;
    if (gotIt) {
      setKnown(known + 1);
      const rest = order.filter((_, k) => k !== i);
      setOrder(rest); setI(rest.length ? i % rest.length : 0);
    } else {
      // Missed cards go to the back of the pile.
      const rest = [...order.slice(0, i), ...order.slice(i + 1), card];
      setOrder(rest); setI(i % rest.length);
    }
    setFlipped(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f); }
      else if (e.key === 'ArrowRight' && flipped) next(true);
      else if (e.key === 'ArrowLeft' && flipped) next(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <h1>Flashcards</h1>
      <div className="card">
        <div className="row">
          <select value={deck} style={{ width: 230 }} onChange={(e) => { const d = e.target.value as DeckName; setDeck(d); setCat(''); restart(d, ''); }}>
            <option value="articles">NEC articles ({decks.articles.length})</option>
            <option value="definitions">Article 100 terms ({decks.definitions.length})</option>
          </select>
          <select value={cat} style={{ width: 260 }} onChange={(e) => { setCat(e.target.value); restart(deck, e.target.value); }}>
            <option value="">All topics</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {deck === 'articles' && <label className={`chip ${reverse ? 'on' : ''}`}>
            <input type="checkbox" checked={reverse} onChange={(e) => { setReverse(e.target.checked); setFlipped(false); }} />Name → number</label>}
        </div>
      </div>
      {!card ? (
        <div className="card" style={{ textAlign: 'center' }}>
          <h2>Done. You knew all {known}.</h2>
          <button onClick={() => restart()}>Go again</button>
        </div>
      ) : (
        <>
          <button onClick={() => setFlipped(!flipped)} aria-label="Flip card"
            style={{ display: 'block', width: '100%', minHeight: 280, background: flipped ? '#eef0fb' : '#fff', color: 'var(--ink)',
              border: '1px solid var(--line)', borderRadius: 16, fontSize: 30, fontWeight: 600, padding: 30, lineHeight: 1.3 }}>
            {flipped ? back : front}
            {flipped && <div className="small muted" style={{ fontWeight: 400, marginTop: 18 }}>{card.source}</div>}
            {!flipped && <div className="small muted" style={{ fontWeight: 400, marginTop: 18 }}>Click or press space to flip</div>}
          </button>
          <div className="row" style={{ marginTop: 16 }}>
            <span className="muted">{order.length} left · {known} known</span>
            <span className="spacer" />
            <button className="ghost" disabled={!flipped} onClick={() => next(false)}>Study again (←)</button>
            <button disabled={!flipped} onClick={() => next(true)}>Got it (→)</button>
          </div>
        </>
      )}
    </div>
  );
}
