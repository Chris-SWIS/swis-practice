-- Roster import: staff paste or upload a student list for a class before the
-- students have accounts. When a student signs up with a listed email (or
-- already has an account), they join the class and their profile is filled in.

create table public.roster_invites (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%_@_%'),
  full_name text not null default '',
  phone text not null default '',
  licenses jsonb not null default '{}',
  user_id uuid references auth.users (id) on delete set null,
  linked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (class_id, email)
);
create index roster_invites_email_idx on public.roster_invites (email);
alter table public.roster_invites enable row level security;
create policy "staff manage roster invites" on public.roster_invites for all
  using (public.is_staff()) with check (public.is_staff());

-- Links every unlinked invite for this user's email: joins the class and fills
-- blank profile fields. Returns how many invites were linked.
create or replace function public.apply_roster_invites(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_email text; i roster_invites; n int := 0;
begin
  select lower(trim(email)) into v_email from profiles where id = p_user;
  if coalesce(v_email, '') = '' then return 0; end if;
  for i in select * from roster_invites where email = v_email and user_id is null loop
    insert into class_members (class_id, user_id) values (i.class_id, p_user) on conflict do nothing;
    update profiles set
      full_name = case when full_name = '' then i.full_name else full_name end,
      phone = case when phone = '' then i.phone else phone end,
      licenses = i.licenses || licenses  -- what the student already entered wins
    where id = p_user;
    update roster_invites set user_id = p_user, linked_at = now() where id = i.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  perform apply_roster_invites(new.id);
  return new;
end $$;

-- p_rows: [{email, full_name, phone, licenses:{Westchester: "123"}}]. Staff only.
-- Existing rows for the same class and email are updated, not duplicated.
create or replace function public.import_roster(p_class uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_email text; v_added int := 0; v_updated int := 0; v_linked int := 0; v_skipped jsonb := '[]'; v_uid uuid;
begin
  if not is_staff() then raise exception 'instructors only'; end if;
  if not exists (select 1 from classes where id = p_class) then raise exception 'class not found'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]')) loop
    v_email := lower(trim(coalesce(r ->> 'email', '')));
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      v_skipped := v_skipped || to_jsonb(coalesce(nullif(r ->> 'email', ''), r ->> 'full_name', '(blank row)'));
      continue;
    end if;
    if exists (select 1 from roster_invites where class_id = p_class and email = v_email) then
      update roster_invites set
        full_name = coalesce(nullif(trim(r ->> 'full_name'), ''), full_name),
        phone = coalesce(nullif(trim(r ->> 'phone'), ''), phone),
        licenses = licenses || coalesce(r -> 'licenses', '{}')
      where class_id = p_class and email = v_email;
      v_updated := v_updated + 1;
    else
      insert into roster_invites (class_id, email, full_name, phone, licenses, created_by)
      values (p_class, v_email, trim(coalesce(r ->> 'full_name', '')), trim(coalesce(r ->> 'phone', '')),
              coalesce(r -> 'licenses', '{}'), auth.uid());
      v_added := v_added + 1;
    end if;
  end loop;
  -- Students who already have accounts join right away.
  for v_uid in select p.id from profiles p join roster_invites ri on ri.email = lower(trim(p.email))
               where ri.class_id = p_class and ri.user_id is null loop
    v_linked := v_linked + apply_roster_invites(v_uid);
  end loop;
  return jsonb_build_object('added', v_added, 'updated', v_updated, 'linked', v_linked, 'skipped', v_skipped);
end $$;

revoke all on function public.apply_roster_invites, public.handle_new_user from public, anon, authenticated;
revoke all on function public.import_roster from public, anon;
grant execute on function public.import_roster to authenticated;
