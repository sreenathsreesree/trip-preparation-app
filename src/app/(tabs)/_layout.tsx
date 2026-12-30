import { Tabs } from 'expo-router/js-tabs';

import {
  ExpeditionTabBar,
  type TabIconSet,
} from '@/components/navigation/ExpeditionTabBar';
import { colors } from '@/theme';

const TAB_ICONS: Record<string, TabIconSet> = {
  index: { icon: 'home-variant-outline', activeIcon: 'home-variant' },
  inventory: { icon: 'bag-personal-outline', activeIcon: 'bag-personal' },
  profile: { icon: 'account-circle-outline', activeIcon: 'account-circle' },
};

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <ExpeditionTabBar {...props} icons={TAB_ICONS} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Trip' }} />
      <Tabs.Screen name="inventory" options={{ title: 'My gear' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
