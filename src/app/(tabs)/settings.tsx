import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DeviceCalendar } from '@/domain/types';
import { useApp, type Settings } from '@/state/AppContext';
import { Banner, Button, Card, Chip, Icon, Row, SectionTitle, StateView, Switch, T } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const app = useApp();
  const { settings } = app;
  const [resyncing, setResyncing] = useState(false);
  const failed = app.activities.filter((a) => a.syncStatus === 'failed' || a.syncStatus === 'pending').length;

  const backupInfo = () =>
    Alert.alert(
      'Backup belum tersedia',
      'Untuk saat ini semua data Dayflow disimpan hanya di HP ini, tanpa akun. Login dan backup ke cloud sedang disiapkan untuk versi berikutnya.',
    );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <T variant="h1">Profil & pengaturan</T>

        {/* Akun */}
        <Card style={styles.account}>
          <View style={[styles.avatar, { backgroundColor: t.accentSoft }]}>
            <Icon name="person" color={t.accentText} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontWeight: '600' }}>Tanpa akun</T>
            <T variant="caption" color="secondary">Data tersimpan di HP ini</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Masuk untuk backup, belum tersedia" onPress={backupInfo} style={[styles.soon, { borderColor: t.border }]}>
            <T variant="caption" style={{ fontWeight: '600' }}>Backup</T>
            <View style={[styles.badge, { backgroundColor: t.surfaceMuted }]}>
              <T variant="caption" style={{ fontSize: 11, fontWeight: '700' }}>Segera</T>
            </View>
          </Pressable>
        </Card>

        {/* Kalender */}
        <View>
          <SectionTitle>Kalender HP</SectionTitle>
          <CalendarSection />
        </View>

        {app.calendarPermission === 'granted' && app.calendars.status === 'ready' && app.calendars.items.length ? (
          <View>
            <SectionTitle>Kalender tujuan default</SectionTitle>
            {app.writableCalendars.length ? (
              <Card>
                {app.writableCalendars.map((c, i) => {
                  const sel = settings.defaultCalendarId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: sel }}
                      accessibilityLabel={`${c.title}, ${c.sourceName}`}
                      onPress={() => app.updateSettings({ defaultCalendarId: c.id })}
                      style={[styles.calRow, i < app.writableCalendars.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider }]}
                    >
                      <View style={[styles.calDot, { backgroundColor: c.color }]} />
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: '600' }}>{c.title}</T>
                        <T variant="caption" color="secondary">{c.sourceName}</T>
                      </View>
                      <Icon name={sel ? 'radio-button-on' : 'radio-button-off'} color={sel ? t.accentText : t.textSecondary} />
                    </Pressable>
                  );
                })}
              </Card>
            ) : (
              <Banner tone="warning" title="Tidak ada kalender yang bisa ditulis" message="Semua kalender di HP ini hanya bisa dibaca. Aktivitas baru akan disimpan di Dayflow saja." />
            )}
            <T variant="caption" color="secondary" style={{ marginTop: 6 }}>Dipakai untuk aktivitas baru. Tetap bisa diganti per aktivitas.</T>
          </View>
        ) : null}

        {/* Sinkronisasi */}
        <View>
          <SectionTitle>Sinkronisasi</SectionTitle>
          <Card>
            <View style={[styles.mode, { borderBottomColor: t.divider }]}>
              <Icon name="radio-button-on" color={t.accentText} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: '600' }}>Satu arah</T>
                <T variant="caption" color="secondary">Aktivitas dari Dayflow dikirim ke kalender HP.</T>
              </View>
            </View>
            <View style={[styles.mode, { borderBottomColor: t.divider }]} accessibilityState={{ disabled: true }}>
              <Icon name="radio-button-off" color={t.textDisabled} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: '600' }} color={t.textDisabled}>Dua arah</T>
                <T variant="caption" color="secondary">Perubahan di kalender HP ikut memperbarui Dayflow.</T>
              </View>
              <View style={[styles.badge, { backgroundColor: t.surfaceMuted }]}>
                <T variant="caption" style={{ fontSize: 11, fontWeight: '700' }}>Segera</T>
              </View>
            </View>
            <View style={{ padding: space.lg, gap: 10 }}>
              <T variant="caption" color="secondary">
                {failed ? `${failed} aktivitas belum masuk ke kalender HP.` : 'Semua aktivitas yang dipilih sudah dikirim ke kalender HP.'}
              </T>
              <Button
                label="Sinkronkan ulang"
                variant="secondary"
                icon="sync"
                loading={resyncing}
                disabled={app.calendarPermission !== 'granted'}
                onPress={async () => {
                  setResyncing(true);
                  await app.resyncAll();
                  setResyncing(false);
                }}
              />
            </View>
          </Card>
        </View>

        {/* Notifikasi */}
        <View>
          <SectionTitle>Notifikasi pengingat</SectionTitle>
          {app.notificationPermission === 'granted' ? (
            <Banner tone="success" title="Notifikasi aktif" message="Pengingat dikirim oleh Dayflow sesuai waktu yang kamu pilih di setiap aktivitas." />
          ) : app.notificationPermission === 'denied' ? (
            <Banner tone="warning" title="Notifikasi dimatikan" message="Pengingat tidak akan muncul." actionLabel="Buka Pengaturan" onAction={() => Linking.openSettings()} />
          ) : app.notificationPermission === 'checking' ? (
            <ActivityIndicator color={t.accentText} />
          ) : (
            <Banner tone="info" title="Izinkan notifikasi" message="Agar Dayflow bisa mengingatkan jadwalmu." actionLabel="Izinkan" onAction={app.requestNotificationAccess} />
          )}
        </View>

        {/* Tampilan */}
        <View>
          <SectionTitle>Tampilan</SectionTitle>
          <Card style={{ padding: space.lg, gap: 14 }}>
            <Choice label="Tema" value={settings.theme} options={[['system', 'Sistem'], ['light', 'Terang'], ['dark', 'Gelap']]} onChange={(v) => app.updateSettings({ theme: v as Settings['theme'] })} />
            <Choice label="Minggu dimulai" value={String(settings.weekStart)} options={[['1', 'Senin'], ['0', 'Minggu']]} onChange={(v) => app.updateSettings({ weekStart: Number(v) as 0 | 1 })} />
            <Choice label="Format jam" value={settings.timeFormat} options={[['24', '24 jam'], ['12', '12 jam']]} onChange={(v) => app.updateSettings({ timeFormat: v as '24' | '12' })} />
          </Card>
        </View>

        {/* Privasi */}
        <View>
          <SectionTitle>Privasi & data</SectionTitle>
          <Card>
            <Row icon="phone-portrait-outline" label="Penyimpanan" value="Hanya di HP ini" />
            <Row icon="cloud-upload-outline" label="Backup cloud" value="Belum tersedia" onPress={backupInfo} last />
          </Card>
          <T variant="caption" color="secondary" style={{ marginTop: 6, lineHeight: 18 }}>
            Dayflow tidak mengirim data jadwalmu ke server mana pun. Kalender HP hanya dibaca untuk ditampilkan di aplikasi ini.
          </T>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CalendarSection() {
  const t = useTheme();
  const app = useApp();
  const perm = app.calendarPermission;
  const visibleIds = app.settings.visibleCalendarIds ?? app.calendars.items.map((c) => c.id);

  if (perm === 'checking') return <StateView kind="loading" compact title="Memeriksa izin kalender…" />;
  if (perm === 'undetermined') {
    return (
      <Card style={{ padding: space.lg, gap: 10 }}>
        <T style={{ fontWeight: '600' }}>Sambungkan kalender HP</T>
        <T variant="caption" color="secondary" style={{ lineHeight: 18 }}>
          Dayflow akan menampilkan jadwal dari kalender yang kamu pilih, dan menambahkan aktivitas yang kamu buat ke kalender tujuan.
        </T>
        <Button label="Izinkan akses kalender" onPress={app.requestCalendarAccess} />
      </Card>
    );
  }
  if (perm === 'denied') {
    return (
      <Banner
        tone="warning"
        title="Akses kalender ditolak"
        message="Dayflow tetap bisa dipakai, tapi jadwal tidak dikirim ke kalender HP. Izinkan akses lewat Pengaturan HP."
        actionLabel="Buka Pengaturan"
        onAction={() => Linking.openSettings()}
      />
    );
  }
  if (app.calendars.status === 'loading' || app.calendars.status === 'idle') return <StateView kind="loading" compact title="Memuat kalender…" />;
  if (app.calendars.status === 'error') {
    return <StateView kind="error" compact title="Kalender tidak bisa dimuat" message={app.calendars.error ?? undefined} actionLabel="Coba lagi" onAction={app.refreshCalendars} />;
  }
  if (!app.calendars.items.length) {
    return (
      <StateView
        kind="empty"
        compact
        title="Tidak ada kalender di HP ini"
        message="Tambahkan akun (mis. Google) di Pengaturan HP, lalu kembali ke sini."
        actionLabel="Muat ulang"
        onAction={app.refreshCalendars}
      />
    );
  }
  return (
    <>
      <Card>
        {app.calendars.items.map((c, i) => {
          const on = visibleIds.includes(c.id);
          return (
            <View key={c.id} style={[styles.calRow, i < app.calendars.items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider }]}>
              <View style={[styles.calDot, { backgroundColor: c.color }]} />
              <View style={{ flex: 1, gap: 4 }}>
                <T style={{ fontWeight: '600' }} numberOfLines={1}>{c.title}</T>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <T variant="caption" color="secondary">{c.sourceName}</T>
                  <Perm label="Baca" ok={c.readable} />
                  <Perm label={c.writable ? 'Tulis' : 'Hanya baca'} ok={c.writable} />
                </View>
              </View>
              <Switch
                value={on}
                label={`Tampilkan ${c.title} di Dayflow`}
                onChange={(v) => {
                  const next = v ? [...new Set([...visibleIds, c.id])] : visibleIds.filter((id) => id !== c.id);
                  app.updateSettings({ visibleCalendarIds: next });
                }}
              />
            </View>
          );
        })}
      </Card>
      <T variant="caption" color="secondary" style={{ marginTop: 6 }}>Saklar = tampilkan jadwal kalender ini di Dayflow.</T>
    </>
  );
}

function Perm({ label, ok }: { label: string; ok: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.perm, { backgroundColor: ok ? t.successSoft : t.surfaceMuted }]}>
      <Icon name={ok ? 'checkmark' : 'lock-closed-outline'} size={12} color={ok ? t.success : t.textSecondary} />
      <T variant="caption" color={ok ? t.success : t.textSecondary} style={{ fontSize: 11, fontWeight: '700' }}>
        {label}
      </T>
    </View>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="label">{label}</T>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {options.map(([v, l]) => (
          <Chip key={v} label={l} selected={value === v} onPress={() => onChange(v)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 22, paddingBottom: 40 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 10, minHeight: 44 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, height: 22, justifyContent: 'center' },
  calRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 8, minHeight: 60, paddingVertical: 8 },
  calDot: { width: 12, height: 12, borderRadius: 3 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, paddingHorizontal: 6, height: 20 },
});
