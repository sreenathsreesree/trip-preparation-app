import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText, Card, Icon } from '@/components/ui';
import { colors, radii, spacing, withAlpha } from '@/theme';
import type { IconName } from '@/theme/icons';

interface Part {
  icon: IconName;
  color: string;
  title: string;
  points: string[];
}

const START: Part = {
  icon: 'arrow-right-bold-circle-outline',
  color: colors.accent,
  title: 'Lost? Open the Trip tab',
  points: ['It always opens the trip that matters now.', 'The green card says what to do next. Do that, and it moves on by itself.'],
};

const ROOMS: Part[] = [
  {
    icon: 'map-marker-outline',
    color: colors.info,
    title: 'Plan',
    points: ['Places: what you want to see. Put small places inside a big one.', 'Route: the order you visit them. Navigate opens Google Maps.', 'Weather: the forecast, once your places have a map location.'],
  },
  {
    icon: 'format-list-checks',
    color: colors.accent,
    title: 'Prepare',
    points: ['Do these first: things you cannot leave without.', 'Packing: what goes in which bag. Suggest gives ideas for your trip.', 'Your lists: papers, vehicle check, things to buy, before leaving home.', 'My private papers: passport and ID numbers. They stay on this phone.'],
  },
  {
    icon: 'wallet-outline',
    color: colors.warning,
    title: 'Money',
    points: ['Add each expense: who paid, and who shares it.', 'Split & settle shows who owes whom.', 'Budget and fuel cost are here too.'],
  },
  {
    icon: 'image-multiple-outline',
    color: colors.violet,
    title: 'Memories',
    points: ['Photos by place and by day, and albums.', 'Journal: a few lines about each day.'],
  },
];

const REST: Part[] = [
  {
    icon: 'account-group-outline',
    color: colors.info,
    title: 'Travelling with friends',
    points: ['Tap the people button at the top of a trip to invite them and to share the plan, a list and bookings.', 'Your packing and private papers are never shared.'],
  },
  {
    icon: 'bag-personal-outline',
    color: colors.accent,
    title: 'My gear',
    points: ['Things you own, saved once and used for every trip.', 'My saved lists: your own lists to use again.'],
  },
  {
    icon: 'account-circle-outline',
    color: colors.violet,
    title: 'Profile',
    points: ['Sign in to keep a backup. The app also works without an account and without internet.'],
  },
  {
    icon: 'chevron-down',
    color: colors.warning,
    title: 'More than one trip',
    points: ['Tap the trip name at the top of the Trip tab to change trips, plan a new one, join a friend’s trip or see old trips.'],
  },
];

function PartCard({ part }: { part: Part }) {
  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: withAlpha(part.color, 0.16) }]}>
          <Icon name={part.icon} color={part.color} />
        </View>
        <View style={styles.flex}>
          <AppText variant="title">{part.title}</AppText>
          {part.points.map((point) => (
            <AppText key={point} variant="body" tone="textSecondary">
              {point}
            </AppText>
          ))}
        </View>
      </View>
    </Card>
  );
}

/** Profile → How it works: what every part of the app is for, in the order people meet it. */
export function HowItWorksScreen() {
  return (
    <Screen testID="how-it-works-screen" bottomInset>
      <ScreenHeader showBack title="How it works" />
      <PartCard part={START} />
      <AppText variant="label" tone="textMuted">
        Inside a trip
      </AppText>
      {ROOMS.map((part) => (
        <PartCard key={part.title} part={part} />
      ))}
      <AppText variant="label" tone="textMuted">
        Everything else
      </AppText>
      {REST.map((part) => (
        <PartCard key={part.title} part={part} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: spacing.xs },
});
