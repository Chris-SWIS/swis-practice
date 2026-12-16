-- SWIS practice tests: question bank, student profiles, attempts.
-- Students never read the questions table or answer keys directly. Everything
-- they see goes through the security-definer functions below, which hide the
-- key and explanation until the attempt is submitted.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  created_at timestamptz not null default now()
);

create table public.questions (
  id text primary key,
  version_id text not null,
  stem text not null,
  options jsonb not null,            -- [{key, text}]
  answer text not null,
  citation text not null default '',
  pass_level text not null,
  category text not null,
  article text not null default '',
  question_type text not null,
  duplicate_group text not null,
  explanation text not null default '',
  reference text not null default '',
  source text not null default '',
  source_page int,
  source_question int,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index questions_filter_idx on public.questions (active, pass_level, category);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Practice test',
  settings jsonb not null default '{}',
  question_count int not null,
  time_limit_minutes int,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  correct_count int
);
create index attempts_user_idx on public.attempts (user_id, started_at desc);

-- Each item snapshots the exact question version shown, so later edits to the
-- bank never change a past attempt.
create table public.attempt_items (
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  position int not null,
  question_id text not null references public.questions (id),
  snapshot jsonb not null,
  chosen text,
  flagged boolean not null default false,
  is_correct boolean,
  primary key (attempt_id, position)
);

alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_items enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('instructor', 'admin'));
$$;

create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "update own name" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "staff read questions" on public.questions for select using (public.is_staff());
create policy "own attempts" on public.attempts for select using (user_id = auth.uid() or public.is_staff());
create policy "staff read items" on public.attempt_items for select using (public.is_staff());

-- Students may change their name but not their role.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not exists (
    select 1 from profiles where id = auth.uid() and role = 'admin') then
    raise exception 'only an admin can change roles';
  end if;
  return new;
end $$;
create trigger profiles_role_guard before update on public.profiles
  for each row execute function public.guard_profile_role();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Counts for the test builder. No question text or keys.
create or replace function public.practice_catalog() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', (select count(*) from questions where active),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('name', category, 'count', n) order by category), '[]')
                   from (select category, count(*) n from questions where active group by category) c),
    'pass_levels', (select coalesce(jsonb_agg(jsonb_build_object('name', pass_level, 'count', n) order by pass_level), '[]')
                    from (select pass_level, count(*) n from questions where active group by pass_level) p)
  );
$$;

