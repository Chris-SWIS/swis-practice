import { createClient } from '../../../lib/supabase/server';
import { money, paymentsEnabled } from '../../../lib/stripe';
import { fmtDate } from '../../../lib/types';
import { OfferingForm, RecordPayment, Refund, type Offering } from './Forms';

export const dynamic = 'force-dynamic';

export default async function Payments() {
  const supabase = await createClient();
  const [{ data: offerings }, { data: orders }, { data: classes }, { data: people }] = await Promise.all([
    supabase.from('offerings').select('*').order('active', { ascending: false }).order('sort').order('title'),
    supabase.from('orders').select('*').neq('status', 'pending').order('created_at', { ascending: false }).limit(300),
    supabase.from('classes').select('id, name').eq('archived', false).order('name'),
    supabase.from('profiles').select('id, full_name, email').order('full_name'),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const paidTotal = (orders ?? []).filter((o) => o.status === 'paid').reduce((s, o) => s + o.amount_cents, 0);
  return (
    <>
      <h1>Payments</h1>
      {paymentsEnabled() ? <p className="notice">Card payments are on. Students pay on the Enroll page.</p> : (
        <p className="notice">Card payments are off until the Stripe account is connected. You can already set up what you sell and record cash or check payments here. Items without a price stay off the Enroll page.</p>
      )}
      <div className="card">
        <h2>What students can buy</h2>
        <p className="small muted">Link an item to a class and paying for it adds the student to that class automatically.</p>
        {(offerings as Offering[] | null ?? []).map((o) => <OfferingForm key={o.id} offering={o} classes={classes ?? []} />)}
        <h3 style={{ marginTop: 20 }}>Add an item</h3>
        <OfferingForm classes={classes ?? []} />
      </div>
      <div className="card">
        <h2>Record a cash or check payment</h2>
        <RecordPayment offerings={(offerings as Offering[] | null ?? []).map((o) => ({ id: o.id, title: o.title, price_cents: o.price_cents }))}
          people={(people ?? []).map((p) => ({ id: p.id, label: `${p.full_name || '(no name)'} · ${p.email}` }))} />
      </div>
      <div className="card">
        <h2>Payments ({money(paidTotal)} paid)</h2>
        {!orders?.length ? <p className="muted">No payments yet.</p> : (
          <table>
            <thead><tr><th>Date</th><th>Student</th><th>Item</th><th>Amount</th><th>How</th><th>Status</th><th></th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id}>
                <td className="small">{fmtDate(o.paid_at ?? o.created_at)}</td>
                <td>{who.get(o.user_id)?.full_name}<div className="small muted">{who.get(o.user_id)?.email}</div></td>
                <td>{o.title}{o.note && <div className="small muted">{o.note}</div>}</td>
                <td>{money(o.amount_cents)}</td>
                <td>{o.method}</td>
                <td>{o.status}</td>
                <td>{o.status === 'paid' && <Refund id={o.id} card={o.method === 'card'} />}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
