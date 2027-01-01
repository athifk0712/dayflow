import { useSQLiteContext } from 'expo-sqlite';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { expoCalendarGateway } from '../calendar/expoCalendarGateway';
import type { CalendarGateway } from '../calendar/gateway';
import { deleteActivity, syncActivity, syncPending, type DeleteResult, type SyncResult } from '../calendar/syncManager';
import { createSqliteRepository, readSetting, writeSetting } from '../data/db';
import type { TimeFormat, WeekStart } from '../domain/time';
import type { Activity, ActivityInput, DeviceCalendar, PermissionState } from '../domain/types';
import {
  applyReminderPlan,
  getNotificationPermission,
  requestNotificationPermission,
} from '../notifications/notificationService';
import { planReminders } from '../notifications/reminderPlan';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  weekStart: WeekStart;
  timeFormat: TimeFormat;
  /** null = belum pernah diatur: semua kalender yang bisa dibaca ditampilkan. */
  visibleCalendarIds: string[] | null;
  /** Kalender tujuan default untuk aktivitas baru (harus writable). */
  defaultCalendarId: string | null;
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  weekStart: 1,
  timeFormat: '24',
  visibleCalendarIds: null,
  defaultCalendarId: null,
};

export type LoadState = 'loading' | 'ready' | 'error';

interface CalendarsState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  items: DeviceCalendar[];
  error: string | null;
}

interface AppValue {
  activitiesState: LoadState;
  activitiesError: string | null;
  activities: Activity[];
  settings: Settings;
  calendarPermission: PermissionState | 'checking';
  notificationPermission: PermissionState | 'checking';
  calendars: CalendarsState;
  visibleCalendars: DeviceCalendar[];
  writableCalendars: DeviceCalendar[];
  gateway: CalendarGateway;
  reloadActivities(): Promise<void>;
  saveActivity(input: ActivityInput, id?: string): Promise<{ activity: Activity; sync: SyncResult }>;
  retrySync(id: string): Promise<SyncResult>;
  removeActivity(activity: Activity): Promise<DeleteResult>;
  resyncAll(): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  requestCalendarAccess(): Promise<PermissionState>;
  requestNotificationAccess(): Promise<PermissionState>;
  refreshCalendars(): Promise<void>;
}

const Ctx = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp harus dipakai di dalam AppProvider');
  return v;
}

