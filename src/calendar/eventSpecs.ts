import { addDays, startOfDay, withTimeOf } from '../domain/time';
import { weekdaysOf } from '../domain/recurrence';
import type { Activity, Weekday } from '../domain/types';

export type Platform = 'ios' | 'android';

export interface EventRecurrenceSpec {
  frequency: 'daily' | 'weekly' | 'monthly';
  interval: 1;
  /** Hanya dipakai di iOS. 0 = Minggu. */
  weekdays?: Weekday[];
}

export interface EventSpec {
  title: string;
  startDate: Date;
  endDate: Date;
  timeZone: string;
  notes: string;
  location: string;
  recurrence: EventRecurrenceSpec | null;
}

/**
 * Ubah satu aktivitas Dayflow menjadi spesifikasi event kalender HP.
 *
 * iOS (EventKit) mendukung pola hari (daysOfTheWeek), jadi 1 aktivitas = 1 event.
 * Android lewat expo-calendar tidak mendukung daysOfTheWeek, jadi pola seperti
 * "hari kerja" dipecah menjadi satu event mingguan per hari. Dengan begitu
 * kalender HP tetap menampilkan jadwal yang benar, tanpa duplikat.
 *
 * Event dibuat tanpa alarm: pengingat dikirim oleh notifikasi Dayflow agar
 * pengguna tidak mendapat notifikasi ganda.
 */
export function buildEventSpecs(activity: Activity, platform: Platform): EventSpec[] {
  const base = {
    title: activity.title,
    timeZone: activity.timezone,
    notes: activity.notes,
    location: activity.location,
  };
  const duration = activity.endAt - activity.startAt;
  const rule = activity.recurrence;
  const single = (start: number, recurrence: EventRecurrenceSpec | null): EventSpec => ({
    ...base,
    startDate: new Date(start),
    endDate: new Date(start + duration),
    recurrence,
  });

  switch (rule.freq) {
    case 'none':
      return [single(activity.startAt, null)];
    case 'daily':
      return [single(activity.startAt, { frequency: 'daily', interval: 1 })];
    case 'monthly':
      return [single(activity.startAt, { frequency: 'monthly', interval: 1 })];
    case 'weekly':
      return [single(activity.startAt, { frequency: 'weekly', interval: 1 })];
    default: {
      const days = weekdaysOf(rule, activity.startAt) ?? [];
      if (platform === 'ios') {
        const first = firstOnOrAfter(activity.startAt, days);
        return [single(first, { frequency: 'weekly', interval: 1, weekdays: days })];
      }
      return days.map((d) => single(firstOnOrAfter(activity.startAt, [d]), { frequency: 'weekly', interval: 1 }));
    }
  }
}

/** Kemunculan pertama (jam yang sama) pada salah satu `days`, mulai dari hari `anchor`. */
export function firstOnOrAfter(anchor: number, days: Weekday[]): number {
  let day = startOfDay(anchor);
  for (let i = 0; i < 7; i++) {
    if (days.includes(new Date(day).getDay() as Weekday)) return withTimeOf(day, anchor);
    day = addDays(day, 1);
  }
  return anchor;
}
