import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, Collapsible, Notice } from '@/components/ui';
import { clearProblems, loadProblems, problemReport, useProblemStore, type Problem } from '@/lib/problemLog';
import { spacing } from '@/theme';

const SHOWN = 5;
const WHERE: Record<Problem['source'], string> = { screen: 'On a screen', background: 'In the background', crash: 'App closed' };
const time = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Unexpected failures recorded on this phone. They are only ever shared by copying them. */
export function ProblemReport({ version, dataVersion }: { version: string; dataVersion: number | null }) {
  const problems = useProblemStore((s) => s.problems);
  const [result, setResult] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  useEffect(() => {
    loadProblems();
  }, []);

  async function copy() {
    try {
      const platform = `${Platform.OS} ${String(Platform.Version ?? '')}${dataVersion === null ? '' : ` · data v${dataVersion}`}`.trim();
      await Clipboard.setStringAsync(problemReport(problems, { version, platform }));
      setResult({ tone: 'success', text: 'Copied. Paste it into a message to whoever supports the app.' });
    } catch {
      setResult({ tone: 'danger', text: 'Could not copy it.' });
    }
  }

  return (
    <Collapsible
      title="Problem report"
      icon="lifebuoy"
      summary={problems.length === 0 ? 'No problems recorded on this phone' : `${problems.length} recorded on this phone`}
      testID="about-problems"
    >
      <AppText variant="caption" tone="textSecondary">
        When something fails unexpectedly, a short technical note is kept here, on this phone only. It leaves out names, links and anything you wrote, and it is never sent anywhere.
      </AppText>
      {problems.slice(0, SHOWN).map((p) => (
        <View key={`${p.at}-${p.detail}`} style={styles.item} testID="about-problem-item">
          <AppText variant="captionStrong">
            {WHERE[p.source]} · {time(p.at)}
          </AppText>
          <AppText variant="caption" tone="textMuted" numberOfLines={3}>
            {p.detail}
          </AppText>
        </View>
      ))}
      {problems.length > 0 ? (
        <View style={styles.row}>
          <Button label="Copy report" icon="content-copy" size="sm" variant="secondary" onPress={() => void copy()} testID="about-problems-copy" />
          <Button
            label="Clear"
            size="sm"
            variant="ghost"
            onPress={() => {
              clearProblems();
              setResult(null);
            }}
            testID="about-problems-clear"
          />
        </View>
      ) : null}
      {result ? <Notice tone={result.tone} title={result.text} testID="about-problems-result" /> : null}
    </Collapsible>
  );
}

const styles = StyleSheet.create({
  item: { gap: spacing.xxs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
