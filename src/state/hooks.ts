import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { expandAll } from '../domain/recurrence';
import type { ExternalEvent, Occurrence } from '../domain/types';
import { useApp } from './AppContext';

/**
 * Jam sekarang yang ikut berdetak tiap menit dan langsung diperbarui saat
 * aplikasi kembali aktif — dasar semua status otomatis.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(Date.now());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return now;
}

export function useOccurrences(start: number, end: number): Occurrence[] {
  const { activities } = useApp();
  return useMemo(() => expandAll(activities, start, end), [activities, start, end]);
}

export interface ExternalEventsState {
  events: ExternalEvent[];
  loading: boolean;
  error: string | null;
  reload(): void;
}

/** Event dari kalender HP yang dipilih, tanpa event milik Dayflow sendiri. */
export function useExternalEvents(start: number, end: number): ExternalEventsState {
  const { gateway, visibleCalendars, calendarPermission, activities } = useApp();
  const [events, setEvents] = useState<ExternalEvent[]>([]);
  // kunci permintaan terakhir yang sudah selesai; loading = kunci sekarang belum selesai
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const ownIds = useMemo(() => new Set(activities.flatMap((a) => a.externalEventIds)), [activities]);
  const calKey = visibleCalendars.map((c) => c.id).join('|');

  const enabled = calendarPermission === 'granted' && visibleCalendars.length > 0;
  const requestKey = `${start}|${end}|${calKey}|${nonce}`;

  useEffect(() => {
    let alive = true;
    if (!enabled) return;
    gateway
      .listEvents(visibleCalendars, start, end)
      .then((list) => {
        if (!alive) return;
        setEvents(list);
        setError(null);
      })
      .catch(() => alive && setError('Jadwal dari kalender HP tidak bisa dimuat.'))
      .finally(() => alive && setDoneKey(requestKey));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, requestKey, start, end, calKey, calendarPermission, nonce, gateway]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const filtered = useMemo(() => (enabled ? events.filter((e) => !ownIds.has(e.id)) : []), [enabled, events, ownIds]);
  return { events: filtered, loading: enabled && doneKey !== requestKey, error: enabled ? error : null, reload };
}
