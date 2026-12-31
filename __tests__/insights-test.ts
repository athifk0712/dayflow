import { computeWeekInsights } from '../src/domain/insights';
import { HOUR } from '../src/domain/time';
import { at, makeActivity } from './fixtures';

describe('insight', () => {
  const week = at(28, 0); // Senin 28 Des 2026
  const acts = [
    makeActivity({ id: 'k', startAt: at(28, 13), endAt: at(28, 15), categoryId: 'kuliah' }),
    makeActivity({ id: 'g', startAt: at(28, 14), endAt: at(28, 15, 30), categoryId: 'olahraga' }), // bertumpuk dengan kuliah
    makeActivity({ id: 'j', startAt: at(31, 16), endAt: at(31, 17), categoryId: 'olahraga' }),
  ];
  const ins = computeWeekInsights(acts, week, at(31, 16, 30));

  it('jam bertumpuk tidak dihitung dua kali', () => {
    expect(ins.perDay[0].scheduledMs).toBe(2.5 * HOUR);
  });
  it('"sudah lewat" hanya sampai jam sekarang', () => {
    expect(ins.perDay[3].elapsedMs).toBe(0.5 * HOUR);
    expect(ins.elapsedMs).toBe(3 * HOUR);
  });
  it('hari tersibuk = Senin', () => {
    expect(new Date(ins.busiestDay!).getDay()).toBe(1);
  });
  it('waktu luang = 16 jam × 7 − jam terjadwal', () => {
    expect(ins.freeMs).toBe(16 * 7 * HOUR - 3.5 * HOUR);
  });
});
