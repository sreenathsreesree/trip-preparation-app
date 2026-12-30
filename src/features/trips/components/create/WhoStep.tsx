import { StyleSheet, View } from 'react-native';

import { AppText, Collapsible, TextField, ToggleRow } from '@/components/ui';
import { spacing } from '@/theme';

import { TemplatePicker } from '../../../preparation/components/TemplatePicker';
import { useEnsureTemplatesLoaded } from '../../../preparation/hooks';
import { useTemplatesStore } from '../../../preparation/templatesStore';
import { TRIP_CATEGORY_META, type TripCategory } from '../../model';
import { useTripDraftStore } from '../../tripDraftStore';
import { suggestedTripName, TRIP_LIMITS, type TripDraftErrors } from '../../validation';
import { CategoryPicker } from './BasicsStep';
import { TravellersEditor } from './RowEditors';
import { TransportPicker } from './TransportPicker';

/** Question 3: people and transport, a name that is already filled in, and the rest behind "More choices". */
export function WhoStep({ errors }: { errors: TripDraftErrors }) {
  useEnsureTemplatesLoaded();
  const name = useTripDraftStore((state) => state.draft.name);
  const category = useTripDraftStore((state) => state.draft.category);
  const placeText = useTripDraftStore((state) => state.placeText);
  const withStarterChecklist = useTripDraftStore((state) => state.withStarterChecklist);
  const templateIds = useTripDraftStore((state) => state.templateIds);
  const templates = useTemplatesStore((state) => state.templates);
  const { update, reveal, setWithStarterChecklist, toggleTemplate } = useTripDraftStore.getState();
  const kind = TRIP_CATEGORY_META[category as TripCategory]?.label;

  return (
    <View style={styles.container}>
      <TravellersEditor errors={errors} />
      <TransportPicker errors={errors} />
      <TextField
        label="Trip name (optional)"
        placeholder={suggestedTripName(placeText)}
        icon="flag-variant-outline"
        value={name}
        onChangeText={(value) => update({ name: value })}
        onBlur={() => name.trim() && reveal(['name'])}
        error={errors.name}
        maxLength={TRIP_LIMITS.nameMax}
        autoCapitalize="words"
        testID="trip-name-input"
      />
      <Collapsible title="More choices" icon="tune-variant" summary={[kind, withStarterChecklist ? 'ready-made lists' : 'empty lists'].filter(Boolean).join(' · ')} testID="trip-more-choices">
        <View style={styles.container}>
          <CategoryPicker errors={errors} />
          <ToggleRow
            icon="playlist-check"
            label="Start with ready-made lists"
            description="Papers, vehicle checks and things to do before leaving. You can change everything later."
            value={withStarterChecklist}
            onChange={setWithStarterChecklist}
            testID="starter-checklist-toggle"
          />
          {templates.length > 0 ? (
            <View style={styles.group}>
              <AppText variant="caption" tone="textMuted">
                Add your saved lists. They are copied into this trip.
              </AppText>
              <TemplatePicker templates={templates} selectedIds={templateIds} onToggle={toggleTemplate} />
            </View>
          ) : null}
        </View>
      </Collapsible>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  group: { gap: spacing.sm },
});
