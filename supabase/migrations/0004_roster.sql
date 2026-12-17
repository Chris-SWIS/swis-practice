-- Student roster basics: contact info and license numbers (for CEU
-- certificates later) on the profile, plus a staff-only record per student.

alter table public.profiles
  add column phone text not null default '',
  -- {"Westchester": "12345", "Putnam": "NONE-taking", ...}
  add column licenses jsonb not null default '{}';

create table public.student_records (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'finished', 'passed_exam', 'withdrawn')),
  exam_date date,
  notes text not null default '',
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.student_records enable row level security;
create policy "staff manage student records" on public.student_records for all
  using (public.is_staff()) with check (public.is_staff());

-- Students may edit their name, phone and licenses, but not their role or the
-- email copied from their login.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    if new.role is distinct from old.role then raise exception 'only an admin can change roles'; end if;
    if new.email is distinct from old.email then raise exception 'email comes from the login and cannot be changed here'; end if;
  end if;
  return new;
end $$;
