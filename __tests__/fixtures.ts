import type { Activity } from '../src/domain/types';

/** Waktu lokal: at(31, 9, 30) = 31 Des 2026 09.30 */
export const at = (day: number, h: number, m = 0, month = 11, year = 2026) => new Date(year, month, day, h, m).getTime();

let n = 0;
export function makeActivity(p: Partial<Activity> = {}): Activity {
  n++;
  return {
    id: p.id ?? `a${n}`,
    title: 'Kuliah IMK',
    startAt: at(31, 13),
    endAt: at(31, 15),
    timezone: 'Asia/Jakarta',
    categoryId: 'kuliah',
    reminderMinutes: 15,
    notes: '',
    location: '',
    recurrence: { freq: 'none' },
    calendarId: 'cal-1',
    syncedCalendarId: null,
    externalEventIds: [],
    syncStatus: 'pending',
    syncError: null,
    createdAt: 0,
    updatedAt: 0,
    ...p,
  };
}
