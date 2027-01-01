import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SyncResult } from '../calendar/syncManager';
import { CATEGORIES } from '../domain/categories';
import { findConflicts, suggestFreeSlots, type BusySlot } from '../domain/conflicts';
import { describeRecurrence } from '../domain/recurrence';
import { addDays, formatDuration, formatLongDate, formatRange, isSameDay, MINUTE, startOfDay, withTimeOf, DAY_SHORT } from '../domain/time';
import type { Activity, ActivityInput, CategoryId, Recurrence, RecurrenceFreq, Weekday } from '../domain/types';
import { hasErrors, validateActivity } from '../domain/validation';
import { useApp } from '../state/AppContext';
import { useExternalEvents, useNow, useOccurrences } from '../state/hooks';
import { Banner, Button, Chip, Icon, T } from './components';
import { DatePickerModal, TimeField } from './pickers';
import { radius, space, useTheme } from './theme';

const DURATIONS = [15, 30, 60, 120];
const REMINDERS: { v: number | null; label: string }[] = [
  { v: null, label: 'Tidak ada' },
  { v: 5, label: '5 mnt' },
  { v: 15, label: '15 mnt' },
  { v: 30, label: '30 mnt' },
  { v: 60, label: '1 jam' },
];
const RECURRENCES: { v: RecurrenceFreq; label: string }[] = [
  { v: 'none', label: 'Tidak berulang' },
  { v: 'daily', label: 'Setiap hari' },
  { v: 'weekdays', label: 'Hari kerja' },
  { v: 'weekends', label: 'Akhir pekan' },
  { v: 'weekly', label: 'Mingguan' },
  { v: 'monthly', label: 'Bulanan' },
  { v: 'custom', label: 'Pilih hari' },
];
const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export function ActivityForm({ initial, editing }: { initial: ActivityInput; editing?: Activity }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const app = useApp();
  const now = useNow();
  const fmt = app.settings.timeFormat;

  const [title, setTitle] = useState(initial.title);
  const [day, setDay] = useState(startOfDay(initial.startAt));
  const [start, setStart] = useState(initial.startAt);
  const [end, setEnd] = useState(initial.endAt);
  const [categoryId, setCategoryId] = useState<CategoryId | null>(initial.categoryId);
  const [reminder, setReminder] = useState<number | null>(initial.reminderMinutes);
  const [customReminder, setCustomReminder] = useState(
    initial.reminderMinutes !== null && !REMINDERS.some((r) => r.v === initial.reminderMinutes) ? String(initial.reminderMinutes) : '',
  );
  const [recurrence, setRecurrence] = useState<Recurrence>(initial.recurrence);
  const [calendarId, setCalendarId] = useState<string | null>(initial.calendarId);
  const [notes, setNotes] = useState(initial.notes);
  const [location, setLocation] = useState(initial.location);
  const [dateOpen, setDateOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ activity: Activity; sync: SyncResult } | null>(null);
  const [retrying, setRetrying] = useState(false);

  const effectiveReminder = customReminder !== '' ? Number(customReminder) : reminder;
  const input: ActivityInput = {
    title,
    startAt: start,
    endAt: end,
    categoryId,
    reminderMinutes: effectiveReminder,
    notes,
    location,
    recurrence,
    calendarId,
  };
  const errors = validateActivity(input);
  const duration = end - start;

  // --- waktu: jam mulai bisa diubah; durasi dipertahankan agar data tidak pernah tidak valid diam-diam
  const changeDay = (d: number) => {
    const ns = withTimeOf(d, start);
    setDay(startOfDay(d));
    setStart(ns);
    setEnd(ns + duration);
  };
  const changeStart = (picked: number) => {
    const ns = withTimeOf(day, picked);
    setStart(ns);
    setEnd(ns + (duration > 0 ? duration : 60 * MINUTE));
  };
  const changeEnd = (picked: number) => {
    let ne = withTimeOf(day, picked);
    // jam selesai lebih awal dari mulai = melewati tengah malam (mis. 23.00–01.00)
    if (ne <= start) ne = withTimeOf(addDays(day, 1), picked);
    setEnd(ne);
  };

  // --- bentrok jadwal
  const dayOcc = useOccurrences(day, addDays(day, 1));
  const dayExt = useExternalEvents(day, addDays(day, 1));
  const busy: BusySlot[] = useMemo(
    () => [
      ...dayOcc.filter((o) => o.activity.id !== editing?.id).map((o) => ({ id: o.key, title: o.activity.title, start: o.start, end: o.end, external: false })),
      ...dayExt.events.filter((e) => !e.allDay).map((e) => ({ id: `x-${e.id}`, title: e.title, start: e.start, end: e.end, external: true })),
    ],
    [dayOcc, dayExt.events, editing?.id],
  );
  const conflicts = !errors.time ? findConflicts(start, end, busy) : [];
  const suggestions = conflicts.length ? suggestFreeSlots(start, end, busy, { notBefore: isSameDay(day, now) ? now : undefined }) : [];

  // --- kalender tujuan
  const writable = app.writableCalendars;
  const destTitle = calendarId ? writable.find((c) => c.id === calendarId)?.title ?? 'Kalender tidak tersedia' : 'Hanya di Dayflow';

  const save = async () => {
    setTouched(true);
    if (hasErrors(errors) || saving) return;
    setSaving(true);
    try {
      const r = await app.saveActivity(input, editing?.id);
      setResult(r);
    } catch {
      setResult(null);
      setSaveError('Aktivitas tidak bisa disimpan di HP. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };
  const [saveError, setSaveError] = useState<string | null>(null);

  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <T variant="label">Nama aktivitas</T>
          <TextInput
            accessibilityLabel="Nama aktivitas"
            value={title}
            onChangeText={setTitle}
            placeholder="mis. Kuliah IMK"
            placeholderTextColor={t.textDisabled}
            autoFocus={!editing}
            maxLength={200}
            returnKeyType="done"
            style={[styles.titleInput, { color: t.text, backgroundColor: t.surface, borderColor: touched && errors.title ? t.danger : t.accent }]}
          />
          {touched && errors.title ? <T variant="caption" color="danger">{errors.title}</T> : null}
        </View>

        <View style={{ gap: 10 }}>
          <T variant="label">Tanggal</T>
          <View style={styles.wrap}>
            <Chip label="Hari ini" selected={day === today} onPress={() => changeDay(today)} />
            <Chip label="Besok" selected={day === tomorrow} onPress={() => changeDay(tomorrow)} />
            <Chip
              label={day !== today && day !== tomorrow ? formatLongDate(day) : 'Pilih tanggal'}
              selected={day !== today && day !== tomorrow}
              onPress={() => setDateOpen(true)}
            />
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T variant="label">Waktu</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TimeField label="Mulai" value={start} onChange={changeStart} fmt={fmt} />
            <TimeField label="Selesai" value={end} onChange={changeEnd} fmt={fmt} invalid={!!errors.time} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {DURATIONS.map((m) => (
              <Chip
                key={m}
                label={m < 60 ? `${m} mnt` : `${m / 60} jam`}
                selected={duration === m * MINUTE}
                onPress={() => setEnd(start + m * MINUTE)}
                style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 0 }}
              />
            ))}
          </View>
          {errors.time ? (
            <T variant="caption" color="danger">{errors.time}</T>
          ) : (
            <T variant="caption" color="secondary">
              Durasi {formatDuration(duration)}
              {!isSameDay(start, end) ? ' · berakhir besok' : ''}
            </T>
          )}
        </View>

        {conflicts.length ? (
          <View style={[styles.conflict, { backgroundColor: t.warningSoft }]} accessibilityLiveRegion="polite">
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="warning" color={t.warning} />
              <T variant="label" color="warning" style={{ fontSize: 14, flex: 1 }}>
                Bentrok dengan {conflicts.length} jadwal lain
              </T>
            </View>
            {conflicts.map((c) => (
              <T key={c.id} variant="caption" style={{ lineHeight: 18 }}>
                • {c.title} · {formatRange(c.start, c.end, fmt)}
                {c.external ? ' (kalender HP)' : ''}
              </T>
            ))}
            {suggestions.length ? (
              <>
                <T variant="caption" color="secondary">Waktu kosong terdekat:</T>
                <View style={styles.wrap}>
                  {suggestions.map((s) => (
                    <Chip
                      key={s.start}
                      label={formatRange(s.start, s.end, fmt)}
                      selected={false}
                      onPress={() => {
                        setStart(s.start);
                        setEnd(s.end);
                      }}
                    />
                  ))}
                </View>
              </>
            ) : null}
            <T variant="caption" color="secondary">Kamu tetap bisa menyimpan. Jadwal lain tidak akan diubah.</T>
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <T variant="label">Kategori (opsional)</T>
          <View style={styles.wrap}>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} dot={c.dot} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T variant="label">Pengingat</T>
          <View style={styles.wrap}>
            {REMINDERS.map((r) => (
              <Chip
                key={String(r.v)}
                label={r.label}
                selected={customReminder === '' && reminder === r.v}
                onPress={() => {
                  setCustomReminder('');
                  setReminder(r.v);
                }}
              />
            ))}
          </View>
          <View style={[styles.inline, { backgroundColor: t.surface, borderColor: errors.reminder ? t.danger : t.border }]}>
            <T color="secondary" style={{ flex: 1 }}>Custom (menit sebelum)</T>
            <TextInput
              accessibilityLabel="Pengingat custom dalam menit"
              value={customReminder}
              onChangeText={(v) => setCustomReminder(v.replace(/[^0-9]/g, '').slice(0, 5))}
              keyboardType="number-pad"
              placeholder="—"
              placeholderTextColor={t.textDisabled}
              style={[styles.smallInput, { color: t.text }]}
            />
          </View>
          {errors.reminder ? <T variant="caption" color="danger">{errors.reminder}</T> : null}
          {app.notificationPermission === 'denied' && effectiveReminder !== null ? (
            <Banner tone="warning" title="Notifikasi dimatikan" message="Pengingat tidak akan muncul sampai notifikasi Dayflow diizinkan di Pengaturan HP." />
          ) : app.notificationPermission === 'undetermined' && effectiveReminder !== null ? (
            <Banner tone="info" title="Izinkan notifikasi untuk pengingat" actionLabel="Izinkan" onAction={app.requestNotificationAccess} />
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <T variant="label">Pengulangan</T>
          <View style={styles.wrap}>
            {RECURRENCES.map((r) => (
              <Chip
                key={r.v}
                label={r.label}
                selected={recurrence.freq === r.v}
                onPress={() => setRecurrence(r.v === 'custom' ? { freq: 'custom', days: [new Date(start).getDay() as Weekday] } : { freq: r.v })}
              />
            ))}
          </View>
          {recurrence.freq === 'custom' ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {WEEK_ORDER.map((d) => {
                const on = recurrence.days?.includes(d) ?? false;
                return (
                  <Chip
                    key={d}
                    label={DAY_SHORT[d]}
                    selected={on}
                    onPress={() => {
                      const days = new Set(recurrence.days ?? []);
                      if (on) days.delete(d);
                      else days.add(d);
                      setRecurrence({ freq: 'custom', days: [...days] as Weekday[] });
                    }}
                    style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 0 }}
                  />
                );
              })}
            </View>
          ) : null}
          {recurrence.freq !== 'none' ? <T variant="caption" color="secondary">{describeRecurrence(recurrence, start)}</T> : null}
          {errors.recurrence ? <T variant="caption" color="danger">{errors.recurrence}</T> : null}
        </View>

        <View style={{ gap: 10 }}>
          <T variant="label">Simpan juga ke kalender HP</T>
          {app.calendarPermission !== 'granted' ? (
            <Banner
              tone="info"
              title="Kalender HP belum tersambung"
              message="Aktivitas tetap tersimpan di Dayflow."
              actionLabel={app.calendarPermission === 'denied' ? undefined : 'Sambungkan'}
              onAction={async () => {
                if ((await app.requestCalendarAccess()) === 'granted' && app.settings.defaultCalendarId) setCalendarId(app.settings.defaultCalendarId);
              }}
            />
          ) : app.calendars.status === 'loading' ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ActivityIndicator color={t.accentText} />
              <T color="secondary">Memuat kalender…</T>
            </View>
          ) : (
            <View style={[styles.list, { backgroundColor: t.surface, borderColor: t.border }]}>
              {[...writable.map((c) => ({ id: c.id as string | null, title: c.title, sub: c.sourceName, color: c.color })), { id: null, title: 'Hanya di Dayflow', sub: 'Tidak dikirim ke kalender HP', color: t.textSecondary }].map(
                (c, i, arr) => {
                  const sel = calendarId === c.id;
                  return (
                    <Pressable
                      key={c.id ?? 'none'}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: sel }}
                      accessibilityLabel={`${c.title}, ${c.sub}`}
                      onPress={() => setCalendarId(c.id)}
                      style={[styles.listRow, i < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider }]}
                    >
                      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c.color }} />
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: '600' }}>{c.title}</T>
                        <T variant="caption" color="secondary">{c.sub}</T>
                      </View>
                      <Icon name={sel ? 'radio-button-on' : 'radio-button-off'} color={sel ? t.accentText : t.textSecondary} />
                    </Pressable>
                  );
                },
              )}
            </View>
          )}
          {app.calendarPermission === 'granted' && app.calendars.status === 'ready' && !writable.length ? (
            <T variant="caption" color="secondary">Tidak ada kalender HP yang bisa menerima event baru. Aktivitas akan disimpan di Dayflow saja.</T>
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <T variant="label">Lokasi (opsional)</T>
          <TextInput
            accessibilityLabel="Lokasi"
            value={location}
            onChangeText={setLocation}
            placeholder="mis. Gedung B, Ruang 204"
            placeholderTextColor={t.textDisabled}
            maxLength={200}
            style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
          />
        </View>
        <View style={{ gap: 8 }}>
          <T variant="label">Catatan (opsional)</T>
          <TextInput
            accessibilityLabel="Catatan"
            value={notes}
            onChangeText={setNotes}
            placeholder="Tambahkan catatan"
            placeholderTextColor={t.textDisabled}
            multiline
            maxLength={2000}
            style={[styles.input, { minHeight: 88, textAlignVertical: 'top', paddingTop: 12, color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: t.bg, borderTopColor: t.border, paddingBottom: Math.max(insets.bottom, 12) }]}>
        {saveError ? <T variant="caption" color="danger">{saveError}</T> : null}
        {touched && hasErrors(errors) ? <T variant="caption" color="danger">Periksa kembali isian yang ditandai merah.</T> : null}
        <Button label={editing ? 'Simpan perubahan' : 'Simpan aktivitas'} onPress={save} loading={saving} />
        <T variant="caption" color="secondary" style={{ textAlign: 'center' }}>
          {calendarId ? `Akan dikirim ke ${destTitle}` : 'Disimpan di Dayflow saja'}
        </T>
      </View>

      <DatePickerModal
        visible={dateOpen}
        value={day}
        weekStart={app.settings.weekStart}
        onCancel={() => setDateOpen(false)}
        onConfirm={(d) => {
          changeDay(d);
          setDateOpen(false);
        }}
      />

      <Modal visible={!!result} transparent animationType="fade" onRequestClose={() => router.back()}>
        <View style={styles.backdrop}>
          <View style={[styles.resultCard, { backgroundColor: t.surface }]} accessibilityViewIsModal>
            <View style={[styles.resultIcon, { backgroundColor: t.successSoft }]}>
              <Icon name="checkmark" size={28} color={t.success} />
            </View>
            <T variant="h2" style={{ textAlign: 'center' }}>{editing ? 'Perubahan tersimpan' : 'Aktivitas tersimpan'}</T>
            <T color="secondary" style={{ textAlign: 'center' }}>Tersimpan di Dayflow.</T>
            {result?.sync.status === 'synced' ? (
              <Banner tone="success" title="Masuk ke kalender HP" message={destTitle} />
            ) : result?.sync.status === 'failed' ? (
              <Banner tone="danger" title="Belum masuk ke kalender HP" message={result.sync.error ?? undefined} actionLabel="Coba lagi" loading={retrying} onAction={async () => {
                setRetrying(true);
                const s = await app.retrySync(result.activity.id);
                setRetrying(false);
                setResult({ ...result, sync: s });
              }} />
            ) : (
              <Banner tone="info" title="Hanya di Dayflow" message="Tidak dikirim ke kalender HP." />
            )}
            <Button label="Selesai" onPress={() => router.back()} />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 22, paddingBottom: 32 },
  titleInput: { minHeight: 56, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, fontSize: 18, fontWeight: '500' },
  input: { minHeight: 50, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: 14, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingLeft: 14, minHeight: 48 },
  smallInput: { width: 80, height: 48, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  conflict: { borderRadius: radius.lg, padding: space.md, gap: 8 },
  list: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56, paddingVertical: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 8, borderTopWidth: StyleSheet.hairlineWidth },
  backdrop: { flex: 1, backgroundColor: 'rgba(10,14,24,0.5)', justifyContent: 'center', padding: space.xl },
  resultCard: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
  resultIcon: { alignSelf: 'center', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
