import type { Database } from '@/db/types';

const KEY = 'tipsSeen';

/** The first-time hint of each part of the app. */
export const TIP_IDS = ['plan', 'prepare', 'money', 'memories', 'gear'] as const;
export type TipId = (typeof TIP_IDS)[number];

const isTipId = (value: string): value is TipId => (TIP_IDS as readonly string[]).includes(value);

export interface TipsRepository {
  seen(): Promise<TipId[]>;
  markSeen(id: TipId): Promise<void>;
  /** Shows every hint again. */
  reset(): Promise<void>;
}

/** Which first-time hints were already shown (kept with the user's preferences). */
export function createTipsRepository(db: Database, deps: { now?: () => Date } = {}): TipsRepository {
  const now = deps.now ?? (() => new Date());
  const seen = async () => {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM user_preferences WHERE key = ?', [KEY]);
    return (row?.value ?? '').split(',').filter(isTipId);
  };
  const save = (ids: readonly TipId[]) =>
    db.runAsync(
      `INSERT INTO user_preferences (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [KEY, ids.join(','), now().toISOString()],
    );
  return {
    seen,
    async markSeen(id) {
      const ids = await seen();
      if (!ids.includes(id)) await save([...ids, id]);
    },
    async reset() {
      await save([]);
    },
  };
}
