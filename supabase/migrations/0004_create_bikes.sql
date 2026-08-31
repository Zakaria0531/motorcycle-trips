-- Purely informational "My Bike" profile — one motorcycle per user for
-- now, so user_id doubles as the primary key rather than a separate
-- surrogate id + unique constraint. Not tied to ride data in any way.
create table if not exists public.bikes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  license_plate text,
  brand text,
  model text,
  vehicle_type text,
  color text,
  weight_kg numeric,
  first_registered date,
  nickname text,
  -- Cached LLM-generated fun facts — null/empty until first generated.
  -- Replaced wholesale on (re)generation, never appended to. See
  -- app/api/bike/fun-facts/route.ts for the only writer of this column.
  fun_facts text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bikes enable row level security;

create policy "Users can select their own bike"
  on public.bikes for select
  using (auth.uid() = user_id);

create policy "Users can insert their own bike"
  on public.bikes for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own bike"
  on public.bikes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own bike"
  on public.bikes for delete
  using (auth.uid() = user_id);

-- "Automatically expose new tables" is disabled on this project, so the
-- authenticated role has no privileges on this table by default — RLS
-- alone doesn't grant access, it only narrows access that GRANT allows.
-- This just permits the operations; auth.uid() = user_id above still
-- restricts them to the caller's own row.
grant select, insert, update, delete on public.bikes to authenticated;

create or replace function public.set_bikes_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger bikes_set_updated_at
  before update on public.bikes
  for each row
  execute function public.set_bikes_updated_at();
