import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, IconButton } from '@/components/ui';
import { getRepositories } from '@/db/repositories';
import { colors, radii, spacing } from '@/theme';

import type { TipId } from './tipsRepository';

/**
 * One line that explains a part of the app the first time it is opened. It is shown once: the
 * next visit starts without it, and "How it works" in Profile has the same explanations.
 */
export function RoomTip({ id, text }: { id: TipId; text: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      const { tips } = await getRepositories();
      if ((await tips.seen()).includes(id) || !live) return;
      setVisible(true);
      await tips.markSeen(id);
    })().catch(() => undefined); // A hint is never worth an error message.
    return () => {
      live = false;
    };
  }, [id]);
  if (!visible) return null;
  return (
    <View style={styles.box} testID={`tip-${id}`}>
      <Icon name="lightbulb-on-outline" size={20} tone="info" />
      <AppText variant="caption" tone="textSecondary" style={styles.flex}>
        {text}
      </AppText>
      <IconButton icon="close" size="sm" variant="plain" accessibilityLabel="Close this hint" onPress={() => setVisible(false)} testID={`tip-${id}-close`} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: radii.md, backgroundColor: colors.infoSoft },
  flex: { flex: 1 },
});
