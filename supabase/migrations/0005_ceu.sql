-- CEU classes: course templates, dated sessions, attendee sign-ins with an
-- electronic attestation, instructor approval, and certificates students can
-- download and anyone can verify by certificate number.

create table public.ceu_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,                       -- "Westchester County 4 Hour CEU"
  municipality text not null,                -- matches the license key on profiles.licenses
  hours numeric(4,1) not null check (hours > 0),
  completion_of text not null default '',    -- "Article 17"
  license_purpose text not null default '',  -- "Westchester County Master Electrician License Renewal"
  renewal_label text not null default '',    -- "required for 2027 License Renewal"
  attestations text[] not null default array['Attended the above online class in its entirety.'],
  signer_name text not null default '',      -- printed under the signature line
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.ceu_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.ceu_courses (id) on delete restrict,
  class_date date not null,
  location text not null default 'Online',
  sign_in_code text not null default public.new_join_code(),
  sign_in_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ceu_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.ceu_sessions (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  signed_name text not null,
  license_no text not null,
  signed_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  certificate_no text unique,
  unique (session_id, user_id)
);

alter table public.ceu_courses enable row level security;
alter table public.ceu_sessions enable row level security;
alter table public.ceu_attendance enable row level security;
create policy "staff manage ceu courses" on public.ceu_courses for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage ceu sessions" on public.ceu_sessions for all using (public.is_staff()) with check (public.is_staff());
create policy "staff read ceu attendance" on public.ceu_attendance for select using (public.is_staff());
create policy "own ceu attendance" on public.ceu_attendance for select using (user_id = auth.uid());

-- Facts a student needs to sign in, given the code read out in class.
create or replace function public.ceu_session_by_code(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('session_id', s.id, 'title', c.title, 'class_date', s.class_date, 'hours', c.hours,
    'location', s.location, 'municipality', c.municipality, 'attestations', c.attestations,
    'already_signed', exists (select 1 from ceu_attendance a where a.session_id = s.id and a.user_id = auth.uid()))
  from ceu_sessions s join ceu_courses c on c.id = s.course_id
  where s.sign_in_code = upper(trim(p_code)) and s.sign_in_open and auth.uid() is not null;
$$;

create or replace function public.ceu_sign_in(p_code text, p_signed_name text, p_license_no text, p_attested boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
declare s ceu_sessions; c ceu_courses; v_id uuid;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  select * into s from ceu_sessions where sign_in_code = upper(trim(p_code)) and sign_in_open;
  if s.id is null then raise exception 'That class code is not open for sign-in.'; end if;
  select * into c from ceu_courses where id = s.course_id;
  if not coalesce(p_attested, false) then raise exception 'Please check each statement to attest.'; end if;
  if length(trim(coalesce(p_signed_name, ''))) < 3 then raise exception 'Type your full name as your signature.'; end if;
  if trim(coalesce(p_license_no, '')) = '' then raise exception 'Enter your license number, or NONE-taking.'; end if;
  insert into ceu_attendance (session_id, user_id, signed_name, license_no)
  values (s.id, auth.uid(), trim(p_signed_name), trim(p_license_no))
  on conflict (session_id, user_id) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'You already signed in to this class.'; end if;
  -- Remember the license number on the profile for next time.
  update profiles set licenses = licenses || jsonb_build_object(c.municipality, trim(p_license_no)) where id = auth.uid();
  return v_id;
end $$;

-- Instructor approves (issues a certificate number) or rejects a sign-in.
create or replace function public.ceu_review(p_attendance uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_no text;
begin
  if not is_staff() then raise exception 'instructors only'; end if;
  if p_approve then
    loop
      v_no := 'SWIS-' || to_char(now(), 'YY') || '-' || public.new_join_code();
      exit when not exists (select 1 from ceu_attendance where certificate_no = v_no);
    end loop;
    update ceu_attendance set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
      certificate_no = coalesce(certificate_no, v_no) where id = p_attendance;
  else
    update ceu_attendance set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), certificate_no = null
    where id = p_attendance;
  end if;
  if not found then raise exception 'sign-in not found'; end if;
end $$;

-- Everything needed to draw a sign-in sheet or certificate, for the attendee or staff.
create or replace function public.ceu_record(p_attendance uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(a) - 'reviewed_by' || jsonb_build_object('course', to_jsonb(c), 'class_date', s.class_date, 'location', s.location)
  from ceu_attendance a join ceu_sessions s on s.id = a.session_id join ceu_courses c on c.id = s.course_id
  where a.id = p_attendance and (a.user_id = auth.uid() or is_staff());
$$;

-- Public check of a certificate number: confirms it is real, shows no contact info.
create or replace function public.ceu_verify(p_certificate_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('certificate_no', a.certificate_no, 'name', a.signed_name,
    'license_no', case when length(a.license_no) > 4 then repeat('*', length(a.license_no) - 4) || right(a.license_no, 4) else a.license_no end,
    'course', c.title, 'hours', c.hours, 'class_date', s.class_date, 'granted', a.reviewed_at)
  from ceu_attendance a join ceu_sessions s on s.id = a.session_id join ceu_courses c on c.id = s.course_id
  where a.certificate_no = upper(trim(p_certificate_no)) and a.status = 'approved';
$$;

-- Sign-ins for the signed-in student, newest first.
create or replace function public.my_ceu() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', c.title, 'class_date', s.class_date, 'hours', c.hours,
    'status', a.status, 'certificate_no', a.certificate_no) order by s.class_date desc), '[]')
  from ceu_attendance a join ceu_sessions s on s.id = a.session_id join ceu_courses c on c.id = s.course_id
  where a.user_id = auth.uid();
$$;

revoke all on function public.ceu_session_by_code, public.ceu_sign_in, public.ceu_review, public.ceu_record,
  public.ceu_verify, public.my_ceu from public, anon;
grant execute on function public.ceu_session_by_code, public.ceu_sign_in, public.ceu_review, public.ceu_record,
  public.my_ceu, public.ceu_verify to authenticated;
grant execute on function public.ceu_verify to anon;
