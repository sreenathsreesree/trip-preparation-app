import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { todayISO, type ISODate } from '@/lib/dates';

import { isCurrentTrip } from './model';
import { selectTripById, useTripsStore } from './tripsStore';

/** Today's calendar date. Checked again whenever the app comes back to the front, so a screen left open overnight counts the days right. */
export function useToday(): ISODate {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(todayISO());
    });
    return () => subscription.remove();
  }, []);
  return today;
}

/** Ensures trips are loaded once the database is ready; safe to call from any screen. */
export function useEnsureTripsLoaded() {
  const status = useTripsStore((state) => state.status);
  const load = useTripsStore((state) => state.load);
  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);
}

export function useTrip(tripId: string | undefined) {
  useEnsureTripsLoaded();
  const trip = useTripsStore(selectTripById(tripId));
  const status = useTripsStore((state) => state.status);
  const error = useTripsStore((state) => state.error);
  const load = useTripsStore((state) => state.load);
  return { trip, status, error, reload: load };
}

/** Active trips that are upcoming or in progress, nearest first. */
export function useCurrentTrips(today: ISODate) {
  const trips = useTripsStore((state) => state.trips);
  return useMemo(() => trips.filter((trip) => isCurrentTrip(trip, today)), [trips, today]);
}
