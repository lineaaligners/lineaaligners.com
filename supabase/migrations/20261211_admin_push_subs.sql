create table if not exists public.admin_push_subs(
  id bigserial primary key,
  user_id uuid not null default auth.uid(),
  endpoint text not null unique, p256dh text not null, auth text not null,
  created_at timestamptz not null default now());
alter table public.admin_push_subs enable row level security;
revoke all on public.admin_push_subs from anon;
create policy "admin own subs" on public.admin_push_subs for all to authenticated
  using (public.is_admin() and user_id = auth.uid()) with check (public.is_admin() and user_id = auth.uid());
