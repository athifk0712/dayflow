export type CategoryId = 'pribadi' | 'kerja' | 'belajar' | 'olahraga' | 'kuliah' | 'sosial';

/** 0 = Minggu ... 6 = Sabtu (sama dengan Date.getDay()). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type RecurrenceFreq =
  | 'none'
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'weekly'
  | 'monthly'
  | 'custom';

export interface Recurrence {
  freq: RecurrenceFreq;
  /** Hanya untuk freq 'custom'. */
  days?: Weekday[];
}

/**
 * local   = tidak dikirim ke kalender HP (pengguna memilih "Hanya di Dayflow")
 * pending = belum dikonfirmasi oleh provider kalender
 * synced  = provider kalender sudah mengonfirmasi dan memberi ID event
 * failed  = percobaan terakhir gagal (lihat syncError)
 */
export type SyncStatus = 'local' | 'pending' | 'synced' | 'failed';

export interface Activity {
  id: string;
  title: string;
  /** epoch ms */
  startAt: number;
  /** epoch ms */
  endAt: number;
  /** Zona waktu IANA saat aktivitas dibuat. */
  timezone: string;
  categoryId: CategoryId | null;
  /** null = tanpa pengingat */
  reminderMinutes: number | null;
  notes: string;
  location: string;
  recurrence: Recurrence;
  /** Kalender tujuan; null = hanya di Dayflow. */
  calendarId: string | null;
  /** Kalender tempat event saat ini benar-benar berada. */
  syncedCalendarId: string | null;
  /** ID event di kalender HP. Lebih dari satu bila pola hari harus dipecah (Android). */
  externalEventIds: string[];
  syncStatus: SyncStatus;
  syncError: string | null;
  createdAt: number;
  updatedAt: number;
}

export type ActivityInput = Pick<
  Activity,
  | 'title'
  | 'startAt'
  | 'endAt'
  | 'categoryId'
  | 'reminderMinutes'
  | 'notes'
  | 'location'
  | 'recurrence'
  | 'calendarId'
>;

/** Satu kemunculan aktivitas pada tanggal tertentu (aktivitas berulang punya banyak). */
export interface Occurrence {
  key: string;
  activity: Activity;
  start: number;
  end: number;
}

/** Event yang dibaca dari kalender HP (bukan dibuat di Dayflow). */
export interface ExternalEvent {
  id: string;
  calendarId: string;
  calendarTitle: string;
  color: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
}

export interface DeviceCalendar {
  id: string;
  title: string;
  sourceName: string;
  color: string;
  /** Selalu true jika aplikasi diberi akses penuh: kalender ini bisa dibaca. */
  readable: boolean;
  /** Kalender bisa menerima event baru. */
  writable: boolean;
  isPrimary: boolean;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';
