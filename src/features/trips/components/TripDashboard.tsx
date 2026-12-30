import { router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

import { useTrip } from '../hooks';
import { TripHome } from './home/TripHome';

/** A trip opened by its own link (`/trips/<id>`): the same page as Home, with a back button. */
export function TripDashboard({ tripId }: { tripId: string | undefined }) {
  const { trip, status, error, reload } = useTrip(tripId);
  if (trip) return <TripHome key={trip.id} trip={trip} atHome={false} />;
  return (
    <Screen bottomInset>
      <ScreenHeader showBack title="Trip" />
      {status === 'error' ? (
        <ErrorState message={error ?? 'Could not load your trips.'} onRetry={() => void reload()} />
      ) : status === 'ready' ? (
        <EmptyState
          icon="map-marker-question-outline"
          title="Trip not found"
          message="It may have been deleted from this device."
          action={{ label: 'View all trips', onPress: () => router.replace('/trips') }}
        />
      ) : (
        <LoadingState label="Loading trip…" />
      )}
    </Screen>
  );
}
