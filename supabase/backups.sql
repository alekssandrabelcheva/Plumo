-- Plumo backup and sync: one encrypted backup per account.
-- Run once in the Supabase SQL editor (Dashboard → SQL → New query).
--
-- `data` is the planner encrypted on the phone (XChaCha20-Poly1305); `keys` holds the
-- data key locked with the person's password (scrypt) and with their recovery code.
-- Neither can be read on the server. `rev` goes up by one on every write, so two phones
-- saving at once never overwrite each other.

create table if not exists public.backups (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  rev        bigint      not null default 1,
  keys       jsonb       not null,
  data       text        not null check (length(data) < 16000000),
  updated_at timestamptz not null default now()
);

alter table public.backups enable row level security;

drop policy if exists "Own backup: read"   on public.backups;
drop policy if exists "Own backup: insert" on public.backups;
drop policy if exists "Own backup: update" on public.backups;
drop policy if exists "Own backup: delete" on public.backups;
create policy "Own backup: read"   on public.backups for select using (auth.uid() = user_id);
create policy "Own backup: insert" on public.backups for insert with check (auth.uid() = user_id);
create policy "Own backup: update" on public.backups for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own backup: delete" on public.backups for delete using (auth.uid() = user_id);

-- Signed-in people may use the table (the policies above limit each to their own row); nobody else.
revoke all on public.backups from anon;
grant select, insert, update, delete on public.backups to authenticated;

create or replace function public.backups_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists backups_touch on public.backups;
create trigger backups_touch before update on public.backups for each row execute function public.backups_touch();

-- Deleting the account (auth.users) deletes its backup through the foreign key above.
