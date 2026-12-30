import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Icon } from '@/components/ui';
import { spacing } from '@/theme';

import { formatRoute } from '../../model';
import { useTripDraftStore } from '../../tripDraftStore';
import { selectTripById, useTripsStore } from '../../tripsStore';

/** Places live in Plan only; the edit form links there instead of keeping a second list. */
export function DestinationsPlannerLink() {
  const tripId = useTripDraftStore((state) => state.tripId);
  const trip = useTripsStore(selectTripById(tripId ?? undefined));
  if (!tripId || !trip) return null;

  return (
    <Card variant="outline" testID="destinations-planner-link">
      <View style={styles.row}>
        <Icon name="map-marker-path" tone="accent" />
        <View style={styles.text}>
          <AppText variant="label" tone="textSecondary">
            Places
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={3}>
            {formatRoute(trip.destinations)}
          </AppText>
        </View>
      </View>
      <Button
        label="Change places in Plan"
        icon="map-marker-outline"
        variant="secondary"
        size="sm"
        onPress={() => router.push({ pathname: '/trips/[tripId]/plan', params: { tripId } })}
        style={styles.button}
        testID="edit-destinations-in-planner"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  button: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
  },
});
