import { StyleSheet, View } from 'react-native';

import { AppText, OptionTile } from '@/components/ui';
import { spacing } from '@/theme';

import { TRANSPORT_MODES, TRANSPORT_MODE_META } from '../../model';
import { useTripDraftStore } from '../../tripDraftStore';
import type { TripDraftErrors } from '../../validation';

/** Transport picker, shared by the create questions and the edit form. */
export function TransportPicker({ errors }: { errors: TripDraftErrors }) {
  const transportMode = useTripDraftStore((state) => state.draft.transportMode);
  const update = useTripDraftStore((state) => state.update);
  return (
    <View style={styles.group}>
      <AppText variant="label" tone="textSecondary">
        Travelling by
      </AppText>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Travelling by">
        {TRANSPORT_MODES.map((option) => (
          <OptionTile
            key={option}
            label={TRANSPORT_MODE_META[option].label}
            icon={TRANSPORT_MODE_META[option].icon}
            selected={transportMode === option}
            onPress={() => update({ transportMode: option })}
            style={styles.tile}
            testID={`transport-${option}`}
          />
        ))}
      </View>
      {errors.transportMode ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {errors.transportMode}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexBasis: '31%', flexGrow: 1 },
});
