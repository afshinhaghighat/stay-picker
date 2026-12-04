import { Temporal } from 'temporal-polyfill';
import type { DateInput } from './types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a `DateInput` into a `Temporal.PlainDate`, or `null` if it isn't a real date. */
export function parseDate(input: DateInput | null | undefined): Temporal.PlainDate | null {
  if (input == null) return null;
  if (input instanceof Temporal.PlainDate) return input;
  if (typeof input !== 'string' || !ISO_DATE.test(input)) return null;
  try {
    // overflow: 'reject' turns 2026-02-30 into an error instead of clamping it.
    const [y, m, d] = input.split('-').map(Number) as [number, number, number];
    return Temporal.PlainDate.from({ year: y, month: m, day: d }, { overflow: 'reject' });
  } catch {
    return null;
  }
}

/** Like `parseDate`, but throws on bad input. For trusted, developer-supplied config. */
export function toPlainDate(input: DateInput): Temporal.PlainDate {
  const d = parseDate(input);
  if (!d) throw new RangeError(`stay-picker: "${String(input)}" is not a valid ISO date (YYYY-MM-DD)`);
  return d;
}

/** Format any `DateInput` as ISO `YYYY-MM-DD`. */
export function toISODate(input: DateInput): string {
  return toPlainDate(input).toString();
}

/** Calendar days from `a` to `b`. Unaffected by daylight-saving changes. */
export function daysBetween(a: DateInput, b: DateInput): number {
  return toPlainDate(a).until(toPlainDate(b), { largestUnit: 'days' }).days;
}

/**
 * Number of nights in a half-open stay `[checkIn, checkOut)`.
 *
 * Counts calendar days, never hours, so a stay across a daylight-saving
 * change (a 71- or 73-hour stay) is still the right number of nights.
 */
export function countNights(checkIn: DateInput, checkOut: DateInput): number {
  return daysBetween(checkIn, checkOut);
}

/** Today's date at the property, in its own timezone. */
export function todayIn(timeZone?: string, now?: Temporal.Instant): Temporal.PlainDate {
  const tz = timeZone ?? Temporal.Now.timeZoneId();
  return (now ?? Temporal.Now.instant()).toZonedDateTimeISO(tz).toPlainDate();
}

/** Compare two dates: negative if `a` is earlier, 0 if equal, positive if later. */
export function compareDates(a: DateInput, b: DateInput): number {
  return Temporal.PlainDate.compare(toPlainDate(a), toPlainDate(b));
}

export interface StayInstantsOptions {
  /** Property-local check-in time, `HH:MM`. Default `"15:00"`. */
  checkInTime?: string;
  /** Property-local checkout time, `HH:MM`. Default `"11:00"`. */
  checkOutTime?: string;
}

export interface StayInstants {
  /** Check-in moment with offset and zone, e.g. `2026-03-07T15:00:00-05:00[America/New_York]`. */
  checkIn: string;
  /** Checkout moment with offset and zone. */
  checkOut: string;
  /** Exact elapsed hours between the two moments (changes across DST). */
  hours: number;
  /** Nights, which do not change across DST. */
  nights: number;
}

/**
 * Turn a stay into real moments at the property, for confirmation emails,
 * calendar invites or a booking API that wants timestamps.
 */
export function stayToInstants(
  range: { checkIn: DateInput; checkOut: DateInput },
  timeZone: string,
  options: StayInstantsOptions = {},
): StayInstants {
  const inTime = Temporal.PlainTime.from(options.checkInTime ?? '15:00');
  const outTime = Temporal.PlainTime.from(options.checkOutTime ?? '11:00');
  const start = toPlainDate(range.checkIn).toZonedDateTime({ timeZone, plainTime: inTime });
  const end = toPlainDate(range.checkOut).toZonedDateTime({ timeZone, plainTime: outTime });
  return {
    checkIn: start.toString(),
    checkOut: end.toString(),
    hours: start.until(end, { largestUnit: 'hours' }).total({ unit: 'hours' }),
    nights: countNights(range.checkIn, range.checkOut),
  };
}
