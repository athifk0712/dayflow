export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export type TimeFormat = '24' | '12';
export type WeekStart = 1 | 0; // 1 = Senin, 0 = Minggu

/** Awal hari lokal perangkat (aman terhadap pergantian DST). */
export function startOfDay(t: number | Date): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Tambah n hari kalender, mempertahankan jam dinding lokal. */
export function addDays(t: number, n: number): number {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export function addMonths(t: number, n: number): number {
  const d = new Date(t);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d.getTime();
}

export function startOfWeek(t: number, weekStart: WeekStart = 1): number {
  const d = new Date(startOfDay(t));
  const diff = (d.getDay() - weekStart + 7) % 7;
  return addDays(d.getTime(), -diff);
}

export function startOfMonth(t: number): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** Gabungkan tanggal dari `day` dengan jam & menit dari `time`, dalam zona waktu lokal. */
export function withTimeOf(day: number, time: number): number {
  const d = new Date(day);
  const t = new Date(time);
  d.setHours(t.getHours(), t.getMinutes(), 0, 0);
  return d.getTime();
}

/** Menit sejak tengah malam lokal. */
export function minutesOfDay(t: number): number {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatTime(t: number, fmt: TimeFormat = '24'): string {
  const d = new Date(t);
  const h = d.getHours();
  const m = pad(d.getMinutes());
  if (fmt === '12') {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}.${m} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return `${pad(h)}.${m}`;
}

export function formatRange(start: number, end: number, fmt: TimeFormat = '24'): string {
  return `${formatTime(start, fmt)}–${formatTime(end, fmt)}`;
}

/** "Kamis, 31 Desember" */
export function formatLongDate(t: number): string {
  const d = new Date(t);
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

/** "31 Des" */
export function formatShortDate(t: number): string {
  const d = new Date(t);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatDuration(ms: number): string {
  const mins = Math.round(ms / MINUTE);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} jam ${m} menit`;
  if (h) return `${h} jam`;
  return `${m} menit`;
}

/** Jam desimal Indonesia: 22.5 -> "22,5" */
export function formatHours(ms: number): string {
  const h = Math.round((ms / HOUR) * 10) / 10;
  return String(h).replace('.', ',');
}

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Slot 30 menit berikutnya dari `now`. */
export function nextHalfHour(now: number): number {
  const d = new Date(now);
  d.setSeconds(0, 0);
  const m = d.getMinutes();
  d.setMinutes(m < 30 ? 30 : 60);
  return d.getTime();
}

export function greetingFor(t: number): string {
  const h = new Date(t).getHours();
  if (h < 4) return 'Selamat malam';
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}
