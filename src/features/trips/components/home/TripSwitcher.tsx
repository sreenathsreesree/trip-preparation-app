import { router } from 'expo-router';

import { ActionSheet, type SheetAction } from '@/components/ui';
import { formatDateRange } from '@/lib/dates';

import { useCurrentTrips } from '../../hooks';
import { useHomeTripStore } from '../../homeTripStore';
import { describeTripTiming, type TripSummary } from '../../model';
import { useTripsStore } from '../../tripsStore';

const MAX_TRIPS = 5;

/** Behind the trip's name on Home: other trips, a new one, an invitation, and the full list. */
export function TripSwitcher({ trip, today, visible, onClose }: { trip: TripSummary; today: string; visible: boolean; onClose: () => void }) {
  const others = useCurrentTrips(today).filter((t) => t.id !== trip.id);
  const total = useTripsStore((s) => s.trips.length);
  const actions: SheetAction[] = [
    ...others.slice(0, MAX_TRIPS).map((t) => ({
      key: `trip-${t.id}`,
      label: t.name,
      icon: 'map-marker-path' as const,
      description: `${formatDateRange(t.startDate, t.endDate)} · ${describeTripTiming(t, today)}`,
      onPress: () => useHomeTripStore.getState().select(t.id),
    })),
    { key: 'new-trip', label: 'Plan a new trip', icon: 'plus', onPress: () => router.push('/trips/new') },
    { key: 'join-trip', label: 'Join a friend’s trip', icon: 'account-multiple-plus-outline', description: 'With an invitation link or code', onPress: () => router.push('/join') },
    { key: 'all-trips', label: `All trips (${total})`, icon: 'format-list-bulleted', description: 'Also finished and put-away trips', onPress: () => router.push('/trips') },
  ];
  return <ActionSheet visible={visible} title="Your trips" subtitle={`Open now: ${trip.name}`} actions={actions} onClose={onClose} testID="trip-switcher-sheet" />;
}
