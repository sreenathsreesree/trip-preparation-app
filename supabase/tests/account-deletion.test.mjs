// Tests for supabase/pending/20261230090000_account_deletion.sql on real Postgres (PGlite):
// deleting an account removes that person's data and nothing that belongs to others.
//
//   npm run test:cloud

import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const OWNER = '11111111-1111-4111-8111-111111111111';
const EDITOR = '22222222-2222-4222-8222-222222222222';
const VIEWER = '33333333-3333-4333-8333-333333333333';
const NOW = '2026-01-01T10:00:00.000Z';
const STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  insert into auth.users (id) values ('${OWNER}'), ('${EDITOR}'), ('${VIEWER}');
`;
const files = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.sql')).sort().map((f) => join(ROOT, dir, f));

let db;
async function as(user, sql, params = []) {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? '']);
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}
const all = async (sql, params = []) => (await db.query(sql, params)).rows;
const count = async (table, where = 'true') => Number((await all(`select count(*) as n from ${table} where ${where}`))[0].n);
const hash = (token) => createHash('sha256').update(token).digest('hex');
const remove = (user) => as(user, `select public.delete_my_account('DELETE')`);

async function trip(user, name = 'Kerala') {
  return (await as(user, `select public.create_shared_trip($1, '2026-12-20', '2026-12-24', 'Me') as id`, [name]))[0].id;
}
async function join_(tripId, owner, user, role) {
  const token = `${tripId}-${user}`;
  await as(owner, `select public.create_shared_trip_invite($1, $2, $3)`, [tripId, hash(token), role]);
  await as(user, `select public.accept_shared_trip_invite($1, 'Friend')`, [token]);
}
const participant = (user, tripId, id, name, userId = null) =>
  as(user, `insert into public.shared_expense_participants (trip_id, id, name, user_id, created_at, updated_at) values ($1, $2, $3, $4, $5, $5)`, [tripId, id, name, userId, NOW]);
const expense = (user, tripId, id, paidBy) =>
  as(
    user,
    `insert into public.shared_expenses (trip_id, id, title, amount_minor, currency, category, spent_on, paid_by, split_method, splits, created_at, updated_at)
     values ($1, $2, 'Dinner', 1000, 'INR', 'food', '2026-12-21', $3, 'equal', $4, $5, $5)`,
    [tripId, id, paidBy, JSON.stringify([{ participant_id: 'p-owner', share_minor: 500, input_value: 0 }, { participant_id: 'p-editor', share_minor: 500, input_value: 0 }]), NOW],
  );
const entry = (user, tripId, id) =>
  as(user, `insert into public.shared_journal_entries (trip_id, id, author_name, entry_date, title, body, place_name, created_at, updated_at) values ($1, $2, 'Asha', '2026-12-21', 'Secret title', 'Secret body', 'Munnar', $3, $3)`, [tripId, id, NOW]);
const item = (user, tripId, id, kind, data) =>
  as(user, `insert into public.shared_trip_items (trip_id, id, kind, data, author_name, created_at, updated_at) values ($1, $2, $3, $4, 'Asha', $5, $5)`, [tripId, id, kind, JSON.stringify(data), NOW]);

/** One trip owned by OWNER with an editor and a viewer, and records made by both owner and editor. */
async function busyTrip() {
  const id = await trip(OWNER);
  await join_(id, OWNER, VIEWER, 'viewer');
  await join_(id, OWNER, EDITOR, 'editor');
  await participant(OWNER, id, 'p-owner', 'Asha', OWNER);
  await participant(OWNER, id, 'p-editor', 'Ben', EDITOR);
  await expense(OWNER, id, 'e-owner', 'p-owner');
  await expense(EDITOR, id, 'e-editor', 'p-editor');
  await entry(OWNER, id, 'j-owner');
  await entry(EDITOR, id, 'j-editor');
  await item(OWNER, id, 'n-owner', 'note', { title: 'Meet at 6', body: '' });
  await item(OWNER, id, OWNER, 'readiness', { ready: true });
  return id;
}

beforeEach(async () => {
  db = new PGlite();
  await db.exec(STUB);
  for (const file of [...files('migrations'), ...files('pending')]) await db.exec(readFileSync(file, 'utf8'));
});

describe('delete_my_account', () => {
  it('passes an owned trip to the editor and keeps the group’s expenses adding up', async () => {
    const id = await busyTrip();
    await remove(OWNER);
    assert.equal(await count('auth.users', `id = '${OWNER}'`), 0);
    assert.deepEqual(await all(`select user_id, role from shared_trip_members where trip_id = $1 order by role`, [id]), [
      { user_id: EDITOR, role: 'owner' },
      { user_id: VIEWER, role: 'viewer' },
    ]);
    assert.equal(await count('shared_expenses'), 2);
    const people = await all(`select id, name, user_id from shared_expense_participants order by id`);
    assert.deepEqual(people, [
      { id: 'p-editor', name: 'Ben', user_id: EDITOR },
      { id: 'p-owner', name: 'Former member', user_id: null },
    ]);
    const [kept] = await all(`select amount_minor, paid_by, splits, created_by from shared_expenses where id = 'e-owner'`);
    assert.equal(Number(kept.amount_minor), 1000);
    assert.equal(kept.paid_by, 'p-owner');
    assert.equal(kept.created_by, EDITOR);
  });

  it('empties and withdraws the person’s journal entries, and other phones are told', async () => {
    const id = await busyTrip();
    const before = (await as(VIEWER, `select public.shared_pull($1) as p`, [id]))[0].p;
    await remove(OWNER);
    const page = (await as(VIEWER, `select public.shared_pull($1, $2, $3) as p`, [id, before.cursor.txid, before.cursor.revision]))[0].p;
    const gone = page.rows.find((r) => r.pk === 'j-owner');
    assert.equal(gone.deleted, true);
    assert.doesNotMatch(JSON.stringify(page.rows), /Secret title|Secret body.*j-owner|Asha/);
    assert.equal((await all(`select body from shared_journal_entries where id = 'j-owner'`))[0].body, '');
    assert.equal((await all(`select body from shared_journal_entries where id = 'j-editor'`))[0].body, 'Secret body', 'someone else’s entry is untouched');
    assert.ok(page.rows.some((r) => r.pk === 'p-owner' && r.data.name === 'Former member'));
  });

  it('keeps the group plan without the name and drops the readiness flag', async () => {
    await busyTrip();
    await remove(OWNER);
    assert.deepEqual(await all(`select id, author_name, created_by, data ->> 'title' as title from shared_trip_items`), [
      { id: 'n-owner', author_name: 'Former member', created_by: EDITOR, title: 'Meet at 6' },
    ]);
  });

  it('prefers an editor, then the longest-standing viewer, and deletes a trip nobody else is in', async () => {
    const alone = await trip(OWNER, 'Solo');
    const withViewer = await trip(OWNER, 'Viewer only');
    await join_(withViewer, OWNER, VIEWER, 'viewer');
    await remove(OWNER);
    assert.equal(await count('shared_trips', `id = '${alone}'`), 0);
    assert.deepEqual(await all(`select created_by from shared_trips where id = $1`, [withViewer]), [{ created_by: VIEWER }]);
    assert.deepEqual(await all(`select user_id, role from shared_trip_members where trip_id = $1`, [withViewer]), [{ user_id: VIEWER, role: 'owner' }]);
  });

  it('works for a member who is not the owner, also after they left the trip', async () => {
    const id = await busyTrip();
    await as(EDITOR, `select public.leave_shared_trip($1)`, [id]);
    await remove(EDITOR);
    assert.equal(await count('auth.users'), 2);
    assert.equal(await count('shared_expenses'), 2);
    assert.equal((await all(`select created_by from shared_expenses where id = 'e-editor'`))[0].created_by, OWNER);
    assert.equal((await all(`select name from shared_expense_participants where id = 'p-editor'`))[0].name, 'Former member');
    assert.equal((await all(`select role from shared_trip_members where user_id = $1`, [OWNER]))[0].role, 'owner');
  });

  it('numbers a second former member so the two stay apart', async () => {
    await busyTrip();
    await remove(EDITOR);
    await remove(OWNER);
    assert.deepEqual((await all(`select name from shared_expense_participants order by name`)).map((r) => r.name), ['Former member', 'Former member 2']);
    assert.equal((await all(`select user_id from shared_trip_members where role = 'owner'`))[0].user_id, VIEWER);
  });

  it('removes the personal backup of that person only', async () => {
    const add = (user, id) =>
      as(user, `insert into public.trips (id, name, start_date, end_date, adults, children, transport_mode, category, created_at, updated_at) values ($1, 'Goa', '2026-12-20', '2026-12-22', 1, 0, 'car', 'beach', $2, $2)`, [id, NOW]);
    await add(OWNER, 'a');
    await add(EDITOR, 'b');
    await remove(OWNER);
    assert.deepEqual(await all(`select user_id from trips`), [{ user_id: EDITOR }]);
  });

  it('leaves no row of the deleted person anywhere', async () => {
    await busyTrip();
    await remove(OWNER);
    const columns = await all(`select table_name, column_name from information_schema.columns where table_schema = 'public' and udt_name = 'uuid' and column_name in ('user_id', 'created_by', 'author_id')`);
    assert.ok(columns.length > 20);
    for (const c of columns) assert.equal(await count(c.table_name, `${c.column_name} = '${OWNER}'`), 0, `${c.table_name}.${c.column_name}`);
  });
});

describe('who can do what', () => {
  it('needs a signed-in person and the confirmation word', async () => {
    await assert.rejects(as(null, `select public.delete_my_account('DELETE')`), /permission denied/);
    await assert.rejects(as(OWNER, `select public.delete_my_account('yes')`), /not confirmed/);
    await assert.rejects(as(OWNER, `select public.delete_my_account(null)`), /not confirmed/);
    assert.equal(await count('auth.users'), 3);
  });

  it('does not let anyone else change an author, before or after a deletion', async () => {
    const id = await busyTrip();
    const steal = () => as(EDITOR, `update public.shared_expenses set created_by = $1 where trip_id = $2 and id = 'e-owner'`, [EDITOR, id]);
    await assert.rejects(steal(), /creator cannot change/);
    await remove(VIEWER);
    await assert.rejects(steal(), /creator cannot change/);
    await assert.rejects(as(OWNER, `update public.shared_journal_entries set author_id = $1 where id = 'j-owner'`, [EDITOR]), /author and trip cannot change/);
    await assert.rejects(as(EDITOR, `insert into public.account_deletion_marks values (pg_current_xact_id(), $1)`, [OWNER]), /permission denied/);
    await assert.rejects(as(EDITOR, `select public.account_deletion_running($1)`, [OWNER]), /permission denied/);
    assert.equal(await count('account_deletion_marks'), 0);
  });

  it('changes nothing when it fails part-way', async () => {
    const id = await busyTrip();
    await db.exec(`create function auth.refuse() returns trigger language plpgsql as $$ begin raise exception 'refused'; end $$;
      create trigger refuse before delete on auth.users for each row execute function auth.refuse();`);
    await assert.rejects(remove(OWNER), /refused/);
    assert.equal((await all(`select role from shared_trip_members where trip_id = $1 and user_id = $2`, [id, OWNER]))[0].role, 'owner');
    assert.equal((await all(`select body from shared_journal_entries where id = 'j-owner'`))[0].body, 'Secret body');
    assert.equal(await count('account_deletion_marks'), 0);
  });

  it('can be rolled back to the earlier functions', async () => {
    const id = await busyTrip();
    await db.exec(readFileSync(join(ROOT, 'pending', 'rollback', '20261230090000_account_deletion.down.sql'), 'utf8'));
    await assert.rejects(as(OWNER, `select public.account_deletion_available()`), /does not exist/);
    await as(OWNER, `update public.shared_expenses set title = 'Lunch', updated_at = now() where trip_id = $1 and id = 'e-owner'`, [id]);
    await assert.rejects(as(OWNER, `update public.shared_expenses set created_by = $1 where id = 'e-owner'`, [EDITOR]), /creator cannot change/);
  });
});
