import { Temporal } from 'temporal-polyfill';
import { countNights, parseDate, toPlainDate, todayIn } from './dates';
import type {
  DateInput,
  DayRestriction,
  Reason,
  ReasonCode,
  StayRange,
  StayRules,
  StayVerdict,
  Verdict,
} from './types';

/**
 * Rule priority. When several reasons apply, the one with the lowest number
 * is reported first. Exported so UIs and docs can show the same table.
 */
export const REASON_PRIORITY: Readonly<Record<ReasonCode, number>> = Object.freeze({
  'invalid-date': 1,
  'checkout-not-after-checkin': 2,
  'before-earliest-arrival': 3,
  'beyond-max-date': 4,
  'unavailable-night': 5,
  'blocked-arrival': 6,
  'no-valid-checkout': 7,
  'crosses-unavailable': 8,
  'blocked-departure': 9,
  'min-stay': 10,
  'max-stay': 11,
});

/** Hard ceiling on how far `eligibleCheckouts` scans when no max is configured. */
const SCAN_LIMIT_NIGHTS = 731;

interface Blocked {
  start: Temporal.PlainDate;
  end: Temporal.PlainDate;
  label?: string;
}

interface CompiledRules {
  earliestArrival: Temporal.PlainDate;
  lastCheckout: Temporal.PlainDate | null;
  minNights: number;
  maxNights: number | null;
  seasons: Array<{ start: Temporal.PlainDate; end: Temporal.PlainDate; minNights: number; label?: string }>;
  blocked: Blocked[];
  arrival: { weekdays: Set<number>; dates: Set<string> };
  departure: { weekdays: Set<number>; dates: Set<string> };
}

const cache = new WeakMap<StayRules, CompiledRules>();

function compileRestriction(r: DayRestriction | undefined) {
  return {
    weekdays: new Set<number>(r?.weekdays ?? []),
    dates: new Set<string>((r?.dates ?? []).map((d) => toPlainDate(d).toString())),
  };
}

function compile(rules: StayRules): CompiledRules {
  const hit = cache.get(rules);
  if (hit) return hit;

  const today = rules.today != null ? toPlainDate(rules.today) : todayIn(rules.timeZone);
  const earliestArrival = today.add({ days: Math.max(0, rules.minAdvanceDays ?? 0) });

  let lastCheckout: Temporal.PlainDate | null = rules.maxDate != null ? toPlainDate(rules.maxDate) : null;
  if (rules.bookingHorizonDays != null) {
    const horizon = today.add({ days: rules.bookingHorizonDays });
    if (!lastCheckout || Temporal.PlainDate.compare(horizon, lastCheckout) < 0) lastCheckout = horizon;
  }

  const blocked: Blocked[] = (rules.unavailable ?? []).map((u) => {
    if (typeof u === 'string' || u instanceof Temporal.PlainDate) {
      const start = toPlainDate(u);
      return { start, end: start.add({ days: 1 }) };
    }
    return { start: toPlainDate(u.start), end: toPlainDate(u.end), label: u.label };
  });

  const compiled: CompiledRules = {
    earliestArrival,
    lastCheckout,
    minNights: Math.max(1, rules.minNights ?? 1),
    maxNights: rules.maxNights ?? null,
    seasons: (rules.seasons ?? []).map((s) => ({
      start: toPlainDate(s.start),
      end: toPlainDate(s.end),
      minNights: s.minNights,
      label: s.label,
    })),
    blocked,
    arrival: compileRestriction(rules.blockedArrivals),
    departure: compileRestriction(rules.blockedDepartures),
  };
  cache.set(rules, compiled);
  return compiled;
}

const cmp = Temporal.PlainDate.compare;

function blockedNight(c: CompiledRules, night: Temporal.PlainDate): Blocked | undefined {
  return c.blocked.find((b) => cmp(b.start, night) <= 0 && cmp(night, b.end) < 0);
}

function restricted(r: CompiledRules['arrival'], d: Temporal.PlainDate): boolean {
  return r.weekdays.has(d.dayOfWeek) || r.dates.has(d.toString());
}

/** Whether the night of `date` is booked or blacked out, and the label of its range. */
export function nightStatus(date: DateInput, rules: StayRules): { unavailable: boolean; label?: string } {
  const b = blockedNight(compile(rules), toPlainDate(date));
  return b ? { unavailable: true, label: b.label } : { unavailable: false };
}

