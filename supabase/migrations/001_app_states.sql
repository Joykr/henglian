-- 衡练：每位登录用户一份云端训练状态（以云端为准）
create table if not exists public.app_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_states enable row level security;

drop policy if exists "app_states_select_own" on public.app_states;
create policy "app_states_select_own"
  on public.app_states for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "app_states_insert_own" on public.app_states;
create policy "app_states_insert_own"
  on public.app_states for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "app_states_update_own" on public.app_states;
create policy "app_states_update_own"
  on public.app_states for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "app_states_delete_own" on public.app_states;
create policy "app_states_delete_own"
  on public.app_states for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists app_states_updated_at_idx on public.app_states (updated_at desc);

grant select, insert, update, delete on table public.app_states to authenticated;
grant all on table public.app_states to service_role;
