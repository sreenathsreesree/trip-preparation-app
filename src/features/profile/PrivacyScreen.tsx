import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText, Card, Icon } from '@/components/ui';
import { spacing } from '@/theme';
import type { IconName } from '@/theme/icons';

import { placesProxyUrl } from '../places/config';

interface Topic {
  icon: IconName;
  title: string;
  points: string[];
}

/** Every line here describes what the code does today. Update it together with docs/privacy-policy.md. */
export const privacyTopics = (googlePlaces: boolean): Topic[] => [
  {
    icon: 'cellphone-lock',
    title: 'On this phone',
    points: [
      'Your trips, lists, journal, expenses, photos and documents are stored on this phone and work without an account.',
      'My private papers, imported PDFs, checklist groups and section settings are only on this phone. Trip Prep does not upload them.',
      'Android’s own phone backup, if you use it, may include the app’s data in your Google account.',
    ],
  },
  {
    icon: 'cloud-lock-outline',
    title: 'If you sign in with Google',
    points: [
      'Trip Prep receives your name, email address and profile picture to identify your account.',
      'Your trips, checklists, packing, gear, plans, journal text and expenses are backed up to the Trip Prep cloud (hosted by Supabase). Each account can read only its own backup.',
      'Photos are never sent to the Trip Prep cloud. If you turn on Google Drive, they are copied to your own Drive, where Trip Prep can see only the files it created.',
    ],
  },
  {
    icon: 'account-group-outline',
    title: 'If you share a trip',
    points: [
      'Members see the trip’s name and dates, who is in it, group expenses, journal entries you switch to “Shared”, and what is added under Travel together.',
      'Your private papers, your packing, your personal expenses and your private journal entries are never shared.',
    ],
  },
  {
    icon: 'web',
    title: 'When the app looks something up',
    points: [
      `The place name you type, or the position of a place in your plan, is sent to free public services: Photon and Overpass (places), OSRM (road distances), Open-Meteo (weather), and Wikipedia and Wikimedia Commons (photos).${googlePlaces ? ' Place search also uses Google Places through Trip Prep’s own server.' : ''}`,
      'These requests do not include your name, account or trip. Like any website, the services can see your internet address.',
    ],
  },
  {
    icon: 'crosshairs-gps',
    title: 'Your location',
    points: ['Used only if you turn on arrival prompts, only while the app is open, and only on this phone. It is not saved or sent.'],
  },
  {
    icon: 'eye-off-outline',
    title: 'What Trip Prep does not do',
    points: ['No adverts, no tracking and no selling of data.', 'Problem reports stay on this phone. They leave it only if you copy one and send it yourself.'],
  },
  {
    icon: 'delete-outline',
    title: 'Deleting your data',
    points: [
      'Deleting a trip or an item removes it from this phone, and from your backup at the next backup.',
      'To delete your whole account and its backup, open Profile, then Account, then Delete account.',
      'As a guest, uninstalling Trip Prep removes everything it stored on this phone.',
    ],
  },
];

/** In plain words: what is stored where, what leaves the phone and how to delete it. */
export function PrivacyScreen() {
  return (
    <Screen testID="privacy-screen" bottomInset>
      <ScreenHeader showBack eyebrow="Profile" title="Privacy and your data" />
      {privacyTopics(placesProxyUrl(process.env.EXPO_PUBLIC_PLACES_PROXY_URL) !== null).map((topic) => (
        <Card key={topic.title} style={styles.card}>
          <View style={styles.title}>
            <Icon name={topic.icon} tone="accent" size={20} />
            <AppText variant="h3" style={styles.flex}>
              {topic.title}
            </AppText>
          </View>
          {topic.points.map((point) => (
            <AppText key={point} variant="body" tone="textSecondary">
              {point}
            </AppText>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