/** Minimum nights that apply to a stay starting on `checkIn`, and the season that set it. */
export function minNightsFor(checkIn: DateInput, rules: StayRules): { nights: number; label?: string } {
  const c = compile(rules);
  const d = toPlainDate(checkIn);
  const season = c.seasons.find((s) => cmp(s.start, d) <= 0 && cmp(d, s.end) <= 0);
  return season ? { nights: Math.max(1, season.minNights), label: season.label } : { nights: c.minNights };
}

// ---------------------------------------------------------------------------
// Messages

const WEEKDAYS = ['', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: Temporal.PlainDate) => `${MONTHS[d.month - 1]} ${d.day}`;
const plural = (n: number) => `${n} night${n === 1 ? '' : 's'}`;

function reason(
  code: ReasonCode,
  message: string,
  extra: { date?: Temporal.PlainDate; nights?: number; label?: string } = {},
): Reason {
  const r: Reason = { code, message };
  if (extra.date) r.date = extra.date.toString();
  if (extra.nights != null) r.nights = extra.nights;
  if (extra.label) r.label = extra.label;
  return r;
}

function verdict(reasons: Reason[]): Verdict {
  reasons.sort((a, b) => REASON_PRIORITY[a.code] - REASON_PRIORITY[b.code]);
  return { ok: reasons.length === 0, reasons, reason: reasons[0] };
}

// ---------------------------------------------------------------------------
// Checks

function arrivalReasons(c: CompiledRules, d: Temporal.PlainDate): Reason[] {
  const out: Reason[] = [];
  if (cmp(d, c.earliestArrival) < 0) {
    out.push(
      reason('before-earliest-arrival', `The earliest possible arrival is ${short(c.earliestArrival)}.`, {
        date: c.earliestArrival,
      }),
    );
  }
  if (c.lastCheckout && cmp(d, c.lastCheckout) >= 0) {
    out.push(
      reason('beyond-max-date', `Bookings must end by ${short(c.lastCheckout)}.`, { date: c.lastCheckout }),
    );
  }
  const b = blockedNight(c, d);
  if (b) {
    out.push(
      reason(
        'unavailable-night',
        b.label ? `The night of ${short(d)} is unavailable (${b.label}).` : `The night of ${short(d)} is already booked.`,
        { date: d, label: b.label },
      ),
    );
  }
  if (restricted(c.arrival, d)) {
    const byWeekday = c.arrival.weekdays.has(d.dayOfWeek);
    out.push(
      reason(
        'blocked-arrival',
        byWeekday ? `Arrivals aren't possible on ${WEEKDAYS[d.dayOfWeek]}.` : `Arrivals aren't possible on ${short(d)}.`,
        { date: d },
      ),
    );
  }
  return out;
}

/**
 * Check whether a guest may arrive on `date`.
 *
 * Besides the arrival-day rules, this looks ahead: an arrival that can't be
 * followed by any valid checkout (for example, a 3-night minimum with only
 * two free nights before the next booking) is rejected with `no-valid-checkout`.
 */
export function checkArrival(date: DateInput, rules: StayRules): Verdict {
  const d = parseDate(date);
  if (!d) return verdict([reason('invalid-date', `"${String(date)}" is not a valid date.`)]);
  const c = compile(rules);
  const reasons = arrivalReasons(c, d);
  if (reasons.length === 0 && eligibleCheckouts(d, rules, { limit: 1 }).length === 0) {
    const min = minNightsFor(d, rules).nights;
    reasons.push(
      reason(
        'no-valid-checkout',
        `No checkout date works from ${short(d)}: the minimum stay is ${plural(min)}.`,
        { date: d, nights: min },
      ),
    );
  }
  return verdict(reasons);
}

/**
 * Check a whole stay `[checkIn, checkOut)` against every rule.
 *
 * Returns the night count and every reason that applies, highest priority first.
 */
