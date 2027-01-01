import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCategory } from '@/domain/categories';
import { layoutOverlaps } from '@/domain/conflicts';
import { getTimeStatus } from '@/domain/status';
import {
  addDays,
  addMonths,
  DAY,
  DAY_SHORT,
  formatLongDate,
  formatRange,
  formatShortDate,
  isSameDay,
  minutesOfDay,
  MONTH_NAMES,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from '@/domain/time';
import type { ExternalEvent, Occurrence } from '@/domain/types';
import { useApp } from '@/state/AppContext';
import { useExternalEvents, useNow, useOccurrences } from '@/state/hooks';
import { Banner, Button, Icon, StateView, T } from '@/ui/components';
import { radius, space, useTheme, type Theme } from '@/ui/theme';

type Mode = 'month' | 'week' | 'day';
const HOUR_H = 48;
const GUTTER = 44;

interface Block {
  key: string;
  start: number;
  end: number;
  title: string;
  external: boolean;
  occ?: Occurrence;
  ev?: ExternalEvent;
}

export default function CalendarScreen() {
  const t = useTheme();
  const now = useNow();
  const { settings, gateway } = useApp();
  const fmt = settings.timeFormat;
  const [mode, setMode] = useState<Mode>('week');
  const [anchor, setAnchor] = useState(() => startOfDay(Date.now()));

  const range = useMemo(() => {
    if (mode === 'day') return { start: anchor, end: addDays(anchor, 1) };
    if (mode === 'week') {
      const s = startOfWeek(anchor, settings.weekStart);
      return { start: s, end: addDays(s, 7) };
    }
    const s = startOfWeek(startOfMonth(anchor), settings.weekStart);
    return { start: s, end: addDays(s, 42) };
  }, [mode, anchor, settings.weekStart]);

  const occ = useOccurrences(range.start, range.end);
  const external = useExternalEvents(range.start, range.end);

  const step = (dir: 1 | -1) => {
    if (mode === 'day') setAnchor(addDays(anchor, dir));
    else if (mode === 'week') setAnchor(addDays(anchor, 7 * dir));
    else setAnchor(startOfDay(addMonths(anchor, dir)));
  };

  const title =
    mode === 'month'
      ? `${MONTH_NAMES[new Date(anchor).getMonth()]} ${new Date(anchor).getFullYear()}`
      : mode === 'week'
        ? `${formatShortDate(range.start)} â€“ ${formatShortDate(addDays(range.end, -1))}`
        : formatLongDate(anchor);
  const showingToday = now >= range.start && now < range.end;

  const blocks: Block[] = useMemo(
    () => [
      ...occ.map((o) => ({ key: o.key, start: o.start, end: o.end, title: o.activity.title, external: false, occ: o })),
      ...external.events.filter((e) => !e.allDay).map((e) => ({ key: `x-${e.id}-${e.start}`, start: e.start, end: e.end, title: e.title, external: true, ev: e })),
    ],
    [occ, external.events],
  );
  const allDay = external.events.filter((e) => e.allDay);

  const openBlock = async (b: Block) => {
    if (b.occ) {
      router.push({ pathname: '/activity/[id]', params: { id: b.occ.activity.id, at: String(b.occ.start) } });
      return;
    }
    if (b.ev) {
      try {
        await gateway.openEvent(b.ev.id);
      } catch {
        Alert.alert(b.ev.title, `Dari kalender ${b.ev.calendarTitle}. Event ini hanya bisa diubah di aplikasi kalender HP.`);
      }
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={mode === 'week' ? 'Minggu sebelumnya' : mode === 'day' ? 'Hari sebelumnya' : 'Bulan sebelumnya'} onPress={() => step(-1)} style={styles.navBtn}>
            <Icon name="chevron-back" />
          </Pressable>
          <T variant="h2" style={{ flex: 1, textAlign: 'center', fontSize: 18 }} numberOfLines={1}>
            {title}
          </T>
          <Pressable accessibilityRole="button" accessibilityLabel={mode === 'week' ? 'Minggu berikutnya' : mode === 'day' ? 'Hari berikutnya' : 'Bulan berikutnya'} onPress={() => step(1)} style={styles.navBtn}>
            <Icon name="chevron-forward" />
          </Pressable>
          <Button label="Hari ini" variant="secondary" onPress={() => setAnchor(startOfDay(Date.now()))} style={{ minHeight: 40, paddingHorizontal: 12 }} />
        </View>
        <View accessibilityRole="tablist" style={[styles.segment, { backgroundColor: t.surfaceMuted }]}>
          {(['month', 'week', 'day'] as Mode[]).map((m) => {
            const sel = mode === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: sel }}
                onPress={() => setMode(m)}
                style={[styles.segBtn, sel && { backgroundColor: t.surface }]}
              >
                <T variant="label" color={sel ? 'primary' : 'secondary'}>
                  {{ month: 'Bulan', week: 'Minggu', day: 'Hari' }[m]}
                </T>
              </Pressable>
            );
          })}
        </View>
        {external.error ? <Banner tone="danger" title={external.error} actionLabel="Coba lagi" onAction={external.reload} /> : null}
      </View>

      {mode === 'month' ? (
        <MonthGrid
          anchor={anchor}
          start={range.start}
          occ={occ}
          external={external.events}
          now={now}
          t={t}
          weekStart={settings.weekStart}
          onPick={(d) => {
            setAnchor(d);
            setMode('day');
          }}
        />
      ) : (
        <>
          {mode === 'week' ? (
            <View style={[styles.dayHead, { borderBottomColor: t.border }]}>
              <View style={{ width: GUTTER }} />
              {Array.from({ length: 7 }, (_, i) => addDays(range.start, i)).map((d) => {
                const today = isSameDay(d, now);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={`Buka ${formatLongDate(d)}`}
                    onPress={() => {
                      setAnchor(d);
                      setMode('day');
                    }}
                    style={styles.dayHeadCell}
                  >
                    <T variant="caption" color="secondary">
                      {DAY_SHORT[new Date(d).getDay()]}
                    </T>
                    <View style={[styles.dayNum, today && { backgroundColor: t.accent }]}>
                      <T style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }} color={today ? t.onAccent : t.text}>
                        {new Date(d).getDate()}
                      </T>
                    </View>
                    {allDay.some((e) => e.start < addDays(d, 1) && e.end > d) ? <View style={[styles.allDayMark, { backgroundColor: t.dashed }]} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : allDay.length ? (
            <View style={{ paddingHorizontal: 20, gap: 6, paddingBottom: 8 }}>
              {allDay.map((e) => (
                <View key={e.id} style={[styles.allDayChip, { borderColor: t.dashed }]}>
                  <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: e.color }} />
                  <T variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>
                    {e.title} Â· sepanjang hari Â· {e.calendarTitle}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
          <TimeGrid
            days={mode === 'week' ? 7 : 1}
            start={range.start}
            blocks={blocks}
            now={now}
            showNow={showingToday}
            t={t}
            fmt={fmt}
            onOpen={openBlock}
            emptyDay={mode === 'day' && blocks.length === 0 && !external.loading}
          />
        </>
      )}
    </SafeAreaView>
  );
}

function TimeGrid({
  days,
  start,
  blocks,
  now,
  showNow,
  t,
  fmt,
  onOpen,
  emptyDay,
}: {
  days: number;
  start: number;
  blocks: Block[];
  now: number;
  showNow: boolean;
  t: Theme;
  fmt: '24' | '12';
  onOpen: (b: Block) => void;
  emptyDay: boolean;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const colW = width > GUTTER ? (width - GUTTER) / days : 0;

  // Posisikan otomatis ke jam sekarang (atau 07.00) setiap ganti rentang.
  useEffect(() => {
    const target = showNow ? minutesOfDay(now) / 60 - 1.5 : 7;
    const id = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, target * HOUR_H), animated: false }), 50);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, days]);

  const laid = useMemo(() => {
    const out: { b: Block; day: number; top: number; height: number; column: number; columns: number }[] = [];
    for (let d = 0; d < days; d++) {
      const ds = addDays(start, d);
      const de = addDays(ds, 1);
      const inDay = blocks
        .filter((b) => b.end > ds && b.start < de)
        .map((b) => ({ ...b, start: Math.max(b.start, ds), end: Math.min(b.end, de) }));
      for (const l of layoutOverlaps(inDay)) {
        const top = ((l.item.start - ds) / DAY) * 24 * HOUR_H;
        const height = Math.max(22, ((l.item.end - l.item.start) / DAY) * 24 * HOUR_H - 2);
        out.push({ b: l.item, day: d, top, height, column: l.column, columns: l.columns });
      }
    }
    return out;
  }, [blocks, days, start]);

  const todayIdx = Math.floor((startOfDay(now) - start) / DAY);
  const nowTop = (minutesOfDay(now) / 60) * HOUR_H;

  return (
    <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={{ height: 24 * HOUR_H, marginHorizontal: 12 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {Array.from({ length: 24 }, (_, h) => (
          <View key={h} style={[styles.hourLine, { top: h * HOUR_H, borderTopColor: t.divider }]}>
            <T variant="caption" color="secondary" style={[styles.hourLabel, { fontVariant: ['tabular-nums'] }]}>
              {String(h).padStart(2, '0')}.00
            </T>
          </View>
        ))}
        {showNow && days > 1 && colW ? (
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: GUTTER + todayIdx * colW, width: colW, backgroundColor: t.accentSoft, opacity: 0.5 }} />
        ) : null}
        {colW
          ? laid.map(({ b, day, top, height, column, columns }) => {
              const w = colW / columns;
              const left = GUTTER + day * colW + column * w + 1;
              const cat = b.occ ? getCategory(b.occ.activity.categoryId) : null;
              const status = getTimeStatus(b.start, b.end, now);
              const elapsed = status === 'elapsed';
              // Lewat: warna abu-abu yang tetap ≥4.5:1, bukan opacity (opacity menurunkan kontras teks)
              const bg = elapsed ? t.surfaceMuted : b.external ? t.surface : t.dark ? cat!.bgDark : cat!.bg;
              const fg = elapsed ? t.textSecondary : b.external ? t.text : t.dark ? cat!.fgDark : cat!.fg;
              const showTime = days === 1 && height >= 40;
              return (
                <Pressable
                  key={`${b.key}-${day}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.title}, ${formatRange(b.start, b.end, fmt)}${b.external ? ', dari kalender HP' : ''}`}
                  onPress={() => onOpen(b)}
                  style={[
                    styles.block,
                    {
                      top,
                      height,
                      left,
                      width: w - 2,
                      backgroundColor: bg,
                      borderColor: b.external ? t.dashed : elapsed ? t.border : cat!.dot,
                      borderStyle: b.external ? 'dashed' : 'solid',
                      borderWidth: b.external ? 1.5 : elapsed ? 1 : 0,
                    },
                  ]}
                >
                  <T style={{ fontSize: days === 1 ? 14 : 11, fontWeight: '600', color: fg, lineHeight: days === 1 ? 18 : 14 }} numberOfLines={days === 1 ? 2 : Math.max(1, Math.floor(height / 15))}>
                    {b.title}
                  </T>
                  {showTime ? (
                    <T variant="caption" color={fg} style={{ fontVariant: ['tabular-nums'] }}>
                      {formatRange(b.start, b.end, fmt)}
                      {b.external ? ` Â· ${b.ev?.calendarTitle}` : ''}
                    </T>
                  ) : null}
                </Pressable>
              );
            })
          : null}
        {showNow && colW ? (
          <View
            accessibilityLabel="Waktu sekarang"
            style={[styles.nowLine, { top: nowTop, left: GUTTER + (days > 1 ? todayIdx * colW : 0) - 4, width: (days > 1 ? colW : width - GUTTER) + 4 }]}
            pointerEvents="none"
          >
            <View style={[styles.nowDot, { backgroundColor: t.nowLine }]} />
            <View style={{ flex: 1, height: 2, backgroundColor: t.nowLine }} />
          </View>
        ) : null}
        {emptyDay ? (
          <View style={[styles.emptyOverlay, { top: 7 * HOUR_H }]} pointerEvents="box-none">
            <StateView kind="empty" compact title="Tidak ada jadwal di tanggal ini" actionLabel="Buat aktivitas" onAction={() => router.push('/activity/new')} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

function MonthGrid({
  anchor,
  start,
  occ,
  external,
  now,
  t,
  weekStart,
  onPick,
}: {
  anchor: number;
  start: number;
  occ: Occurrence[];
  external: ExternalEvent[];
  now: number;
  t: Theme;
  weekStart: 0 | 1;
  onPick: (d: number) => void;
}) {
  const month = new Date(anchor).getMonth();
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = [0, 1, 2, 3, 4, 5].map((w) => cells.slice(w * 7, w * 7 + 7)).filter((w) => w.some((d) => new Date(d).getMonth() === month));
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}>
      <View style={{ flexDirection: 'row', paddingVertical: 8 }}>
        {Array.from({ length: 7 }, (_, i) => (
          <T key={i} variant="caption" color="secondary" style={{ flex: 1, textAlign: 'center', fontWeight: '600' }}>
            {DAY_SHORT[(weekStart + i) % 7]}
          </T>
        ))}
      </View>
      {weeks.map((w, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {w.map((d) => {
            const de = addDays(d, 1);
            const own = occ.filter((o) => o.end > d && o.start < de);
            const ext = external.filter((e) => e.end > d && e.start < de);
            const inMonth = new Date(d).getMonth() === month;
            const today = isSameDay(d, now);
            const dots = [...own.map((o) => getCategory(o.activity.categoryId).dot), ...ext.map((e) => e.color)].slice(0, 3);
            const count = own.length + ext.length;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${formatLongDate(d)}, ${count ? `${count} jadwal` : 'tidak ada jadwal'}`}
                onPress={() => onPick(d)}
                style={styles.monthCell}
              >
                <View style={[styles.dayNum, today && { backgroundColor: t.accent }]}>
                  <T style={{ fontWeight: today ? '700' : '500', fontVariant: ['tabular-nums'] }} color={today ? t.onAccent : inMonth ? t.text : t.textDisabled}>
                    {new Date(d).getDate()}
                  </T>
                </View>
                <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
                  {dots.map((c, j) => (
                    <View key={j} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c }} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <T variant="caption" color="secondary" style={{ marginTop: space.md, textAlign: 'center' }}>
        Ketuk tanggal untuk melihat jadwal harinya.
      </T>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md, gap: 4 },
  segBtn: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  dayHead: { flexDirection: 'row', marginHorizontal: 12, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  dayHeadCell: { flex: 1, alignItems: 'center', gap: 2, minHeight: 56, justifyContent: 'center' },
  dayNum: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  allDayMark: { width: 14, height: 3, borderRadius: 2 },
  allDayChip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: radius.sm, paddingHorizontal: 10, minHeight: 32 },
  hourLine: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: StyleSheet.hairlineWidth },
  hourLabel: { position: 'absolute', left: 0, top: 2, fontSize: 11, width: GUTTER - 6 },
  block: { position: 'absolute', borderRadius: 6, paddingHorizontal: 4, paddingVertical: 3, overflow: 'hidden' },
  nowLine: { position: 'absolute', flexDirection: 'row', alignItems: 'center', height: 10, marginTop: -5 },
  nowDot: { width: 10, height: 10, borderRadius: 5 },
  emptyOverlay: { position: 'absolute', left: GUTTER, right: 0 },
  monthCell: { flex: 1, height: 64, alignItems: 'center', paddingTop: 6, gap: 4 },
});
