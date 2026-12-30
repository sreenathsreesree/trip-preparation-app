import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { goBackOrHome, ScreenHeader } from '@/components/layout/ScreenHeader';
import { Screen } from '@/components/layout/Screen';
import { Button, EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui';
import { getRepositories } from '@/db/repositories';
import { confirmAction } from '@/lib/confirm';
import { toErrorMessage } from '@/lib/errors';
import { successFeedback } from '@/lib/haptics';
import { spacing } from '@/theme';

import { useTrip } from '../../trips/hooks';
import { useChecklistStore, type ApplyResult } from '../checklistStore';
import { useEnsureTemplatesLoaded } from '../hooks';
import { mergePlans, tripOwner } from '../model';
import { splitTemplatePlan } from '../sectionExtrasRepository';
import { useUnifiedPackingStore } from '../../packing/unifiedPackingStore';
import { useTemplatesStore } from '../templatesStore';
import { TemplatePicker } from './TemplatePicker';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function ApplyTemplatesScreen({ tripId }: { tripId: string | undefined }) {
  useEnsureTemplatesLoaded();
  const { trip } = useTrip(tripId);
  const templates = useTemplatesStore((state) => state.templates);
  const status = useTemplatesStore((state) => state.status);
  const loadError = useTemplatesStore((state) => state.error);
  const reload = useTemplatesStore((state) => state.load);
  const [selected, setSelected] = useState<string[]>([]);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [packingResult, setPackingResult] = useState<{ added: number; skipped: number; declined: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    if (!tripId || selected.length === 0) return;
    setApplying(true);
    setError(null);
    setPackingResult(null);
    try {
      const { templates: repo } = await getRepositories();
      const plan = mergePlans(...(await Promise.all(selected.map((id) => repo.toPlan(id)))));
      const { checklist, packing } = splitTemplatePlan(plan);
      // Packing lives in the Packing list: the template's packing sections become packing items, if approved.
      let packed: { added: number; skipped: number; declined: number } | null = null;
      if (packing.length > 0) {
        const ok = await confirmAction({
          title: 'Add the packing items to Packing?',
          message: `The saved list has ${plural(packing.length, 'packing item')}. They go to this trip’s Packing list (clothes to Clothing, the rest to Miscellaneous), not into the checklist. Items already on the list are skipped.`,
          confirmLabel: 'Add to Packing',
        });
        packed = ok ? { ...(await useUnifiedPackingStore.getState().addTemplateItems(tripId, packing)), declined: 0 } : { added: 0, skipped: 0, declined: packing.length };
      }
      const outcome = checklist.sections.length > 0 ? await useChecklistStore.getState().applyPlan(tripOwner(tripId), checklist) : { added: 0, skipped: 0, sectionsAdded: 0 };
      successFeedback();
      // With only packing sections, the checklist line would read “Nothing new to add”: show the packing one alone.
      setResult(checklist.sections.length > 0 || !packed ? outcome : null);
      setPackingResult(packed);
      setSelected([]);
    } catch (err) {
      setError(toErrorMessage(err, 'Could not add tasks from the saved lists.'));
    } finally {
      setApplying(false);
    }
  }

  return (
    <Screen
      testID="apply-templates-screen"
      footer={
        templates.length > 0 ? (
          <View style={styles.footer}>
            <Button label={result || packingResult ? 'Back to trip' : 'Cancel'} variant="secondary" onPress={goBackOrHome} />
            <Button
              label={selected.length > 1 ? `Add from ${selected.length} saved lists` : 'Add tasks'}
              icon="playlist-plus"
              onPress={() => void apply()}
              disabled={selected.length === 0}
              loading={applying}
              style={styles.primary}
              testID="apply-templates-confirm"
            />
          </View>
        ) : undefined
      }
    >
      <ScreenHeader
        showBack
        backIcon="close"
        eyebrow={trip?.name}
        title="Add a saved list"
        subtitle="Copies tasks into this trip; packing items go to the Packing list. Nothing already on the trip is changed, removed or unticked."
      />

      {result ? (
        <Notice
          tone="success"
          title={result.added > 0 ? `Added ${plural(result.added, 'task')}` : 'Nothing new to add'}
          message={[
            result.sectionsAdded > 0 ? `${plural(result.sectionsAdded, 'new section')} created.` : '',
            result.skipped > 0
              ? `${plural(result.skipped, 'task')} already on this trip ${result.skipped === 1 ? 'was' : 'were'} skipped.`
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          testID="apply-result"
        />
      ) : null}
      {packingResult ? (
        <Notice
          tone={packingResult.declined ? 'info' : 'success'}
          icon="bag-suitcase-outline"
          title={
            packingResult.declined
              ? `${plural(packingResult.declined, 'packing item')} not added`
              : packingResult.added > 0
                ? `Added ${plural(packingResult.added, 'packing item')} to Packing`
                : 'Those packing items are already on the list'
          }
          message={packingResult.skipped > 0 ? `${plural(packingResult.skipped, 'item')} already on the Packing list ${packingResult.skipped === 1 ? 'was' : 'were'} skipped.` : undefined}
          action={tripId ? { label: 'Open Packing', icon: 'bag-suitcase-outline', onPress: () => router.push({ pathname: '/trips/[tripId]/packing', params: { tripId } }) } : undefined}
          testID="apply-packing-result"
        />
      ) : null}
      {error ? <Notice tone="danger" title="Not added" message={error} /> : null}

      {status === 'error' ? (
        <ErrorState message={loadError ?? 'Could not load saved lists.'} onRetry={() => void reload()} />
      ) : status !== 'ready' ? (
        <LoadingState label="Loading saved lists…" />
      ) : templates.length === 0 ? (
        <EmptyState
          icon="file-document-multiple-outline"
          title="No saved lists yet"
          message="Make a list to use again and again, or save this trip's lists from its Prepare page."
          action={{ label: 'Make a list', icon: 'plus', onPress: () => router.push('/templates/new') }}
        />
      ) : (
        <TemplatePicker
          templates={templates}
          selectedIds={selected}
          onToggle={(id) =>
            setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
          }
        />
      )}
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
