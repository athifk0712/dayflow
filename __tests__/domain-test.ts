import { findConflicts, layoutOverlaps, suggestFreeSlots, type BusySlot } from '../src/domain/conflicts';
import { describeRecurrence, expandOccurrences } from '../src/domain/recurrence';
import { getTimeStatus, STATUS_LABEL } from '../src/domain/status';
import { addMonths, formatDuration, formatTime, startOfWeek } from '../src/domain/time';
import { validateActivity } from '../src/domain/validation';
import { at, makeActivity } from './fixtures';

describe('status otomatis', () => {
  const s = at(31, 9), e = at(31, 9, 30);
  it('akan datang sebelum mulai', () => expect(getTimeStatus(s, e, at(31, 8, 59))).toBe('upcoming'));
  it('berlangsung tepat saat mulai', () => expect(getTimeStatus(s, e, s)).toBe('in_progress'));
  it('lewat tepat saat selesai', () => expect(getTimeStatus(s, e, e)).toBe('elapsed'));
  it('label memakai "Lewat", bukan "Selesai"', () => {
    expect(STATUS_LABEL.elapsed).toBe('Lewat');
    expect(Object.values(STATUS_LABEL)).not.toContain('Selesai');
  });
});

describe('pengulangan', () => {
  const anchor = makeActivity({ startAt: at(28, 7), endAt: at(28, 8, 30) }); // Senin 28 Des
  const week = [at(28, 0), at(4, 0, 0, 0, 2027)] as const; // 28 Des – 3 Jan

  it('hari kerja: 5 kemunculan, jam tetap', () => {
    const occ = expandOccurrences({ ...anchor, recurrence: { freq: 'weekdays' } }, ...week);
    expect(occ).toHaveLength(5);
    occ.forEach((o) => expect(formatTime(o.start)).toBe('07.00'));
  });
  it('akhir pekan: Sabtu & Minggu', () => {
    const occ = expandOccurrences({ ...anchor, recurrence: { freq: 'weekends' } }, ...week);
    expect(occ.map((o) => new Date(o.start).getDay())).toEqual([6, 0]);
  });
  it('hari pilihan: Sen, Rab', () => {
    const occ = expandOccurrences({ ...anchor, recurrence: { freq: 'custom', days: [1, 3] } }, ...week);
    expect(occ.map((o) => new Date(o.start).getDate())).toEqual([28, 30]);
  });
  it('tidak muncul sebelum tanggal mulai', () => {
    const occ = expandOccurrences({ ...anchor, recurrence: { freq: 'daily' } }, at(20, 0), at(28, 0));
    expect(occ).toHaveLength(0);
  });
  it('bulanan: tanggal sama', () => {
    const a = makeActivity({ startAt: at(31, 9), endAt: at(31, 10), recurrence: { freq: 'monthly' } });
    const occ = expandOccurrences(a, at(1, 0, 0, 0, 2027), at(1, 0, 0, 4, 2027));
    // Jan 31, Mar 31 (Feb & Apr tidak punya tanggal 31)
    expect(occ.map((o) => new Date(o.start).getMonth())).toEqual([0, 2]);
  });
  it('deskripsi', () => {
    expect(describeRecurrence({ freq: 'custom', days: [3, 1] }, anchor.startAt)).toBe('Setiap Sen, Rab');
  });
});

describe('bentrok jadwal', () => {
  const busy: BusySlot[] = [
    { id: 'kuliah', title: 'Kuliah', start: at(31, 13), end: at(31, 15), external: false },
    { id: 'ext', title: 'Rapat', start: at(31, 15, 30), end: at(31, 16), external: true },
  ];
  it('mendeteksi tumpang tindih', () => {
    expect(findConflicts(at(31, 14), at(31, 15, 30), busy).map((b) => b.id)).toEqual(['kuliah']);
  });
  it('bersebelahan bukan bentrok', () => {
    expect(findConflicts(at(31, 15), at(31, 15, 30), busy)).toHaveLength(0);
  });
  it('mengabaikan dirinya sendiri saat edit', () => {
    expect(findConflicts(at(31, 13), at(31, 14), busy, 'kuliah')).toHaveLength(0);
  });
  it('saran slot kosong tidak menabrak jadwal lain', () => {
    const s = suggestFreeSlots(at(31, 14), at(31, 15, 30), busy);
    expect(s.length).toBeGreaterThan(0);
    s.forEach((slot) => expect(findConflicts(slot.start, slot.end, busy)).toHaveLength(0));
  });
  it('blok bertumpuk dibagi kolom', () => {
    const laid = layoutOverlaps([
      { start: at(31, 13), end: at(31, 15) },
      { start: at(31, 14), end: at(31, 15, 30) },
      { start: at(31, 16), end: at(31, 17) },
    ]);
    expect(laid.map((l) => [l.column, l.columns])).toEqual([[0, 2], [1, 2], [0, 1]]);
  });
});

describe('validasi', () => {
  const base = { title: 'Gym', startAt: at(31, 7), endAt: at(31, 8), categoryId: null, reminderMinutes: null, notes: '', location: '', recurrence: { freq: 'none' as const }, calendarId: null };
  it('jam selesai sebelum mulai ditolak', () => {
    expect(validateActivity({ ...base, endAt: at(31, 6) }).time).toBeDefined();
  });
  it('nama kosong ditolak', () => expect(validateActivity({ ...base, title: '  ' }).title).toBeDefined());
  it('data valid lolos', () => expect(validateActivity(base)).toEqual({}));
});

describe('util waktu', () => {
  it('minggu dimulai Senin', () => expect(new Date(startOfWeek(at(31, 10))).getDate()).toBe(28));
  it('addMonths aman untuk tanggal 31', () => expect(new Date(addMonths(at(31, 0, 0, 0), 1)).getDate()).toBe(28));
  it('durasi', () => expect(formatDuration(90 * 60_000)).toBe('1 jam 30 menit'));
});
