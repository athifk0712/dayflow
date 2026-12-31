import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useApp } from '@/state/AppContext';
import { ActivityForm } from '@/ui/ActivityForm';
import { StateView } from '@/ui/components';

export default function EditActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activities, activitiesState } = useApp();
  const a = activities.find((x) => x.id === id);
  if (activitiesState === 'loading') return <StateView kind="loading" title="Memuat aktivitas…" />;
  if (!a) return <StateView kind="error" title="Aktivitas tidak ditemukan" message="Mungkin sudah dihapus." actionLabel="Kembali" onAction={() => router.back()} />;
  return (
    <ActivityForm
      editing={a}
      initial={{
        title: a.title,
        startAt: a.startAt,
        endAt: a.endAt,
        categoryId: a.categoryId,
        reminderMinutes: a.reminderMinutes,
        notes: a.notes,
        location: a.location,
        recurrence: a.recurrence,
        calendarId: a.calendarId,
      }}
    />
  );
}
