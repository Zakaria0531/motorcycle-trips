-- Cross-device ride storage for signed-in users. Guest mode keeps using
-- localStorage and never touches this table.
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  filename text,
  device_name text,
  recorded_at timestamptz,
  data jsonb not null,
  created_at timestamptz not null default now(),
  constraint rides_user_id_slug_key unique (user_id, slug)
);

alter table public.rides enable row level security;

create policy "Users can select their own rides"
  on public.rides for select
  using (auth.uid() = user_id);

create policy "Users can insert their own rides"
  on public.rides for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own rides"
  on public.rides for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own rides"
  on public.rides for delete
  using (auth.uid() = user_id);

-- "Automatically expose new tables" is disabled on this project, so the
-- authenticated role has no privileges on this table by default — RLS
-- alone doesn't grant access, it only narrows access that GRANT allows.
-- This just permits the operations; auth.uid() = user_id above still
-- restricts them to the caller's own rows.
grant select, insert, update, delete on public.rides to authenticated;
