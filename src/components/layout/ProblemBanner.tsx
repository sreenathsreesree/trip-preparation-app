import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Notice } from '@/components/ui';
import { dismissProblem, useProblemStore } from '@/lib/problemLog';
import { colors, radii, sizes, spacing } from '@/theme';

const VISIBLE_MS = 8000;

/** Tells the user when something failed without a message of its own, so an action never just does nothing. */
export function ProblemBanner() {
  const visible = useProblemStore((s) => s.visible);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(dismissProblem, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible]);
  if (!visible) return null;
  return (
    <View style={[styles.position, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <View style={styles.box}>
        <Notice
          tone="warning"
          title="Something didn’t work"
          message="Your last action may not have finished. Check it and try again. Details are in Profile → Problem report."
          onDismiss={dismissProblem}
          testID="problem-banner"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  box: {
    width: '100%',
    maxWidth: sizes.maxContentWidth,
    borderRadius: radii.md,
    backgroundColor: colors.backgroundElevated,
  },
});
