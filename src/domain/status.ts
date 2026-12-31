/**
 * Status otomatis berdasarkan waktu. Tidak ada status yang disimpan:
 * selalu dihitung ulang dari jam sekarang, jadi tetap benar setelah aplikasi
 * kembali dari background, ganti tanggal, atau ganti zona waktu.
 *
 * 'elapsed' (Lewat) berarti waktu jadwal sudah berakhir — BUKAN bukti bahwa
 * aktivitasnya benar-benar dilakukan.
 */
export type TimeStatus = 'upcoming' | 'in_progress' | 'elapsed';

export function getTimeStatus(start: number, end: number, now: number): TimeStatus {
  if (now < start) return 'upcoming';
  if (now < end) return 'in_progress';
  return 'elapsed';
}

export const STATUS_LABEL: Record<TimeStatus, string> = {
  upcoming: 'Akan datang',
  in_progress: 'Berlangsung',
  elapsed: 'Lewat',
};
