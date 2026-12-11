create table if not exists public.portal_creds(
  patient_id uuid primary key references public.patients(id) on delete cascade,
  username text, email text, password text not null,
  updated_at timestamptz not null default now());
alter table public.portal_creds enable row level security;
revoke all on public.portal_creds from anon;
drop policy if exists "admins read portal creds" on public.portal_creds;
create policy "admins read portal creds" on public.portal_creds for select to authenticated using (public.is_admin());
