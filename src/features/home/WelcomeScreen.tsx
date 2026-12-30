import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoScrim } from '@/components/layout/PhotoScrim';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Icon } from '@/components/ui';
import { colors, radii, spacing } from '@/theme';
import type { IconName } from '@/theme/icons';

const scenery = require('../../../assets/images/welcome.svg');

const STEPS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: 'map-marker-outline', title: '1. Plan', text: 'Choose places and the order to visit' },
  { icon: 'format-list-checks', title: '2. Prepare', text: 'Packing and papers lists, made for you' },
  { icon: 'wallet-outline', title: '3. Go', text: 'Navigate, split costs and keep the photos' },
];

/** The first screen of the app, until there is a trip: what the app does in three lines, and one button. */
export function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <Screen
      testID="home-empty"
      contentStyle={styles.content}
      hero={
        <View style={{ height: HEIGHT + insets.top }}>
          <Image source={scenery} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} transition={0} />
          <PhotoScrim edge="bottom" height={HEIGHT * 0.6} />
        </View>
      }
    >
      <View style={styles.body}>
        <AppText variant="h1" accessibilityRole="header">
          Get ready for any trip, without forgetting anything
        </AppText>
        <View style={styles.steps}>
          {STEPS.map((step) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.icon}>
                <Icon name={step.icon} tone="accent" />
              </View>
              <View style={styles.flex}>
                <AppText variant="title">{step.title}</AppText>
                <AppText variant="caption" tone="textSecondary">
                  {step.text}
                </AppText>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <Button label="Plan my first trip" onPress={() => router.push('/trips/new')} fullWidth testID="home-plan-trip" />
          <Button label="A friend invited me" variant="ghost" onPress={() => router.push('/join')} fullWidth testID="home-join" />
          <AppText variant="caption" tone="textMuted" align="center">
            No account needed. Works offline.
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const HEIGHT = 176;

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  body: { gap: spacing.xl },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  flex: { flex: 1, minWidth: 0 },
  actions: { gap: spacing.xs },
});
