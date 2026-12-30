-- The journal in Supabase: one row per account, in a table called "journals".
--
-- Run this once in the Supabase SQL editor, then replace the token placeholder
-- below with the same string you build into VITE_BACKEND_TOKEN.
--
-- There is no Supabase Auth here on purpose: accounts and passwords stay in the
-- browser, and the app finds its row by the account id it derives from the email.
-- The anon key alone cannot tell one visitor from another, so the policy checks a
-- shared header instead — see the note in backend/README.md about what that does
-- and does not protect.

create table if not exists public.journals (
  user_id    text primary key,
  payload    jsonb not null,
  saved_at   timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.journals enable row level security;

grant select, insert, update on public.journals to anon;

-- True when the request carries the shared token. PostgREST exposes the request
-- headers as a setting, so a policy can read them; a request without the header
-- gets no rows and cannot write any.
create or replace function public.journal_token_ok() returns boolean
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-journal-token',
    ''
  ) = 'REPLACE-WITH-YOUR-TOKEN'
$$;

drop policy if exists journals_read on public.journals;
create policy journals_read on public.journals
  for select to anon
  using (public.journal_token_ok());

drop policy if exists journals_insert on public.journals;
create policy journals_insert on public.journals
  for insert to anon
  with check (public.journal_token_ok());

drop policy if exists journals_update on public.journals;
create policy journals_update on public.journals
  for update to anon
  using (public.journal_token_ok())
  with check (public.journal_token_ok());

create index if not exists journals_updated on public.journals (updated_at desc);
