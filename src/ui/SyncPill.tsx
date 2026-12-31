import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useApp } from '../state/AppContext';
import { T } from './components';
import { radius, useTheme } from './theme';

/** Ringkasan jujur status sinkron kalender untuk header Beranda. */
export function useSyncSummary() {
  const { calendarPermission, activities } = useApp();
  const failed = activities.filter((a) => a.syncStatus === 'failed').length;
  const pending = activities.filter((a) => a.syncStatus === 'pending').length;
  const synced = activities.filter((a) => a.syncStatus === 'synced').length;
  if (calendarPermission === 'checking') return { tone: 'muted' as const, label: 'Memeriksa kalender…' };
  if (calendarPermission !== 'granted') return { tone: 'warning' as const, label: 'Kalender HP belum tersambung' };
  if (failed) return { tone: 'danger' as const, label: `${failed} gagal sinkron` };
  if (pending) return { tone: 'warning' as const, label: `${pending} menunggu sinkron` };
  if (!synced) return { tone: 'muted' as const, label: 'Kalender HP tersambung' };
  return { tone: 'success' as const, label: 'Tersinkron' };
}

export function SyncPill() {
  const t = useTheme();
  const s = useSyncSummary();
  const dot = { success: '#16A34A', warning: '#D97706', danger: t.danger, muted: t.textSecondary }[s.tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Status sinkron: ${s.label}. Buka pengaturan kalender`}
      onPress={() => router.navigate('/settings')}
      style={[styles.pill, { backgroundColor: t.surface, borderColor: t.border }]}
      hitSlop={6}
    >
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <T variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>
        {s.label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, maxWidth: 190 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
