import { StyleSheet, View } from 'react-native';

import { colors, withAlpha } from '@/theme';

const STEPS = 24;

/**
 * Fades a photo into the background so text on it stays readable. Built from thin plain views, so
 * it looks the same on every platform and needs no gradient library.
 */
export function PhotoScrim({ edge, height }: { edge: 'top' | 'bottom'; height: number }) {
  return (
    <View style={[styles.scrim, edge === 'top' ? styles.top : styles.bottom, { height }]} pointerEvents="none">
      {Array.from({ length: STEPS }, (_, i) => {
        const strength = edge === 'bottom' ? (i + 1) / STEPS : (STEPS - i) / STEPS;
        return <View key={i} style={[styles.slice, { backgroundColor: withAlpha(colors.background, (edge === 'bottom' ? Math.min(1, strength * 1.15) : strength * strength * 0.6)) }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
  slice: { flex: 1 },
});
