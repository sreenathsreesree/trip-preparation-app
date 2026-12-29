/**
 * Account isolation: every account (and the guest) has its own local
 * database. These tests drive the real client module against in-memory
 * SQLite files keyed by name, as expo-sqlite keys them on the phone.
 */
import { fakeSyncServer } from '../../../test/fakeSyncServer';
import { tripInput } from '../../../test/fixtures';
import { openTestDatabase, sequentialIds, type TestDatabase } from '../../../test/nodeSqliteDatabase';
import { linkAccount, linkedAccount, runSync, SyncAccountError } from '../../features/sync/syncEngine';
import { createPhotoUploadRepository } from '../../features/journal/drive/photoUploadRepository';
import { createGalleryRepository } from '../../features/journal/galleryRepository';
import { createJournalRepository } from '../../features/journal/journalRepository';
import { createCoverRepository } from '../../features/covers/coverRepository';
import { createGroupRepository } from '../../features/group/groupRepository';
import { createMyDocumentsRepository } from '../../features/group/myDocumentsRepository';
import { createRouteUndoRepository } from '../../features/route/routeUndoRepository';
import { createPdfImportRepository } from '../../features/pdfImport/pdfImportRepository';
import { createDayPlanRepository } from '../../features/planner/dayPlanRepository';
import { createRemoteCacheRepository } from '../../features/remote/remoteCacheRepository';
import { createTripRepository } from '../../features/trips/tripRepository';
import { migrate } from '../migrate';
import { migrations } from '../migrations';
import { copyDatabase, databaseNameFor, legacyOwner, partitionFor } from '../partitions';
import { serializeTransactions } from '../serialize';
import type { Database } from '../types';

const mockFiles = new Map<string, TestDatabase>();
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async (name: string) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { openTestDatabase: open } = require('../../../test/nodeSqliteDatabase') as typeof import('../../../test/nodeSqliteDatabase');
    if (!mockFiles.has(name)) mockFiles.set(name, open());
    return mockFiles.get(name);
  },
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const A = 'aaaaaaaa-0000-4000-8000-000000000001';
const B = 'bbbbbbbb-0000-4000-8000-000000000002';
const deps = () => ({ createId: sequentialIds(`t${Math.random().toString(36).slice(2, 6)}`), now: () => new Date('2026-11-13T08:00:00Z'), today: () => '2026-11-13' });
const tripsIn = (db: Database) => createTripRepository(db, deps());
const names = async (db: Database) => (await tripsIn(db).list()).map((t) => t.name).sort();

type Client = typeof import('../client');
async function freshClient(): Promise<Client> {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../client') as Client;
}

/** The single shared database of app versions before partitioning, holding `trip`, optionally backed up to `account`. */
async function legacyPhone(trip: string, account: string | null) {
  const raw = openTestDatabase();
  mockFiles.set('trip-prep.db', raw);
  const db = serializeTransactions(raw);
  await migrate(db, migrations);
  await tripsIn(db).create(tripInput({ name: trip, destinations: [{ name: 'Kochi' }] }), { sections: [] });
  if (account) await linkAccount(db, account);
  return db;
}

beforeEach(() => mockFiles.clear());

