import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCategory } from '@/domain/categories';
import { computeWeekInsights } from '@/domain/insights';
import { addDays, DAY_NAMES, DAY_SHORT, formatHours, formatShortDate, isSameDay, startOfWeek } from '@/domain/time';
import { useApp } from '@/state/AppContext';
import { useNow } from '@/state/hooks';
import { Card, Icon, StateView, T } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

export default function InsightsScreen() {
  const t = useTheme();
  const now = useNow();
  const { activities, activitiesState, settings } = useApp();
  const [week, setWeek] = useState(() => startOfWeek(Date.now(), settings.weekStart));
  const ins = useMemo(() => computeWeekInsights(activities, week, now), [activities, week, now]);
  const maxDay = Math.max(1, ...ins.perDay.map((d) => d.scheduledMs));
  const maxCat = Math.max(1, ...ins.perCategory.map((c) => c.scheduledMs));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Pressable accessibilityRole="button" accessibilityLabel="Minggu sebelumnya" onPress={() => setWeek(addDays(week, -7))} style={styles.nav}>
            <Icon name="chevron-back" />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T variant="caption" color="secondary">
              {formatShortDate(week)} – {formatShortDate(addDays(week, 6))}
            </T>
            <T variant="h2" style={{ fontSize: 20 }}>Waktu terjadwal</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Minggu berikutnya" onPress={() => setWeek(addDays(week, 7))} style={styles.nav}>
            <Icon name="chevron-forward" />
          </Pressable>
        </View>

        {activitiesState === 'loading' ? (
          <StateView kind="loading" title="Menghitung…" />
        ) : ins.count === 0 ? (
          <StateView kind="empty" title="Belum ada jadwal minggu ini" message="Insight muncul setelah kamu membuat aktivitas." actionLabel="Buat aktivitas" onAction={() => router.push('/activity/new')} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={styles.stat}>
                <T variant="caption" color="secondary">Terjadwal</T>
                <T style={styles.big}>{formatHours(ins.totalMs)} <T color="secondary">jam</T></T>
              </Card>
              <Card style={styles.stat}>
                <T variant="caption" color="secondary">Waktunya sudah lewat</T>
                <T style={styles.big}>{formatHours(ins.elapsedMs)} <T color="secondary">jam</T></T>
              </Card>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={styles.stat}>
                <T variant="caption" color="secondary">Hari tersibuk</T>
                <T style={{ fontSize: 18, fontWeight: '700' }}>{ins.busiestDay !== null ? DAY_NAMES[new Date(ins.busiestDay).getDay()] : '—'}</T>
              </Card>
              <Card style={styles.stat}>
                <T variant="caption" color="secondary">Waktu luang (06–22)</T>
                <T style={{ fontSize: 18, fontWeight: '700' }}>{formatHours(ins.freeMs)} jam</T>
              </Card>
            </View>

            <Card style={{ padding: space.lg, gap: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T variant="h2" style={{ fontSize: 15 }}>Per hari</T>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Legend color={t.accentSoft} label="Terjadwal" border={t.accent} />
                  <Legend color={t.accent} label="Sudah lewat" />
                </View>
              </View>
              <View style={styles.bars}>
                {ins.perDay.map((d) => {
                  const h = Math.max(4, (d.scheduledMs / maxDay) * 120);
                  const today = isSameDay(d.day, now);
                  return (
                    <View
                      key={d.day}
                      style={styles.barCol}
                      accessible
                      accessibilityLabel={`${DAY_NAMES[new Date(d.day).getDay()]}: ${formatHours(d.scheduledMs)} jam terjadwal, ${formatHours(d.elapsedMs)} jam sudah lewat`}
                    >
                      <T variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>{formatHours(d.scheduledMs)}</T>
                      <View style={[styles.bar, { height: h, backgroundColor: t.accentSoft, borderColor: t.accent }]}>
                        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: d.scheduledMs ? (d.elapsedMs / d.scheduledMs) * h : 0, backgroundColor: t.accent }} />
                      </View>
                      <T variant="caption" color={today ? 'primary' : 'secondary'} style={{ fontWeight: today ? '700' : '500' }}>
                        {DAY_SHORT[new Date(d.day).getDay()]}
                      </T>
                    </View>
                  );
                })}
              </View>
            </Card>

            <Card style={{ padding: space.lg, gap: 14 }}>
              <T variant="h2" style={{ fontSize: 15 }}>Per kategori</T>
              {ins.perCategory.map((c) => {
                const cat = getCategory(c.categoryId);
                return (
                  <View key={String(c.categoryId)} style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: cat.dot }} />
                        <T variant="label">{cat.label}</T>
                      </View>
                      <T variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>{formatHours(c.scheduledMs)} jam</T>
                    </View>
                    <View style={[styles.track, { backgroundColor: t.surfaceMuted }]}>
                      <View style={{ width: `${(c.scheduledMs / maxCat) * 100}%`, height: 8, borderRadius: 4, backgroundColor: cat.dot }} />
                    </View>
                  </View>
                );
              })}
            </Card>
            <T variant="caption" color="secondary" style={{ lineHeight: 18 }}>
              Dihitung otomatis dari jadwalmu. &quot;Sudah lewat&quot; berarti waktu jadwalnya berakhir — bukan penilaian apakah kamu melakukannya.
            </T>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label, border }: { color: string; label: string; border?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color, borderWidth: border ? 1 : 0, borderColor: border }} />
      <T variant="caption" color="secondary">{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, padding: 14, gap: 4 },
  big: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 170 },
  barCol: { flex: 1, alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: 30, borderRadius: 6, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
