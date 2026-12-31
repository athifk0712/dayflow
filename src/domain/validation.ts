import type { ActivityInput } from './types';

export interface ValidationErrors {
  title?: string;
  time?: string;
  reminder?: string;
  recurrence?: string;
}

export function validateActivity(input: ActivityInput): ValidationErrors {
  const e: ValidationErrors = {};
  if (!input.title.trim()) e.title = 'Nama aktivitas wajib diisi.';
  if (input.title.length > 200) e.title = 'Nama aktivitas maksimal 200 karakter.';
  if (!Number.isFinite(input.startAt) || !Number.isFinite(input.endAt)) e.time = 'Waktu tidak valid.';
  else if (input.endAt <= input.startAt) e.time = 'Jam selesai harus setelah jam mulai.';
  else if (input.endAt - input.startAt > 24 * 60 * 60_000) e.time = 'Durasi maksimal 24 jam.';
  if (input.reminderMinutes !== null && (!Number.isInteger(input.reminderMinutes) || input.reminderMinutes < 0 || input.reminderMinutes > 7 * 24 * 60)) {
    e.reminder = 'Pengingat harus 0–10080 menit.';
  }
  if (input.recurrence.freq === 'custom' && !(input.recurrence.days && input.recurrence.days.length)) {
    e.recurrence = 'Pilih minimal satu hari.';
  }
  return e;
}

export function hasErrors(e: ValidationErrors): boolean {
  return Object.keys(e).length > 0;
}
