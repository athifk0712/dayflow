import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { addMonths, DAY_SHORT, formatTime, isSameDay, MONTH_NAMES, startOfDay, startOfMonth, startOfWeek, addDays, type TimeFormat, type WeekStart } from '../domain/time';
import { useNow } from '../state/hooks';
import { Button, Icon, T } from './components';
import { radius, space, useTheme } from './theme';

/**
 * Pemilih tanggal buatan sendiri agar sama di Android & iOS:
 * navigasi bulan, konfirmasi "Pilih", dan "Batal" tanpa mengubah nilai form.
 */
export function DatePickerModal({
  visible,
  value,
  weekStart,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  value: number;
  weekStart: WeekStart;
  onConfirm: (day: number) => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const [month, setMonth] = useState(startOfMonth(value));
  const [picked, setPicked] = useState(startOfDay(value));

  const today = useNow();
  // Setel ulang bulan & tanggal terpilih tiap kali modal dibuka atau nilainya berubah.
  const [synced, setSynced] = useState<{ visible: boolean; value: number }>({ visible, value });
  if (synced.visible !== visible || synced.value !== value) {
    setSynced({ visible, value });
    if (visible) {
      setMonth(startOfMonth(value));
      setPicked(startOfDay(value));
    }
  }

  const first = startOfWeek(month, weekStart);
  const m = new Date(month).getMonth();
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const weeks = [0, 1, 2, 3, 4, 5].map((w) => cells.slice(w * 7, w * 7 + 7)).filter((w) => w.some((d) => new Date(d).getMonth() === m));
  const header = Array.from({ length: 7 }, (_, i) => DAY_SHORT[(weekStart + i) % 7]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: t.surface }]} accessibilityViewIsModal>
          <View style={styles.monthRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" onPress={() => setMonth(addMonths(month, -1))} style={styles.navBtn}>
              <Icon name="chevron-back" />
            </Pressable>
            <T variant="h2" accessibilityRole="header">
              {MONTH_NAMES[m]} {new Date(month).getFullYear()}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" onPress={() => setMonth(addMonths(month, 1))} style={styles.navBtn}>
              <Icon name="chevron-forward" />
            </Pressable>
          </View>
          <View style={styles.week}>
            {header.map((h) => (
              <T key={h} variant="caption" color="secondary" style={styles.headCell}>
                {h}
              </T>
            ))}
          </View>
          {weeks.map((w, i) => (
            <View key={i} style={styles.week}>
              {w.map((d) => {
                const inMonth = new Date(d).getMonth() === m;
                const sel = d === picked;
                const isToday = isSameDay(d, today);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={`${new Date(d).getDate()} ${MONTH_NAMES[new Date(d).getMonth()]}`}
                    accessibilityState={{ selected: sel }}
                    onPress={() => setPicked(d)}
                    style={styles.cell}
                  >
                    <View style={[styles.cellInner, sel && { backgroundColor: t.accent }, !sel && isToday && { borderWidth: 1.5, borderColor: t.accent }]}>
                      <T
                        style={{ fontVariant: ['tabular-nums'], fontWeight: sel || isToday ? '700' : '400' }}
                        color={sel ? t.onAccent : inMonth ? t.text : t.textDisabled}
                      >
                        {new Date(d).getDate()}
                      </T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={styles.actions}>
            <Button label="Batal" variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <Button label="Pilih" onPress={() => onConfirm(picked)} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Kolom jam yang bisa diubah: dialog native di Android, spinner dalam modal di iOS. */
export function TimeField({
  label,
  value,
  onChange,
  fmt,
  invalid,
}: {
  label: string;
  value: number;
  onChange: (t: number) => void;
  fmt: TimeFormat;
  invalid?: boolean;
}) {
  const t = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(new Date(value));

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: new Date(value),
        mode: 'time',
        is24Hour: fmt === '24',
        onValueChange: (_e, d) => onChange(d.getTime()),
      });
    } else {
      setDraft(new Date(value));
      setIosOpen(true);
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatTime(value, fmt)}. Ketuk untuk mengubah`}
        onPress={open}
        style={[styles.timeField, { backgroundColor: t.surfaceMuted, borderColor: invalid ? t.danger : 'transparent' }]}
      >
        <T variant="caption" color="secondary">
          {label}
        </T>
        <T style={{ fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatTime(value, fmt)}</T>
      </Pressable>
      {Platform.OS === 'ios' ? (
        <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <View style={styles.backdrop}>
            <View style={[styles.sheet, { backgroundColor: t.surface }]}>
              <T variant="h2" style={{ textAlign: 'center' }}>
                {label}
              </T>
              <DateTimePicker
                value={draft}
                mode="time"
                display="spinner"
                minuteInterval={5}
                onValueChange={(_e, d) => setDraft(d)}
                themeVariant={t.dark ? 'dark' : 'light'}
              />
              <View style={styles.actions}>
                <Button label="Batal" variant="secondary" onPress={() => setIosOpen(false)} style={{ flex: 1 }} />
                <Button
                  label="Pilih"
                  onPress={() => {
                    onChange(draft.getTime());
                    setIosOpen(false);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,14,24,0.5)', justifyContent: 'center', padding: space.xl },
  sheet: { borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  headCell: { flex: 1, textAlign: 'center', fontWeight: '600' },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  cellInner: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  timeField: { flex: 1, borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: 14, gap: 2, borderWidth: 1.5 },
});
