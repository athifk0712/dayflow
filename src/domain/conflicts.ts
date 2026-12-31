import { HOUR, MINUTE, startOfDay } from './time';

export interface BusySlot {
  id: string;
  title: string;
  start: number;
  end: number;
  /** true = event dari kalender HP */
  external: boolean;
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/** Jadwal lain yang bertabrakan dengan rentang kandidat. */
export function findConflicts(start: number, end: number, busy: BusySlot[], excludeId?: string): BusySlot[] {
  return busy
    .filter((b) => b.id !== excludeId && overlaps(start, end, b.start, b.end))
    .sort((a, b) => a.start - b.start);
}

/**
 * Saran slot kosong di hari yang sama (06.00–22.00, kelipatan 30 menit)
 * dengan durasi yang sama, diurutkan dari yang paling dekat ke waktu semula.
 * Tidak pernah mengubah jadwal lain.
 */
export function suggestFreeSlots(
  start: number,
  end: number,
  busy: BusySlot[],
  opts: { excludeId?: string; dayStartHour?: number; dayEndHour?: number; limit?: number; notBefore?: number } = {},
): { start: number; end: number }[] {
  const { excludeId, dayStartHour = 6, dayEndHour = 22, limit = 3, notBefore } = opts;
  const duration = end - start;
  const day = startOfDay(start);
  const others = busy.filter((b) => b.id !== excludeId);
  const candidates: { start: number; end: number }[] = [];
  for (let t = day + dayStartHour * HOUR; t + duration <= day + dayEndHour * HOUR; t += 30 * MINUTE) {
    if (notBefore !== undefined && t < notBefore) continue;
    if (t === start) continue;
    if (others.some((b) => overlaps(t, t + duration, b.start, b.end))) continue;
    candidates.push({ start: t, end: t + duration });
  }
  return candidates.sort((a, b) => Math.abs(a.start - start) - Math.abs(b.start - start)).slice(0, limit).sort((a, b) => a.start - b.start);
}

export interface LaidOut<T> {
  item: T;
  column: number;
  columns: number;
}

/**
 * Tata letak blok kalender yang bertumpuk: blok yang saling beririsan
 * dibagi ke beberapa kolom berdampingan agar tidak saling menutupi.
 */
export function layoutOverlaps<T extends { start: number; end: number }>(items: T[]): LaidOut<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const result: LaidOut<T>[] = [];
  let cluster: LaidOut<T>[] = [];
  let clusterEnd = -Infinity;
  let colEnds: number[] = [];

  const flush = () => {
    const n = colEnds.length;
    cluster.forEach((c) => (c.columns = n));
    result.push(...cluster);
    cluster = [];
    colEnds = [];
  };

  for (const item of sorted) {
    if (item.start >= clusterEnd && cluster.length) flush();
    let col = colEnds.findIndex((e) => e <= item.start);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(item.end);
    } else {
      colEnds[col] = item.end;
    }
    cluster.push({ item, column: col, columns: 1 });
    clusterEnd = Math.max(clusterEnd === -Infinity ? item.end : clusterEnd, item.end);
  }
  if (cluster.length) flush();
  return result;
}
