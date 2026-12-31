import * as Calendar from 'expo-calendar';
import type { DeviceCalendar, ExternalEvent, PermissionState } from '../domain/types';
import type { EventSpec } from './eventSpecs';
import { CalendarError, type CalendarGateway } from './gateway';

const FREQ = {
  daily: Calendar.Frequency.DAILY,
  weekly: Calendar.Frequency.WEEKLY,
  monthly: Calendar.Frequency.MONTHLY,
} as const;

function toPermission(r: { status: string; granted: boolean }): PermissionState {
  if (r.granted) return 'granted';
  return r.status === 'undetermined' ? 'undetermined' : 'denied';
}

function toDetails(spec: EventSpec) {
  return {
    title: spec.title,
    startDate: spec.startDate,
    endDate: spec.endDate,
    timeZone: spec.timeZone,
    notes: spec.notes,
    location: spec.location,
    alarms: [],
    recurrenceRule: spec.recurrence
      ? {
          frequency: FREQ[spec.recurrence.frequency],
          interval: spec.recurrence.interval,
          // iOS: 1 = Minggu; Dayflow: 0 = Minggu
          ...(spec.recurrence.weekdays
            ? { daysOfTheWeek: spec.recurrence.weekdays.map((d) => ({ dayOfTheWeek: (d + 1) as Calendar.DayOfTheWeek })) }
            : {}),
        }
      : null,
  };
}

const toMs = (v: string | Date) => (v instanceof Date ? v.getTime() : new Date(v).getTime());

export const expoCalendarGateway: CalendarGateway = {
  async getPermission() {
    return toPermission(await Calendar.getCalendarPermissions());
  },

  async requestPermission() {
    return toPermission(await Calendar.requestCalendarPermissions());
  },

  async listCalendars(): Promise<DeviceCalendar[]> {
    const cals = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    return cals.map((c) => ({
      id: c.id,
      title: c.title,
      sourceName: c.source?.name ?? 'Perangkat',
      color: c.color ?? '#64748B',
      readable: true,
      writable: !!c.allowsModifications,
      isPrimary: !!c.isPrimary,
    }));
  },

  async createEvent(calendarId, spec) {
    let cal: Calendar.ExpoCalendar;
    try {
      cal = await Calendar.ExpoCalendar.get(calendarId);
    } catch {
      throw new CalendarError('not_found', 'Kalender tujuan tidak ditemukan di HP.');
    }
    if (!cal.allowsModifications) throw new CalendarError('not_writable', 'Kalender tujuan hanya bisa dibaca.');
    const ev = await cal.createEvent(toDetails(spec));
    if (!ev?.id) throw new CalendarError('provider', 'Kalender HP tidak mengonfirmasi event.');
    return ev.id;
  },

  async updateEvent(eventId, spec) {
    let ev: Calendar.ExpoCalendarEvent;
    try {
      ev = await Calendar.ExpoCalendarEvent.get(eventId);
    } catch {
      throw new CalendarError('not_found', 'Event tidak ditemukan di kalender HP.');
    }
    await ev.update(toDetails(spec));
  },

  async deleteEvent(eventId) {
    let ev: Calendar.ExpoCalendarEvent;
    try {
      ev = await Calendar.ExpoCalendarEvent.get(eventId);
    } catch {
      return; // sudah tidak ada: anggap terhapus
    }
    await ev.delete();
  },

  async eventExists(eventId) {
    try {
      await Calendar.ExpoCalendarEvent.get(eventId);
      return true;
    } catch {
      return false;
    }
  },

  async listEvents(calendars, start, end): Promise<ExternalEvent[]> {
    if (!calendars.length) return [];
    const byId = new Map(calendars.map((c) => [c.id, c]));
    const events = await Calendar.listEvents(calendars.map((c) => c.id), new Date(start), new Date(end));
    return events.map((e) => {
      const cal = byId.get(e.calendarId);
      return {
        id: e.id,
        calendarId: e.calendarId,
        calendarTitle: cal?.title ?? '',
        color: cal?.color ?? '#64748B',
        title: e.title || '(Tanpa judul)',
        start: toMs(e.startDate),
        end: toMs(e.endDate),
        allDay: !!e.allDay,
      };
    });
  },

  async openEvent(eventId) {
    const ev = await Calendar.ExpoCalendarEvent.get(eventId);
    await ev.openInCalendar();
  },
};
