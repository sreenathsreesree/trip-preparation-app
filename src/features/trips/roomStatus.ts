import { countOf } from '@/lib/text';

import type { LedgerSummary } from '../expenses/ledger';
import { formatMoney } from '../expenses/money';
import type { PreparationProgress } from '../preparation/readiness';
import type { TripPhase } from './model';

/** Money for a one-line status: whole amounts without the empty decimals ("₹1,300"). */
const short = (minor: number, currency: string) => formatMoney(minor, currency).replace(/[.,]00(?=\D*$)/, '');

/** The one-line status under each room of a trip (Plan, Prepare, Money, Memories). Pure, so the wording is tested. */

export function planStatus(input: { places: number; stops: number; visited: number }): string {
  if (input.places === 0) return 'No places yet';
  if (input.visited > 0) return `${input.visited} of ${countOf(input.stops, 'stop')} visited`;
  return `${countOf(input.places, 'place')}, ${input.stops > 0 ? 'route is set' : 'no route yet'}`;
}

export function prepareStatus(progress: Pick<PreparationProgress, 'done' | 'total' | 'essentialsOpen'>): string {
  if (progress.total === 0) return 'Nothing on your lists yet';
  if (progress.done >= progress.total) return `All ${progress.total} done`;
  const mustDo = progress.essentialsOpen > 0 ? ` · ${progress.essentialsOpen} must-do left` : '';
  return `${progress.done} of ${progress.total} done${mustDo}`;
}

export function moneyStatus(input: {
  totals: LedgerSummary['totals'];
  /** Planned budget in the trip's own currency, when one is set. */
  budget: { minor: number; currency: string } | null;
}): string {
  const spent = input.totals
    .map((t) => ({ minor: t.groupMinor + t.personalMinor, currency: t.currency }))
    .filter((t) => t.minor > 0)
    .map((t) => short(t.minor, t.currency));
  if (spent.length > 0) return `${spent.slice(0, 2).join(' + ')} spent`;
  if (input.budget && input.budget.minor > 0) return `Budget ${short(input.budget.minor, input.budget.currency)}`;
  return 'Costs, and who owes whom';
}

export function memoriesStatus(input: { photos: number; entries: number; phase: TripPhase }): string {
  const parts = [input.photos > 0 ? countOf(input.photos, 'photo') : null, input.entries > 0 ? countOf(input.entries, 'journal entry', 'journal entries') : null].filter(Boolean);
  if (parts.length > 0) return parts.join(' and ');
  return input.phase === 'upcoming' ? 'Add photos during the trip' : 'No photos yet';
}

/** Payments that would settle the group, as sentences seen by the user ("Ravi pays you ₹1,300"); the user's own come first. */
export function describePayments(summary: Pick<LedgerSummary, 'debts' | 'meId'>, names: ReadonlyMap<string, string>): string[] {
  const { debts, meId } = summary;
  const mine = (d: LedgerSummary['debts'][number]) => d.fromId === meId || d.toId === meId;
  const name = (id: string) => names.get(id) ?? 'Someone';
  return [...debts.filter(mine), ...debts.filter((d) => !mine(d))].map((d) => {
    const amount = short(d.amountMinor, d.currency);
    if (d.fromId === meId) return `You pay ${name(d.toId)} ${amount}`;
    return `${name(d.fromId)} pays ${d.toId === meId ? 'you' : name(d.toId)} ${amount}`;
  });
}

/** Big line on the trip photo: "11 days to go", "Tomorrow", "Day 2 of 5", "Trip finished". */
export function countdownTitle(input: { phase: TripPhase; completed: boolean; daysToGo: number; dayNumber: number; days: number }): string {
  if (input.completed || input.phase === 'ended') return 'Trip finished';
  if (input.phase === 'ongoing') return `Day ${input.dayNumber} of ${input.days}`;
  if (input.daysToGo === 1) return 'Tomorrow';
  return `${input.daysToGo} days to go`;
}