-- Builds a new attempt. At most one question per duplicate family. Prefers
-- questions this student has not seen when unseen_first is true.
create or replace function public.start_attempt(
  p_count int,
  p_categories text[] default null,
  p_pass_levels text[] default null,
  p_time_limit_minutes int default null,
  p_unseen_first boolean default true
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_attempt uuid;
  v_n int;
begin
  if v_user is null then raise exception 'sign in required'; end if;
  if p_count is null or p_count < 1 or p_count > 200 then raise exception 'count must be 1 to 200'; end if;
  if p_time_limit_minutes is not null and (p_time_limit_minutes < 1 or p_time_limit_minutes > 600) then
    raise exception 'time limit must be 1 to 600 minutes';
  end if;
  if cardinality(p_categories) = 0 then p_categories := null; end if;
  if cardinality(p_pass_levels) = 0 then p_pass_levels := null; end if;

  insert into attempts (user_id, title, settings, question_count, time_limit_minutes)
  values (v_user,
          case when p_categories is not null and cardinality(p_categories) = 1 then p_categories[1] else 'Mixed practice' end,
          jsonb_build_object('categories', p_categories, 'pass_levels', p_pass_levels, 'unseen_first', p_unseen_first),
          0, p_time_limit_minutes)
  returning id into v_attempt;

  with seen as (
    select distinct i.question_id from attempt_items i join attempts a on a.id = i.attempt_id
    where a.user_id = v_user and a.id <> v_attempt
  ), pool as (
    select q.*, (q.id in (select question_id from seen)) as was_seen, random() as r
    from questions q
    where q.active
      and (p_categories is null or q.category = any (p_categories))
      and (p_pass_levels is null or q.pass_level = any (p_pass_levels))
  ), one_per_family as (
    select distinct on (duplicate_group) * from pool
    order by duplicate_group, (case when p_unseen_first then was_seen end) nulls first, r
  ), picked as (
    select * from one_per_family
    order by (case when p_unseen_first then was_seen end) nulls first, r
    limit p_count
  )
  insert into attempt_items (attempt_id, position, question_id, snapshot)
  select v_attempt, row_number() over (order by r), id,
         jsonb_build_object('version_id', version_id, 'stem', stem, 'options', options, 'answer', answer,
                            'citation', citation, 'explanation', explanation, 'reference', reference,
                            'category', category, 'pass_level', pass_level, 'article', article)
  from picked;

  get diagnostics v_n = row_count;
  if v_n = 0 then
    delete from attempts where id = v_attempt;
    raise exception 'no questions match those choices';
  end if;
  update attempts set question_count = v_n where id = v_attempt;
  return v_attempt;
end $$;

-- Returns the attempt for its owner (or staff). Keys and explanations appear
-- only once the attempt is submitted.
create or replace function public.get_attempt(p_attempt uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt;
  if a.id is null or (a.user_id <> auth.uid() and not is_staff()) then raise exception 'attempt not found'; end if;
  return jsonb_build_object(
    'id', a.id, 'title', a.title, 'question_count', a.question_count,
    'time_limit_minutes', a.time_limit_minutes, 'started_at', a.started_at,
    'submitted_at', a.submitted_at, 'correct_count', a.correct_count, 'now', now(),
    'items', (select jsonb_agg(
        jsonb_build_object('position', i.position, 'stem', i.snapshot->'stem', 'options', i.snapshot->'options',
                           'category', i.snapshot->'category', 'pass_level', i.snapshot->'pass_level',
                           'chosen', i.chosen, 'flagged', i.flagged)
        || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
             'answer', i.snapshot->'answer', 'citation', i.snapshot->'citation',
             'explanation', i.snapshot->'explanation', 'reference', i.snapshot->'reference',
             'is_correct', i.is_correct) end
        order by i.position)
      from attempt_items i where i.attempt_id = a.id)
  );
end $$;

create or replace function public.save_answer(p_attempt uuid, p_position int, p_choice text, p_flagged boolean default null)
returns void
language plpgsql security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt and user_id = auth.uid();
  if a.id is null then raise exception 'attempt not found'; end if;
  if a.submitted_at is not null then raise exception 'attempt already submitted'; end if;
  if a.time_limit_minutes is not null and now() > a.started_at + make_interval(mins => a.time_limit_minutes) + interval '1 minute' then
    raise exception 'time is up';
  end if;
  update attempt_items set
    chosen = case when p_choice is null then chosen when p_choice = '' then null else p_choice end,
    flagged = coalesce(p_flagged, flagged)
  where attempt_id = p_attempt and position = p_position
    and (p_choice is null or p_choice = '' or snapshot->'options' @> jsonb_build_array(jsonb_build_object('key', p_choice)));
  if not found then raise exception 'invalid question or choice'; end if;
end $$;

create or replace function public.submit_attempt(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a attempts; v_correct int;
begin
  select * into a from attempts where id = p_attempt and user_id = auth.uid() for update;
  if a.id is null then raise exception 'attempt not found'; end if;
  if a.submitted_at is null then
    update attempt_items set is_correct = (chosen is not null and chosen = snapshot->>'answer')
    where attempt_id = p_attempt;
    select count(*) filter (where is_correct) into v_correct from attempt_items where attempt_id = p_attempt;
    update attempts set submitted_at = now(), correct_count = v_correct where id = p_attempt;
  end if;
  return get_attempt(p_attempt);
end $$;

-- Per-category accuracy across all submitted attempts for the signed-in student.
create or replace function public.my_progress() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('category', category, 'answered', answered, 'correct', correct) order by category), '[]')
  from (
    select i.snapshot->>'category' category, count(*) answered, count(*) filter (where i.is_correct) correct
    from attempt_items i join attempts a on a.id = i.attempt_id
    where a.user_id = auth.uid() and a.submitted_at is not null
    group by 1
  ) t;
$$;

revoke all on function public.start_attempt, public.get_attempt, public.save_answer, public.submit_attempt,
  public.my_progress, public.practice_catalog from public, anon;
grant execute on function public.start_attempt, public.get_attempt, public.save_answer, public.submit_attempt,
  public.my_progress, public.practice_catalog to authenticated;
revoke all on function public.handle_new_user, public.guard_profile_role from public, anon, authenticated;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;
