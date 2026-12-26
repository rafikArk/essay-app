import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { rowDate } from './rowDate';

// Local times, so the test passes in each time zone.
const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();
const now = at(2026, 3, 20, 9, 30);

afterEach(() => setLanguage('en'));

describe('rowDate', () => {
  const show = (time: number, from = now) => rowDate(time, from, 'Yesterday');

  it('gives the time for today', () => {
    expect(show(at(2026, 3, 20, 14, 5))).toBe('14:05');
    expect(show(at(2026, 3, 20, 0, 0))).toBe('00:00');
  });

  it('gives the word for yesterday, also across a month and a year', () => {
    expect(show(at(2026, 3, 19, 23, 59))).toBe('Yesterday');
    expect(show(at(2026, 3, 19, 0, 0))).toBe('Yesterday');
    expect(show(at(2026, 2, 28), at(2026, 3, 1))).toBe('Yesterday');
    expect(show(at(2025, 12, 31), at(2026, 1, 1))).toBe('Yesterday');
  });

  it('gives a short date for the same year, and the year for an earlier one', () => {
    expect(show(at(2026, 3, 18))).toBe('Mar 18');
    expect(show(at(2025, 3, 12))).toBe('Mar 12, 2025');
  });

  it('uses the interface language, with Latin digits and the Gregorian calendar', () => {
    setLanguage('ar');
    expect(rowDate(at(2025, 3, 12), now, 'أمس')).toMatch(/12.*مارس.*2025/);
    expect(rowDate(at(2026, 3, 20, 14, 5), now, 'أمس')).toBe('14:05');
  });
});
