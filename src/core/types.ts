import type { Temporal } from 'temporal-polyfill';

/**
 * A calendar date in the property's local calendar.
 *
 * Accepts an ISO 8601 date string (`"2026-03-07"`) or a `Temporal.PlainDate`.
 * Stay Picker never uses `Date` objects or timestamps for stay math, so a
 * date can't drift across midnight when the guest's device is in another
 * timezone or a daylight-saving change falls inside the stay.
 */
export type DateInput = string | Temporal.PlainDate;

/**
 * A stay as a half-open interval of property-local dates: `[checkIn, checkOut)`.
 *
 * The guest sleeps the nights of `checkIn` up to, but not including,
 * `checkOut`. A stay of `2026-03-07 → 2026-03-10` is three nights:
 * the 7th, the 8th and the 9th.
 */
export interface StayRange {
  /** Arrival date, ISO `YYYY-MM-DD`. */
  checkIn: string;
  /** Departure date, ISO `YYYY-MM-DD`. Always after `checkIn`. */
  checkOut: string;
}

/** A half-open run of nights that cannot be booked: `[start, end)`. */
export interface NightRange {
  /** First unavailable night. */
  start: DateInput;
  /** The morning after the last unavailable night (exclusive). */
  end: DateInput;
  /** Optional human label, surfaced in reasons (for example `"Owner stay"`). */
  label?: string;
}

/** A period with its own minimum stay, matched by the check-in date. */
export interface Season {
  /** First arrival date the season applies to (inclusive). */
  start: DateInput;
  /** Last arrival date the season applies to (inclusive). */
  end: DateInput;
  /** Minimum nights for arrivals in this season. */
  minNights: number;
  /** Optional label, for example `"Summer"`. */
  label?: string;
}

/** Days of the week as ISO numbers: 1 = Monday … 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Dates or weekdays on which an arrival (or departure) is not allowed. */
export interface DayRestriction {
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  weekdays?: IsoWeekday[];
  /** Specific dates. */
  dates?: DateInput[];
}

/**
 * Everything the rules engine needs to decide if a stay is bookable.
 * Every field is optional; an empty object allows any future stay.
 */
export interface StayRules {
  /**
   * IANA timezone of the property, for example `"Europe/Lisbon"`.
   * Used only to work out what "today" is at the property. Defaults to the
   * runtime's timezone.
   */
  timeZone?: string;
  /** Override "today" (useful for tests, previews and SSR). */
  today?: DateInput;
  /** Days of notice required before arrival. `0` allows same-day arrival. Default `0`. */
  minAdvanceDays?: number;
  /** Latest bookable checkout date (inclusive). */
  maxDate?: DateInput;
  /** How many days ahead of today a stay may end. Combined with `maxDate`, the earlier wins. */
  bookingHorizonDays?: number;
  /** Default minimum nights. Default `1`. */
  minNights?: number;
  /** Maximum nights. Unlimited when omitted. */
  maxNights?: number;
  /** Seasonal minimum stays, matched by check-in date. The first match wins. */
  seasons?: Season[];
  /** Nights that are booked or blacked out. A string blocks that single night. */
  unavailable?: Array<DateInput | NightRange>;
  /** Days a guest may not arrive on (for example, Sundays). */
  blockedArrivals?: DayRestriction;
  /** Days a guest may not leave on. */
  blockedDepartures?: DayRestriction;
}

/**
 * Machine-readable reason a date or stay was rejected.
 *
 * Listed in priority order: when several apply, the earliest one in this
 * list is reported as the primary reason.
 */
export type ReasonCode =
  | 'invalid-date'
  | 'checkout-not-after-checkin'
  | 'before-earliest-arrival'
  | 'beyond-max-date'
  | 'unavailable-night'
  | 'blocked-arrival'
  | 'no-valid-checkout'
  | 'crosses-unavailable'
  | 'blocked-departure'
  | 'min-stay'
  | 'max-stay';

/** A rejection reason with the data needed to explain it. */
export interface Reason {
  code: ReasonCode;
  /** Default English explanation, ready to show in the UI. */
  message: string;
  /** The date the reason is about, when there is one. */
  date?: string;
  /** Required or limiting night count for `min-stay` and `max-stay`. */
  nights?: number;
  /** Label of the unavailable range or season involved, if it had one. */
  label?: string;
}

/** Result of checking an arrival date or a whole stay. */
export interface Verdict {
  ok: boolean;
  /** All reasons that apply, highest priority first. Empty when `ok`. */
  reasons: Reason[];
  /** The highest-priority reason, or `undefined` when `ok`. */
  reason?: Reason;
}

/** Result of a successful stay check. */
export interface StayVerdict extends Verdict {
  /** Night count of the stay (checkOut − checkIn in calendar days). */
  nights: number;
}
