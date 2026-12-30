import { router } from 'expo-router';

import { SegmentedControl } from '@/components/ui';

type Part = 'photos' | 'journal';

/** Memories has two halves on their own screens: photos and the written journal. */
export function MemoriesSwitch({ tripId, value }: { tripId: string; value: Part }) {
  return (
    <SegmentedControl<Part>
      accessibilityLabel="Photos or journal"
      value={value}
      onChange={(next) => {
        if (next === value) return;
        router.replace({ pathname: next === 'photos' ? '/trips/[tripId]/gallery' : '/trips/[tripId]/journal', params: { tripId } });
      }}
      options={[
        { value: 'photos', label: 'Photos' },
        { value: 'journal', label: 'Journal' },
      ]}
    />
  );
}
