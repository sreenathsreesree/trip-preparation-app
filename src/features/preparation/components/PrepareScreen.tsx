import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText, Button, Card, EmptyState, ErrorState, Icon, LoadingState, Notice, ProgressBar } from '@/components/ui';
import { toErrorMessage } from '@/lib/errors';
import { countOf } from '@/lib/text';
import { colors, spacing } from '@/theme';
import type { IconName } from '@/theme/icons';

import { RoomTip } from '../../help/RoomTip';
import { usePackingStore, useTripPacking } from '../../packing/packingStore';
import { useTrip } from '../../trips/hooks';
import { TRANSPORT_MODE_META, type TripSummary } from '../../trips/model';
import { useChecklistStore } from '../checklistStore';
import { useOwner, useOwnerChecklist } from '../hooks';
import { groupTasksBySection, SECTION_META, type ChecklistTask } from '../model';
import { preparationProgress } from '../readiness';
import { isOldPackingSection } from '../sectionExtrasRepository';
import { buildStarterSection } from '../starter';
import { SectionsPanel } from './SectionsPanel';
import { TaskRow } from './TaskRow';

const FIRST_SHOWN = 5;

/** One line in "All lists" that opens another part of the preparation. */
function ListRow({ icon, title, detail, progress, onPress, testID }: { icon: IconName; title: string; detail: string; progress?: number; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={onPress} style={({ pressed }) => [styles.listRow, pressed && styles.pressed]} testID={testID}>
      <Icon name={icon} color={colors.accent} size={18} />
      <View style={styles.flex}>
        <View style={styles.titleLine}>
          <AppText variant="body" style={styles.flex} numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" tone="textMuted">
            {detail}
          </AppText>
        </View>
        {progress === undefined ? null : <ProgressBar value={progress} height={4} />}
      </View>
      <Icon name="chevron-right" size={18} tone="textMuted" />
    </Pressable>
  );
}