export function checkStay(range: { checkIn: DateInput; checkOut: DateInput }, rules: StayRules): StayVerdict {
  const a = parseDate(range.checkIn);
  const z = parseDate(range.checkOut);
  if (!a || !z) {
    const bad = !a ? range.checkIn : range.checkOut;
    return { ...verdict([reason('invalid-date', `"${String(bad)}" is not a valid date.`)]), nights: 0 };
  }
  const nights = countNights(a, z);
  if (nights <= 0) {
    return {
      ...verdict([reason('checkout-not-after-checkin', 'Checkout must be after check-in.', { date: z })]),
      nights: 0,
    };
  }

  const c = compile(rules);
  const reasons = arrivalReasons(c, a);

  if (c.lastCheckout && cmp(z, c.lastCheckout) > 0 && !reasons.some((r) => r.code === 'beyond-max-date')) {
    reasons.push(reason('beyond-max-date', `Bookings must end by ${short(c.lastCheckout)}.`, { date: c.lastCheckout }));
  }

  // Nights after the arrival night. The arrival night itself is covered by
  // `unavailable-night` above. The checkout day is not a night of this stay,
  // so a booking that starts on checkout day is fine (half-open interval).
  for (let night = a.add({ days: 1 }); cmp(night, z) < 0; night = night.add({ days: 1 })) {
    const b = blockedNight(c, night);
    if (b) {
      reasons.push(
        reason(
          'crosses-unavailable',
          b.label
            ? `This stay overlaps an unavailable night on ${short(night)} (${b.label}).`
            : `This stay overlaps a booked night on ${short(night)}.`,
          { date: night, label: b.label },
        ),
      );
      break;
    }
  }

  if (restricted(c.departure, z)) {
    const byWeekday = c.departure.weekdays.has(z.dayOfWeek);
    reasons.push(
      reason(
        'blocked-departure',
        byWeekday ? `Departures aren't possible on ${WEEKDAYS[z.dayOfWeek]}.` : `Departures aren't possible on ${short(z)}.`,
        { date: z },
      ),
    );
  }

  const min = minNightsFor(a, rules);
  if (nights < min.nights) {
    reasons.push(
      reason(
        'min-stay',
        min.label
          ? `${min.label} stays need at least ${plural(min.nights)} (this one is ${plural(nights)}).`
          : `The minimum stay is ${plural(min.nights)} (this one is ${plural(nights)}).`,
        { date: z, nights: min.nights, label: min.label },
      ),
    );
  }
  if (c.maxNights != null && nights > c.maxNights) {
    reasons.push(
      reason('max-stay', `The maximum stay is ${plural(c.maxNights)} (this one is ${plural(nights)}).`, {
        date: z,
        nights: c.maxNights,
      }),
    );
  }

  return { ...verdict(reasons), nights };
}

export interface EligibleOptions {
  /** Stop after this many results. */
  limit?: number;
}

/**
 * Every valid checkout date for an arrival on `checkIn`, earliest first.
 *
 * Scans forward until the next unavailable night, the max stay, the max date
 * or two years, whichever comes first. Returns `[]` when the arrival itself
 * is invalid.
 */
export function eligibleCheckouts(checkIn: DateInput, rules: StayRules, options: EligibleOptions = {}): string[] {
  const a = parseDate(checkIn);
  if (!a) return [];
  const c = compile(rules);
  if (arrivalReasons(c, a).length > 0) return [];
  const limit = options.limit ?? Infinity;
  const maxNights = Math.min(c.maxNights ?? SCAN_LIMIT_NIGHTS, SCAN_LIMIT_NIGHTS);
  const out: string[] = [];
  for (let n = 1; n <= maxNights && out.length < limit; n++) {
    const out_ = a.add({ days: n });
    // The night before this checkout must be free; once one is booked, no later checkout can work.
    if (n > 1 && blockedNight(c, out_.subtract({ days: 1 }))) break;
    if (c.lastCheckout && cmp(out_, c.lastCheckout) > 0) break;
    if (checkStay({ checkIn: a, checkOut: out_ }, rules).ok) out.push(out_.toString());
  }
  return out;
}

/** Convenience: return the range with its night count if valid, otherwise `null`. */
export function toValidStay(range: { checkIn: DateInput; checkOut: DateInput }, rules: StayRules): (StayRange & { nights: number }) | null {
  const v = checkStay(range, rules);
  if (!v.ok) return null;
  return { checkIn: toPlainDate(range.checkIn).toString(), checkOut: toPlainDate(range.checkOut).toString(), nights: v.nights };
}
