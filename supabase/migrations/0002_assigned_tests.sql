-- Instructor-assigned tests. Students no longer build their own tests: an
-- instructor makes a fixed test, assigns it to a class, and students in that
-- class take it. Students join a class with the class code.

alter table public.profiles add column email text not null default '';
update public.profiles p set email = coalesce(u.email, '') from auth.users u where u.id = p.id;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  return new;
end $$;

create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Direct database sessions (no signed-in user, e.g. the SQL editor) may set roles.
  if new.role is distinct from old.role and auth.uid() is not null and not exists (
    select 1 from profiles where id = auth.uid() and role = 'admin') then
    raise exception 'only an admin can change roles';
  end if;
  return new;
end $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text not null unique,
  archived boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_members_user_idx on public.class_members (user_id);

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instructions text not null default '',
  question_ids text[] not null check (cardinality(question_ids) between 1 and 300),
  time_limit_minutes int check (time_limit_minutes between 1 and 600),
  -- full: score, answers and explanations after submitting. score_only: score and topic breakdown only.
  review_mode text not null default 'full' check (review_mode in ('full', 'score_only')),
  max_attempts int check (max_attempts between 1 and 50),
  archived boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Matches the current workflow: send a test link plus a password. A student
-- who opens the link, signs in and enters the password gets access to that test.
alter table public.tests add column access_password text;

create table public.test_access (
  test_id uuid not null references public.tests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (test_id, user_id)
);

