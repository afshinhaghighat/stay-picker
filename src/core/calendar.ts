import { Temporal } from 'temporal-polyfill';
import { parseDate, toPlainDate } from './dates';
import { checkArrival, checkStay, nightStatus } from './rules';
import type { DateInput, StayRules, Verdict } from './types';

/** A month as weeks of 7 cells. Cells outside the month are `null`. */
export type MonthGrid = Array<Array<Temporal.PlainDate | null>>;

/**
 * Build a month grid.
 * @param weekStartsOn ISO weekday the week starts on (1 = Monday, 7 = Sunday). Default 1.
 */
export function monthGrid(month: Temporal.PlainYearMonth | string, weekStartsOn = 1): MonthGrid {
  const ym = typeof month === 'string' ? Temporal.PlainYearMonth.from(month) : month;
  const first = ym.toPlainDate({ day: 1 });
  const lead = (first.dayOfWeek - weekStartsOn + 7) % 7;
  const weeks: MonthGrid = [];
  let week: Array<Temporal.PlainDate | null> = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= ym.daysInMonth; day++) {
    week.push(ym.toPlainDate({ day }));
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

export interface SelectionState {
  /** Committed or pending check-in. */
  checkIn?: DateInput | null;
  /** Committed checkout. */
  checkOut?: DateInput | null;
}

export interface DayState {
  date: string;
  /** What a click on this day would do. */
  role: 'arrival' | 'departure';
  /** Verdict for that action. */
  verdict: Verdict;
  /** Nights the stay would have if this day were chosen as checkout. */
  nights?: number;
  isCheckIn: boolean;
  isCheckOut: boolean;
  inRange: boolean;
  /** The night starting on this date is booked or blacked out. */
  nightUnavailable: boolean;
}

/**
 * Describe one calendar day for rendering.
 *
 * With a check-in selected and no checkout yet, later days are judged as
 * checkouts (`role: 'departure'`); everything else is judged as an arrival.
 */
export function dayState(date: DateInput, selection: SelectionState, rules: StayRules): DayState {
  const d = toPlainDate(date);
  const cin = parseDate(selection.checkIn ?? null);
  const cout = parseDate(selection.checkOut ?? null);
  const cmp = Temporal.PlainDate.compare;

  const picking = cin && !cout;
  const asDeparture = !!picking && cmp(d, cin) > 0;
  let verdict: Verdict;
  let nights: number | undefined;
  if (asDeparture) {
    const v = checkStay({ checkIn: cin, checkOut: d }, rules);
    verdict = v;
    nights = v.nights;
  } else {
    verdict = checkArrival(d, rules);
  }

  return {
    date: d.toString(),
    role: asDeparture ? 'departure' : 'arrival',
    verdict,
    nights,
    isCheckIn: !!cin && cmp(d, cin) === 0,
    isCheckOut: !!cout && cmp(d, cout) === 0,
    inRange: !!cin && !!cout && cmp(d, cin) > 0 && cmp(d, cout) < 0,
    nightUnavailable: nightStatus(d, rules).unavailable,
  };
}
