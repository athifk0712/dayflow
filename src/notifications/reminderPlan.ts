import { expandAll } from '../domain/recurrence';
import { DAY, MINUTE, formatTime, type TimeFormat } from '../domain/time';
import type { Activity } from '../domain/types';

export interface PlannedReminder {
  activityId: string;
  fireAt: number;
  title: string;
  body: string;
}

/** iOS hanya menyimpan 64 notifikasi terjadwal per aplikasi; sisakan ruang. */
export const MAX_SCHEDULED = 60;
export const HORIZON_DAYS = 14;

/**
 * Daftar pengingat yang seharusnya terjadwal sekarang: yang paling dekat
 * dulu, maksimal MAX_SCHEDULED. Dihitung ulang setiap ada perubahan dan saat
 * aplikasi kembali aktif, jadi tidak ada duplikat dan perubahan zona waktu
 * ikut terbawa.
 */
export function planReminders(activities: Activity[], now: number, fmt: TimeFormat = '24'): PlannedReminder[] {
  const withReminder = activities.filter((a) => a.reminderMinutes !== null);
  return expandAll(withReminder, now, now + HORIZON_DAYS * DAY)
    .map((o) => {
      const mins = o.activity.reminderMinutes!;
      return {
        activityId: o.activity.id,
        fireAt: o.start - mins * MINUTE,
        title: o.activity.title,
        body: mins === 0 ? `Dimulai sekarang · ${formatTime(o.start, fmt)}` : `Mulai ${formatTime(o.start, fmt)} · ${mins} menit lagi`,
      };
    })
    .filter((r) => r.fireAt > now)
    .sort((a, b) => a.fireAt - b.fireAt)
    .slice(0, MAX_SCHEDULED);
}
