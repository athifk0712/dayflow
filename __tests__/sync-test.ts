import { buildEventSpecs } from '../src/calendar/eventSpecs';
import type { CalendarGateway } from '../src/calendar/gateway';
import { deleteActivity, syncActivity, syncPending } from '../src/calendar/syncManager';
import type { ActivityRepository, SyncPatch } from '../src/data/repository';
import type { Activity, PermissionState } from '../src/domain/types';
import { planReminders } from '../src/notifications/reminderPlan';
import { at, makeActivity } from './fixtures';

function fakeGateway(opts: { perm?: PermissionState; failCreate?: number } = {}) {
  const events = new Map<string, { calendarId: string; title: string }>();
  let seq = 0;
  let creates = 0;
  const gw: CalendarGateway & { events: typeof events; createCalls: () => number } = {
    events,
    createCalls: () => creates,
    getPermission: async () => opts.perm ?? 'granted',
    requestPermission: async () => opts.perm ?? 'granted',
    listCalendars: async () => [],
    async createEvent(calendarId, spec) {
      creates++;
      if (opts.failCreate && creates === opts.failCreate) throw new Error('provider down');
      const id = `ev${++seq}`;
      events.set(id, { calendarId, title: spec.title });
      return id;
    },
    async updateEvent(id, spec) {
      const e = events.get(id);
      if (!e) throw new Error('not found');
      e.title = spec.title;
    },
    async deleteEvent(id) {
      events.delete(id);
    },
    eventExists: async (id) => events.has(id),
    listEvents: async () => [],
    openEvent: async () => {},
  };
  return gw;
}

function fakeRepo(initial: Activity) {
  let a: Activity | null = { ...initial };
  const pending = new Set<string>();
  const repo: ActivityRepository & { current: () => Activity | null } = {
    current: () => a,
    list: async () => (a ? [a] : []),
    get: async () => a,
    create: async () => a!,
    update: async () => a!,
    remove: async () => {
      a = null;
    },
    async setSync(_id, p: SyncPatch) {
      if (!a) return;
      a = {
        ...a,
        syncStatus: p.syncStatus,
        syncError: p.syncError,
        externalEventIds: p.externalEventIds ?? a.externalEventIds,
        syncedCalendarId: p.syncedCalendarId === undefined ? a.syncedCalendarId : p.syncedCalendarId,
      };
    },
    addPendingDelete: async (id) => void pending.add(id),
    listPendingDeletes: async () => [...pending],
    clearPendingDelete: async (id) => void pending.delete(id),
  };
  return repo;
}

