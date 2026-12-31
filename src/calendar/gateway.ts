import type { DeviceCalendar, ExternalEvent, PermissionState } from '../domain/types';
import type { EventSpec } from './eventSpecs';

/**
 * Batas antara Dayflow dan kalender perangkat. Implementasi asli ada di
 * expoCalendarGateway.ts; di test dipakai versi palsu.
 */
export interface CalendarGateway {
  getPermission(): Promise<PermissionState>;
  requestPermission(): Promise<PermissionState>;
  listCalendars(): Promise<DeviceCalendar[]>;
  /** Mengembalikan ID event yang dikonfirmasi provider. */
  createEvent(calendarId: string, spec: EventSpec): Promise<string>;
  updateEvent(eventId: string, spec: EventSpec): Promise<void>;
  deleteEvent(eventId: string): Promise<void>;
  /** false bila event sudah tidak ada (misal dihapus dari aplikasi kalender). */
  eventExists(eventId: string): Promise<boolean>;
  listEvents(calendars: DeviceCalendar[], start: number, end: number): Promise<ExternalEvent[]>;
  openEvent(eventId: string): Promise<void>;
}

export class CalendarError extends Error {
  constructor(
    public code: 'permission' | 'not_writable' | 'not_found' | 'provider',
    message: string,
  ) {
    super(message);
  }
}

export function friendlySyncError(err: unknown): string {
  if (err instanceof CalendarError) return err.message;
  const msg = err instanceof Error ? err.message : String(err);
  if (/permission|denied|unauthori/i.test(msg)) return 'Izin kalender tidak diberikan.';
  return 'Kalender HP menolak perubahan. Coba lagi nanti.';
}
