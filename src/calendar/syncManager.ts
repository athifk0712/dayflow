import type { ActivityRepository } from '../data/repository';
import type { Activity, SyncStatus } from '../domain/types';
import { buildEventSpecs, type Platform } from './eventSpecs';
import { friendlySyncError, type CalendarGateway } from './gateway';

export interface SyncDeps {
  gateway: CalendarGateway;
  repo: ActivityRepository;
  platform: Platform;
}

export interface SyncResult {
  status: SyncStatus;
  error: string | null;
}

/**
 * Sinkron satu arah Dayflow → kalender HP.
 *
 * Aturan anti-duplikat:
 * - ID event disimpan segera setelah provider mengonfirmasi tiap event.
 * - Retry selalu memperbarui event yang sudah punya ID, tidak membuat baru.
 * - Event baru hanya dibuat bila ID belum ada, atau event-nya terbukti sudah hilang.
 * - Status 'synced' hanya ditulis setelah semua operasi provider berhasil.
 */
export async function syncActivity(activity: Activity, deps: SyncDeps): Promise<SyncResult> {
  const { gateway, repo, platform } = deps;
  let ids = [...activity.externalEventIds];

  try {
    // Kalender tujuan dihapus atau dipindah: bersihkan event lama.
    if (ids.length && activity.syncedCalendarId && activity.syncedCalendarId !== activity.calendarId) {
      ids = await deleteEvents(ids, deps);
      await repo.setSync(activity.id, { syncStatus: 'pending', syncError: null, externalEventIds: ids, syncedCalendarId: null });
    }

    if (!activity.calendarId) {
      await repo.setSync(activity.id, { syncStatus: 'local', syncError: null, externalEventIds: ids, syncedCalendarId: null });
      return { status: 'local', error: null };
    }

    const perm = await gateway.getPermission();
    if (perm !== 'granted') {
      const error = 'Izin kalender belum diberikan. Aktivitas tetap tersimpan di Dayflow.';
      await repo.setSync(activity.id, { syncStatus: 'failed', syncError: error });
      return { status: 'failed', error };
    }

    const specs = buildEventSpecs(activity, platform);

    // Jumlah event berubah (pola berulang diubah): ganti semua.
    if (ids.length && ids.length !== specs.length) {
      ids = await deleteEvents(ids, deps);
      await repo.setSync(activity.id, { syncStatus: 'pending', syncError: null, externalEventIds: ids });
    }

    for (let i = 0; i < specs.length; i++) {
      const existing = ids[i];
      if (existing && (await gateway.eventExists(existing))) {
        await gateway.updateEvent(existing, specs[i]);
      } else {
        const newId = await gateway.createEvent(activity.calendarId, specs[i]);
        ids[i] = newId;
        // simpan langsung agar retry berikutnya tidak membuat duplikat
        await repo.setSync(activity.id, {
          syncStatus: 'pending',
          syncError: null,
          externalEventIds: ids,
          syncedCalendarId: activity.calendarId,
        });
      }
    }

    await repo.setSync(activity.id, {
      syncStatus: 'synced',
      syncError: null,
      externalEventIds: ids,
      syncedCalendarId: activity.calendarId,
    });
    return { status: 'synced', error: null };
  } catch (err) {
    const error = friendlySyncError(err);
    await repo.setSync(activity.id, { syncStatus: 'failed', syncError: error, externalEventIds: ids });
    return { status: 'failed', error };
  }
}

/** Hapus event; yang gagal dicatat untuk dicoba lagi. Mengembalikan array kosong. */
async function deleteEvents(ids: string[], { gateway, repo }: SyncDeps): Promise<string[]> {
  for (const id of ids) {
    try {
      await gateway.deleteEvent(id);
    } catch {
      await repo.addPendingDelete(id);
    }
  }
  return [];
}

export interface DeleteResult {
  calendarCleanup: 'done' | 'deferred' | 'none';
}

/** Hapus aktivitas: data lokal selalu dihapus; event HP dihapus bila bisa, jika tidak ditunda. */
export async function deleteActivity(activity: Activity, deps: SyncDeps): Promise<DeleteResult> {
  const { gateway, repo } = deps;
  let deferred = false;
  if (activity.externalEventIds.length) {
    const perm = await gateway.getPermission().catch(() => 'denied' as const);
    for (const id of activity.externalEventIds) {
      try {
        if (perm !== 'granted') throw new Error('no permission');
        await gateway.deleteEvent(id);
      } catch {
        deferred = true;
        await repo.addPendingDelete(id);
      }
    }
  }
  await repo.remove(activity.id);
  return { calendarCleanup: activity.externalEventIds.length ? (deferred ? 'deferred' : 'done') : 'none' };
}

/** Coba lagi semua yang belum tersinkron + penghapusan yang tertunda. */
export async function syncPending(activities: Activity[], deps: SyncDeps): Promise<void> {
  if ((await deps.gateway.getPermission().catch(() => 'denied')) !== 'granted') return;
  for (const id of await deps.repo.listPendingDeletes()) {
    try {
      await deps.gateway.deleteEvent(id);
      await deps.repo.clearPendingDelete(id);
    } catch {
      // biarkan untuk percobaan berikutnya
    }
  }
  for (const a of activities) {
    if (a.syncStatus === 'pending' || a.syncStatus === 'failed') {
      await syncActivity(a, deps);
    }
  }
}
