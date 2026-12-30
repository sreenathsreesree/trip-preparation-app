import { isCurrentTrip, type Trip } from './model';

type Candidate = Pick<Trip, 'id' | 'startDate' | 'endDate' | 'completedAt' | 'archivedAt'>;

/**
 * The trip Home shows: the one the user picked in this session, else the trip happening now, else
 * the next one coming up, else the one that ended last (so settling up and photos stay one tap
 * away). Archived trips are shown only when picked.
 */
export function pickHomeTrip<T extends Candidate>(trips: readonly T[], today: string, selectedId: string | null): T | null {
  const picked = selectedId ? trips.find((trip) => trip.id === selectedId) : undefined;
  if (picked) return picked;
  const current = trips
    .filter((trip) => isCurrentTrip(trip, today))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
  if (current[0]) return current[0];
  return trips.filter((trip) => !trip.archivedAt).sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null;
}
