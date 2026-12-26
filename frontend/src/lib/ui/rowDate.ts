// The date of a sheet list row (data-model.md "RowDate").
import { formatDate } from '../i18n';

const dayOf = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/**
 * The time for today, the given word for yesterday, then a short date. Today is the day of `now`
 * in the time zone of the system.
 */
export function rowDate(time: number, now: number, yesterday: string): string {
  const day = dayOf(time);
  if (day === dayOf(now)) {
    return formatDate(time, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
  // `setDate` counts days. A change of the clock can make a day longer than 24 hours.
  if (day === new Date(dayOf(now)).setDate(new Date(now).getDate() - 1)) return yesterday;
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return formatDate(time, {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  });
}
