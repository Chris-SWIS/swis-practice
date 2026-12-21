import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { serviceClient, stripe } from '../../../../lib/stripe';

export const runtime = 'nodejs';

// Stripe calls this after checkout. Add the endpoint in Stripe with the events
// checkout.session.completed and checkout.session.async_payment_succeeded.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.SUPABASE_SERVICE_ROLE_KEY) return new NextResponse('Payments are not set up', { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, req.headers.get('stripe-signature') ?? '', secret);
  } catch {
    return new NextResponse('Bad signature', { status: 400 });
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const s = event.data.object as Stripe.Checkout.Session;
    const orderId = s.client_reference_id ?? s.metadata?.order_id;
    if (orderId && s.payment_status === 'paid') {
      const pi = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id ?? null;
      const { error } = await serviceClient().rpc('mark_order_paid', {
        p_order: orderId, p_session: s.id, p_payment_intent: pi, p_amount: s.amount_total,
      });
      if (error) return new NextResponse(error.message, { status: 500 }); // Stripe retries
    }
  }
  return NextResponse.json({ received: true });
}
