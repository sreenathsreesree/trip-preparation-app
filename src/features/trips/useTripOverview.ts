import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { diffInDays } from '@/lib/dates';

import { useExpenseStore, useTripLedger } from '../expenses/expenseStore';
import { summarize } from '../expenses/ledger';
import { useJournalStore, useTripJournal } from '../journal/journalStore';
import { usePackingStore, useTripPacking } from '../packing/packingStore';
import { routeNodes } from '../planner/model';
import { usePlannerStore, useTripPlan } from '../planner/plannerStore';
import { useOwner, useOwnerChecklist } from '../preparation/hooks';
import { groupTasksBySection } from '../preparation/model';
import { preparationProgress } from '../preparation/readiness';
import { getTripLifecycle, getTripPhase, tripDays, type TripSummary } from './model';
import { nextStep, type OpenTask } from './nextStep';
import { countdownTitle, describePayments, memoriesStatus, moneyStatus, planStatus, prepareStatus } from './roomStatus';

/**
 * Everything Home shows about one trip — the countdown, the "Do this next" card and the status
 * of each room — read from the same stores the rooms use, so the figures always match.
 */
export function useTripOverview(trip: TripSummary, today: string) {
  const owner = useOwner('trip', trip.id);
  const checklist = useOwnerChecklist(owner);
  const packing = useTripPacking(trip.id);
  const planState = useTripPlan(trip.id);
  const ledger = useTripLedger(trip.id);
  const journal = useTripJournal(trip.id);

  const load = useCallback(() => {
    void usePlannerStore.getState().load(trip.id);
    void usePackingStore.getState().load(trip.id);
    void useExpenseStore.getState().load(trip.id);
    void useJournalStore.getState().load(trip.id);
  }, [trip.id]);
  useFocusEffect(load);

  const { plan, companion } = planState;
  const ws = ledger.workspace;
  const phase = getTripPhase(trip, today);
  const lifecycle = getTripLifecycle(trip);
  const daysToGo = Math.max(0, diffInDays(today, trip.startDate));
  const dayNumber = phase === 'ongoing' ? diffInDays(trip.startDate, today) + 1 : 0;

  const { stops, places } = useMemo(() => {
    const visited = new Set((companion?.profiles ?? []).filter((p) => p.visitStatus === 'visited').map((p) => p.nodeId));
    return {
      stops: (plan ? routeNodes(plan) : []).map((node) => ({ nodeId: node.id, name: node.name, visited: visited.has(node.id) })),
      places: plan?.nodes.length ?? trip.destinations.length,
    };
  }, [plan, companion, trip.destinations.length]);

  const open = useMemo<OpenTask[]>(() => {
    const grouped = groupTasksBySection(checklist.tasks);
    return checklist.sections.flatMap((section) =>
      (grouped.get(section.id) ?? [])
        .filter((task) => !task.isDone)
        .map((task) => ({ id: task.id, sectionId: section.id, title: task.title, sectionTitle: section.title, kind: section.kind, mustDo: task.priority === 'essential' })),
    );
  }, [checklist.tasks, checklist.sections]);

  const progress = preparationProgress(checklist.tasks, packing.entries);
  const money = useMemo(() => {
    if (!ws) return { payments: [] as string[], status: 'Costs, and who owes whom' };
    const summary = summarize(ws);
    const budget = ws.budgets.find((b) => b.currency === ws.currency && b.totalMinor);
    return {
      payments: describePayments(summary, new Map(ws.participants.map((p) => [p.id, p.name]))),
      status: moneyStatus({ totals: summary.totals, budget: budget?.totalMinor ? { minor: budget.totalMinor, currency: budget.currency } : null }),
    };
  }, [ws]);
  const photos = journal.entries.reduce((n, e) => n + e.photos.length, 0) + journal.memories.reduce((n, m) => n + m.photos.length, 0);

  // The card waits for the plan and the lists, so it never flashes a wrong first step.
  const settled = (status: string) => status === 'ready' || status === 'error';
  const ready =
    planState.status === 'ready' &&
    checklist.status === 'ready' &&
    packing.status === 'ready' &&
    (phase !== 'ended' || (settled(ledger.status) && settled(journal.status)));
  const failed = [planState, checklist, packing].find((s) => s.status === 'error')?.error ?? null;

  return {
    phase,
    lifecycle,
    ready,
    error: failed,
    reload: load,
    title: countdownTitle({ phase, completed: lifecycle === 'completed', daysToGo, dayNumber, days: tripDays(trip) }),
    progress,
    step: ready
      ? nextStep({
          phase,
          lifecycle,
          daysToGo,
          dayNumber,
          places,
          stops,
          open,
          packing: { packed: progress.packing.done, total: progress.packing.total },
          payments: money.payments,
          memories: photos + journal.entries.length,
        })
      : null,
    status: {
      plan: planStatus({ places, stops: stops.length, visited: stops.filter((s) => s.visited).length }),
      prepare: checklist.status === 'ready' ? prepareStatus(progress) : 'Loading…',
      money: money.status,
      memories: memoriesStatus({ photos, entries: journal.entries.length, phase }),
    },
  };
}
