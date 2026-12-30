import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { colors, radii, spacing } from '@/theme';

import type { NextStep, NextStepTarget } from '../../nextStep';

/** The one green card on Home: what to do now, with one main button. */
export function NextStepCard({ step, busy, onAction }: { step: NextStep; busy: boolean; onAction: (target: NextStepTarget) => void }) {
  const [main, ...others] = step.actions;
  // One other action fits next to the main one; two go below it.
  const side = others.length === 1;
  return (
    <View style={styles.card} testID="next-step" accessibilityLiveRegion="polite">
      <View style={styles.text} testID={`next-step-${step.kind}`}>
        <AppText variant="label" tone="textOnAccent">
          Do this next
        </AppText>
        <AppText variant={step.title.length > 36 ? 'h3' : 'h2'} tone="textOnAccent" numberOfLines={3} testID="next-step-title">
          {step.title}
        </AppText>
        <AppText variant="body" tone="textOnAccent" testID="next-step-detail">
          {step.detail}
        </AppText>
      </View>
      {main ? (
        <View style={side ? styles.row : styles.stack}>
          <Button label={main.label} icon={main.icon} variant="onAccent" size={side ? 'sm' : 'md'} disabled={busy} onPress={() => onAction(main.target)} style={side ? styles.main : undefined} testID={`next-step-${main.target}`} />
          {others.length > 0 ? (
            <View style={side ? styles.side : styles.row}>
              {others.map((action) => (
                <Button key={action.target} label={action.label} icon={action.icon} variant="onAccentQuiet" size="sm" disabled={busy} onPress={() => onAction(action.target)} style={styles.flex} testID={`next-step-${action.target}`} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: radii.xl, backgroundColor: colors.accent },
  text: { gap: spacing.xs },
  stack: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  main: { flex: 1.2, paddingHorizontal: spacing.sm },
  side: { flex: 1 },
  flex: { flex: 1, paddingHorizontal: spacing.sm },
});
