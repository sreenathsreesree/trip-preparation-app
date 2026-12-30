import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { goBackOrHome } from '@/components/layout/ScreenHeader';
import { AppText, ErrorState, Icon, LoadingState, Notice } from '@/components/ui';
import { toErrorMessage } from '@/lib/errors';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, sizes, spacing } from '@/theme';
import type { IconName } from '@/theme/icons';

import { navigateLink } from '../../../places/mapsLinks';
import { openMapsUrl } from '../../../places/openMaps';
import { usePlannerStore } from '../../../planner/plannerStore';
import { useChecklistStore } from '../../../preparation/checklistStore';
import { tripOwner } from '../../../preparation/model';
import { useToday } from '../../hooks';
import { useHomeTripStore } from '../../homeTripStore';
import type { TripSummary } from '../../model';
import type { NextStep, NextStepTarget } from '../../nextStep';
import { useTripsStore } from '../../tripsStore';
import { useTripOverview } from '../../useTripOverview';
import { useTripActions } from '../TripActions';
import { NextStepCard } from './NextStepCard';
import { TripHero } from './TripHero';
import { TripRooms } from './TripRooms';
import { TripSwitcher } from './TripSwitcher';

/** Round or pill-shaped control on the trip photo. */
function PhotoControl({ icon, text, label, onPress, testID }: { icon: IconName; text?: string; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.control, pressed && styles.controlPressed]} testID={testID}>
      <Icon name={icon} size={20} />
      {text ? <AppText variant="bodyStrong">{text}</AppText> : null}
    </Pressable>
  );
}

/**
 * One trip on one screen: the photo with the countdown, the green "Do this next" card and the four
 * rooms (Plan, Prepare, Money, Memories). Home and an opened trip are the same screen; only Home
 * has the trip switcher, only an opened trip has a back button.
 */
export function TripHome({ trip, atHome }: { trip: TripSummary; atHome: boolean }) {
  const today = useToday();
  const overview = useTripOverview(trip, today);
  const { step } = overview;
  const [switching, setSwitching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const created = useHomeTripStore((s) => s.createdId === trip.id);
  // Said once: gone after the user leaves the screen or closes it.
  useFocusEffect(useCallback(() => () => useHomeTripStore.getState().clearCreated(), []));
  const { openActions, sheet, error: actionError } = useTripActions(trip, {
    onDeleted: () => {
      useHomeTripStore.getState().select(null);
      if (!atHome) router.dismissTo('/');
    },
  });
  const params = { tripId: trip.id };

  const run = (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    fn()
      .then(successFeedback)
      .catch((e: unknown) => setError(toErrorMessage(e, fallback)))
      .finally(() => setBusy(false));
  };

  const act = (current: NextStep, target: NextStepTarget) => {
    switch (target) {
      case 'add-place':
        return router.push({ pathname: '/trips/[tripId]/plan/add', params });
      case 'open-section':
        return current.task ? router.push({ pathname: '/trips/[tripId]/sections/[sectionId]', params: { ...params, sectionId: current.task.sectionId } }) : undefined;
      case 'finish-task':
        return current.task ? run(() => useChecklistStore.getState().toggleTask(tripOwner(trip.id), current.task!.id), 'Could not tick it.') : undefined;
      case 'prepare':
        return router.push({ pathname: '/trips/[tripId]/prepare', params });
      case 'packing':
        return router.push({ pathname: '/trips/[tripId]/packing', params });
      case 'navigate': {
        const node = usePlannerStore.getState().byTrip[trip.id]?.plan?.nodes.find((n) => n.id === current.stopId);
        return node ? run(() => openMapsUrl(navigateLink(node).url), 'Could not open Google Maps.') : undefined;
      }
      case 'visited':
        return current.stopId ? run(() => usePlannerStore.getState().setVisited(trip.id, current.stopId!, true), 'Could not mark it as visited.') : undefined;
      case 'add-expense':
        return router.push({ pathname: '/calculator/[tripId]/expense', params });
      case 'settle':
        return router.push({ pathname: '/calculator/[tripId]', params: { ...params, tab: 'balances' } });
      case 'photos':
        return router.push({ pathname: '/trips/[tripId]/gallery', params });
      case 'complete':
        return run(() => useTripsStore.getState().setCompleted(trip.id, true), 'Could not finish the trip.');
      case 'restore':
        return run(() => useTripsStore.getState().setArchived(trip.id, false), 'Could not bring the trip back.');
      case 'new-trip':
        return router.push('/trips/new');
    }
  };

  const topBar = (
    <>
      {atHome ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${trip.name}. Change trip`}
          onPress={() => setSwitching(true)}
          style={({ pressed }) => [styles.control, styles.name, pressed && styles.controlPressed]}
          testID="trip-switcher"
        >
          <AppText variant="title" numberOfLines={1} style={styles.shrink} testID="trip-name">
            {trip.name}
          </AppText>
          <Icon name="chevron-down" size={20} />
        </Pressable>
      ) : (
        <>
          <PhotoControl icon="arrow-left" label="Go back" onPress={goBackOrHome} testID="header-back" />
          <View style={[styles.control, styles.name]}>
            <AppText variant="title" numberOfLines={1} style={styles.shrink} testID="trip-name">
              {trip.name}
            </AppText>
          </View>
        </>
      )}
      <View style={styles.flex} />
      <PhotoControl icon="account-group-outline" text={String(trip.travellers.length)} label={`Travel together, ${trip.travellers.length} on this trip`} onPress={() => router.push({ pathname: '/trips/[tripId]/group', params })} testID="trip-group" />
      <PhotoControl icon="dots-horizontal" label="Trip options" onPress={openActions} testID="trip-actions" />
    </>
  );

  return (
    <Screen testID={atHome ? 'home-screen' : 'trip-dashboard'} bottomInset={!atHome} onRefresh={overview.reload} hero={<TripHero trip={trip} title={overview.title} topBar={topBar} />} contentStyle={styles.content}>
      <View style={styles.body} testID={`trip-home-${trip.id}`}>
        {created ? (
          <Notice tone="success" title="Your trip is ready" message="Your lists are made. The green card always shows what to do next." onDismiss={() => useHomeTripStore.getState().clearCreated()} testID="trip-created" />
        ) : null}
        {error || actionError ? <Notice tone="danger" title="That did not work" message={error ?? actionError ?? ''} testID="trip-home-error" /> : null}

        {step ? (
          <NextStepCard step={step} busy={busy} onAction={(target) => act(step, target)} />
        ) : overview.error ? (
          <ErrorState message={overview.error} onRetry={overview.reload} />
        ) : (
          <View style={styles.waiting}>
            <LoadingState label="Opening your trip…" />
          </View>
        )}

        <TripRooms tripId={trip.id} status={overview.status} />
      </View>
      {atHome ? <TripSwitcher trip={trip} today={today} visible={switching} onClose={() => setSwitching(false)} /> : null}
      {sheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  body: { gap: spacing.lg },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: sizes.touchTarget,
    minWidth: sizes.touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
  },
  name: { flexShrink: 1, paddingHorizontal: spacing.lg },
  controlPressed: { backgroundColor: colors.surfacePressed },
  waiting: { minHeight: 180, justifyContent: 'center' },
});
