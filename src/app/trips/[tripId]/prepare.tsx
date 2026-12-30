import { useLocalSearchParams } from 'expo-router';

import { PrepareScreen } from '@/features/preparation/components/PrepareScreen';

export default function PrepareRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <PrepareScreen tripId={tripId} />;
}