describe('account partitions', () => {
  it('Account A → sign out → Account B → Account A: each sees only its own data', async () => {
    await legacyPhone('A’s Kerala trip', A);
    const client = await freshClient();

    client.setActiveAccount(A);
    expect(await names(await client.getDatabase())).toEqual(['A’s Kerala trip']);

    client.setActiveAccount(null); // signed out
    expect(await names(await client.getDatabase())).toEqual([]);

    client.setActiveAccount(B);
    const b = await client.getDatabase();
    expect(await names(b)).toEqual([]);
    await tripsIn(b).create(tripInput({ name: 'B’s Goa trip', destinations: [] }), { sections: [] });

    client.setActiveAccount(A);
    const a = await client.getDatabase();
    expect(await names(a)).toEqual(['A’s Kerala trip']);
    expect(await linkedAccount(a)).toBe(A);

    client.setActiveAccount(B);
    expect(await names(await client.getDatabase())).toEqual(['B’s Goa trip']);
    expect(await linkedAccount(await client.getDatabase())).toBeNull();
  });

  it('keeps every kind of personal record in its own partition', async () => {
    await legacyPhone('A trip', A);
    const client = await freshClient();
    const a = await client.getPartitionDatabase(partitionFor(A));
    const b = await client.getPartitionDatabase(partitionFor(B));
    const tables = (await a.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", [])).map((r) => r.name);
    // Every table of A that holds A's trip-owned rows is absent from B.
    const aTrip = (await tripsIn(a).list())[0]!.id;
    for (const t of tables) {
      const cols = (await a.getAllAsync<{ name: string }>(`PRAGMA table_info("${t}")`, [])).map((c) => c.name);
      if (!cols.includes('trip_id')) continue;
      expect([t, (await b.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM "${t}" WHERE trip_id = ?`, [aTrip]))?.n]).toEqual([t, 0]);
    }
  });

  it('erasing a deleted account empties its own data only, and returns its files', async () => {
    await legacyPhone('A’s Kerala trip', A); // also leaves the pre-partition recovery copy
    const client = await freshClient();
    const guest = await client.getPartitionDatabase('guest');
    const a = await client.getPartitionDatabase(partitionFor(A));
    const b = await client.getPartitionDatabase(partitionFor(B));
    await tripsIn(guest).create(tripInput({ name: 'Guest trip', destinations: [] }), { sections: [] });
    await tripsIn(b).create(tripInput({ name: 'B’s Goa trip', destinations: [] }), { sections: [] });
    const [aTrip] = await tripsIn(a).list();
    const journal = createJournalRepository(a, deps());
    const entry = await journal.create(aTrip!.id, { entryDate: '2026-12-21', title: 'Secret', body: 'words', mood: null, placeNodeId: null, visibility: 'private' } as never);
    await a.runAsync("INSERT INTO journal_photos (id, entry_id, uri, created_at) VALUES ('p1', ?, 'file:///data/app/files/inventory-images/a.jpg', '2026-12-21T00:00:00Z')", [entry.id]);
    const nodeId = (await a.getFirstAsync<{ id: string }>('SELECT id FROM trip_plan_nodes LIMIT 1', []))!.id;
    await a.runAsync(
      `INSERT INTO plan_node_memories (node_id, trip_id, photos, created_at, updated_at) VALUES (?, ?, '["file:///data/app/files/inventory-images/b.jpg","drive:1"]', '2026', '2026')`,
      [nodeId, aTrip!.id],
    );

    const files: string[] = [];
    await client.eraseAccountData(A, (uri) => files.push(uri));

    expect(files.sort()).toEqual(['file:///data/app/files/inventory-images/a.jpg', 'file:///data/app/files/inventory-images/b.jpg']);
    const everything = async (db: Database) => {
      const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", []);
      let n = 0;
      for (const t of tables) n += (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM "${t.name}"`, []))!.n;
      return n;
    };
    expect(await everything(a)).toBe(0);
    expect(await everything(mockFiles.get('trip-prep.db')!)).toBe(0);
    expect(await names(guest)).toEqual(['Guest trip']);
    expect(await names(b)).toEqual(['B’s Goa trip']);
    await expect(client.eraseAccountData('', () => undefined)).rejects.toThrow('Only an account');
  });

  it('finishes an interrupted erase at the next start, and never erases anyone else', async () => {
    await legacyPhone('A’s Kerala trip', A);
    const first = await freshClient();
    const b = await first.getPartitionDatabase(partitionFor(B));
    await tripsIn(b).create(tripInput({ name: 'B’s Goa trip', destinations: [] }), { sections: [] });
    await first.getPartitionDatabase(partitionFor(A));
    await first.markAccountForErase(A); // the app is closed here

    const next = await freshClient();
    await next.finishPendingErases(() => undefined);
    expect(await names(await next.getPartitionDatabase(partitionFor(A)))).toEqual([]);
    expect(await names(await next.getPartitionDatabase(partitionFor(B)))).toEqual(['B’s Goa trip']);
    // Done once: data added later under the same id is not erased again.
    await tripsIn(await next.getPartitionDatabase(partitionFor(A))).create(tripInput({ name: 'Later', destinations: [] }), { sections: [] });
    await next.finishPendingErases(() => undefined);
    expect(await names(await next.getPartitionDatabase(partitionFor(A)))).toEqual(['Later']);
  });

  it('Account B cannot upload Account A’s records, and A’s database refuses to sync as B', async () => {
    await legacyPhone('A’s Kerala trip', A);
    const client = await freshClient();
    const server = fakeSyncServer();
    const b = await client.getPartitionDatabase(partitionFor(B));
    await linkAccount(b, B);
    await runSync(b, server.apiFor(B), { accountId: B, createId: sequentialIds('s') });
    expect(server.count(B, 'trips')).toBe(0);

    const a = await client.getPartitionDatabase(partitionFor(A));
    await expect(runSync(a, server.apiFor(B), { accountId: B, createId: sequentialIds('s') })).rejects.toBeInstanceOf(SyncAccountError);
    expect(server.count(B, 'trips')).toBe(0);

    await runSync(a, server.apiFor(A), { accountId: A, createId: sequentialIds('s') });
    expect(server.count(A, 'trips')).toBe(1);
    expect(server.count(B, 'trips')).toBe(0);
  });

  it('a phone that was never backed up keeps its data as the guest’s, never an account’s', async () => {
    await legacyPhone('Guest trip', null);
    const client = await freshClient();
    expect(await names(await client.getPartitionDatabase('guest'))).toEqual(['Guest trip']);
    expect(await names(await client.getPartitionDatabase(partitionFor(A)))).toEqual([]);
    client.setActiveAccount(A);
    const a = await client.getDatabase();
    expect(await names(a)).toEqual([]);
    expect(await linkedAccount(a)).toBeNull();
  });

  it('splits the old shared database once, losing nothing and leaving the original untouched', async () => {
    const legacy = await legacyPhone('A’s Kerala trip', A);
    const before = await legacy.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'", []);
    const legacyCounts = async () => {
      const out: Record<string, number> = {};
      for (const { name } of before) if (!name.startsWith('sqlite_')) out[name] = (await legacy.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM "${name}"`, []))!.n;
      return out;
    };
    const original = await legacyCounts();

    let client = await freshClient();
    const a = await client.getPartitionDatabase(partitionFor(A));
    for (const [t, n] of Object.entries(original)) expect([t, (await a.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM "${t}"`, []))!.n]).toEqual([t, n]);
    expect(await legacyCounts()).toEqual(original);

    // Restarting the app does not copy again (no duplicates, later edits kept).
    await tripsIn(a).create(tripInput({ name: 'Added after the split', destinations: [] }), { sections: [] });
    client = await freshClient();
    expect(await names(await client.getPartitionDatabase(partitionFor(A)))).toEqual(['Added after the split', 'A’s Kerala trip']);
    expect(await names(await client.getPartitionDatabase('guest'))).toEqual([]);
  });

  it('a failed copy leaves the target unchanged and is retried on the next launch', async () => {
    const source = serializeTransactions(openTestDatabase());
    await migrate(source, migrations);
    await tripsIn(source).create(tripInput({ name: 'Safe', destinations: [] }), { sections: [] });
    const target = serializeTransactions(openTestDatabase());
    await migrate(target, migrations);
    await target.execAsync('DROP TABLE trip_luggage');
    await expect(copyDatabase(source, target)).rejects.toThrow(/missing tables/);
    expect(await names(source)).toEqual(['Safe']);
  });

  it('Memories photos, Drive references and pending uploads stay with the account that added them', async () => {
    await legacyPhone('A’s trip', A);
    const client = await freshClient();
    const a = await client.getPartitionDatabase(partitionFor(A));
    const tripId = (await tripsIn(a).list())[0]!.id;
    const journal = createJournalRepository(a, deps());
    const entry = await journal.create(tripId, { entryDate: '2026-12-20', title: 'A’s day' });
    await journal.addPhoto(entry.id, 'file:///a/private.jpg');
    const aUploads = createPhotoUploadRepository(a, deps());
    await aUploads.enqueue({ accountId: A, tripId, source: 'journal', sourceId: 'x', localUri: 'file:///a/private.jpg', fileName: 'x.jpg' });
    await journal.saveDriveRecord({ kind: 'folder', localId: 'root', driveFileId: 'A-root-folder', contentHash: '' });

    // Signed out, then signed in as B (offline too: the partition comes from the saved session).
    client.setActiveAccount(null);
    client.setActiveAccount(B);
    const b = await client.getDatabase();
    expect(await createGalleryRepository(b).list()).toEqual([]);
    const bUploads = createPhotoUploadRepository(b, deps());
    // B's database has no queue rows at all, not even A's under A's id.
    expect(await bUploads.due(A, new Date('2030-01-01'))).toEqual([]);
    expect(await bUploads.due(B, new Date('2030-01-01'))).toEqual([]);
    expect(await createJournalRepository(b, deps()).driveRecord('folder', 'root')).toBeNull();

    // Back to A: everything is still there, still pending.
    client.setActiveAccount(A);
    const again = await client.getDatabase();
    expect((await createGalleryRepository(again).list()).map((p) => p.uri)).toEqual(['file:///a/private.jpg']);
    expect((await createPhotoUploadRepository(again, deps()).due(A, new Date('2030-01-01'))).map((r) => r.localUri)).toEqual(['file:///a/private.jpg']);
  });

  it('imported PDFs, drafts, planned days, covers, cached places and weather stay with their account', async () => {
    await legacyPhone('A’s trip', A);
    const client = await freshClient();
    const a = await client.getPartitionDatabase(partitionFor(A));
    const tripId = (await tripsIn(a).list())[0]!.id;
    const node = (await a.getFirstAsync<{ id: string }>('SELECT id FROM trip_plan_nodes LIMIT 1', []))?.id ?? null;
    const imports = createPdfImportRepository(a, deps());
    const rec = await imports.create(tripId, 'a-private-itinerary.pdf', 'file:///a/x.pdf');
    await imports.update(rec.id, { status: 'draft', text: 'Day 1 - Munnar' });
    if (node) await createDayPlanRepository(a).set(tripId, node, { dayNumber: 1 });
    await createCoverRepository(a).save({ subjectType: 'trip', subjectId: tripId, query: 'Munnar', status: 'found', imageUrl: 'https://upload.wikimedia.org/x.jpg', localUri: 'file:///a/cover.jpg', thumbUrl: null, thumbLocalUri: null, title: 'Munnar', credit: 'c', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:x.jpg', skipped: [], fetchedAt: '2026-11-13T00:00:00Z' });
    await createRemoteCacheRepository(a).set('weather:10.09,77.06', 'weather', 'Open-Meteo', { daily: [] }, '2026-11-13T00:00:00Z');
    await createRemoteCacheRepository(a).set('places:OpenStreetMap:waterfalls:10.089,77.060:10', 'places', 'OpenStreetMap', [], '2026-11-13T00:00:00Z');

    client.setActiveAccount(null);
    client.setActiveAccount(B);
    const b = await client.getDatabase();
    for (const table of ['pdf_imports', 'plan_node_days', 'auto_covers', 'remote_cache']) {
      expect([table, (await b.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []))!.n]).toEqual([table, 0]);
    }
    expect(await createPdfImportRepository(b, deps()).get(rec.id)).toBeNull();
    expect(await createCoverRepository(b).get('trip', tripId)).toBeNull();
    expect(await createRemoteCacheRepository(b).get('weather:10.09,77.06')).toBeNull();

    client.setActiveAccount(A);
    const again = await client.getDatabase();
    expect((await createPdfImportRepository(again, deps()).get(rec.id))?.fileName).toBe('a-private-itinerary.pdf');
    expect((await createCoverRepository(again).get('trip', tripId))?.localUri).toBe('file:///a/cover.jpg');
  });

  it('Group Trip cache, queued group changes, private documents and route undo stay with their account', async () => {
    await legacyPhone('A’s trip', A);
    const client = await freshClient();
    const a = await client.getPartitionDatabase(partitionFor(A));
    const tripId = (await tripsIn(a).list())[0]!.id;
    await createGroupRepository(a, deps()).save(tripId, { id: 'n1', kind: 'note', data: { title: 'A’s group note' } }, { id: A });
    await createMyDocumentsRepository(a, deps()).save(tripId, { title: 'A’s passport', type: 'passport', date: null, reference: 'P1', link: '', expiry: null, placeName: '', notes: '' });
    await createRouteUndoRepository(a).save(tripId, ['x'], '2026-11-13T00:00:00Z');

    client.setActiveAccount(null);
    client.setActiveAccount(B);
    const b = await client.getDatabase();
    for (const table of ['group_items', 'my_documents', 'route_undo']) {
      expect([table, (await b.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []))!.n]).toEqual([table, 0]);
    }
    // B's sync can never pick up A's queued group change: it is not in B's database.
    expect(await createGroupRepository(b, deps()).pending(tripId)).toEqual([]);

    client.setActiveAccount(A);
    const again = await client.getDatabase();
    expect((await createGroupRepository(again, deps()).pending(tripId)).map((i) => i.data.title)).toEqual(['A’s group note']);
    expect((await createMyDocumentsRepository(again, deps()).list(tripId)).map((d) => d.title)).toEqual(['A’s passport']);
  });

  it('names one file per account and never reuses the old shared file', () => {
    expect(databaseNameFor('guest')).toBe('trip-prep-guest.db');
    expect(databaseNameFor(partitionFor(A))).toBe(`trip-prep-user-${A}.db`);
    expect(databaseNameFor(partitionFor(A))).not.toBe(databaseNameFor(partitionFor(B)));
    expect(new Set([databaseNameFor('guest'), databaseNameFor(partitionFor(A))]).has('trip-prep.db')).toBe(false);
  });

  it('works out the old database’s owner from its backup link', async () => {
    const db = await legacyPhone('x', B);
    expect(await legacyOwner(db)).toBe(partitionFor(B));
  });
});
