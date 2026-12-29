import type { Database } from './types';

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

/**
 * Every `file:` address stored anywhere in the database, also inside JSON lists. It reads
 * every text column of every table, so a file still used somewhere can never be missed
 * and deleted by mistake.
 */
export async function storedFiles(db: Database): Promise<Set<string>> {
  const files = new Set<string>();
  const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'", []);
  for (const { name } of tables) {
    const columns = (await db.getAllAsync<{ name: string; type: string }>(`PRAGMA table_info(${quote(name)})`, [])).filter((c) => /TEXT/i.test(c.type));
    if (columns.length === 0) continue;
    const list = columns.map((c) => quote(c.name));
    const rows = await db.getAllAsync<Record<string, string | null>>(
      `SELECT ${list.map((c) => `CASE WHEN ${c} LIKE '%file:/%' THEN ${c} END AS ${c}`).join(', ')} FROM ${quote(name)} WHERE ${list.map((c) => `${c} LIKE '%file:/%'`).join(' OR ')}`,
      [],
    );
    for (const row of rows) for (const value of Object.values(row)) for (const uri of value?.match(/file:\/[^"'\s<>\\]+/g) ?? []) files.add(uri);
  }
  return files;
}