describe('sinkron kalender', () => {
  it('membuat event dan menandai synced setelah dikonfirmasi', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity());
    const r = await syncActivity(repo.current()!, { gateway: gw, repo, platform: 'android' });
    expect(r.status).toBe('synced');
    expect(repo.current()!.externalEventIds).toEqual(['ev1']);
    expect(gw.events.size).toBe(1);
  });

  it('retry tidak membuat duplikat', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity());
    const deps = { gateway: gw, repo, platform: 'android' as const };
    await syncActivity(repo.current()!, deps);
    await syncActivity({ ...repo.current()!, title: 'Kuliah (pindah ruang)' }, deps);
    expect([...gw.events.values()][0].title).toBe('Kuliah (pindah ruang)');
    await syncActivity(repo.current()!, deps);
    expect(gw.events.size).toBe(1);
    expect(gw.createCalls()).toBe(1);
  });

  it('gagal di tengah jalan: ID yang sudah dibuat tetap disimpan, retry hanya membuat sisanya', async () => {
    const gw = fakeGateway({ failCreate: 3 });
    const repo = fakeRepo(makeActivity({ recurrence: { freq: 'weekdays' } }));
    const deps = { gateway: gw, repo, platform: 'android' as const };
    const r1 = await syncActivity(repo.current()!, deps);
    expect(r1.status).toBe('failed');
    expect(repo.current()!.externalEventIds.filter(Boolean)).toHaveLength(2);
    const r2 = await syncActivity(repo.current()!, deps);
    expect(r2.status).toBe('synced');
    expect(gw.events.size).toBe(5); // Sen–Jum, tanpa duplikat
  });

  it('tanpa izin: gagal dengan pesan jelas, tidak pernah "synced"', async () => {
    const gw = fakeGateway({ perm: 'denied' });
    const repo = fakeRepo(makeActivity());
    const r = await syncActivity(repo.current()!, { gateway: gw, repo, platform: 'ios' });
    expect(r.status).toBe('failed');
    expect(r.error).toMatch(/Izin kalender/);
    expect(gw.events.size).toBe(0);
  });

  it('"Hanya di Dayflow" tidak menyentuh kalender HP', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity({ calendarId: null }));
    const r = await syncActivity(repo.current()!, { gateway: gw, repo, platform: 'ios' });
    expect(r.status).toBe('local');
    expect(gw.createCalls()).toBe(0);
  });

  it('event yang dihapus dari aplikasi kalender dibuat ulang', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity());
    const deps = { gateway: gw, repo, platform: 'android' as const };
    await syncActivity(repo.current()!, deps);
    gw.events.clear();
    await syncActivity(repo.current()!, deps);
    expect(gw.events.size).toBe(1);
  });

  it('pindah kalender tujuan: event lama dihapus, baru dibuat di kalender baru', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity());
    const deps = { gateway: gw, repo, platform: 'android' as const };
    await syncActivity(repo.current()!, deps);
    await syncActivity({ ...repo.current()!, calendarId: 'cal-2' }, deps);
    expect([...gw.events.values()].map((e) => e.calendarId)).toEqual(['cal-2']);
  });

  it('hapus aktivitas menghapus event; tanpa izin, penghapusan ditunda lalu diproses', async () => {
    const gw = fakeGateway();
    const repo = fakeRepo(makeActivity());
    await syncActivity(repo.current()!, { gateway: gw, repo, platform: 'android' });
    const a = repo.current()!;
    const denied = { ...gw, getPermission: async () => 'denied' as const };
    const res = await deleteActivity(a, { gateway: denied, repo, platform: 'android' });
    expect(res.calendarCleanup).toBe('deferred');
    expect(repo.current()).toBeNull();
    expect(gw.events.size).toBe(1);
    await syncPending([], { gateway: gw, repo, platform: 'android' });
    expect(gw.events.size).toBe(0);
    expect(await repo.listPendingDeletes()).toEqual([]);
  });
});

describe('spesifikasi event', () => {
  const a = makeActivity({ startAt: at(31, 7), endAt: at(31, 8), recurrence: { freq: 'weekdays' } }); // Kamis
  it('iOS: satu event dengan pola hari', () => {
    const s = buildEventSpecs(a, 'ios');
    expect(s).toHaveLength(1);
    expect(s[0].recurrence?.weekdays).toEqual([1, 2, 3, 4, 5]);
  });
  it('Android: satu event mingguan per hari, mulai pada hari itu', () => {
    const s = buildEventSpecs(a, 'android');
    expect(s).toHaveLength(5);
    expect(s.map((x) => x.startDate.getDay()).sort()).toEqual([1, 2, 3, 4, 5]);
    s.forEach((x) => expect(x.startDate.getTime()).toBeGreaterThanOrEqual(at(31, 7)));
  });
});

describe('rencana pengingat', () => {
  it('hanya pengingat yang belum lewat, berurutan', () => {
    const acts = [
      makeActivity({ id: 'x', startAt: at(31, 9), endAt: at(31, 10), reminderMinutes: 15 }),
      makeActivity({ id: 'y', startAt: at(31, 13), endAt: at(31, 15), reminderMinutes: 30 }),
      makeActivity({ id: 'z', startAt: at(31, 16), endAt: at(31, 17), reminderMinutes: null }),
    ];
    const plan = planReminders(acts, at(31, 9, 50));
    expect(plan.map((p) => p.activityId)).toEqual(['y']);
    expect(plan[0].fireAt).toBe(at(31, 12, 30));
  });
  it('aktivitas berulang dibatasi dan tidak ganda', () => {
    const acts = [makeActivity({ startAt: at(31, 7), endAt: at(31, 8), reminderMinutes: 5, recurrence: { freq: 'daily' } })];
    const plan = planReminders(acts, at(31, 6));
    expect(plan).toHaveLength(14);
    expect(new Set(plan.map((p) => p.fireAt)).size).toBe(14);
  });
});
