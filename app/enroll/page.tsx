import Link from 'next/link';
import { getProfile } from '../../lib/supabase/server';
import { money, paymentsEnabled } from '../../lib/stripe';
import { fmtDate } from '../../lib/types';

export const dynamic = 'force-dynamic';

type Offering = { id: string; title: string; description: string; price_cents: number; kind: string; schedule: string; seats: number | null };
type Order = { id: string; offering_id: string; title: string; amount_cents: number; status: string; method: string; paid_at: string | null; created_at: string };

export default async function Enroll({ searchParams }: { searchParams: Promise<{ canceled?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await getProfile();
  const [{ data: offerings }, { data: orders }, { data: taken }] = await Promise.all([
    supabase.from('offerings').select('id, title, description, price_cents, kind, schedule, seats').eq('active', true)
      .not('price_cents', 'is', null).order('sort').order('title'),
    supabase.from('orders').select('*').eq('user_id', user!.id).in('status', ['paid', 'refunded']).order('created_at', { ascending: false }),
    supabase.rpc('offering_seats_taken'),
  ]);
  const used = new Map(((taken ?? []) as { offering_id: string; taken: number }[]).map((t) => [t.offering_id, Number(t.taken)]));
  const paid = new Set((orders as Order[] | null ?? []).filter((o) => o.status === 'paid').map((o) => o.offering_id));
  const on = paymentsEnabled();
  return (
    <>
      <h1>Classes and courses</h1>
      {sp.canceled && <p className="notice">Checkout was canceled. You weren't charged.</p>}
      {sp.error && <p className="error">{sp.error}</p>}
      {!on && <p className="notice">Online payment isn't turned on yet. To register, call 914-338-8818 or email office@swistraining.com.</p>}
      <div className="card">
        {!(offerings as Offering[] | null)?.length ? <p className="muted">Nothing is open for registration right now.</p> : (
          <table><tbody>{(offerings as Offering[]).map((o) => (
            <tr key={o.id}>
              <td><strong>{o.title}</strong>{o.schedule && <div className="small">{o.schedule}</div>}{o.description && <div className="small muted" style={{ whiteSpace: 'pre-line' }}>{o.description}</div>}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{money(o.price_cents)}</td>
              <td style={{ textAlign: 'right' }}>
                {paid.has(o.id) ? <span className="pill">Paid</span>
                  : o.seats && (used.get(o.id) ?? 0) >= o.seats ? <span className="pill">Full</span> : on ? (
                  <form action={`/enroll/${o.id}/checkout`} method="post"><button type="submit">Pay and register</button></form>
                ) : null}
              </td>
            </tr>))}</tbody></table>
        )}
      </div>
      {!!orders?.length && (
        <div className="card">
          <h2>Your payments</h2>
          <table><tbody>{(orders as Order[]).map((o) => (
            <tr key={o.id}><td>{o.title}</td><td>{money(o.amount_cents)}</td><td>{o.status === 'refunded' ? 'Refunded' : `Paid ${fmtDate(o.paid_at ?? o.created_at)}`}</td></tr>
          ))}</tbody></table>
        </div>
      )}
      <p className="small muted"><Link href="/dashboard">Back to My tests</Link></p>
    </>
  );
}
