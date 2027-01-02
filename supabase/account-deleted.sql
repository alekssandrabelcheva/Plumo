-- Lets a phone ask whether an account was deleted, so its planner can be removed from a second phone.
-- Run once in the Supabase SQL editor. It replaces the older account-exists.sql and is safe to run again.
--
-- Deletions are written down as they happen. "Not found" alone must never count as deleted: after an older
-- copy of the database is restored, newer accounts are missing too, and phones would erase their planners.
-- Only the account's random id and the time are kept. No names, emails or data.

create table if not exists public.deleted_accounts (
  id uuid primary key,
  at timestamptz not null default now()
);
alter table public.deleted_accounts enable row level security;
revoke all on public.deleted_accounts from public, anon, authenticated;

create or replace function public.note_deleted_account() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.deleted_accounts (id) values (old.id) on conflict (id) do nothing;
  return old;
end $$;
revoke all on function public.note_deleted_account() from public, anon, authenticated;

drop trigger if exists note_deleted_account on auth.users;
create trigger note_deleted_account after delete on auth.users
  for each row execute function public.note_deleted_account();

-- Answers yes or no for one random id. It works signed out, because a phone that was closed for a while
-- has an expired sign-in.
create or replace function public.account_deleted(account uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.deleted_accounts where id = account)
     and not exists (select 1 from auth.users where id = account)
$$;
revoke all on function public.account_deleted(uuid) from public;
grant execute on function public.account_deleted(uuid) to anon, authenticated;

-- The older question, no longer asked.
drop function if exists public.account_exists(uuid);
