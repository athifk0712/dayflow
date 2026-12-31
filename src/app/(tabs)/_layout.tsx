import { Tabs, router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/ui/components';
import { useTheme } from '@/ui/theme';

const TABS: { name: string; label: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', label: 'Hari ini', icon: 'home-outline', iconActive: 'home' },
  { name: 'calendar', label: 'Kalender', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'insights', label: 'Insight', icon: 'bar-chart-outline', iconActive: 'bar-chart' },
  { name: 'settings', label: 'Profil', icon: 'person-circle-outline', iconActive: 'person-circle' },
];

function TabBar({ state, navigation }: { state: { index: number; routes: { name: string; key: string }[] }; navigation: any }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const items = TABS.map((tab) => {
    const idx = state.routes.findIndex((r) => r.name === tab.name);
    const focused = state.index === idx;
    const color = focused ? t.accentText : t.textSecondary;
    return (
      <Pressable
        key={tab.name}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const route = state.routes[idx];
          const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
        }}
        style={styles.item}
      >
        <Icon name={focused ? tab.iconActive : tab.icon} size={22} color={color} />
        <Text style={[styles.label, { color, fontWeight: focused ? '700' : '500' }]}>{tab.label}</Text>
      </Pressable>
    );
  });
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: t.surface, borderTopColor: t.border, paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      {items.slice(0, 2)}
      <View style={styles.item}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buat aktivitas"
          onPress={() => router.push('/activity/new')}
          style={({ pressed }) => [styles.fab, { backgroundColor: t.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name="add" size={30} color={t.onAccent} />
        </Pressable>
      </View>
      {items.slice(2)}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <TabBar {...(p as any)} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="insights" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 48 },
  label: { fontSize: 11 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    shadowColor: '#3F52D6',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
