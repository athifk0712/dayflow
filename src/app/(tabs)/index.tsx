import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getTimeStatus } from '@/domain/status';
import { addDays, formatLongDate, formatRange, formatTime, greetingFor, MINUTE, startOfDay } from '@/domain/time';
import { useApp } from '@/state/AppContext';
import { useExternalEvents, useNow, useOccurrences } from '@/state/hooks';
import { ExternalRow, OccurrenceRow } from '@/ui/ActivityRow';
import { Banner, Icon, PressableCard, StateView, T } from '@/ui/components';
import { SyncPill } from '@/ui/SyncPill';
import { radius, space, useTheme } from '@/ui/theme';

export default function TodayScreen() {
  const t = useTheme();
  const now = useNow();
  const { activitiesState, activitiesError, reloadActivities, settings, calendarPermission } = useApp();
  const fmt = settings.timeFormat;
  const dayStart = startOfDay(now);
  const dayEnd = addDays(dayStart, 1);
  const occurrences = useOccurrences(dayStart, dayEnd);
  const external = useExternalEvents(dayStart, dayEnd);

  const current = occurrences.find((o) => getTimeStatus(o.start, o.end, now) === 'in_progress');
  const next = occurrences.find((o) => o.start > now);

  const rows = useMemo(() => {
    const own = occurrences.map((o) => ({ kind: 'own' as const, start: o.start, key: o.key, o }));
    const ext = external.events.map((e) => ({ kind: 'ext' as const, start: e.allDay ? dayStart : e.start, key: `ext-${e.id}-${e.start}`, e }));
    return [...own, ...ext].sort((a, b) => a.start - b.start);
  }, [occurrences, external.events, dayStart]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="caption" color="secondary" style={{ fontWeight: '500', fontSize: 13 }}>
              {formatLongDate(now)} · {formatTime(now, fmt)}
            </T>
            <T variant="h1">{greetingFor(now)}</T>
          </View>
          <SyncPill />
        </View>

        {activitiesState === 'loading' ? (
          <StateView kind="loading" title="Memuat jadwal…" />
        ) : activitiesState === 'error' ? (
          <StateView kind="error" title="Jadwal tidak bisa dimuat" message={activitiesError ?? undefined} actionLabel="Coba lagi" onAction={reloadActivities} />
        ) : (
          <>
            {(current || next) && (
              <View style={[styles.hero, { backgroundColor: t.hero }]}>
                {current ? (
                  <PressableCard
                    accessibilityLabel={`Sedang berlangsung: ${current.activity.title}`}
                    onPress={() => router.push({ pathname: '/activity/[id]', params: { id: current.activity.id, at: String(current.start) } })}
                    style={{ gap: 6 }}
                  >
                    <View style={styles.liveRow}>
                      <View style={[styles.liveDot, { backgroundColor: '#8FA0FF' }]} />
                      <T variant="caption" color={t.onHeroMuted} style={{ fontWeight: '700', letterSpacing: 0.5 }}>
                        SEDANG BERLANGSUNG
                      </T>
                    </View>
                    <T variant="h2" color={t.onHero} style={{ fontSize: 22 }}>
                      {current.activity.title}
                    </T>
                    <T variant="caption" color={t.onHeroMuted} style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>
                      {formatRange(current.start, current.end, fmt)} · sisa {Math.max(1, Math.ceil((current.end - now) / MINUTE))} menit
                    </T>
                  </PressableCard>
                ) : null}
                {next ? (
                  <PressableCard
                    accessibilityLabel={`Berikutnya: ${next.activity.title} pukul ${formatTime(next.start, fmt)}`}
                    onPress={() => router.push({ pathname: '/activity/[id]', params: { id: next.activity.id, at: String(next.start) } })}
                    style={[styles.nextCard, { backgroundColor: t.heroInner }]}
                  >
                    <Icon name="notifications-outline" color={t.onHeroMuted} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="caption" color={t.onHeroMuted}>
                        Berikutnya · {formatTime(next.start, fmt)}
                        {next.activity.reminderMinutes !== null
                          ? ` · diingatkan ${formatTime(next.start - next.activity.reminderMinutes * MINUTE, fmt)}`
                          : ' · tanpa pengingat'}
                      </T>
                      <T color={t.onHero} style={{ fontWeight: '600' }} numberOfLines={2}>
                        {next.activity.title}
                      </T>
                    </View>
                    <Icon name="chevron-forward" size={18} color={t.onHeroMuted} />
                  </PressableCard>
                ) : null}
              </View>
            )}

            {calendarPermission === 'denied' ? (
              <Banner
                tone="warning"
                title="Kalender HP belum tersambung"
                message="Aktivitas tetap tersimpan di Dayflow. Sambungkan kalender agar jadwal juga muncul di HP."
                actionLabel="Atur"
                onAction={() => router.navigate('/settings')}
              />
            ) : null}
            {external.error ? (
              <Banner tone="danger" title={external.error} actionLabel="Coba lagi" onAction={external.reload} />
            ) : null}

            <View style={{ gap: space.sm }}>
              <View style={styles.sectionHead}>
                <T variant="h2">Jadwal hari ini</T>
                <PressableCard accessibilityRole="link" onPress={() => router.navigate('/calendar')} hitSlop={8}>
                  <T variant="label" color="accent">
                    Lihat kalender
                  </T>
                </PressableCard>
              </View>
              {rows.length === 0 ? (
                <StateView
                  kind={external.loading ? 'loading' : 'empty'}
                  compact
                  title={external.loading ? 'Memuat kalender HP…' : 'Belum ada jadwal hari ini'}
                  message={external.loading ? undefined : 'Buat aktivitas, dan Dayflow akan mengingatkanmu tepat waktu.'}
                  actionLabel={external.loading ? undefined : 'Buat aktivitas'}
                  onAction={() => router.push('/activity/new')}
                />
              ) : (
                rows.map((r) =>
                  r.kind === 'own' ? (
                    <OccurrenceRow key={r.key} occ={r.o} now={now} fmt={fmt} />
                  ) : (
                    <ExternalRow key={r.key} ev={r.e} now={now} fmt={fmt} />
                  ),
                )
              )}
              {rows.length > 0 ? (
                <T variant="caption" color="secondary" style={{ marginTop: space.xs, lineHeight: 18 }}>
                  Status berubah otomatis mengikuti jam. &quot;Lewat&quot; berarti waktunya sudah berakhir.
                </T>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  hero: { borderRadius: radius.xl, padding: 18, gap: 14 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  nextCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 14, padding: 12, minHeight: 48 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
});
