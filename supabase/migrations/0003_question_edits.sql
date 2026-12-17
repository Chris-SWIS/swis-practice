-- Instructors can edit questions. Every change is logged with before/after,
-- who, when and why. Past attempts are unaffected: each attempt keeps its own
-- snapshot of the question as it was shown.

create table public.question_edits (
  id bigint generated always as identity primary key,
  question_id text not null references public.questions (id) on delete cascade,
  edited_by uuid references auth.users (id) on delete set null,
  edited_at timestamptz not null default now(),
  reason text not null default '',
  before jsonb not null,
  after jsonb not null
);
create index question_edits_q_idx on public.question_edits (question_id, edited_at desc);
alter table public.question_edits enable row level security;
create policy "staff read edits" on public.question_edits for select using (public.is_staff());

create policy "staff update questions" on public.questions for update using (public.is_staff()) with check (public.is_staff());

create or replace function public.log_question_edit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  keys text[] := array['stem','options','answer','citation','explanation','reference','category','pass_level','article','active'];
  b jsonb := '{}'; a jsonb := '{}'; k text; ob jsonb := to_jsonb(old); nb jsonb := to_jsonb(new);
begin
  if not exists (select 1 from jsonb_array_elements(new.options) o where o->>'key' = new.answer) then
    raise exception 'The answer must be one of the choices.';
  end if;
  foreach k in array keys loop
    if ob->k is distinct from nb->k then b := b || jsonb_build_object(k, ob->k); a := a || jsonb_build_object(k, nb->k); end if;
  end loop;
  if a <> '{}' then
    new.updated_at := now();
    -- Content changes get a new version id so attempts can tell versions apart.
    if a - 'active' <> '{}' then
      new.version_id := regexp_replace(old.version_id, '-WEB\d+$', '') || '-WEB' || to_char(now(), 'YYYYMMDDHH24MISS');
    end if;
    insert into question_edits (question_id, edited_by, reason, before, after)
    values (new.id, auth.uid(), coalesce(current_setting('swis.edit_reason', true), ''), b, a);
  end if;
  return new;
end $$;
create trigger questions_log_edit before update on public.questions
  for each row execute function public.log_question_edit();

-- Saves an edit with a reason in one call.
create or replace function public.edit_question(p_id text, p_changes jsonb, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'instructors only'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Please give a reason for the change.'; end if;
  perform set_config('swis.edit_reason', trim(p_reason), true);
  update questions set
    stem = coalesce(p_changes->>'stem', stem),
    options = coalesce(p_changes->'options', options),
    answer = coalesce(p_changes->>'answer', answer),
    citation = coalesce(p_changes->>'citation', citation),
    explanation = coalesce(p_changes->>'explanation', explanation),
    reference = coalesce(p_changes->>'reference', reference),
    category = coalesce(p_changes->>'category', category),
    pass_level = coalesce(p_changes->>'pass_level', pass_level),
    active = coalesce((p_changes->>'active')::boolean, active)
  where id = p_id;
  if not found then raise exception 'question not found'; end if;
end $$;

-- Questions turned off are left out of tests started from now on.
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
  join questions q on q.id = o.qid and q.active;

  update attempts set question_count = (select count(*) from attempt_items where attempt_id = v_attempt) where id = v_attempt;
  return v_attempt;
end $$;

revoke all on function public.edit_question, public.log_question_edit from public, anon;
grant execute on function public.edit_question to authenticated;
