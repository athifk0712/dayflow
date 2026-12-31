import type { Activity, ActivityInput, SyncStatus } from '../domain/types';

export interface SyncPatch {
  syncStatus: SyncStatus;
  syncError: string | null;
  externalEventIds?: string[];
  syncedCalendarId?: string | null;
}

export interface ActivityRepository {
  list(): Promise<Activity[]>;
  get(id: string): Promise<Activity | null>;
  create(input: ActivityInput): Promise<Activity>;
  update(id: string, input: ActivityInput): Promise<Activity>;
  remove(id: string): Promise<void>;
  setSync(id: string, patch: SyncPatch): Promise<void>;
  /** Event kalender HP yang gagal dihapus; dicoba lagi saat sinkron berikutnya. */
  addPendingDelete(eventId: string): Promise<void>;
  listPendingDeletes(): Promise<string[]>;
  clearPendingDelete(eventId: string): Promise<void>;
}
