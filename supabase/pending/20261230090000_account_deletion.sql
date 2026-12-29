-- Account deletion (NOT DEPLOYED: supabase/pending/, needs explicit approval).
--
-- delete_my_account() lets a signed-in person delete their own Trip Prep account.
-- Their personal backup goes with the account (every personal table already
-- references auth.users ON DELETE CASCADE). Shared trips need care, because
-- their rows cascade from the person who created them: deleting the account
-- alone would also delete group trips and other people's expenses. So first:
--
--   * a trip the person owns passes to the longest-standing editor, else viewer;
--     a trip with nobody else in it is deleted;
--   * group records (expenses, settlements, budgets, plan items) stay, credited to the
--     trip's owner, and the person is shown as "Former member" so balances still add up;
--   * their shared journal entries are emptied and withdrawn, so other phones remove them.
--
-- Additive: one private table, two functions, and the two stamping triggers learn a
-- single exception. No existing row changes when this is applied.

-- Marks the transaction that is deleting an account. No grants and no policies: only
-- delete_my_account() writes it, and it is empty again when that transaction ends.
create table public.account_deletion_marks (
  txid xid8 primary key,
  user_id uuid not null
);
alter table public.account_deletion_marks enable row level security;
alter table public.account_deletion_marks force row level security;
revoke all on public.account_deletion_marks from public, anon, authenticated;

create or replace function public.account_deletion_running(p_user uuid) returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from account_deletion_marks where txid = pg_current_xact_id_if_assigned() and user_id = p_user);
$$;

-- As in 20261113090000_shared_trips.sql, except that the author may change while that
-- author's own account is being deleted.
create or replace function public.shared_stamp_row() returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
  else
    if (new.author_id is distinct from old.author_id and not account_deletion_running(old.author_id)) or new.trip_id is distinct from old.trip_id then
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

-- As in 20261114090000_shared_expenses.sql, with the same single exception for the creator.
create or replace function public.shared_stamp_record() returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    if (new.created_by is distinct from old.created_by and not account_deletion_running(old.created_by)) or new.trip_id is distinct from old.trip_id or new.id is distinct from old.id then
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

-- Lets the app offer deletion only where it exists.
create or replace function public.account_deletion_available() returns boolean
language sql immutable
set search_path = public
as $$ select true $$;

-- Deletes the caller's own account. There is no parameter for whose account it is, and
-- p_confirm must be 'DELETE' so that a stray call does nothing. Everything happens in one
-- transaction: if any step fails, nothing has changed.
create or replace function public.delete_my_account(p_confirm text) returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := shared_require_user();
  v_now timestamptz := clock_timestamp();
  v_trip uuid;
  v_next uuid;
  t text;
begin
  if p_confirm is distinct from 'DELETE' then
    raise exception 'Deletion was not confirmed' using errcode = '22023';
  end if;
  insert into account_deletion_marks (txid, user_id) values (pg_current_xact_id(), v_uid);

  -- 1. Owned trips: hand over, or delete when nobody else is in them.
  for v_trip in select trip_id from shared_trip_members where user_id = v_uid and role = 'owner' order by trip_id for update loop
    select user_id into v_next from shared_trip_members
      where trip_id = v_trip and user_id <> v_uid
      order by (role = 'editor') desc, joined_at, user_id limit 1 for update;
    if v_next is null then
      delete from shared_trips where id = v_trip;
    else
      update shared_trip_members set role = 'editor' where trip_id = v_trip and user_id = v_uid;
      update shared_trip_members set role = 'owner' where trip_id = v_trip and user_id = v_next;
    end if;
  end loop;

  -- 2. Every remaining trip has another owner now. Credit what must stay to that owner.
  update shared_trips s set created_by = m.user_id
    from shared_trip_members m where m.trip_id = s.id and m.role = 'owner' and s.created_by = v_uid;

  -- Their own written entries: emptied and withdrawn, so other phones remove them too.
  update shared_journal_entries e
    set author_id = m.user_id, author_name = '', title = '', body = '', mood = null, place_name = '',
        deleted_at = coalesce(e.deleted_at, v_now), updated_at = greatest(v_now, e.updated_at + interval '1 millisecond')
    from shared_trip_members m where m.trip_id = e.trip_id and m.role = 'owner' and e.author_id = v_uid;

  -- The person in group expenses becomes a former member; amounts and splits stay as they are.
  update shared_expense_participants p
    set user_id = null, updated_at = greatest(v_now, p.updated_at + interval '1 millisecond'),
        name = 'Former member' || case n.others when 0 then '' else ' ' || (n.others + 1) end
    from (select q.trip_id, count(*) filter (where q.name like 'Former member%') as others from shared_expense_participants q group by q.trip_id) n
    where n.trip_id = p.trip_id and p.user_id = v_uid;

  foreach t in array array['shared_expense_participants', 'shared_expenses', 'shared_expense_settlements', 'shared_expense_budgets'] loop
    execute format('update public.%I r set created_by = m.user_id from public.shared_trip_members m
      where m.trip_id = r.trip_id and m.role = ''owner'' and r.created_by = $1', t) using v_uid;
  end loop;

  -- Group plan, checklist, documents and notes stay without the name; the readiness flag goes with the account.
  delete from shared_trip_items where created_by = v_uid and kind = 'readiness';
  update shared_trip_items i
    set created_by = m.user_id, author_name = 'Former member', base_updated_at = i.updated_at,
        updated_at = greatest(v_now, i.updated_at + interval '1 millisecond')
    from shared_trip_members m where m.trip_id = i.trip_id and m.role = 'owner' and i.created_by = v_uid;

  -- 3. The account itself: personal backup, memberships and invitations go with it.
  delete from auth.users where id = v_uid;
  delete from account_deletion_marks where user_id = v_uid;
end;
$$;

revoke all on function public.account_deletion_running(uuid), public.account_deletion_available(), public.delete_my_account(text)
  from public, anon, authenticated;
grant execute on function public.account_deletion_available(), public.delete_my_account(text) to authenticated;