function PrepareBody({ trip }: { trip: TripSummary }) {
  const owner = useOwner('trip', trip.id);
  const checklist = useOwnerChecklist(owner);
  const packing = useTripPacking(trip.id);
  const [showAll, setShowAll] = useState(false);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (owner) void useChecklistStore.getState().load(owner);
    void usePackingStore.getState().load(trip.id);
  }, [owner, trip.id]);
  useFocusEffect(load);

  const grouped = groupTasksBySection(checklist.tasks);
  const progress = preparationProgress(checklist.tasks, packing.entries);
  // Old Packing / Clothing sections stay listed only while they still have tasks.
  const sections = checklist.sections.filter((section) => !isOldPackingSection(section) || (grouped.get(section.id)?.length ?? 0) > 0);
  const ready = checklist.status === 'ready';
  const needsVehicle = TRANSPORT_MODE_META[trip.transportMode].needsVehicleReadiness && ready && !checklist.sections.some((section) => section.kind === 'vehicle');
  const first = checklist.sections.flatMap((section) =>
    (grouped.get(section.id) ?? []).filter((task) => task.priority === 'essential' && !task.isDone).map((task) => ({ task, section })),
  );
  const shown = showAll ? first : first.slice(0, FIRST_SHOWN);

  const run = (fn: () => Promise<unknown>, fallback: string) => {
    setError(null);
    return fn().catch((e: unknown) => setError(toErrorMessage(e, fallback)));
  };
  const openTask = (task: ChecklistTask) => router.push({ pathname: '/trips/[tripId]/tasks/[taskId]', params: { tripId: trip.id, taskId: task.id } });
  const params = { tripId: trip.id };

  return (
    <Screen testID="prepare-screen" bottomInset onRefresh={load}>
      <ScreenHeader showBack eyebrow={trip.name} title="Prepare" />
      <RoomTip id="prepare" text="Everything to do before you leave. Tick things off as you go: start at the top." />
      {error ? <Notice tone="danger" title="That did not work" message={error} testID="prepare-error" /> : null}

      {checklist.status === 'error' ? (
        <ErrorState message={checklist.error ?? 'Could not load your lists.'} onRetry={load} />
      ) : !ready || !owner ? (
        <LoadingState label="Loading your lists…" />
      ) : (
        <>
          <View style={styles.group} testID="prepare-progress">
            <View style={styles.titleLine}>
              <AppText variant="title" style={styles.flex} testID="readiness-count">
                {progress.total === 0 ? 'Nothing on your lists yet' : `${progress.done} of ${progress.total} done`}
              </AppText>
              <AppText variant="title" tone={progress.percent === 100 ? 'accent' : 'textPrimary'} testID="completion-percent">
                {progress.percent}%
              </AppText>
            </View>
            <ProgressBar value={progress.percent / 100} accessibilityLabel={`${progress.percent} percent prepared`} />
          </View>

          {first.length > 0 ? (
            <View style={styles.group} testID="prepare-first">
              <AppText variant="label" tone="textMuted">
                Do these first
              </AppText>
              {shown.map(({ task, section }) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  tint={SECTION_META[section.kind].tint}
                  context={section.title}
                  hidePriority
                  onToggle={(target) => void run(() => useChecklistStore.getState().toggleTask(owner, target.id), 'Could not tick it.')}
                  onOpen={openTask}
                  onDelete={(target) => void run(() => useChecklistStore.getState().deleteTask(owner, target.id), 'Could not delete the task.')}
                />
              ))}
              {first.length > FIRST_SHOWN ? (
                <Button label={showAll ? 'Show fewer' : `Show ${first.length - FIRST_SHOWN} more`} variant="ghost" size="sm" onPress={() => setShowAll((v) => !v)} style={styles.left} testID="prepare-first-more" />
              ) : null}
            </View>
          ) : null}

          <View style={styles.group}>
            <AppText variant="label" tone="textMuted">
              All lists
            </AppText>
            <Card padding="none" testID="prepare-lists">
              <ListRow
                icon="bag-suitcase-outline"
                title="Packing"
                detail={progress.packing.total === 0 ? 'Not started' : `${progress.packing.done}/${progress.packing.total}`}
                progress={progress.packing.total ? progress.packing.done / progress.packing.total : 0}
                onPress={() => router.push({ pathname: '/trips/[tripId]/packing', params })}
                testID="checklist-packing-row"
              />
              <ListRow icon="tshirt-crew-outline" title="Clothing" detail="Part of packing" onPress={() => router.push({ pathname: '/trips/[tripId]/clothing', params })} testID="trip-clothing" />
              <SectionsPanel tripId={trip.id} owner={owner} sections={sections} allSectionIds={checklist.sections.map((x) => x.id)} grouped={grouped} />
              <View style={styles.divider}>
                <ListRow icon="shield-lock-outline" title="My private papers" detail="Only on this phone" onPress={() => router.push({ pathname: '/trips/[tripId]/mine', params })} testID="trip-mine" />
              </View>
            </Card>
          </View>

          {needsVehicle ? (
            <Notice
              tone="warning"
              icon="car-wrench"
              title="Driving on this trip?"
              message="There is no vehicle check list yet."
              action={{
                label: 'Add vehicle checks',
                icon: 'plus',
                loading: addingVehicle,
                onPress: () => {
                  setAddingVehicle(true);
                  void run(() => useChecklistStore.getState().applyPlan(owner, buildStarterSection('vehicle', trip)), 'Could not add vehicle checks.').then(() => setAddingVehicle(false));
                },
              }}
              testID="vehicle-suggestion"
            />
          ) : null}

          <View style={styles.tools}>
            <Button label="Add a saved list" icon="playlist-plus" variant="secondary" size="sm" onPress={() => router.push({ pathname: '/trips/[tripId]/templates', params })} testID="apply-templates" />
            <Button
              label="Save these lists"
              icon="content-save-all-outline"
              variant="ghost"
              size="sm"
              disabled={checklist.tasks.length === 0}
              onPress={() => router.push({ pathname: '/trips/[tripId]/save-template', params })}
              testID="save-as-template"
            />
          </View>
          <AppText variant="caption" tone="textMuted">
            {countOf(checklist.sections.length, 'list')} for this trip. Save them to use again on another trip.
          </AppText>
        </>
      )}
    </Screen>
  );
}

/** Everything to do before leaving, on one screen: what comes first, then every list. */
export function PrepareScreen({ tripId }: { tripId: string | undefined }) {
  const { trip, status, error, reload } = useTrip(tripId);
  if (trip) return <PrepareBody trip={trip} />;
  return (
    <Screen bottomInset>
      <ScreenHeader showBack title="Prepare" />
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

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  left: { alignSelf: 'flex-start' },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 48 },
  pressed: { backgroundColor: colors.surfaceRaised },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
