import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';

import { openTestDatabase } from '../../../../test/nodeSqliteDatabase';
import { createTipsRepository, TIP_IDS } from '../tipsRepository';

async function open() {
  const db = openTestDatabase();
  await migrate(db, migrations);
  return db;
}

describe('first-time hints', () => {
  it('remembers each hint that was shown, once', async () => {
    const db = await open();
    const tips = createTipsRepository(db);
    expect(await tips.seen()).toEqual([]);
    await tips.markSeen('plan');
    await tips.markSeen('gear');
    await tips.markSeen('plan');
    expect(await tips.seen()).toEqual(['plan', 'gear']);
    // A new repository on the same database (the app was restarted) still knows.
    expect(await createTipsRepository(db).seen()).toEqual(['plan', 'gear']);
  });

  it('shows every hint again after a reset', async () => {
    const tips = createTipsRepository(await open());
    for (const id of TIP_IDS) await tips.markSeen(id);
    expect(await tips.seen()).toHaveLength(TIP_IDS.length);
    await tips.reset();
    expect(await tips.seen()).toEqual([]);
  });

  it('ignores names it does not know (a hint removed in a later version)', async () => {
    const db = await open();
    await db.runAsync("INSERT INTO user_preferences (key, value, updated_at) VALUES ('tipsSeen', 'plan,old-hint', '2026-01-01T00:00:00.000Z')", []);
    expect(await createTipsRepository(db).seen()).toEqual(['plan']);
  });
});
