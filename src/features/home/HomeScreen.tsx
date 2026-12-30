import { router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { TripHome } from '@/features/trips/components/home/TripHome';
import { useEnsureTripsLoaded, useToday } from '@/features/trips/hooks';
import { pickHomeTrip } from '@/features/trips/homeTrip';
import { useHomeTripStore } from '@/features/trips/homeTripStore';
import { useTripsStore } from '@/features/trips/tripsStore';

import { WelcomeScreen } from './WelcomeScreen';

/** The Trip tab: opens straight on the trip that matters now, or on the welcome screen when there is none. */
export function HomeScreen() {
  useEnsureTripsLoaded();
  const today = useToday();
  const trips = useTripsStore((state) => state.trips);
  const status = useTripsStore((state) => state.status);
  const error = useTripsStore((state) => state.error);
  const load = useTripsStore((state) => state.load);
  const selectedId = useHomeTripStore((state) => state.selectedId);
  const trip = pickHomeTrip(trips, today, selectedId);

  if (trip) return <TripHome key={trip.id} trip={trip} atHome />;
  if (status === 'ready' && trips.length === 0) return <WelcomeScreen />;
  return (
    <Screen testID="home-screen" onRefresh={() => void load()}>
      {status === 'error' ? (
        <ErrorState message={error ?? 'Could not load your trips.'} onRetry={() => void load()} />
      ) : status !== 'ready' ? (
        <LoadingState label="Opening your trip…" />
      ) : (
        <>
          <EmptyState
            icon="map-marker-plus-outline"
            title="Where to next?"
            message="Your earlier trips are put away. Start a new one, or open an old one from the list."
            action={{ label: 'Plan a new trip', icon: 'plus', onPress: () => router.push('/trips/new') }}
            testID="home-no-current"
          />
          <Button label="All trips" icon="format-list-bulleted" variant="ghost" onPress={() => router.push('/trips')} fullWidth testID="home-all-trips" />
        </>
      )}
    </Screen>
  );
}
