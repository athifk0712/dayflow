import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import type { PermissionState } from '../domain/types';
import type { PlannedReminder } from './reminderPlan';

const CHANNEL_ID = 'reminders';

let configured = false;

export async function configureNotifications(): Promise<void> {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Pengingat jadwal',
      importance: AndroidImportance.HIGH,
    });
  }
}

function toState(p: Notifications.NotificationPermissionsStatus): PermissionState {
  if (Platform.OS === 'ios') {
    const s = p.ios?.status;
    if (
      s === IosAuthorizationStatus.AUTHORIZED ||
      s === IosAuthorizationStatus.PROVISIONAL ||
      s === IosAuthorizationStatus.EPHEMERAL
    ) {
      return 'granted';
    }
    if (s === IosAuthorizationStatus.NOT_DETERMINED) return 'undetermined';
    return 'denied';
  }
  if (p.granted) return 'granted';
  return p.status === 'undetermined' ? 'undetermined' : 'denied';
}

export async function getNotificationPermission(): Promise<PermissionState> {
  return toState(await Notifications.getPermissionsAsync());
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  await configureNotifications();
  return toState(
    await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }),
  );
}

/**
 * Jadwalkan ulang semua pengingat dari rencana terbaru. Dayflow adalah
 * satu-satunya yang menjadwalkan notifikasi di aplikasi ini, jadi aman
 * membatalkan semuanya dulu (mencegah duplikat dan pengingat basi setelah
 * aktivitas diubah atau dihapus).
 */
export async function applyReminderPlan(plan: PlannedReminder[]): Promise<{ scheduled: number; skipped: boolean }> {
  if ((await getNotificationPermission()) !== 'granted') return { scheduled: 0, skipped: true };
  await configureNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { activityId: r.activityId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.fireAt,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
  }
  return { scheduled: plan.length, skipped: false };
}
