-- One row per trader: the whole journal as JSON, guarded by row level security.
--
-- Applied to project nekdpcxilodymiqzzhap (eu-west-1) on 2026-12-28.
-- The client uses only the publishable (anon) key, so RLS is the whole
-- authorisation story: a signed-in user may read and write their own row and
-- nothing else. `anon` has no policies and no table grants.

create table if not exists public.journals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.journals_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists journals_touch on public.journals;
create trigger journals_touch
  before insert or update on public.journals
  for each row execute function public.journals_touch();

alter table public.journals enable row level security;

drop policy if exists "read own journal" on public.journals;
create policy "read own journal" on public.journals
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "insert own journal" on public.journals;
create policy "insert own journal" on public.journals
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "update own journal" on public.journals;
create policy "update own journal" on public.journals
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "delete own journal" on public.journals;
create policy "delete own journal" on public.journals
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.journals to authenticated;
revoke all on public.journals from anon;