const platform = Platform.OS === 'ios' ? 'ios' : 'android';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const repo = useMemo(() => createSqliteRepository(db), [db]);
  const gateway = expoCalendarGateway;
  const deps = useMemo(() => ({ gateway, repo, platform: platform as 'ios' | 'android' }), [gateway, repo]);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [activitiesState, setActivitiesState] = useState<LoadState>('loading');
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [calendarPermission, setCalendarPermission] = useState<PermissionState | 'checking'>('checking');
  const [notificationPermission, setNotificationPermission] = useState<PermissionState | 'checking'>('checking');
  const [calendars, setCalendars] = useState<CalendarsState>({ status: 'idle', items: [], error: null });
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const reloadActivities = useCallback(async () => {
    try {
      const list = await repo.list();
      setActivities(list);
      setActivitiesState('ready');
      setActivitiesError(null);
      return list;
    } catch {
      setActivitiesState('error');
      setActivitiesError('Data aktivitas tidak bisa dibaca dari penyimpanan HP.');
      return null;
    }
  }, [repo]);

  const reschedule = useCallback(async (list: Activity[]) => {
    try {
      await applyReminderPlan(planReminders(list, Date.now(), settingsRef.current.timeFormat));
    } catch {
      // notifikasi gagal dijadwalkan tidak boleh menggagalkan penyimpanan
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      setSettings(next);
      await Promise.all(Object.entries(patch).map(([k, v]) => writeSetting(db, k, v)));
    },
    [db],
  );

  const refreshCalendars = useCallback(async () => {
    const perm = await gateway.getPermission().catch(() => 'denied' as const);
    setCalendarPermission(perm);
    if (perm !== 'granted') {
      setCalendars({ status: 'idle', items: [], error: null });
      return;
    }
    setCalendars((c) => ({ ...c, status: 'loading', error: null }));
    try {
      const items = await gateway.listCalendars();
      setCalendars({ status: 'ready', items, error: null });
      // Pilih kalender tujuan default sekali, lalu diingat.
      const cur = settingsRef.current.defaultCalendarId;
      const writable = items.filter((c) => c.writable);
      if (!cur || !writable.some((c) => c.id === cur)) {
        const pick = writable.find((c) => c.isPrimary) ?? writable[0];
        if (pick || cur) await updateSettings({ defaultCalendarId: pick?.id ?? null });
      }
    } catch {
      setCalendars({ status: 'error', items: [], error: 'Daftar kalender HP tidak bisa dimuat.' });
    }
  }, [gateway, updateSettings]);

  // Muat awal
  useEffect(() => {
    (async () => {
      const loaded: Settings = { ...DEFAULT_SETTINGS };
      for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
        (loaded as any)[k] = await readSetting(db, k, DEFAULT_SETTINGS[k]);
      }
      setSettings(loaded);
      settingsRef.current = loaded;
      const list = await reloadActivities();
      setNotificationPermission(await getNotificationPermission().catch(() => 'denied' as const));
      await refreshCalendars();
      if (list) {
        await syncPending(list, deps).catch(() => {});
        const fresh = await reloadActivities();
        if (fresh) await reschedule(fresh);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kembali dari background: cek ulang izin (bisa dicabut), sinkron yang tertunda, jadwalkan ulang pengingat (zona waktu bisa berubah).
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (s) => {
      if (s !== 'active') return;
      setNotificationPermission(await getNotificationPermission().catch(() => 'denied' as const));
      await refreshCalendars();
      const list = await reloadActivities();
      if (list) {
        await syncPending(list, deps).catch(() => {});
        const fresh = await reloadActivities();
        if (fresh) await reschedule(fresh);
      }
    });
    return () => sub.remove();
  }, [deps, refreshCalendars, reloadActivities, reschedule]);

  const saveActivity = useCallback(
    async (input: ActivityInput, id?: string) => {
      const saved = id ? await repo.update(id, input) : await repo.create(input);
      const sync = await syncActivity(saved, deps);
      const list = (await reloadActivities()) ?? [];
      await reschedule(list);
      return { activity: list.find((a) => a.id === saved.id) ?? saved, sync };
    },
    [repo, deps, reloadActivities, reschedule],
  );

  const retrySync = useCallback(
    async (id: string) => {
      const a = await repo.get(id);
      if (!a) return { status: 'failed' as const, error: 'Aktivitas tidak ditemukan.' };
      const r = await syncActivity(a, deps);
      await reloadActivities();
      return r;
    },
    [repo, deps, reloadActivities],
  );

  const removeActivity = useCallback(
    async (activity: Activity) => {
      const r = await deleteActivity(activity, deps);
      const list = (await reloadActivities()) ?? [];
      await reschedule(list);
      return r;
    },
    [deps, reloadActivities, reschedule],
  );

  const resyncAll = useCallback(async () => {
    const list = (await reloadActivities()) ?? [];
    await syncPending(list, deps);
    await reloadActivities();
  }, [deps, reloadActivities]);

  const requestCalendarAccess = useCallback(async () => {
    const p = await gateway.requestPermission().catch(() => 'denied' as const);
    setCalendarPermission(p);
    await refreshCalendars();
    if (p === 'granted') await resyncAll();
    return p;
  }, [gateway, refreshCalendars, resyncAll]);

  const requestNotificationAccess = useCallback(async () => {
    const p = await requestNotificationPermission().catch(() => 'denied' as const);
    setNotificationPermission(p);
    if (p === 'granted') await reschedule(activities);
    return p;
  }, [activities, reschedule]);

  const visibleCalendars = useMemo(() => {
    const ids = settings.visibleCalendarIds;
    return calendars.items.filter((c) => (ids === null ? true : ids.includes(c.id)));
  }, [calendars.items, settings.visibleCalendarIds]);

  const writableCalendars = useMemo(() => calendars.items.filter((c) => c.writable), [calendars.items]);

  const value: AppValue = {
    activitiesState,
    activitiesError,
    activities,
    settings,
    calendarPermission,
    notificationPermission,
    calendars,
    visibleCalendars,
    writableCalendars,
    gateway,
    reloadActivities: async () => void (await reloadActivities()),
    saveActivity,
    retrySync,
    removeActivity,
    resyncAll,
    updateSettings,
    requestCalendarAccess,
    requestNotificationAccess,
    refreshCalendars,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
