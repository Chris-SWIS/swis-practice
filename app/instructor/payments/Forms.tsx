'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export type Offering = { id: string; kind: string; title: string; description: string; price_cents: number | null; class_id: string | null; active: boolean; sort: number; schedule: string; seats: number | null };
const dollars = (c: number | null) => (c == null ? '' : (c / 100).toFixed(2));
const cents = (s: string) => Math.round(parseFloat(s.replace(/[$,]/g, '')) * 100);

export function OfferingForm({ offering, classes }: { offering?: Offering; classes: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(!offering);
  const [f, setF] = useState({ kind: offering?.kind ?? 'class', title: offering?.title ?? '', description: offering?.description ?? '',
    price: offering ? dollars(offering.price_cents) : '', class_id: offering?.class_id ?? '', active: offering?.active ?? false,
    schedule: offering?.schedule ?? '', seats: offering?.seats ? String(offering.seats) : '' });
  const [error, setError] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const price_cents = f.price.trim() ? cents(f.price) : null;
    if (!f.title.trim()) { setError('Enter a name.'); return; }
    if (price_cents !== null && !(price_cents >= 0)) { setError('Price should be a number, like 125 or 125.00.'); return; }
    if (f.active && price_cents === null) { setError('Set a price before putting it up for sale.'); return; }
    const seats = f.seats.trim() ? parseInt(f.seats, 10) : null;
    const row = { kind: f.kind, title: f.title.trim(), description: f.description.trim(), price_cents, class_id: f.class_id || null,
      active: f.active, schedule: f.schedule.trim(), seats: seats && seats > 0 ? seats : null };
    const db = createClient().from('offerings');
    const { error } = offering ? await db.update(row).eq('id', offering.id) : await db.insert(row);
    if (error) { setError(error.message); return; }
    setError('');
    if (offering) setOpen(false); else setF({ ...f, title: '', description: '', price: '', schedule: '', seats: '' });
    router.refresh();
  }
  if (!open) return (
    <div className="row" style={{ borderTop: '1px solid #e5e7eb', padding: '10px 0' }}>
      <div><strong>{offering!.title}</strong> · {offering!.price_cents == null ? 'no price yet' : `$${dollars(offering!.price_cents)}`}
        {!offering!.active && <span className="pill" style={{ marginLeft: 8 }}>Not for sale</span>}
        {offering!.schedule && <div className="small muted">{offering!.schedule}{offering!.seats ? ` · ${offering!.seats} seats` : ''}</div>}
        <div className="small muted">{classes.find((c) => c.id === offering!.class_id)?.name ? `Joins ${classes.find((c) => c.id === offering!.class_id)!.name}` : 'Not linked to a class'}</div></div>
      <span className="spacer" />
      <button className="ghost" onClick={() => setOpen(true)}>Edit</button>
    </div>
  );
  return (
    <form onSubmit={save} style={{ borderTop: '1px solid #e5e7eb', padding: '12px 0' }}>
      <div className="grid2">
        <label>Name<input type="text" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Master Electrician Exam Prep, January 2027" /></label>
        <label>Price ($, leave blank until set)<input type="text" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="895.00" /></label>
        <label>When<input type="text" value={f.schedule} onChange={(e) => setF({ ...f, schedule: e.target.value })} placeholder="Wed, Feb 4, 2027, 4-9 pm, online" /></label>
        <label>Seats (blank for no limit)<input type="number" min="1" value={f.seats} onChange={(e) => setF({ ...f, seats: e.target.value })} /></label>
        <label>Type
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            <option value="class">Exam prep class</option><option value="ceu">CEU class</option><option value="video">Videos</option><option value="other">Other</option>
          </select></label>
        <label>Paying adds the student to
          <select value={f.class_id} onChange={(e) => setF({ ...f, class_id: e.target.value })}>
            <option value="">No class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
      </div>
      <label>Description (shown to students)<textarea rows={2} style={{ width: '100%' }} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="row" style={{ marginTop: 8 }}>
        <label className="row"><input type="checkbox" checked={f.active} disabled={!f.price.trim()} onChange={(e) => setF({ ...f, active: e.target.checked })} /> For sale{!f.price.trim() && ' (needs a price)'}</label>
        <button type="submit">{offering ? 'Save' : 'Add item'}</button>
        {offering && <button type="button" className="ghost" onClick={() => setOpen(false)}>Cancel</button>}
        {error && <span className="error">{error}</span>}
      </div>
    </form>
  );
}

export function RecordPayment({ offerings, people }: { offerings: { id: string; title: string; price_cents: number | null }[]; people: { id: string; label: string }[] }) {
  const router = useRouter();
  const [user, setUser] = useState('');
  const [q, setQ] = useState('');
  const [item, setItem] = useState(offerings[0]?.id ?? '');
  const [amount, setAmount] = useState(offerings[0] ? dollars(offerings[0].price_cents) : '');
  const [method, setMethod] = useState('check');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!offerings.length) return <p className="muted">Add an item above first.</p>;
  const matches = q.trim() ? people.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().rpc('record_payment', { p_user: user, p_offering: item, p_amount_cents: cents(amount || '0'), p_method: method, p_note: note });
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: 'Payment recorded.' }); setUser(''); setQ(''); setNote(''); router.refresh(); }
  }
  return (
    <form onSubmit={save}>
      <div className="grid2">
        <label>Student (they need an account first)
          <input type="text" value={user ? people.find((p) => p.id === user)?.label ?? '' : q} onChange={(e) => { setUser(''); setQ(e.target.value); }} placeholder="Type a name or email" />
          {!user && matches.length > 0 && <div className="small">{matches.map((p) => <div key={p.id}><button type="button" className="link" onClick={() => setUser(p.id)}>{p.label}</button></div>)}</div>}
        </label>
        <label>Item
          <select value={item} onChange={(e) => { setItem(e.target.value); const o = offerings.find((x) => x.id === e.target.value); if (o) setAmount(dollars(o.price_cents)); }}>
            {offerings.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </select></label>
        <label>Amount ($)<input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Paid by
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="check">Check</option><option value="cash">Cash</option><option value="other">Other</option><option value="free">Free / comped</option>
          </select></label>
      </div>
      <label>Note<input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Check #1234" /></label>
      <div className="row" style={{ marginTop: 8 }}>
        <button type="submit" disabled={!user || !item}>Record payment</button>
        {msg && <span className={msg.ok ? 'notice' : 'error'} style={{ margin: 0 }}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function Refund({ id, card }: { id: string; card: boolean }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  if (!sure) return <button className="link" onClick={() => setSure(true)}>Mark refunded</button>;
  return (
    <span className="small">
      {card && <span className="muted">Refund the card in Stripe too. </span>}
      <button className="link" onClick={async () => {
        const { error } = await createClient().rpc('mark_order_refunded', { p_order: id, p_note: 'Refunded.' });
        if (error) setError(error.message); else router.refresh();
      }}>Confirm</button> · <button className="link" onClick={() => setSure(false)}>Cancel</button>
      {error && <span className="error"> {error}</span>}
    </span>
  );
}
