import { addDays, startOfDay, withTimeOf, DAY_SHORT } from './time';
import type { Activity, Occurrence, Recurrence, Weekday } from './types';

export const NO_RECURRENCE: Recurrence = { freq: 'none' };

/** Hari-hari dalam seminggu yang dipakai pola (null = bukan pola per hari). */
export function weekdaysOf(rule: Recurrence, anchor: number): Weekday[] | null {
  switch (rule.freq) {
    case 'weekdays':
      return [1, 2, 3, 4, 5];
    case 'weekends':
      return [0, 6];
    case 'weekly':
      return [new Date(anchor).getDay() as Weekday];
    case 'custom':
      return rule.days && rule.days.length ? [...rule.days].sort() : [new Date(anchor).getDay() as Weekday];
    default:
      return null;
  }
}

/** Apakah pola berulang jatuh pada hari `day` (awal hari lokal)? */
export function occursOnDay(rule: Recurrence, anchorStart: number, day: number): boolean {
  const anchorDay = startOfDay(anchorStart);
  if (day < anchorDay) return false;
  if (rule.freq === 'none') return day === anchorDay;
  if (rule.freq === 'daily') return true;
  if (rule.freq === 'monthly') return new Date(day).getDate() === new Date(anchorStart).getDate();
  const days = weekdaysOf(rule, anchorStart);
  return !!days && days.includes(new Date(day).getDay() as Weekday);
}

/**
 * Semua kemunculan aktivitas yang beririsan dengan [rangeStart, rangeEnd).
 * Jam dinding lokal dipertahankan (07.00 tetap 07.00 setelah DST/ganti zona).
 */
export function expandOccurrences(activity: Activity, rangeStart: number, rangeEnd: number): Occurrence[] {
  const duration = activity.endAt - activity.startAt;
  const rule = activity.recurrence;
  if (rule.freq === 'none') {
    if (activity.endAt > rangeStart && activity.startAt < rangeEnd) {
      return [{ key: `${activity.id}@${activity.startAt}`, activity, start: activity.startAt, end: activity.endAt }];
    }
    return [];
  }
  const out: Occurrence[] = [];
  // mulai sehari sebelum range agar kemunculan yang melewati tengah malam ikut terhitung
  let day = Math.max(startOfDay(activity.startAt), startOfDay(addDays(rangeStart, -1)));
  let guard = 0;
  while (day < rangeEnd && guard++ < 400) {
    if (occursOnDay(rule, activity.startAt, day)) {
      const start = withTimeOf(day, activity.startAt);
      const end = start + duration;
      if (end > rangeStart && start < rangeEnd) {
        out.push({ key: `${activity.id}@${start}`, activity, start, end });
      }
    }
    day = addDays(day, 1);
  }
  return out;
}

export function expandAll(activities: Activity[], rangeStart: number, rangeEnd: number): Occurrence[] {
  return activities
    .flatMap((a) => expandOccurrences(a, rangeStart, rangeEnd))
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

export function describeRecurrence(rule: Recurrence, anchor: number): string {
  switch (rule.freq) {
    case 'none':
      return 'Tidak berulang';
    case 'daily':
      return 'Setiap hari';
    case 'weekdays':
      return 'Setiap hari kerja (Sen–Jum)';
    case 'weekends':
      return 'Setiap akhir pekan';
    case 'weekly':
      return `Setiap ${DAY_SHORT[new Date(anchor).getDay()]}`;
    case 'monthly':
      return `Setiap bulan, tanggal ${new Date(anchor).getDate()}`;
    case 'custom': {
      const days = weekdaysOf(rule, anchor) ?? [];
      const order = [1, 2, 3, 4, 5, 6, 0];
      return 'Setiap ' + order.filter((d) => days.includes(d as Weekday)).map((d) => DAY_SHORT[d]).join(', ');
    }
  }
}
