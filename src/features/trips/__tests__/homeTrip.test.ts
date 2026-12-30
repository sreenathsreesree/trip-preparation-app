import { pickHomeTrip } from '../homeTrip';

const trip = (id: string, startDate: string, endDate: string, patch: { completedAt?: string | null; archivedAt?: string | null } = {}) => ({
  id,
  startDate,
  endDate,
  completedAt: null,
  archivedAt: null,
  ...patch,
});
const TODAY = '2026-06-15';
const past = trip('past', '2026-05-01', '2026-05-05');
const older = trip('older', '2026-01-01', '2026-01-05');
const now = trip('now', '2026-06-14', '2026-06-18');
const soon = trip('soon', '2026-06-20', '2026-06-22');
const later = trip('later', '2026-08-01', '2026-08-05');

describe('pickHomeTrip', () => {
  it('prefers the trip happening now, then the next one, then the latest past one', () => {
    expect(pickHomeTrip([later, past, soon, now], TODAY, null)?.id).toBe('now');
    expect(pickHomeTrip([later, past, soon], TODAY, null)?.id).toBe('soon');
    expect(pickHomeTrip([older, past], TODAY, null)?.id).toBe('past');
    expect(pickHomeTrip([], TODAY, null)).toBeNull();
  });

  it('skips finished and archived trips while another one is current', () => {
    const done = { ...now, id: 'done', completedAt: '2026-06-15T00:00:00Z' };
    expect(pickHomeTrip([done, soon], TODAY, null)?.id).toBe('soon');
    expect(pickHomeTrip([{ ...soon, archivedAt: '2026-06-01T00:00:00Z' }], TODAY, null)).toBeNull();
  });

  it('shows what the user picked, and falls back when it is gone', () => {
    const archived = { ...past, archivedAt: '2026-06-01T00:00:00Z' };
    expect(pickHomeTrip([archived, now], TODAY, 'past')?.id).toBe('past');
    expect(pickHomeTrip([now], TODAY, 'deleted')?.id).toBe('now');
  });
});
