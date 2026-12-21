import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { paymentsEnabled, stripe } from '../../../../lib/stripe';

export const runtime = 'nodejs';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = new URL(req.url).origin;
  const back = (msg: string) => NextResponse.redirect(`${origin}/enroll?error=${encodeURIComponent(msg)}`, 303);
  if (!paymentsEnabled()) return back("Online payment isn't turned on yet.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('start_order', { p_offering: id });
  if (error || !data) return back(error?.message ?? 'Could not start checkout.');
  const o = data as { order_id: string; title: string; description: string; amount_cents: number; email: string };
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: o.amount_cents,
      product_data: { name: o.title, ...(o.description ? { description: o.description.slice(0, 500) } : {}) } } }],
    client_reference_id: o.order_id,
    metadata: { order_id: o.order_id },
    payment_intent_data: { metadata: { order_id: o.order_id } },
    ...(o.email ? { customer_email: o.email } : {}),
    success_url: `${origin}/enroll/done?order=${o.order_id}`,
    cancel_url: `${origin}/enroll?canceled=1`,
  });
  await supabase.rpc('attach_checkout', { p_order: o.order_id, p_session: session.id });
  return NextResponse.redirect(session.url!, 303);
}
