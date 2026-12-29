-- Rollback of 20261230090000_account_deletion.sql (not a migration; run by hand if needed).
-- Restores the original stamping triggers and removes the deletion functions.
-- Accounts that were already deleted cannot be brought back by this.
create or replace function public.shared_stamp_row() returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
  else
    if new.author_id is distinct from old.author_id or new.trip_id is distinct from old.trip_id then
      raise exception 'author and trip cannot change' using errcode = '42501';
    end if;
    if new.updated_at < old.updated_at then
      raise exception 'stale write: the shared copy is newer' using errcode = '40001';
    end if;
  end if;
  if new.author_id is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  new.revision := nextval('public.shared_revision_seq');
  new.txid := pg_current_xact_id();
  return new;
end;
$$;

create or replace function public.shared_stamp_record() returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    if new.created_by is distinct from old.created_by or new.trip_id is distinct from old.trip_id or new.id is distinct from old.id then
      raise exception 'trip, id and creator cannot change' using errcode = '42501';
    end if;
    if new.updated_at < old.updated_at then
      raise exception 'stale write: the shared copy is newer' using errcode = '40001';
    end if;
  end if;
  if new.created_by is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  new.revision := nextval('public.shared_revision_seq');
  new.txid := pg_current_xact_id();
  return new;
end;
$$;

drop function if exists public.delete_my_account(text);
drop function if exists public.account_deletion_available();
drop function if exists public.account_deletion_running(uuid);
drop table if exists public.account_deletion_marks;
