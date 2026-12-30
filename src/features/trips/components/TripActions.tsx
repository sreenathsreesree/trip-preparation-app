import { router } from 'expo-router';
import { useState } from 'react';

import { ActionSheet, type SheetAction } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { toErrorMessage } from '@/lib/errors';
import { successFeedback } from '@/lib/haptics';

import { useChecklistStore } from '../../preparation/checklistStore';
import { tripOwner } from '../../preparation/model';
import { openTripHome } from '../homeTripStore';
import { formatRoute, getTripLifecycle, type TripSummary } from '../model';
import { useTripsStore } from '../tripsStore';

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export interface TripActionsOptions {
  /** Called after the trip has been deleted (e.g. to leave its dashboard). */
  onDeleted?: () => void;
}

/**
 * Trip management actions in a bottom sheet: edit, duplicate, complete/reopen,
 * archive/restore and delete (with an explicit confirmation listing what is lost).
 * Returns the sheet element to render plus any error from the last action.
 */
export function useTripActions(trip: TripSummary | undefined, options: TripActionsOptions = {}) {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const store = useTripsStore.getState;

  async function run(action: () => Promise<void>, fallback: string) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(toErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  async function deleteTrip(target: TripSummary) {
    const impact = await store().deletionImpact(target.id);
    if (impact.sharedRole) {
      // Deleting only this device's copy would leave the shared trip (and its members) behind.
      setError(
        impact.sharedRole === 'owner'
          ? 'This trip is shared. Open Invite people and choose Stop sharing first, then delete it.'
          : 'This trip is shared with you. Open Invite people and choose Leave trip first, then delete it.',
      );
      return;
    }
    const personal = [
      impact.journalEntries ? plural(impact.journalEntries, 'journal entry', 'journal entries') : null,
      impact.photos ? plural(impact.photos, 'photo') : null,
      impact.expenses + impact.settlements ? plural(impact.expenses + impact.settlements, 'expense or payment', 'expenses and payments') : null,
    ].filter((v): v is string => v !== null);
    const confirmed = await confirmAction({
      title: `Delete "${target.name}"?`,
      message:
        `This permanently removes the trip from this device, including ${plural(impact.destinations, 'destination')}, ` +
        `${plural(impact.travellers, 'traveller')} and ${plural(impact.tasks, 'checklist task')}. ` +
        (personal.length > 0
          ? `It also deletes ${personal.join(', ')}${impact.photos ? ' (copies already in your Google Drive stay there)' : ''}. `
          : '') +
        'This cannot be undone. Put the trip away instead if you might need it again.',
      confirmLabel: 'Delete permanently',
      destructive: true,
    });
    if (!confirmed) return;
    await store().remove(target.id);
    useChecklistStore.getState().forget(tripOwner(target.id));
    options.onDeleted?.();
  }

  const actions: SheetAction[] = [];
  if (trip) {
    const lifecycle = getTripLifecycle(trip);
    actions.push(
      {
        key: 'share',
        label: 'Invite people',
        icon: 'account-multiple-plus-outline',
        description: 'Travel together; you choose what they see',
        onPress: () => router.push({ pathname: '/trips/[tripId]/share', params: { tripId: trip.id } }),
      },
      {
        key: 'edit',
        label: 'Change trip details',
        icon: 'pencil-outline',
        description: 'Name, dates, travellers, transport',
        onPress: () => router.push({ pathname: '/trips/[tripId]/edit', params: { tripId: trip.id } }),
      },
      {
        key: 'duplicate',
        label: 'Copy this trip',
        icon: 'content-copy',
        description: 'Same details and lists, with nothing ticked',
        onPress: () =>
          void run(async () => {
            const copy = await store().duplicate(trip.id);
            successFeedback();
            openTripHome(copy.id);
          }, 'Could not copy the trip.'),
      },
      lifecycle === 'completed' || trip.completedAt
        ? {
            key: 'reopen',
            label: 'Reopen trip',
            icon: 'restore',
            description: 'Move it back to your current trips',
            onPress: () => void run(() => store().setCompleted(trip.id, false), 'Could not reopen the trip.'),
          }
        : {
            key: 'complete',
            label: 'Finish trip',
            icon: 'flag-checkered',
            description: 'Moves it to finished trips; you can reopen it',
            onPress: () =>
              void run(async () => {
                await store().setCompleted(trip.id, true);
                successFeedback();
              }, 'Could not finish the trip.'),
          },
      trip.archivedAt
        ? {
            key: 'restore',
            label: 'Bring back',
            icon: 'archive-arrow-up-outline',
            onPress: () => void run(() => store().setArchived(trip.id, false), 'Could not bring the trip back.'),
          }
        : {
            key: 'archive',
            label: 'Put away',
            icon: 'archive-arrow-down-outline',
            description: 'Hides it from the Trip tab; bring it back any time',
            onPress: () => void run(() => store().setArchived(trip.id, true), 'Could not put the trip away.'),
          },
      {
        key: 'delete',
        label: 'Delete trip…',
        icon: 'trash-can-outline',
        description: 'Asks for confirmation first',
        destructive: true,
        onPress: () => void run(() => deleteTrip(trip), 'Could not delete the trip.'),
      },
    );
  }

  const sheet = trip ? (
    <ActionSheet
      visible={visible}
      title={trip.name}
      subtitle={formatRoute(trip.destinations)}
      actions={actions}
      onClose={() => setVisible(false)}
      testID="trip-actions-sheet"
    />
  ) : null;

  return {
    openActions: () => {
      setError(null);
      setVisible(true);
    },
    sheet,
    error,
    busy,
    clearError: () => setError(null),
  };
}
