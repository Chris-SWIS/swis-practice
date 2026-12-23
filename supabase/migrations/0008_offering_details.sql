-- Items can be listed before their price is set; they can't be bought until
-- they have a price. Optional schedule text and a seat limit.
alter table public.offerings alter column price_cents drop not null;
alter table public.offerings add column schedule text not null default '';
alter table public.offerings add column seats int check (seats > 0);
alter table public.offerings add constraint offerings_price_before_sale check (not active or price_cents is not null);

create or replace function public.start_order(p_offering uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f offerings; v_id uuid; v_email text;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select * into f from offerings where id = p_offering and active and price_cents is not null;
  if f.id is null then raise exception 'That item is not for sale right now.'; end if;
  if exists (select 1 from orders where user_id = auth.uid() and offering_id = f.id and status = 'paid') then
    raise exception 'You already paid for this.';
  end if;
  if f.seats is not null and (select count(*) from orders where offering_id = f.id and status = 'paid') >= f.seats then
    raise exception 'Sorry, this class is full. Call 914-338-8818 to get on the waiting list.';
  end if;
  update orders set status = 'canceled' where user_id = auth.uid() and offering_id = f.id and status = 'pending';
  insert into orders (user_id, offering_id, title, amount_cents) values (auth.uid(), f.id, f.title, f.price_cents)
  returning id into v_id;
  select email into v_email from profiles where id = auth.uid();
  return jsonb_build_object('order_id', v_id, 'title', f.title, 'description', f.description,
    'amount_cents', f.price_cents, 'email', v_email);
end $$;

-- Seats taken, for the Enroll page (counts only; no names).
create or replace function public.offering_seats_taken() returns table (offering_id uuid, taken bigint)
language sql stable security definer set search_path = public as $$
  select offering_id, count(*) from orders where status = 'paid' group by offering_id;
$$;
revoke all on function public.offering_seats_taken from public, anon;
grant execute on function public.offering_seats_taken to authenticated;
