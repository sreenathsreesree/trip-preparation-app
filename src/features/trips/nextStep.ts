import type { IconName } from '@/theme/icons';

import { countOf } from '@/lib/text';

import type { SectionKind } from '../preparation/model';
import type { TripLifecycle, TripPhase } from './model';

/** Where a button of the "Do this next" card leads. */
export type NextStepTarget =
  | 'add-place'
  | 'open-section'
  | 'finish-task'
  | 'prepare'
  | 'packing'
  | 'navigate'
  | 'visited'
  | 'add-expense'
  | 'settle'
  | 'photos'
  | 'complete'
  | 'new-trip'
  | 'restore';

export interface NextStepAction {
  target: NextStepTarget;
  label: string;
  icon: IconName;
}

export interface NextStep {
  /** Stable name of the situation (used by tests and test IDs). */
  kind:
    | 'archived'
    | 'finished'
    | 'choose-place'
    | 'essential-task'
    | 'start-packing-list'
    | 'pack'
    | 'other-tasks'
    | 'on-track'
    | 'ready'
    | 'leaving'
    | 'go-to-stop'
    | 'on-the-road'
    | 'settle'
    | 'add-photos'
    | 'finish-trip';
  title: string;
  detail: string;
  /** The main button first, then at most two smaller ones. */
  actions: NextStepAction[];
  /** The task the card names (`open-section`, `finish-task`). */
  task?: OpenTask;
  /** The route stop the card names (`navigate`, `visited`). */
  stopId?: string;
}

export interface OpenTask {
  id: string;
  sectionId: string;
  title: string;
  sectionTitle: string;
  kind: SectionKind;
  /** Essential: do not leave without it. */
  mustDo: boolean;
}

export interface NextStepInput {
  phase: TripPhase;
  lifecycle: TripLifecycle;
  /** Whole days until departure (0 on the day itself, never negative). */
  daysToGo: number;
  /** Day of the trip while it is happening (1 on the day of departure). */
  dayNumber: number;
  /** Places in the plan (main destinations and places inside them). */
  places: number;
  /** Route stops in order. */
  stops: readonly { nodeId: string; name: string; visited: boolean }[];
  /** Open tasks of the lists, in list order. */
  open: readonly OpenTask[];
  packing: { packed: number; total: number };
  /** Payments that would settle the group, as readable sentences ("Ravi pays you ₹1,300"). */
  payments: readonly string[];
  /** Photos and journal entries of the trip. */
  memories: number;
}

/** From this many days before departure, packing the bag is worth doing now. */
export const PACK_FROM_DAYS = 3;

/** Tasks of these lists only make sense close to departure: nobody locks the house a month ahead. */
const DUE_FROM_DAYS: Partial<Record<SectionKind, number>> = { home: 1, vehicle: 7 };

const isDue = (task: OpenTask, daysToGo: number) => daysToGo <= (DUE_FROM_DAYS[task.kind] ?? Infinity);

const daysText = (days: number) => (days === 0 ? 'You leave today' : days === 1 ? 'You leave tomorrow' : `${days} days to go`);

const ADD_EXPENSE: NextStepAction = { target: 'add-expense', label: 'Add expense', icon: 'cash-plus' };

function beforeTrip(input: NextStepInput): NextStep {
  if (input.places === 0) {
    return {
      kind: 'choose-place',
      title: 'Add where you are going',
      detail: 'Start with one place. You can add more any time.',
      actions: [{ target: 'add-place', label: 'Add a place', icon: 'map-marker-plus-outline' }],
    };
  }
  const packingLeft = input.packing.total - input.packing.packed;
  const due = input.open.filter((task) => isDue(task, input.daysToGo));
  const later = input.open.length - due.length;
  const mustDo = due.filter((task) => task.mustDo);
  const [first] = mustDo;
  if (first) {
    const more = mustDo.length - 1;
    return {
      kind: 'essential-task',
      title: first.title,
      detail: more > 0 ? `${first.sectionTitle} · ${more} more to do now` : `${first.sectionTitle} · the last one for now`,
      actions: [
        { target: 'open-section', label: 'Open the list', icon: 'arrow-right' },
        { target: 'finish-task', label: 'Mark done', icon: 'check' },
      ],
      task: first,
    };
  }
  if (input.packing.total === 0) {
    return {
      kind: 'start-packing-list',
      title: 'Make your packing list',
      detail: 'Get ideas for this trip, or add things you own.',
      actions: [{ target: 'packing', label: 'Start packing list', icon: 'bag-suitcase-outline' }],
    };
  }
  if (packingLeft > 0 && input.daysToGo <= PACK_FROM_DAYS) {
    return {
      kind: 'pack',
      title: 'Pack your bag',
      detail: `${countOf(packingLeft, 'thing')} left to pack. ${daysText(input.daysToGo)}.`,
      actions: [{ target: 'packing', label: 'Open packing', icon: 'bag-suitcase-outline' }],
    };
  }
  if (due.length > 0) {
    return {
      kind: 'other-tasks',
      title: 'Finish the small things',
      detail: `The must-do tasks are done. ${countOf(due.length, 'smaller task')} left.`,
      actions: [{ target: 'prepare', label: 'See what is left', icon: 'arrow-right' }],
    };
  }
  if (packingLeft > 0 || later > 0) {
    const waiting = [packingLeft > 0 ? 'packing' : null, later > 0 ? countOf(later, 'last-minute task') : null].filter(Boolean).join(' and ');
    return {
      kind: 'on-track',
      title: 'You are on track',
      detail: `${daysText(input.daysToGo)}. Only ${waiting} left for the last days.`,
      actions: [{ target: 'prepare', label: 'See the lists', icon: 'arrow-right' }],
    };
  }
  return {
    kind: 'ready',
    title: 'You are ready',
    detail: `Everything on your lists is done. ${daysText(input.daysToGo)}.`,
    actions: [{ target: 'prepare', label: 'Check the lists again', icon: 'clipboard-check-outline' }],
  };
}

