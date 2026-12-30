import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { spacing } from '@/theme';

import { PlaceSearchField } from '../../../places/components/PlaceSearchField';
import { PLANNER_LIMITS } from '../../../planner/model';
import { useTripDraftStore } from '../../tripDraftStore';

/** Question 1: the first place. It goes into the plan and onto the route; everything else can wait. */
export function WhereStep({ error, onSkip }: { error?: string; onSkip: () => void }) {
  const placeText = useTripDraftStore((state) => state.placeText);
  const place = useTripDraftStore((state) => state.place);
  const { setPlaceText, pickPlace } = useTripDraftStore.getState();
  return (
    <View style={styles.container}>
      <PlaceSearchField
        label="First place"
        placeholder="e.g. Goa, Munnar, Nani's village"
        value={placeText}
        onChangeText={setPlaceText}
        picked={place}
        onPick={pickPlace}
        onClearPick={() => pickPlace(null)}
        error={error}
        maxLength={PLANNER_LIMITS.nameMax}
        testID="trip-place-input"
      />
      {place || !placeText.trim() ? null : (
        <AppText variant="caption" tone="textMuted">
          Tap a place in the list to get maps, photos and weather. A name alone is fine too.
        </AppText>
      )}
      <Button label="Not decided yet" icon="help-circle-outline" variant="ghost" size="sm" onPress={onSkip} style={styles.left} testID="trip-no-place" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  left: { alignSelf: 'flex-start' },
});
