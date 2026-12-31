import type { SQLiteDatabase } from 'expo-sqlite';
import { deviceTimezone } from '../domain/time';
import type { Activity, ActivityInput, CategoryId, Recurrence, SyncStatus } from '../domain/types';
import type { ActivityRepository, SyncPatch } from './repository';

export const DB_NAME = 'dayflow.db';
const SCHEMA_VERSION = 1;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        start_at INTEGER NOT NULL,
        end_at INTEGER NOT NULL,
        timezone TEXT NOT NULL,
        category_id TEXT,
        reminder_minutes INTEGER,
        notes TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        recurrence TEXT NOT NULL DEFAULT '{"freq":"none"}',
        calendar_id TEXT,
        synced_calendar_id TEXT,
        external_event_ids TEXT NOT NULL DEFAULT '[]',
        sync_status TEXT NOT NULL DEFAULT 'local',
        sync_error TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_activities_start ON activities(start_at);
      CREATE TABLE IF NOT EXISTS pending_deletes (
        event_id TEXT PRIMARY KEY NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  }
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

interface Row {
  id: string;
  title: string;
  start_at: number;
  end_at: number;
  timezone: string;
  category_id: string | null;
  reminder_minutes: number | null;
  notes: string;
  location: string;
  recurrence: string;
  calendar_id: string | null;
  synced_calendar_id: string | null;
  external_event_ids: string;
  sync_status: string;
  sync_error: string | null;
  created_at: number;
  updated_at: number;
}

function parseJson<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function fromRow(r: Row): Activity {
  return {
    id: r.id,
    title: r.title,
    startAt: r.start_at,
    endAt: r.end_at,
    timezone: r.timezone,
    categoryId: (r.category_id as CategoryId | null) ?? null,
    reminderMinutes: r.reminder_minutes,
    notes: r.notes,
    location: r.location,
    recurrence: parseJson<Recurrence>(r.recurrence, { freq: 'none' }),
    calendarId: r.calendar_id,
    syncedCalendarId: r.synced_calendar_id,
    externalEventIds: parseJson<string[]>(r.external_event_ids, []),
    syncStatus: r.sync_status as SyncStatus,
    syncError: r.sync_error,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function newId(): string {
  const rnd = () => Math.random().toString(36).slice(2, 10);
  return `act_${Date.now().toString(36)}_${rnd()}${rnd()}`;
}

export function createSqliteRepository(db: SQLiteDatabase): ActivityRepository {
  const get = async (id: string) => {
    const r = await db.getFirstAsync<Row>('SELECT * FROM activities WHERE id = ?', id);
    return r ? fromRow(r) : null;
  };
  return {
    async list() {
      const rows = await db.getAllAsync<Row>('SELECT * FROM activities ORDER BY start_at');
      return rows.map(fromRow);
    },
    get,
    async create(input: ActivityInput) {
      const now = Date.now();
      const id = newId();
      await db.runAsync(
        `INSERT INTO activities (id, title, start_at, end_at, timezone, category_id, reminder_minutes, notes, location,
          recurrence, calendar_id, synced_calendar_id, external_event_ids, sync_status, sync_error, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '[]', ?, NULL, ?, ?)`,
        id, input.title.trim(), input.startAt, input.endAt, deviceTimezone(), input.categoryId, input.reminderMinutes,
        input.notes.trim(), input.location.trim(), JSON.stringify(input.recurrence), input.calendarId,
        input.calendarId ? 'pending' : 'local', now, now,
      );
      return (await get(id))!;
    },
    async update(id: string, input: ActivityInput) {
      await db.runAsync(
        `UPDATE activities SET title = ?, start_at = ?, end_at = ?, timezone = ?, category_id = ?, reminder_minutes = ?,
          notes = ?, location = ?, recurrence = ?, calendar_id = ?, sync_status = ?, sync_error = NULL, updated_at = ?
         WHERE id = ?`,
        input.title.trim(), input.startAt, input.endAt, deviceTimezone(), input.categoryId, input.reminderMinutes,
        input.notes.trim(), input.location.trim(), JSON.stringify(input.recurrence), input.calendarId,
        input.calendarId ? 'pending' : 'local', Date.now(), id,
      );
      const a = await get(id);
      if (!a) throw new Error('Aktivitas tidak ditemukan.');
      return a;
    },
    async remove(id: string) {
      await db.runAsync('DELETE FROM activities WHERE id = ?', id);
    },
    async setSync(id: string, patch: SyncPatch) {
      const cur = await get(id);
      if (!cur) return;
      await db.runAsync(
        'UPDATE activities SET sync_status = ?, sync_error = ?, external_event_ids = ?, synced_calendar_id = ? WHERE id = ?',
        patch.syncStatus,
        patch.syncError,
        JSON.stringify(patch.externalEventIds ?? cur.externalEventIds),
        patch.syncedCalendarId === undefined ? cur.syncedCalendarId : patch.syncedCalendarId,
        id,
      );
    },
    async addPendingDelete(eventId: string) {
      await db.runAsync('INSERT OR IGNORE INTO pending_deletes (event_id, created_at) VALUES (?, ?)', eventId, Date.now());
    },
    async listPendingDeletes() {
      const rows = await db.getAllAsync<{ event_id: string }>('SELECT event_id FROM pending_deletes');
      return rows.map((r) => r.event_id);
    },
    async clearPendingDelete(eventId: string) {
      await db.runAsync('DELETE FROM pending_deletes WHERE event_id = ?', eventId);
    },
  };
}

export async function readSetting<T>(db: SQLiteDatabase, key: string, fallback: T): Promise<T> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return r ? parseJson<T>(r.value, fallback) : fallback;
}

export async function writeSetting(db: SQLiteDatabase, key: string, value: unknown): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}
