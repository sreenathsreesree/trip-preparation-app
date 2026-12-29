import { openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';

import { migrate } from './migrate';
import { migrations } from './migrations';
import { copyDatabase, databaseNameFor, eraseDatabase, LEGACY_DATABASE_NAME, legacyOwner, partitionFor, type Partition } from './partitions';
import { serializeTransactions } from './serialize';
import type { Database } from './types';

/** @deprecated The pre-partition shared file; kept untouched as a recovery copy after the one-time split. */
export const DATABASE_NAME = LEGACY_DATABASE_NAME;
const MARKER_DATABASE_NAME = 'trip-prep-partitions.db';

async function openRaw(name: string) {
  const db = await openDatabaseAsync(name);
  // Connection settings must be applied outside any transaction.
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  return db;
}

async function openAndMigrate(name: string): Promise<Database> {
  // One connection per file: queue transactions so quick repeated actions cannot collide.
  const serialized = serializeTransactions(await openRaw(name));
  await migrate(serialized, migrations);
  return serialized;
}

/**
 * One-time split of the pre-partition shared database: its rows are copied
 * (verified, in one transaction) into the partition of the account it was
 * backed up to, or the guest partition if it never was. The old file is only
 * read, never changed or deleted. Done once; recorded in a marker database.
 */
async function splitLegacyDatabase(): Promise<void> {
  const marker = await openDatabaseAsync(MARKER_DATABASE_NAME);
  await marker.execAsync('CREATE TABLE IF NOT EXISTS done (step TEXT PRIMARY KEY, detail TEXT, at TEXT NOT NULL)');
  if (await marker.getFirstAsync('SELECT step FROM done WHERE step = ?', ['legacy_split'])) return;

  const legacyRaw = await openRaw(LEGACY_DATABASE_NAME);
  const version = (await legacyRaw.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version ?? 0;
  let detail = 'no previous data';
  if (version > 0) {
    // An older app version may have left it at an earlier schema: bring it up to date first (additive migrations only).
    const legacy = serializeTransactions(legacyRaw);
    await migrate(legacy, migrations);
    const owner = await legacyOwner(legacy);
    // Its own connection: the partition's cached one waits for this split to finish.
    const targetRaw = await openRaw(databaseNameFor(owner));
    const target = serializeTransactions(targetRaw);
    await migrate(target, migrations);
    const copied = await copyDatabase(legacy, target);
    await (targetRaw as { closeAsync?: () => Promise<void> }).closeAsync?.();
    detail = `${owner === 'guest' ? 'guest' : 'account'}: ${Object.values(copied).reduce((a, b) => a + b, 0)} rows`;
  }
  await marker.runAsync('INSERT INTO done (step, detail, at) VALUES (?, ?, ?)', ['legacy_split', detail, new Date().toISOString()]);
}

let splitPromise: Promise<void> | null = null;
const ensureSplit = () => {
  if (!splitPromise) {
    splitPromise = splitLegacyDatabase().catch((error: unknown) => {
      splitPromise = null;
      throw error;
    });
  }
  return splitPromise;
};

const connections = new Map<Partition, Promise<Database>>();

function openPartition(partition: Partition): Promise<Database> {
  let promise = connections.get(partition);
  if (!promise) {
    promise = (async () => {
      await ensureSplit();
      return openAndMigrate(databaseNameFor(partition));
    })().catch((error: unknown) => {
      connections.delete(partition);
      throw error;
    });
    connections.set(partition, promise);
  }
  return promise;
}

async function eraseMarker() {
  const marker = await openDatabaseAsync(MARKER_DATABASE_NAME);
  await marker.execAsync('CREATE TABLE IF NOT EXISTS erase_pending (partition TEXT PRIMARY KEY)');
  return marker;
}

/** Deletes one file the erased rows pointed at (kept outside: this module only knows databases). */
type DeleteFile = (uri: string) => void;

async function eraseNow(partition: Partition, deleteFile: DeleteFile): Promise<void> {
  const db = await openPartition(partition);
  const files = await eraseDatabase(db);
  // The write-ahead log still holds the old pages until it is truncated.
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  // The pre-partition file is a recovery copy of the same account's data: it has to go too.
  const legacy = await openRaw(LEGACY_DATABASE_NAME);
  const version = (await legacy.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version ?? 0;
  if (version > 0 && (await legacyOwner(legacy)) === partition) {
    files.push(...(await eraseDatabase(legacy)));
    if (Platform.OS !== 'web') await legacy.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  }
  files.forEach(deleteFile);
  await (await eraseMarker()).runAsync('DELETE FROM erase_pending WHERE partition = ?', [partition]);
}

/**
 * Removes a deleted account's trips, photos and documents from this phone. Only ever
 * called for an account that no longer exists on the server; the guest's data and other
 * accounts are not touched. Remembered until done, so closing the app half-way does not
 * leave it behind (see `finishPendingErases`).
 */
export async function eraseAccountData(userId: string, deleteFile: DeleteFile): Promise<void> {
  await markAccountForErase(userId);
  await eraseNow(partitionFor(userId), deleteFile);
}

/** Records that an account's data must go, before anything else can be interrupted. */
export async function markAccountForErase(userId: string): Promise<void> {
  const partition = partitionFor(userId);
  if (partition === 'guest') throw new Error('Only an account can be erased.');
  await (await eraseMarker()).runAsync('INSERT OR IGNORE INTO erase_pending (partition) VALUES (?)', [partition]);
}

/** Finishes an erase that was interrupted (called once at startup). */
export async function finishPendingErases(deleteFile: DeleteFile): Promise<void> {
  const rows = await (await eraseMarker()).getAllAsync<{ partition: Partition }>('SELECT partition FROM erase_pending', []);
  for (const { partition } of rows) if (partition !== 'guest') await eraseNow(partition, deleteFile);
}

let active: Partition = 'guest';
const listeners = new Set<(partition: Partition) => void>();

/** The partition (guest or account) whose data the app shows and changes. */
export const activePartition = () => active;

/**
 * Switches all data access to the guest's or an account's own database. Called
 * by the root layout whenever the signed-in user changes (including offline,
 * from the cached session). Never copies or uploads anything between partitions.
 */
export function setActiveAccount(userId: string | null): Partition {
  const next = partitionFor(userId);
  if (next !== active) {
    active = next;
    for (const listener of listeners) listener(next);
  }
  return next;
}

export function onPartitionChange(listener: (partition: Partition) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Returns the active partition's database connection, opening and migrating it
 * on first use. A failed open is not cached, so callers can retry.
 */
export function getDatabase(): Promise<Database> {
  return openPartition(active);
}

/** A specific partition's database, for work that must stay with one account even if the user switches meanwhile. */
export function getPartitionDatabase(partition: Partition): Promise<Database> {
  return openPartition(partition);
}
