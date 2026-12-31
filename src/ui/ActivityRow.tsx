import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { getCategory } from '../domain/categories';
import { getTimeStatus, STATUS_LABEL, type TimeStatus } from '../domain/status';
import { formatRange, formatTime, MINUTE, type TimeFormat } from '../domain/time';
import type { ExternalEvent, Occurrence } from '../domain/types';
import { Icon, PressableCard, T, type IconName } from './components';
import { radius, space, useTheme, type Theme } from './theme';

export function statusVisual(status: TimeStatus, t: Theme) {
  switch (status) {
    case 'in_progress':
      return { icon: 'time' as IconName, color: t.accentText, cardBg: t.surface, border: t.accent, borderWidth: 1.5, title: t.text };
    case 'elapsed':
      return { icon: 'checkmark' as IconName, color: t.textSecondary, cardBg: t.surfaceMuted, border: t.border, borderWidth: StyleSheet.hairlineWidth, title: t.textSecondary };
    default:
      return { icon: 'notifications-outline' as IconName, color: t.text, cardBg: t.surface, border: t.border, borderWidth: StyleSheet.hairlineWidth, title: t.text };
  }
}

export function CategoryChip({ categoryId }: { categoryId: Occurrence['activity']['categoryId'] }) {
  const t = useTheme();
  const c = getCategory(categoryId);
  return (
    <View style={[styles.chip, { backgroundColor: t.dark ? c.bgDark : c.bg }]}>
      <T variant="caption" color={t.dark ? c.fgDark : c.fg} style={{ fontWeight: '600' }}>
        {c.label}
      </T>
    </View>
  );
}

export function OccurrenceRow({ occ, now, fmt }: { occ: Occurrence; now: number; fmt: TimeFormat }) {
  const t = useTheme();
  const status = getTimeStatus(occ.start, occ.end, now);
  const v = statusVisual(status, t);
  const a = occ.activity;
  let statusText: string = STATUS_LABEL[status];
  if (status === 'upcoming') {
    statusText = a.reminderMinutes === null ? 'Tanpa pengingat' : `Ingat ${formatTime(occ.start - a.reminderMinutes * MINUTE, fmt)}`;
  }
  const syncWarn = a.syncStatus === 'failed' || a.syncStatus === 'pending';
  return (
    <PressableCard
      accessibilityLabel={`${a.title}, ${formatRange(occ.start, occ.end, fmt)}, ${STATUS_LABEL[status]}`}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id: a.id, at: String(occ.start) } })}
      style={styles.wrap}
    >
      <T variant="label" color={status === 'in_progress' ? 'accent' : 'secondary'} style={[styles.time, { fontVariant: ['tabular-nums'] }]}>
        {formatTime(occ.start, fmt)}
      </T>
      <View style={[styles.card, { backgroundColor: v.cardBg, borderColor: v.border, borderWidth: v.borderWidth }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <T style={{ fontWeight: '600', color: v.title }}>{a.title}</T>
          <View style={styles.meta}>
            <CategoryChip categoryId={a.categoryId} />
            <T variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>
              {formatRange(occ.start, occ.end, fmt)}
            </T>
            {syncWarn ? (
              <T variant="caption" color={a.syncStatus === 'failed' ? 'danger' : 'warning'} style={{ fontWeight: '600' }}>
                {a.syncStatus === 'failed' ? 'Gagal sinkron' : 'Menunggu sinkron'}
              </T>
            ) : null}
          </View>
        </View>
        <View style={styles.status}>
          <Icon name={v.icon} size={14} color={v.color} />
          <T variant="caption" color={v.color} style={{ fontWeight: '600' }}>
            {statusText}
          </T>
        </View>
      </View>
    </PressableCard>
  );
}

/** Event dari kalender HP: garis putus-putus, tidak bisa diedit di Dayflow. */
export function ExternalRow({ ev, now, fmt }: { ev: ExternalEvent; now: number; fmt: TimeFormat }) {
  const t = useTheme();
  const status = getTimeStatus(ev.start, ev.end, now);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${ev.title}, dari kalender ${ev.calendarTitle}, ${ev.allDay ? 'sepanjang hari' : formatRange(ev.start, ev.end, fmt)}`}>
      <T variant="label" color="secondary" style={[styles.time, { fontVariant: ['tabular-nums'] }]}>
        {ev.allDay ? 'Hari ini' : formatTime(ev.start, fmt)}
      </T>
      <View style={[styles.card, styles.dashed, { borderColor: t.dashed, backgroundColor: status === 'elapsed' ? t.surfaceMuted : t.surface }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <T style={{ fontWeight: '600', color: status === 'elapsed' ? t.textSecondary : t.text }}>{ev.title}</T>
          <View style={styles.meta}>
            <View style={[styles.calDot, { backgroundColor: ev.color }]} />
            <T variant="caption" color="secondary">
              {ev.calendarTitle} · dari kalender HP
            </T>
          </View>
        </View>
        {status !== 'upcoming' ? (
          <View style={styles.status}>
            <Icon name={status === 'elapsed' ? 'checkmark' : 'time'} size={14} color={status === 'elapsed' ? t.textSecondary : t.accentText} />
            <T variant="caption" color={status === 'elapsed' ? t.textSecondary : t.accentText} style={{ fontWeight: '600' }}>
              {STATUS_LABEL[status]}
            </T>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: space.md, alignItems: 'stretch' },
  time: { width: 46, paddingTop: 14 },
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: 14 },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  chip: { height: 22, paddingHorizontal: 8, borderRadius: radius.pill, justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 110 },
  calDot: { width: 8, height: 8, borderRadius: 2 },
});
