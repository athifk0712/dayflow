import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { getTimeStatus, STATUS_LABEL } from '@/domain/status';
import { describeRecurrence } from '@/domain/recurrence';
import { formatDuration, formatLongDate, formatRange, formatTime, MINUTE } from '@/domain/time';
import { useApp } from '@/state/AppContext';
import { useNow } from '@/state/hooks';
import { CategoryChip } from '@/ui/ActivityRow';
import { Banner, Button, Card, Row, StateView, T } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';

export default function ActivityDetailScreen() {
  const t = useTheme();
  const now = useNow();
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>();
  const app = useApp();
  const fmt = app.settings.timeFormat;
  const [busy, setBusy] = useState<'sync' | 'delete' | 'open' | null>(null);
  const [notice, setNotice] = useState<{ tone: 'danger' | 'success' | 'warning'; text: string } | null>(null);

  const a = app.activities.find((x) => x.id === id);
  if (app.activitiesState === 'loading') return <StateView kind="loading" title="Memuat aktivitas…" />;
  if (!a) {
    return <StateView kind="error" title="Aktivitas tidak ditemukan" message="Mungkin sudah dihapus." actionLabel="Kembali" onAction={() => router.back()} />;
  }

  const duration = a.endAt - a.startAt;
  const occStart = at && Number.isFinite(Number(at)) ? Number(at) : a.startAt;
  const occEnd = occStart + duration;
  const status = getTimeStatus(occStart, occEnd, now);
  const recurring = a.recurrence.freq !== 'none';
  const calTitle = a.calendarId ? app.calendars.items.find((c) => c.id === a.calendarId)?.title ?? 'Kalender HP' : 'Hanya di Dayflow';

  const confirmDelete = () => {
    Alert.alert(
      'Hapus aktivitas?',
      recurring
        ? `Semua jadwal dalam seri "${a.title}" akan dihapus dari Dayflow${a.externalEventIds.length ? ' dan kalender HP' : ''}.`
        : `"${a.title}" akan dihapus dari Dayflow${a.externalEventIds.length ? ' dan kalender HP' : ''}.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setBusy('delete');
            try {
              const r = await app.removeActivity(a);
              if (r.calendarCleanup === 'deferred') {
                Alert.alert('Aktivitas dihapus', 'Event di kalender HP belum bisa dihapus sekarang. Dayflow akan menghapusnya otomatis saat akses kalender tersedia.');
              }
              router.back();
            } catch {
              setBusy(null);
              setNotice({ tone: 'danger', text: 'Aktivitas tidak bisa dihapus. Coba lagi.' });
            }
          },
        },
      ],
    );
  };

  const retry = async () => {
    setBusy('sync');
    const r = await app.retrySync(a.id);
    setBusy(null);
    setNotice(r.status === 'synced' ? { tone: 'success', text: 'Berhasil masuk ke kalender HP.' } : { tone: 'danger', text: r.error ?? 'Sinkron gagal.' });
  };

  const openInCalendar = async () => {
    const eventId = a.externalEventIds.find(Boolean);
    if (!eventId) return;
    setBusy('open');
    try {
      await app.gateway.openEvent(eventId);
    } catch {
      setNotice({ tone: 'danger', text: 'Event tidak bisa dibuka di aplikasi kalender. Mungkin sudah dihapus di sana — coba sinkron ulang.' });
    } finally {
      setBusy(null);
    }
  };

  const sync = {
    synced: { tone: 'success' as const, title: 'Tersinkron ke kalender HP', msg: calTitle },
    pending: { tone: 'warning' as const, title: 'Menunggu sinkron', msg: 'Belum dikonfirmasi oleh kalender HP.' },
    failed: { tone: 'danger' as const, title: 'Gagal sinkron', msg: a.syncError ?? 'Kalender HP menolak perubahan.' },
    local: { tone: 'info' as const, title: 'Hanya di Dayflow', msg: 'Tidak dikirim ke kalender HP.' },
  }[a.syncStatus];

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.content}>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <CategoryChip categoryId={a.categoryId} />
            <View style={[styles.status, { backgroundColor: status === 'in_progress' ? t.accent : t.surfaceMuted }]}>
              <T variant="caption" color={status === 'in_progress' ? t.onAccent : t.text} style={{ fontWeight: '700' }}>
                {STATUS_LABEL[status]} · otomatis
              </T>
            </View>
          </View>
          <T variant="h1" style={{ fontSize: 28 }}>{a.title}</T>
          <T color="secondary" style={{ fontVariant: ['tabular-nums'] }}>
            {formatLongDate(occStart)} · {formatRange(occStart, occEnd, fmt)} · {formatDuration(duration)}
          </T>
        </View>

        <Card>
          <Row icon="notifications-outline" label="Pengingat" value={a.reminderMinutes === null ? 'Tidak ada' : a.reminderMinutes === 0 ? 'Saat mulai' : `${a.reminderMinutes} menit sebelum (${formatTime(occStart - a.reminderMinutes * MINUTE, fmt)})`} />
          <Row icon="repeat" label="Pengulangan" value={describeRecurrence(a.recurrence, a.startAt)} />
          <Row icon="calendar-outline" label="Kalender" value={calTitle} />
          {a.location ? <Row icon="location-outline" label="Lokasi" value={a.location} /> : null}
          <Row icon="time-outline" label="Durasi" value={formatDuration(duration)} last />
        </Card>

        <Banner
          tone={sync.tone}
          title={sync.title}
          message={sync.msg}
          actionLabel={a.syncStatus === 'failed' || a.syncStatus === 'pending' ? 'Coba lagi' : undefined}
          onAction={retry}
          loading={busy === 'sync'}
        />
        {notice ? <Banner tone={notice.tone} title={notice.text} /> : null}

        {a.notes ? (
          <View style={{ gap: 6 }}>
            <T variant="label" color="secondary">Catatan</T>
            <T style={{ lineHeight: 22 }}>{a.notes}</T>
          </View>
        ) : null}

        {recurring ? (
          <T variant="caption" color="secondary" style={{ lineHeight: 18 }}>
            Perubahan dan penghapusan berlaku untuk seluruh seri jadwal ini.
          </T>
        ) : null}

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Ubah" icon="create-outline" variant="secondary" onPress={() => router.push({ pathname: '/activity/edit/[id]', params: { id: a.id } })} style={{ flex: 1 }} />
            <Button label="Jadwalkan ulang" icon="swap-vertical" variant="secondary" onPress={() => router.push({ pathname: '/activity/edit/[id]', params: { id: a.id } })} style={{ flex: 1 }} />
          </View>
          {a.syncStatus === 'synced' && a.externalEventIds.length ? (
            <Button label="Buka di kalender HP" icon="open-outline" onPress={openInCalendar} loading={busy === 'open'} />
          ) : null}
          <Button label="Hapus aktivitas" icon="trash-outline" variant="danger" onPress={confirmDelete} loading={busy === 'delete'} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20, paddingBottom: 40 },
  status: { height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center' },
});
