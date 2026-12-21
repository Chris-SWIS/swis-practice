-- Payments groundwork: things students can buy (a prep class, a CEU class,
-- later videos), orders, and what a paid order unlocks. Card payments go
-- through Stripe Checkout; staff can also record cash or check payments.

create table public.offerings (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'class' check (kind in ('class', 'ceu', 'video', 'other')),
  title text not null,
  description text not null default '',
  price_cents int not null check (price_cents >= 0),
  class_id uuid references public.classes (id) on delete set null,       -- paid order joins this class
  ceu_course_id uuid references public.ceu_courses (id) on delete set null,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  offering_id uuid not null references public.offerings (id) on delete restrict,
  title text not null,                 -- copied so old orders keep their wording
  amount_cents int not null check (amount_cents >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'canceled', 'refunded')),
  method text not null default 'card' check (method in ('card', 'cash', 'check', 'other', 'free')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  note text not null default '',
  recorded_by uuid references auth.users (id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id);

alter table public.offerings enable row level security;
alter table public.orders enable row level security;
create policy "staff manage offerings" on public.offerings for all using (public.is_staff()) with check (public.is_staff());
create policy "signed-in users see active offerings" on public.offerings for select using (active and auth.uid() is not null);
create policy "staff read orders" on public.orders for select using (public.is_staff());
create policy "own orders" on public.orders for select using (user_id = auth.uid());

-- Grants what a paid order unlocks. Safe to run more than once.
create or replace function public.fulfill_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; f offerings;
begin
  select * into o from orders where id = p_order;
  if o.id is null or o.status <> 'paid' then return; end if;
  select * into f from offerings where id = o.offering_id;
  if f.class_id is not null then
    insert into class_members (class_id, user_id) values (f.class_id, o.user_id) on conflict do nothing;
  end if;
end $$;

-- Student starts a card checkout: creates a pending order at today's price.
create or replace function public.start_order(p_offering uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f offerings; v_id uuid; v_email text;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select * into f from offerings where id = p_offering and active;
  if f.id is null then raise exception 'That item is not for sale right now.'; end if;
  if exists (select 1 from orders where user_id = auth.uid() and offering_id = f.id and status = 'paid') then
    raise exception 'You already paid for this.';
  end if;
  -- An abandoned earlier checkout is closed out; if it is paid after all, the webhook still counts it.
  update orders set status = 'canceled' where user_id = auth.uid() and offering_id = f.id and status = 'pending';
  insert into orders (user_id, offering_id, title, amount_cents) values (auth.uid(), f.id, f.title, f.price_cents)
  returning id into v_id;
  select email into v_email from profiles where id = auth.uid();
  return jsonb_build_object('order_id', v_id, 'title', f.title, 'description', f.description,
    'amount_cents', f.price_cents, 'email', v_email);
end $$;

-- Student's own checkout session id is saved so the webhook can match it.
create or replace function public.attach_checkout(p_order uuid, p_session text) returns void
language sql security definer set search_path = public as $$
  update orders set stripe_session_id = p_session
  where id = p_order and user_id = auth.uid() and status = 'pending' and stripe_session_id is null;
$$;

-- Called by the Stripe webhook (service role only) once Stripe says the money arrived.
create or replace function public.mark_order_paid(p_order uuid, p_session text, p_payment_intent text, p_amount int)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'paid', paid_at = coalesce(paid_at, now()), stripe_session_id = p_session,
    stripe_payment_intent = p_payment_intent, amount_cents = coalesce(p_amount, amount_cents)
  where id = p_order and status in ('pending', 'canceled');
  perform fulfill_order(p_order);
end $$;

-- Staff record a cash, check, or free enrollment.
create or replace function public.record_payment(p_user uuid, p_offering uuid, p_amount_cents int, p_method text, p_note text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare f offerings; v_id uuid;
begin
  if not is_staff() then raise exception 'instructors only'; end if;
  select * into f from offerings where id = p_offering;
  if f.id is null then raise exception 'item not found'; end if;
  if p_method not in ('cash', 'check', 'other', 'free') then raise exception 'pick cash, check, other or free'; end if;
  insert into orders (user_id, offering_id, title, amount_cents, status, method, note, recorded_by, paid_at)
  values (p_user, f.id, f.title, greatest(coalesce(p_amount_cents, 0), 0), 'paid', p_method, coalesce(p_note, ''), auth.uid(), now())
  returning id into v_id;
  perform fulfill_order(v_id);
  return v_id;
end $$;

-- Staff mark a paid order refunded (the money itself is refunded in Stripe or by hand).
create or replace function public.mark_order_refunded(p_order uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'instructors only'; end if;
  update orders set status = 'refunded', note = trim(note || ' ' || coalesce(p_note, '')) where id = p_order and status = 'paid';
  if not found then raise exception 'only paid orders can be refunded'; end if;
end $$;

revoke all on function public.fulfill_order, public.start_order, public.attach_checkout, public.mark_order_paid,
  public.record_payment, public.mark_order_refunded from public, anon, authenticated;
grant execute on function public.start_order, public.attach_checkout, public.record_payment, public.mark_order_refunded to authenticated;
grant execute on function public.mark_order_paid to service_role;
