import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoScrim } from '@/components/layout/PhotoScrim';
import { TopoBackdrop } from '@/components/layout/TopoBackdrop';
import { AppText } from '@/components/ui';
import { formatDateRange } from '@/lib/dates';
import { countOf } from '@/lib/text';
import { colors, sizes, spacing, withAlpha } from '@/theme';

import { TripCover } from '../../../covers/TripCover';
import { formatRoute, TRANSPORT_MODE_META, tripDays, type TripSummary } from '../../model';

/**
 * Top of a trip: a photo of its first place (or a quiet backdrop when there is none, never an
 * error), the countdown, and the dates, transport, people and route in two short lines.
 */
export function TripHero({ trip, title, topBar }: { trip: TripSummary; title: string; topBar: ReactNode }) {
  const insets = useSafeAreaInsets();
  const days = tripDays(trip);
  return (
    <View style={[styles.frame, { height: HEIGHT + insets.top }]} testID="trip-hero">
      <View style={[StyleSheet.absoluteFill, styles.fallback]} testID="trip-hero-fallback">
        <View style={styles.glowA} />
        <View style={styles.glowB} />
        <TopoBackdrop opacity={0.35} />
      </View>
      {trip.destinations.length > 0 ? (
        <TripCover
          trip={trip}
          style={StyleSheet.absoluteFill}
          hideWhenMissing
          overlay={
            <>
              <PhotoScrim edge="top" height={insets.top + 72} />
              <PhotoScrim edge="bottom" height={HEIGHT - 64} />
            </>
          }
        />
      ) : null}

      <View style={[styles.column, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={styles.topBar}>{topBar}</View>
        <View style={styles.text} pointerEvents="none">
          <AppText variant="display" accessibilityRole="header" testID="trip-hero-countdown">
            {title}
          </AppText>
          <AppText variant="body" style={styles.meta} numberOfLines={1} testID="trip-hero-dates">
            {[formatDateRange(trip.startDate, trip.endDate), countOf(days, 'day'), TRANSPORT_MODE_META[trip.transportMode].label, trip.travellers.length === 1 ? 'Just you' : `${trip.travellers.length} people`].join(' · ')}
          </AppText>
          <AppText variant="caption" style={styles.meta} numberOfLines={1} testID="trip-hero-route">
            {formatRoute(trip.destinations)}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const HEIGHT = 236;
/** Room at the bottom for the photo's credit line. */
const CREDIT = 36;

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.background },
  fallback: { backgroundColor: colors.backgroundElevated },
  glowA: { position: 'absolute', width: 300, height: 300, borderRadius: 150, top: -120, right: -60, backgroundColor: withAlpha(colors.accent, 0.14) },
  glowB: { position: 'absolute', width: 260, height: 260, borderRadius: 130, bottom: -120, left: -60, backgroundColor: withAlpha(colors.info, 0.14) },
  column: { flex: 1, width: '100%', maxWidth: sizes.maxContentWidth + spacing.xl * 2, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: CREDIT + spacing.sm, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { gap: spacing.xxs },
  meta: { color: colors.textPrimary },
});
