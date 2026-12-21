import { useEffect, useState } from 'react';
import { Tabs, Slot } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPausedGames, subscribePaused } from '../../state/paused';
import { useColors } from '../../state/theme';
import { useDesktopLayout } from '../../design/layout';
import { Icon } from '../../ui/Icons';

export default function TabsLayout() {
  const wide = useDesktopLayout();
  if (wide) return <Slot />;
  return <MobileTabs />;
}

function MobileTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [ongoing, setOngoing] = useState(() => getPausedGames().length);

  useEffect(
    () =>
      subscribePaused(() => {
        setOngoing(getPausedGames().length);
      }),
    [],
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 6 + insets.bottom,
        },
        tabBarIconStyle: { height: 24 },
        tabBarLabelStyle: { fontSize: 10, lineHeight: 13, fontWeight: '600', marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Table',
          tabBarBadge: ongoing > 0 ? ongoing : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontSize: 10 },
          tabBarIcon: ({ color, size }) => <Icon name="table" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="minds"
        options={{
          title: 'Minds',
          tabBarIcon: ({ color, size }) => <Icon name="minds" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="tournaments"
        options={{
          title: 'Tourneys',
          tabBarIcon: ({ color, size }) => <Icon name="trophy" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Log',
          tabBarIcon: ({ color, size }) => <Icon name="log" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Icon name="settings" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}
