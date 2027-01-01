-- Lets a phone ask whether an account still exists, so a planner can be removed from a second
-- phone after its account was deleted. Run once in the Supabase SQL editor.
-- It only answers yes or no for an account's random id. It never gives out names, emails or data,
-- and it works signed out, because a phone that was closed for a while has an expired sign-in.
create or replace function public.account_exists(account uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from auth.users where id = account) $$;

revoke all on function public.account_exists(uuid) from public;
grant execute on function public.account_exists(uuid) to anon, authenticated;
