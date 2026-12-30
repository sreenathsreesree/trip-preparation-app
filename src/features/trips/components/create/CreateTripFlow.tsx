import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button, Notice } from '@/components/ui';
import { todayISO } from '@/lib/dates';
import { toErrorMessage } from '@/lib/errors';
import { successFeedback } from '@/lib/haptics';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import { spacing } from '@/theme';

import { toPlaceInput } from '../../../places/placeInput';
import { isLocationText } from '../../../places/components/useResolvedLocation';
import { usePlannerStore } from '../../../planner/plannerStore';
import { openTripHome } from '../../homeTripStore';
import { blankDraft, CREATE_TRIP_STEPS, useTripDraftStore } from '../../tripDraftStore';
import { useTripsStore } from '../../tripsStore';
import {
  draftFingerprint,
  draftToTripInput,
  hasErrors,
  pickErrors,
  suggestedTripName,
  validateTripDraft,
  type TripDraftField,
} from '../../validation';
import { WhenStep } from './WhenStep';
import { WhereStep } from './WhereStep';
import { WhoStep } from './WhoStep';
import { WizardProgress } from './WizardProgress';

export function CreateTripFlow() {
  const today = useMemo(() => todayISO(), []);
  const draft = useTripDraftStore((state) => state.draft);
  const step = useTripDraftStore((state) => state.step);
  const revealed = useTripDraftStore((state) => state.revealed);
  const minStartDate = useTripDraftStore((state) => state.minStartDate);
  const withStarterChecklist = useTripDraftStore((state) => state.withStarterChecklist);
  const templateIds = useTripDraftStore((state) => state.templateIds);
  const place = useTripDraftStore((state) => state.place);
  const placeText = useTripDraftStore((state) => state.placeText);
  const { reveal, goTo, startCreate, setPlaceText, pickPlace } = useTripDraftStore.getState();
  const createTrip = useTripsStore((state) => state.create);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | undefined>(undefined);

  // Every visit starts from a clean draft.
  useEffect(() => {
    startCreate(today);
  }, [startCreate, today]);

  // Android hardware/gesture back steps back through the wizard instead of
  // closing it and discarding the draft. (No-op on iOS and web.)
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (submitting) return true;
        if (step > 0) {
          goTo(step - 1);
          return true;
        }
        return false;
      });
      return () => subscription.remove();
    }, [step, submitting, goTo]),
  );

  const current = CREATE_TRIP_STEPS[step] ?? CREATE_TRIP_STEPS[0];
  const isLast = step === CREATE_TRIP_STEPS.length - 1;
  // A blank name is fine: the trip is then called after its first place.
  const named = useMemo(() => (draft.name.trim() ? draft : { ...draft, name: suggestedTripName(placeText) }), [draft, placeText]);
  const allErrors = useMemo(() => validateTripDraft(named, { minStartDate }), [named, minStartDate]);
  const visibleErrors = pickErrors(
    allErrors,
    (Object.keys(revealed) as TripDraftField[]).filter((field) => revealed[field]),
  );

  const mode = useTripDraftStore((state) => state.mode);
  const leave = useUnsavedChanges(mode === 'create' && (placeText.trim() !== '' || draftFingerprint(draft) !== draftFingerprint(blankDraft())));

  async function submit() {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const input = draftToTripInput(named, { minStartDate });
      const trip = await createTrip(input, { withStarterChecklist, templateIds });
      const firstPlace = placeText.trim();
      if (firstPlace) {
        // The trip is saved at this point. If its place cannot be added, Home asks for it instead.
        await usePlannerStore
          .getState()
          .addNode(trip.id, { parentId: null, name: firstPlace, addToRoute: true, place: place ? toPlaceInput(place) : null })
          .catch(() => undefined);
      }
      successFeedback();
      leave();
      openTripHome(trip.id, { created: true });
    } catch (error) {
      setSubmitError(toErrorMessage(error, 'Could not save the trip. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    if (current.key === 'where') {
      const problem = !placeText.trim()
        ? 'Type a place, or tap “Not decided yet”.'
        : !place && isLocationText(placeText)
          ? 'Tap the place found for this link, or type its name.'
          : undefined;
      setPlaceError(problem);
      if (problem) return;
    }
    const fields = current.fields;
    reveal(fields);
    if (hasErrors(pickErrors(allErrors, fields))) return;
    if (isLast) {
      void submit();
    } else {
      goTo(step + 1);
    }
  }

  return (
    <Screen
      testID="create-trip-screen"
      footer={
        <View style={styles.footer}>
          {step > 0 ? (
            <Button
              label="Back"
              variant="secondary"
              icon="arrow-left"
              onPress={() => goTo(step - 1)}
              disabled={submitting}
              testID="wizard-back"
            />
          ) : null}
          <Button
            label={isLast ? 'Create trip' : 'Continue'}
            icon={isLast ? 'check' : 'arrow-right'}
            iconPosition={isLast ? 'leading' : 'trailing'}
            onPress={next}
            loading={submitting}
            style={styles.primary}
            testID={isLast ? 'wizard-create' : 'wizard-next'}
          />
        </View>
      }
    >
      <ScreenHeader
        showBack
        backIcon="close"
        eyebrow="New trip"
        title={current.title}
        subtitle={current.subtitle}
      />
      <WizardProgress step={step} total={CREATE_TRIP_STEPS.length} />

      <Animated.View key={current.key} entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(120)}>
        {step === 0 && (
          <WhereStep
            error={placeText.trim() && !isLocationText(placeText) ? undefined : placeError}
            onSkip={() => {
              pickPlace(null);
              setPlaceText('');
              setPlaceError(undefined);
              goTo(1);
            }}
          />
        )}
        {step === 1 && <WhenStep errors={visibleErrors} />}
        {step === 2 && <WhoStep errors={visibleErrors} />}
      </Animated.View>

      {submitError ? <Notice tone="danger" title="Trip not saved" message={submitError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  primary: {
    flex: 1,
  },
});
