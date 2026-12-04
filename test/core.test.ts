import { describe, expect, it } from 'vitest';
import {
  Temporal,
  REASON_PRIORITY,
  checkArrival,
  checkStay,
  countNights,
  eligibleCheckouts,
  minNightsFor,
  monthGrid,
  dayState,
  parseDate,
  stayToInstants,
  todayIn,
  toValidStay,
  type StayRules,
} from '../src/core';

// A fixed "today" keeps every test deterministic.
const base: StayRules = { today: '2026-03-01', timeZone: 'America/New_York' };

describe('dates', () => {
  it('parses only real ISO dates', () => {
    expect(parseDate('2026-03-07')?.toString()).toBe('2026-03-07');
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('03/07/2026')).toBeNull();
    expect(parseDate('')).toBeNull();
  });

  it('counts a half-open interval as nights', () => {
    expect(countNights('2026-03-07', '2026-03-10')).toBe(3);
    expect(countNights('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('works out today in the property timezone, not the device timezone', () => {
    // 2026-03-02T03:30Z is still March 1 in New York but already March 2 in Tokyo.
    const now = Temporal.Instant.from('2026-03-02T03:30:00Z');
    expect(todayIn('America/New_York', now).toString()).toBe('2026-03-01');
    expect(todayIn('Asia/Tokyo', now).toString()).toBe('2026-03-02');
  });
});

describe('ACC 1: daylight-saving change', () => {
  // US clocks spring forward on 2026-03-08 at 02:00 in America/New_York.
  const range = { checkIn: '2026-03-07', checkOut: '2026-03-10' };

  it('counts a three-night stay across spring-forward as three nights', () => {
    const v = checkStay(range, base);
    expect(v.ok).toBe(true);
    expect(v.nights).toBe(3);
  });

  it('keeps nights at three even though the stay is one hour shorter', () => {
    const i = stayToInstants(range, 'America/New_York');
    expect(i.nights).toBe(3);
    expect(i.checkIn).toBe('2026-03-07T15:00:00-05:00[America/New_York]');
    expect(i.checkOut).toBe('2026-03-10T11:00:00-04:00[America/New_York]');
    expect(i.hours).toBe(67); // 68 wall-clock hours minus the skipped hour
  });

  it('counts a fall-back stay correctly too', () => {
    const v = checkStay({ checkIn: '2026-10-31', checkOut: '2026-11-03' }, base);
    expect(v.nights).toBe(3);
    expect(stayToInstants({ checkIn: '2026-10-31', checkOut: '2026-11-03' }, 'America/New_York').hours).toBe(69);
  });

  it('exposes the right reason for invalid dates around the change', () => {
    const rules: StayRules = { ...base, minNights: 4, unavailable: ['2026-03-09'] };
    expect(checkStay({ checkIn: '2026-03-07', checkOut: '2026-03-30' }, { ...base, maxNights: 14 }).reason?.code).toBe('max-stay');
    expect(checkStay(range, rules).reasons.map((r) => r.code)).toEqual(['crosses-unavailable', 'min-stay']);
    expect(checkStay({ checkIn: '2026-03-07', checkOut: '2026-02-30' }, base).reason?.code).toBe('invalid-date');
    expect(checkStay({ checkIn: '2026-03-08', checkOut: '2026-03-08' }, base).reason?.code).toBe('checkout-not-after-checkin');
  });
});

describe('arrival rules', () => {
  it('rejects arrivals before today, or before the notice period', () => {
    expect(checkArrival('2026-02-28', base).reason?.code).toBe('before-earliest-arrival');
    expect(checkArrival('2026-03-01', base).ok).toBe(true);
    const r = checkArrival('2026-03-02', { ...base, minAdvanceDays: 2 }).reason;
    expect(r?.code).toBe('before-earliest-arrival');
    expect(r?.date).toBe('2026-03-03');
  });

  it('rejects arrivals on blocked weekdays and dates with typed reasons', () => {
    const rules: StayRules = { ...base, blockedArrivals: { weekdays: [7], dates: ['2026-03-12'] } };
    const sunday = checkArrival('2026-03-08', rules);
    expect(sunday.reason).toMatchObject({ code: 'blocked-arrival', date: '2026-03-08' });
    expect(sunday.reason?.message).toBe("Arrivals aren't possible on Sundays.");
    expect(checkArrival('2026-03-12', rules).reason?.message).toBe("Arrivals aren't possible on Mar 12.");
  });

  it('rejects an arrival on a booked night, with the range label', () => {
    const rules: StayRules = { ...base, unavailable: [{ start: '2026-03-10', end: '2026-03-13', label: 'Owner stay' }] };
    const v = checkArrival('2026-03-12', rules);
    expect(v.reason).toMatchObject({ code: 'unavailable-night', label: 'Owner stay' });
    // The end is exclusive: arriving on the morning the block ends is fine.
    expect(checkArrival('2026-03-13', rules).ok).toBe(true);
  });

  it('looks ahead: rejects an arrival with no valid checkout', () => {
    const rules: StayRules = { ...base, minNights: 3, unavailable: ['2026-03-12'] };
    const v = checkArrival('2026-03-10', rules);
    expect(v.reason).toMatchObject({ code: 'no-valid-checkout', nights: 3 });
    expect(checkArrival('2026-03-09', rules).ok).toBe(true);
  });

  it('respects the booking horizon', () => {
    const rules: StayRules = { ...base, bookingHorizonDays: 30 };
    expect(checkArrival('2026-03-31', rules).reason?.code).toBe('beyond-max-date');
    expect(checkStay({ checkIn: '2026-03-28', checkOut: '2026-04-02' }, rules).reason?.code).toBe('beyond-max-date');
  });
});

describe('stay rules', () => {
  it('treats checkout day as free: a back-to-back booking is fine', () => {
    const rules: StayRules = { ...base, unavailable: [{ start: '2026-03-10', end: '2026-03-12' }] };
    expect(checkStay({ checkIn: '2026-03-07', checkOut: '2026-03-10' }, rules).ok).toBe(true);
    const v = checkStay({ checkIn: '2026-03-07', checkOut: '2026-03-11' }, rules);
    expect(v.reason).toMatchObject({ code: 'crosses-unavailable', date: '2026-03-10' });
  });

  it('applies seasonal minimum stays by check-in date', () => {
    const rules: StayRules = {
      ...base,
      minNights: 2,
      seasons: [{ start: '2026-07-01', end: '2026-08-31', minNights: 7, label: 'Summer' }],
    };
    expect(minNightsFor('2026-07-04', rules)).toEqual({ nights: 7, label: 'Summer' });
    const v = checkStay({ checkIn: '2026-07-04', checkOut: '2026-07-08' }, rules);
    expect(v.reason?.message).toBe('Summer stays need at least 7 nights (this one is 4 nights).');
    expect(checkStay({ checkIn: '2026-06-28', checkOut: '2026-07-01' }, rules).ok).toBe(true);
  });

  it('rejects blocked departure days', () => {
    const rules: StayRules = { ...base, blockedDepartures: { weekdays: [6] } };
    expect(checkStay({ checkIn: '2026-03-02', checkOut: '2026-03-07' }, rules).reason?.code).toBe('blocked-departure');
  });

  it('sorts reasons by the published priority', () => {
    const rules: StayRules = {
      ...base,
      minNights: 5,
      blockedArrivals: { weekdays: [7] },
      blockedDepartures: { weekdays: [3] },
    };
    const codes = checkStay({ checkIn: '2026-03-08', checkOut: '2026-03-11' }, rules).reasons.map((r) => r.code);
    expect(codes).toEqual(['blocked-arrival', 'blocked-departure', 'min-stay']);
    const priorities = codes.map((c) => REASON_PRIORITY[c]);
    expect([...priorities].sort((a, b) => a - b)).toEqual(priorities);
  });

  it('lists eligible checkouts up to the next booked night', () => {
    const rules: StayRules = { ...base, minNights: 2, unavailable: ['2026-03-14'] };
    expect(eligibleCheckouts('2026-03-10', rules)).toEqual(['2026-03-12', '2026-03-13', '2026-03-14']);
    expect(eligibleCheckouts('2026-03-14', rules)).toEqual([]);
  });

  it('toValidStay returns a normalized range or null', () => {
    expect(toValidStay({ checkIn: '2026-03-07', checkOut: '2026-03-10' }, base)).toEqual({
      checkIn: '2026-03-07',
      checkOut: '2026-03-10',
      nights: 3,
    });
    expect(toValidStay({ checkIn: '2026-03-07', checkOut: '2026-03-07' }, base)).toBeNull();
  });
});

describe('calendar helpers', () => {
  it('builds a Monday-first month grid', () => {
    const g = monthGrid('2026-03');
    expect(g[0]!.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(g[0]![6]!.toString()).toBe('2026-03-01'); // a Sunday
    expect(g.flat().filter(Boolean)).toHaveLength(31);
  });

  it('builds a Sunday-first month grid', () => {
    expect(monthGrid('2026-03', 7)[0]![0]!.toString()).toBe('2026-03-01');
  });

  it('judges days as checkouts once a check-in is pending', () => {
    const rules: StayRules = { ...base, minNights: 3 };
    const tooShort = dayState('2026-03-09', { checkIn: '2026-03-07' }, rules);
    expect(tooShort.role).toBe('departure');
    expect(tooShort.nights).toBe(2);
    expect(tooShort.verdict.reason?.code).toBe('min-stay');
    expect(dayState('2026-03-10', { checkIn: '2026-03-07' }, rules).verdict.ok).toBe(true);
    expect(dayState('2026-03-05', { checkIn: '2026-03-07' }, rules).role).toBe('arrival');
  });

  it('marks the committed range', () => {
    const s = { checkIn: '2026-03-07', checkOut: '2026-03-10' };
    expect(dayState('2026-03-07', s, base).isCheckIn).toBe(true);
    expect(dayState('2026-03-08', s, base).inRange).toBe(true);
    expect(dayState('2026-03-10', s, base).isCheckOut).toBe(true);
    expect(dayState('2026-03-10', s, base).inRange).toBe(false);
  });
});
