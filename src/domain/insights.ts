import { expandAll } from './recurrence';
import { addDays, HOUR } from './time';
import type { Activity, CategoryId } from './types';

export interface WeekInsights {
  totalMs: number;
  elapsedMs: number;
  perDay: { day: number; scheduledMs: number; elapsedMs: number }[];
  perCategory: { categoryId: CategoryId | null; scheduledMs: number }[];
  busiestDay: number | null;
  /** Waktu kosong dalam jendela 06.00–22.00 selama seminggu. */
  freeMs: number;
  count: number;
}

/** Gabungkan interval yang bertumpuk agar jam tidak terhitung dua kali. */
function mergedLength(intervals: [number, number][]): number {
  const s = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let cur: [number, number] | null = null;
  for (const iv of s) {
    if (!cur || iv[0] > cur[1]) {
      if (cur) total += cur[1] - cur[0];
      cur = [...iv];
    } else cur[1] = Math.max(cur[1], iv[1]);
  }
  if (cur) total += cur[1] - cur[0];
  return total;
}

/**
 * Ringkasan waktu terjadwal. "elapsed" = waktu jadwal yang sudah lewat,
 * bukan bukti aktivitas benar-benar dilakukan.
 */
export function computeWeekInsights(activities: Activity[], weekStart: number, now: number): WeekInsights {
  const occ = expandAll(activities, weekStart, addDays(weekStart, 7));
  const perDay = Array.from({ length: 7 }, (_, i) => {
    const ds = addDays(weekStart, i);
    const de = addDays(ds, 1);
    const ivs = occ.filter((o) => o.end > ds && o.start < de).map((o) => [Math.max(o.start, ds), Math.min(o.end, de)] as [number, number]);
    const past = ivs.map(([s, e]) => [s, Math.min(e, now)] as [number, number]).filter(([s, e]) => e > s);
    return { day: ds, scheduledMs: mergedLength(ivs), elapsedMs: mergedLength(past) };
  });
  const cats = new Map<CategoryId | null, number>();
  for (const o of occ) {
    const s = Math.max(o.start, weekStart);
    const e = Math.min(o.end, addDays(weekStart, 7));
    cats.set(o.activity.categoryId, (cats.get(o.activity.categoryId) ?? 0) + (e - s));
  }
  const totalMs = perDay.reduce((n, d) => n + d.scheduledMs, 0);
  const busiest = perDay.reduce<(typeof perDay)[number] | null>((b, d) => (d.scheduledMs > (b?.scheduledMs ?? 0) ? d : b), null);
  const window = perDay.reduce((n, d) => {
    const ws = d.day + 6 * HOUR;
    const we = d.day + 22 * HOUR;
    const ivs = occ.filter((o) => o.end > ws && o.start < we).map((o) => [Math.max(o.start, ws), Math.min(o.end, we)] as [number, number]);
    return n + (we - ws - mergedLength(ivs));
  }, 0);
  return {
    totalMs,
    elapsedMs: perDay.reduce((n, d) => n + d.elapsedMs, 0),
    perDay,
    perCategory: [...cats.entries()].map(([categoryId, scheduledMs]) => ({ categoryId, scheduledMs })).sort((a, b) => b.scheduledMs - a.scheduledMs),
    busiestDay: busiest?.day ?? null,
    freeMs: window,
    count: occ.length,
  };
}