function duringTrip(input: NextStepInput): NextStep {
  const at = input.stops.findIndex((stop) => !stop.visited);
  const stop = at >= 0 ? input.stops[at] : undefined;
  const mustDo = input.open.filter((task) => task.mustDo).length;
  // The morning of departure: what was not ticked yet comes before the first stop.
  if (input.dayNumber === 1 && mustDo > 0 && !input.stops.some((s) => s.visited)) {
    return {
      kind: 'leaving',
      title: 'Before you leave today',
      detail: `${countOf(mustDo, 'must-do task')} still open.`,
      actions: [
        { target: 'prepare', label: 'Check the lists', icon: 'clipboard-check-outline' },
        ...(stop ? ([{ target: 'navigate', label: 'Navigate', icon: 'navigation-variant' }] as const) : []),
      ],
      stopId: stop?.nodeId,
    };
  }
  if (stop) {
    return {
      kind: 'go-to-stop',
      title: `Go to ${stop.name}`,
      detail: `Stop ${at + 1} of ${input.stops.length} on your route`,
      actions: [
        { target: 'navigate', label: 'Navigate', icon: 'navigation-variant' },
        { target: 'visited', label: 'I am here', icon: 'check' },
        ADD_EXPENSE,
      ],
      stopId: stop.nodeId,
    };
  }
  return {
    kind: 'on-the-road',
    title: 'Note what you spend today',
    detail: input.stops.length > 0 ? 'You have been to every stop on your route.' : 'It takes a few seconds, and settling up is easy later.',
    actions: [ADD_EXPENSE, { target: 'photos', label: 'Add photos', icon: 'image-plus' }],
  };
}

function afterTrip(input: NextStepInput): NextStep {
  if (input.payments.length > 0) {
    const shown = input.payments.slice(0, 2).join(' · ');
    const more = input.payments.length - 2;
    return {
      kind: 'settle',
      title: 'Settle up with friends',
      detail: more > 0 ? `${shown} · ${more} more` : shown,
      actions: [{ target: 'settle', label: 'Settle up', icon: 'handshake-outline' }],
    };
  }
  if (input.memories === 0) {
    return {
      kind: 'add-photos',
      title: 'Save your best photos',
      detail: 'Keep them with the trip, sorted by place and day.',
      actions: [
        { target: 'photos', label: 'Add photos', icon: 'image-plus' },
        { target: 'complete', label: 'Finish trip', icon: 'flag-checkered' },
      ],
    };
  }
  return {
    kind: 'finish-trip',
    title: 'Mark this trip as finished',
    detail: 'It moves to your finished trips. Nothing is deleted.',
    actions: [{ target: 'complete', label: 'Finish trip', icon: 'flag-checkered' }],
  };
}

/**
 * The one thing worth doing now, for the green card on Home. It uses only what is saved on the
 * phone: the plan, the lists, the expenses and the photos.
 */
export function nextStep(input: NextStepInput): NextStep {
  if (input.lifecycle === 'archived') {
    return {
      kind: 'archived',
      title: 'This trip is put away',
      detail: 'It is hidden from your trips. Everything in it is kept.',
      actions: [{ target: 'restore', label: 'Bring it back', icon: 'archive-arrow-up-outline' }],
    };
  }
  if (input.lifecycle === 'completed') {
    return {
      kind: 'finished',
      title: 'Where to next?',
      detail: 'This trip is finished. Its photos and costs stay here.',
      actions: [{ target: 'new-trip', label: 'Plan a new trip', icon: 'plus' }],
    };
  }
  if (input.phase === 'upcoming') return beforeTrip(input);
  return input.phase === 'ongoing' ? duringTrip(input) : afterTrip(input);
}