create table public.test_assignments (
  test_id uuid not null references public.tests (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  opens_at timestamptz,
  closes_at timestamptz,
  assigned_at timestamptz not null default now(),
  primary key (test_id, class_id)
);

alter table public.attempts add column test_id uuid references public.tests (id) on delete set null;
create index attempts_test_idx on public.attempts (test_id);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.tests enable row level security;
alter table public.test_assignments enable row level security;

create policy "staff manage classes" on public.classes for all using (public.is_staff()) with check (public.is_staff());
create policy "members see their classes" on public.classes for select
  using (exists (select 1 from class_members m where m.class_id = classes.id and m.user_id = auth.uid()));
create policy "staff manage members" on public.class_members for all using (public.is_staff()) with check (public.is_staff());
create policy "see own memberships" on public.class_members for select using (user_id = auth.uid());
create policy "staff manage tests" on public.tests for all using (public.is_staff()) with check (public.is_staff());
alter table public.test_access enable row level security;
create policy "staff manage access" on public.test_access for all using (public.is_staff()) with check (public.is_staff());
create policy "see own access" on public.test_access for select using (user_id = auth.uid());
create policy "staff manage assignments" on public.test_assignments for all using (public.is_staff()) with check (public.is_staff());
create policy "admin updates profiles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- Students can no longer build their own tests.
revoke execute on function public.start_attempt(int, text[], text[], int, boolean) from authenticated;

create or replace function public.new_join_code() returns text
language plpgsql volatile set search_path = public as $$
declare c text;
begin
  loop
    -- No 0/O or 1/I so codes read cleanly off a screen.
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into c from generate_series(1, 6);
    exit when not exists (select 1 from classes where join_code = c);
  end loop;
  return c;
end $$;
alter table public.classes alter column join_code set default public.new_join_code();

create or replace function public.join_class(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare c classes;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select * into c from classes where join_code = upper(trim(p_code)) and not archived;
  if c.id is null then raise exception 'That class code was not found.'; end if;
  insert into class_members (class_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c.name;
end $$;

-- Tests assigned to the signed-in student, with their attempt status.
create or replace function public.my_tests() returns jsonb
language sql stable security definer set search_path = public as $$
  with reach as (
    select a.test_id, c.name class_name, a.opens_at, a.closes_at
    from test_assignments a
    join classes c on c.id = a.class_id and not c.archived
    join class_members m on m.class_id = a.class_id and m.user_id = auth.uid()
    union all
    select x.test_id, null, null, null from test_access x where x.user_id = auth.uid()
  ), mine as (
    select t.id, t.title, t.instructions, cardinality(t.question_ids) question_count, t.time_limit_minutes,
           t.max_attempts, min(r.opens_at) opens_at, max(r.closes_at) closes_at,
           bool_or(r.closes_at is null) no_close, bool_or(r.opens_at is null) no_open,
           string_agg(distinct r.class_name, ', ') class_names
    from tests t join reach r on r.test_id = t.id
    where not t.archived
    group by t.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'title', title, 'instructions', instructions, 'question_count', question_count,
      'time_limit_minutes', time_limit_minutes, 'max_attempts', max_attempts, 'class_names', class_names,
      'opens_at', case when no_open then null else opens_at end,
      'closes_at', case when no_close then null else closes_at end,
      'attempts_used', (select count(*) from attempts x where x.test_id = mine.id and x.user_id = auth.uid()),
      'in_progress', (select x.id from attempts x where x.test_id = mine.id and x.user_id = auth.uid() and x.submitted_at is null limit 1),
      'best_pct', (select max(round(100.0 * x.correct_count / nullif(x.question_count, 0))) from attempts x
                   where x.test_id = mine.id and x.user_id = auth.uid() and x.submitted_at is not null)
    ) order by title), '[]')
  from mine;
$$;

-- Starts (or resumes) an assigned test.
create or replace function public.start_test(p_test uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  t tests;
  v_attempt uuid;
  v_used int;
begin
  if v_user is null then raise exception 'sign in required'; end if;
  select * into t from tests where id = p_test and not archived;
  if t.id is null then raise exception 'test not found'; end if;

  if not is_staff() then
    if not exists (
      select 1 from test_assignments a
      join class_members m on m.class_id = a.class_id and m.user_id = v_user
      join classes c on c.id = a.class_id and not c.archived
      where a.test_id = p_test
        and (a.opens_at is null or a.opens_at <= now())
        and (a.closes_at is null or a.closes_at > now())
    ) and not exists (select 1 from test_access x where x.test_id = p_test and x.user_id = v_user)
    then raise exception 'This test is not open for you right now.'; end if;
  end if;

  select id into v_attempt from attempts where test_id = p_test and user_id = v_user and submitted_at is null limit 1;
  if v_attempt is not null then return v_attempt; end if;

  select count(*) into v_used from attempts where test_id = p_test and user_id = v_user;
  if t.max_attempts is not null and v_used >= t.max_attempts and not is_staff() then
    raise exception 'You have used all your attempts for this test.';
  end if;

  insert into attempts (user_id, title, settings, question_count, time_limit_minutes, test_id)
  values (v_user, t.title, jsonb_build_object('review_mode', t.review_mode), 0, t.time_limit_minutes, t.id)
  returning id into v_attempt;

  insert into attempt_items (attempt_id, position, question_id, snapshot)
  select v_attempt, o.ord, q.id,
         jsonb_build_object('version_id', q.version_id, 'stem', q.stem, 'options', q.options, 'answer', q.answer,
                            'citation', q.citation, 'explanation', q.explanation, 'reference', q.reference,
                            'category', q.category, 'pass_level', q.pass_level, 'article', q.article)
  from unnest(t.question_ids) with ordinality o(qid, ord)
  join questions q on q.id = o.qid;

  update attempts set question_count = (select count(*) from attempt_items where attempt_id = v_attempt) where id = v_attempt;
  return v_attempt;
end $$;

-- Same as before, plus: score_only tests show students only their score and
-- topic breakdown. Staff always see everything.
create or replace function public.get_attempt(p_attempt uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a attempts; v_full boolean; v_staff boolean := is_staff();
begin
  select * into a from attempts where id = p_attempt;
  if a.id is null or (a.user_id <> auth.uid() and not v_staff) then raise exception 'attempt not found'; end if;
  v_full := a.submitted_at is not null and (v_staff or coalesce(a.settings->>'review_mode', 'full') = 'full');
  return jsonb_build_object(
    'id', a.id, 'title', a.title, 'question_count', a.question_count, 'test_id', a.test_id,
    'time_limit_minutes', a.time_limit_minutes, 'started_at', a.started_at,
    'submitted_at', a.submitted_at, 'correct_count', a.correct_count, 'now', now(),
    'review_mode', case when v_full then 'full' else coalesce(a.settings->>'review_mode', 'full') end,
    'student', (select jsonb_build_object('full_name', p.full_name, 'email', p.email) from profiles p where p.id = a.user_id),
    'by_category', case when a.submitted_at is null then null else (
      select jsonb_agg(jsonb_build_object('category', cat, 'n', n, 'ok', ok) order by cat) from (
        select i.snapshot->>'category' cat, count(*) n, count(*) filter (where i.is_correct) ok
        from attempt_items i where i.attempt_id = a.id group by 1) s) end,
    'items', case when a.submitted_at is not null and not v_full then '[]'::jsonb else (select jsonb_agg(
        jsonb_build_object('position', i.position, 'stem', i.snapshot->'stem', 'options', i.snapshot->'options',
                           'category', i.snapshot->'category', 'pass_level', i.snapshot->'pass_level',
                           'chosen', i.chosen, 'flagged', i.flagged)
        || case when not v_full then '{}'::jsonb else jsonb_build_object(
             'answer', i.snapshot->'answer', 'citation', i.snapshot->'citation',
             'explanation', i.snapshot->'explanation', 'reference', i.snapshot->'reference',
             'is_correct', i.is_correct) end
        order by i.position)
      from attempt_items i where i.attempt_id = a.id) end
  );
end $$;

-- Public facts about a test link, shown before the student enters the password.
create or replace function public.test_link_info(p_test uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', t.id, 'title', t.title, 'instructions', t.instructions,
    'question_count', cardinality(t.question_ids), 'time_limit_minutes', t.time_limit_minutes,
    'needs_password', t.access_password is not null,
    'has_access', is_staff() or exists (select 1 from test_access x where x.test_id = t.id and x.user_id = auth.uid())
      or exists (select 1 from test_assignments a join class_members m on m.class_id = a.class_id and m.user_id = auth.uid()
                 where a.test_id = t.id))
  from tests t where t.id = p_test and not t.archived and (t.access_password is not null or is_staff()
    or exists (select 1 from test_access x where x.test_id = t.id and x.user_id = auth.uid())
    or exists (select 1 from test_assignments a join class_members m on m.class_id = a.class_id and m.user_id = auth.uid()
               where a.test_id = t.id));
$$;

create or replace function public.unlock_test(p_test uuid, p_password text) returns void
language plpgsql security definer set search_path = public as $$
declare t tests;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select * into t from tests where id = p_test and not archived;
  if t.id is null or t.access_password is null or lower(trim(t.access_password)) <> lower(trim(p_password)) then
    perform pg_sleep(1);  -- slow down guessing
    raise exception 'That password is not right for this test.';
  end if;
  insert into test_access (test_id, user_id) values (p_test, auth.uid()) on conflict do nothing;
end $$;

revoke all on function public.test_link_info, public.unlock_test from public, anon;
grant execute on function public.test_link_info, public.unlock_test to authenticated;

revoke all on function public.join_class, public.my_tests, public.start_test, public.new_join_code, public.is_admin from public, anon;
grant execute on function public.join_class, public.my_tests, public.start_test, public.is_admin to authenticated;
grant execute on function public.new_join_code to authenticated;
