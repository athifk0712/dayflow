import { useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { HOUR, nextHalfHour } from '@/domain/time';
import { useApp } from '@/state/AppContext';
import { ActivityForm } from '@/ui/ActivityForm';

export default function NewActivityScreen() {
  const { settings, calendarPermission, writableCalendars } = useApp();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const initial = useMemo(() => {
    const s = start && Number.isFinite(Number(start)) ? Number(start) : nextHalfHour(Date.now());
    const dest =
      calendarPermission === 'granted' && writableCalendars.some((c) => c.id === settings.defaultCalendarId)
        ? settings.defaultCalendarId
        : null;
    return {
      title: '',
      startAt: s,
      endAt: s + HOUR,
      categoryId: null,
      reminderMinutes: 15,
      notes: '',
      location: '',
      recurrence: { freq: 'none' as const },
      calendarId: dest,
    };
    // nilai awal dihitung sekali saat form dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ActivityForm initial={initial} />;
}
