import type { CategoryId } from './types';

export interface Category {
  id: CategoryId;
  label: string;
  /** Titik/garis warna (UI component, ≥3:1). */
  dot: string;
  /** Latar chip / blok kalender, mode terang. */
  bg: string;
  /** Teks di atas `bg`, ≥4.5:1. */
  fg: string;
  bgDark: string;
  fgDark: string;
}

export const CATEGORIES: Category[] = [
  { id: 'pribadi', label: 'Pribadi', dot: '#DB2777', bg: '#FCE8F1', fg: '#9D174D', bgDark: '#3B1A2B', fgDark: '#F9A8D4' },
  { id: 'kerja', label: 'Kerja', dot: '#0891B2', bg: '#E2F3F7', fg: '#155E75', bgDark: '#12313A', fgDark: '#7DD3E8' },
  { id: 'belajar', label: 'Belajar', dot: '#5267E8', bg: '#ECEFFD', fg: '#3346B8', bgDark: '#1F2550', fgDark: '#AEB9FF' },
  { id: 'olahraga', label: 'Olahraga', dot: '#16A34A', bg: '#E4F5EB', fg: '#166534', bgDark: '#14301F', fgDark: '#86EFAC' },
  { id: 'kuliah', label: 'Kuliah', dot: '#D97706', bg: '#FDF1DF', fg: '#8A3B07', bgDark: '#3A2710', fgDark: '#FCD34D' },
  { id: 'sosial', label: 'Sosial', dot: '#7C3AED', bg: '#F1EAFD', fg: '#5B21B6', bgDark: '#2A1B47', fgDark: '#C4B5FD' },
];

const NONE: Category = {
  id: 'pribadi',
  label: 'Tanpa kategori',
  dot: '#64748B',
  bg: '#EEF1F6',
  fg: '#334155',
  bgDark: '#252B38',
  fgDark: '#CBD5E1',
};

export function getCategory(id: CategoryId | null): Category {
  return CATEGORIES.find((c) => c.id === id) ?? NONE;
}
