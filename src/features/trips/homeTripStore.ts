import { router } from 'expo-router';
import { create } from 'zustand';

import { accountScoped } from '@/lib/accountScopedStores';

interface HomeTripState {
  /** Trip picked by the user for Home; null = Home chooses (see `pickHomeTrip`). Not stored: the app opens on the trip that matters now. */
  selectedId: string | null;
  /** A trip created a moment ago, to confirm it once on Home. */
  createdId: string | null;
  select: (id: string | null) => void;
  clearCreated: () => void;
}

export const useHomeTripStore = accountScoped(
  create<HomeTripState>()((set) => ({
    selectedId: null,
    createdId: null,
    select: (id) => set({ selectedId: id }),
    clearCreated: () => set({ createdId: null }),
  })),
);

/** Shows a trip on Home (closing whatever is open above it). */
export function openTripHome(tripId: string, options: { created?: boolean } = {}) {
  useHomeTripStore.setState({ selectedId: tripId, createdId: options.created ? tripId : null });
  router.dismissTo('/');
}
