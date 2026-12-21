import Link from 'next/link';
import { getProfile } from '../../../lib/supabase/server';
import { money } from '../../../lib/stripe';

export const dynamic = 'force-dynamic';

export default async function Done({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const { supabase } = await getProfile();
  const { data: o } = order ? await supabase.from('orders').select('title, amount_cents, status').eq('id', order).single() : { data: null };
  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <h1>Thank you</h1>
      {!o ? <p>We couldn't find that order. If you were charged, call 914-338-8818.</p>
        : o.status === 'paid' ? <p>Your payment of {money(o.amount_cents)} for <strong>{o.title}</strong> went through. A receipt is on its way to your email, and you're registered.</p>
        : <p>Your payment for <strong>{o.title}</strong> is being confirmed. Refresh this page in a minute. A receipt from Stripe is on its way to your email.</p>}
      <p><Link className="btn" href="/dashboard">Go to My tests</Link></p>
    </div>
  );
}
