import { Tabs } from 'expo-router';
import { useColors } from '../../state/theme';
import { Icon } from '../../ui/Icons';

export default function TabsLayout() {
  const colors = useColors();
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
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Table',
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
