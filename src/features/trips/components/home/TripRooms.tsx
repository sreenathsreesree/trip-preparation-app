import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { colors, radii, spacing, withAlpha } from '@/theme';
import type { IconName } from '@/theme/icons';

export type RoomKey = 'plan' | 'prepare' | 'money' | 'memories';

export const ROOMS: readonly { key: RoomKey; title: string; about: string; icon: IconName; color: string; href: (tripId: string) => Href }[] = [
  { key: 'plan', title: 'Plan', about: 'Places, the order to visit them, maps and weather', icon: 'map-marker-outline', color: colors.info, href: (tripId) => ({ pathname: '/trips/[tripId]/plan', params: { tripId } }) },
  { key: 'prepare', title: 'Prepare', about: 'Packing, papers, vehicle checks and things to buy', icon: 'format-list-checks', color: colors.accent, href: (tripId) => ({ pathname: '/trips/[tripId]/prepare', params: { tripId } }) },
  { key: 'money', title: 'Money', about: 'What you spend, who owes whom, budget and fuel', icon: 'wallet-outline', color: colors.warning, href: (tripId) => ({ pathname: '/calculator/[tripId]', params: { tripId } }) },
  { key: 'memories', title: 'Memories', about: 'Photos by place and day, and your journal', icon: 'image-multiple-outline', color: colors.violet, href: (tripId) => ({ pathname: '/trips/[tripId]/gallery', params: { tripId } }) },
];

/** A trip's four rooms, each with one line saying where it stands. */
export function TripRooms({ tripId, status }: { tripId: string; status: Record<RoomKey, string> }) {
  return (
    <View style={styles.list} testID="trip-rooms">
      {ROOMS.map((room, index) => (
        <Pressable
          key={room.key}
          accessibilityRole="button"
          accessibilityLabel={`${room.title}. ${status[room.key]}`}
          accessibilityHint={room.about}
          onPress={() => router.push(room.href(tripId))}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
          testID={`room-${room.key}`}
        >
          <View style={[styles.icon, { backgroundColor: withAlpha(room.color, 0.16) }]}>
            <Icon name={room.icon} color={room.color} />
          </View>
          <View style={styles.flex}>
            <AppText variant="title">{room.title}</AppText>
            <AppText variant="caption" tone="textSecondary" numberOfLines={1} testID={`room-${room.key}-status`}>
              {status[room.key]}
            </AppText>
          </View>
          <Icon name="chevron-right" tone="textMuted" />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: radii.xl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.surfacePressed },
  icon: { width: 40, height: 40, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
});
