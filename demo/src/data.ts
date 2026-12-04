import type { IsoWeekday, ReasonCode, StayRules } from 'stay-picker';

export type PropertyId = 'lisbon' | 'nyc' | 'alps';

export interface Property {
  id: PropertyId;
  name: string;
  place: string;
  blurb: string;
  timeZone: string;
  currency: string;
  locale: string;
  nightly: number;
  cleaning: number;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights?: number;
  minAdvanceDays: number;
  blockedArrivals: IsoWeekday[];
  blockedDepartures: IsoWeekday[];
  /** Booked ranges as [startOffset, endOffset, label?] in days from today. */
  bookings: Array<[number, number, string?]>;
  scene: 'sea' | 'city' | 'mountain';
  tags: string[];
}

export const PROPERTIES: Property[] = [
  {
    id: 'lisbon',
    name: 'Casa Azulejo',
    place: 'Cascais, Portugal',
    blurb: 'Tiled beach house two streets from the sea.',
    timeZone: 'Europe/Lisbon',
    currency: 'EUR',
    locale: 'en-GB',
    nightly: 185,
    cleaning: 60,
    checkInTime: '16:00',
    checkOutTime: '10:00',
    minNights: 3,
    minAdvanceDays: 0,
    blockedArrivals: [7],
    blockedDepartures: [],
    bookings: [[4, 8, 'Booked'], [15, 16], [23, 29, 'Owner stay'], [40, 43, 'Repainting']],
    scene: 'sea',
    tags: ['3-night minimum', 'No Sunday arrivals'],
  },
  {
    id: 'nyc',
    name: 'Mercer Loft',
    place: 'SoHo, New York',
    blurb: 'Cast-iron loft with very tall windows.',
    timeZone: 'America/New_York',
    currency: 'USD',
    locale: 'en-US',
    nightly: 240,
    cleaning: 85,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    minNights: 2,
    maxNights: 14,
    minAdvanceDays: 1,
    blockedArrivals: [],
    blockedDepartures: [],
    bookings: [[6, 9, 'Booked'], [18, 21, 'Booked'], [33, 35]],
    scene: 'city',
    tags: ['2–14 nights', '1 day notice'],
  },
  {
    id: 'alps',
    name: 'Chalet Edelweiss',
    place: 'Zermatt, Switzerland',
    blurb: 'Larch-wood chalet facing the Matterhorn.',
    timeZone: 'Europe/Zurich',
    currency: 'CHF',
    locale: 'de-CH',
    nightly: 420,
    cleaning: 150,
    checkInTime: '16:00',
    checkOutTime: '10:00',
    minNights: 7,
    minAdvanceDays: 0,
    blockedArrivals: [1, 2, 3, 4, 5, 7],
    blockedDepartures: [1, 2, 3, 4, 5, 7],
    bookings: [[20, 34, 'Booked']],
    scene: 'mountain',
    tags: ['Saturday to Saturday', '7-night minimum'],
  },
];

export const WEEKDAYS: Array<[IsoWeekday, string]> = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [7, 'Sun'],
];

export const REASON_INFO: Record<ReasonCode, { title: string; when: string }> = {
  'invalid-date': { title: 'Not a real date', when: 'The input is not a real YYYY-MM-DD date, like February 30.' },
  'checkout-not-after-checkin': { title: 'Backwards stay', when: 'Checkout is on or before check-in.' },
  'before-earliest-arrival': { title: 'Too soon', when: 'Arrival is in the past or inside the notice period.' },
  'beyond-max-date': { title: 'Too far ahead', when: 'The stay ends after the booking horizon.' },
  'unavailable-night': { title: 'Night is taken', when: 'The arrival night is booked or blacked out.' },
  'blocked-arrival': { title: 'No arrivals today', when: 'Arrivals are not allowed on this weekday or date.' },
  'no-valid-checkout': { title: 'Dead end', when: 'The arrival is fine, but no checkout can satisfy every rule.' },
  'crosses-unavailable': { title: 'Runs into a booking', when: 'A later night of the stay is already booked.' },
  'blocked-departure': { title: 'No departures today', when: 'Departures are not allowed on this weekday or date.' },
  'min-stay': { title: 'Too short', when: 'Fewer nights than the (seasonal) minimum.' },
  'max-stay': { title: 'Too long', when: 'More nights than the maximum.' },
};

/** Reason lab: one reproducible scenario per reason code. Today is pinned to Monday 2 March 2026. */
export const LAB_TODAY = '2026-03-02';

export interface Scenario {
  code: ReasonCode;
  rules: StayRules;
  rulesText: string;
  /** Clicks to reproduce in the calendar. Empty when the calendar can't produce it. */
  clicks: string[];
  instruction: string;
  call: { fn: 'checkStay'; checkIn: string; checkOut: string } | { fn: 'checkArrival'; date: string };
}

const base = { today: LAB_TODAY };

export const SCENARIOS: Scenario[] = [
  {
    code: 'invalid-date',
    rules: base,
    rulesText: `{ today: '${LAB_TODAY}' }`,
    clicks: [],
    instruction: 'A calendar can’t produce this one; it protects your API from bad input.',
    call: { fn: 'checkStay', checkIn: '2026-02-30', checkOut: '2026-03-03' },
  },
  {
    code: 'checkout-not-after-checkin',
    rules: base,
    rulesText: `{ today: '${LAB_TODAY}' }`,
    clicks: [],
    instruction: 'In the calendar, picking an earlier day just starts over. A raw request can still be backwards.',
    call: { fn: 'checkStay', checkIn: '2026-03-10', checkOut: '2026-03-08' },
  },
  {
    code: 'before-earliest-arrival',
    rules: { ...base, minAdvanceDays: 2 },
    rulesText: `{ minAdvanceDays: 2 }`,
    clicks: ['2026-03-03'],
    instruction: 'Click Tuesday 3 March. Two days of notice means Wednesday 4 is the earliest arrival.',
    call: { fn: 'checkArrival', date: '2026-03-03' },
  },
  {
    code: 'beyond-max-date',
    rules: { ...base, bookingHorizonDays: 21 },
    rulesText: `{ bookingHorizonDays: 21 }`,
    clicks: ['2026-03-25'],
    instruction: 'Click 25 March. Stays must end within 21 days, by 23 March.',
    call: { fn: 'checkArrival', date: '2026-03-25' },
  },
  {
    code: 'unavailable-night',
    rules: { ...base, unavailable: [{ start: '2026-03-10', end: '2026-03-13', label: 'Owner stay' }] },
    rulesText: `{ unavailable: [{ start: '2026-03-10', end: '2026-03-13', label: 'Owner stay' }] }`,
    clicks: ['2026-03-11'],
    instruction: 'Click 11 March, inside the hatched owner stay.',
    call: { fn: 'checkArrival', date: '2026-03-11' },
  },
  {
    code: 'blocked-arrival',
    rules: { ...base, blockedArrivals: { weekdays: [7] } },
    rulesText: `{ blockedArrivals: { weekdays: [7] } } // 7 = Sunday`,
    clicks: ['2026-03-08'],
    instruction: 'Click Sunday 8 March. Nothing is committed; the reason appears instead.',
    call: { fn: 'checkArrival', date: '2026-03-08' },
  },
  {
    code: 'no-valid-checkout',
    rules: { ...base, minNights: 3, unavailable: ['2026-03-12'] },
    rulesText: `{ minNights: 3, unavailable: ['2026-03-12'] }`,
    clicks: ['2026-03-10'],
    instruction: 'Click 10 March. Only two free nights before the booked 12th, so no 3-night stay fits.',
    call: { fn: 'checkArrival', date: '2026-03-10' },
  },
  {
    code: 'crosses-unavailable',
    rules: { ...base, unavailable: [{ start: '2026-03-12', end: '2026-03-14', label: 'Booked' }] },
    rulesText: `{ unavailable: [{ start: '2026-03-12', end: '2026-03-14', label: 'Booked' }] }`,
    clicks: ['2026-03-09', '2026-03-16'],
    instruction: 'Click 9 March, then 16 March. The check-in stays put while the reason shows.',
    call: { fn: 'checkStay', checkIn: '2026-03-09', checkOut: '2026-03-16' },
  },
  {
    code: 'blocked-departure',
    rules: { ...base, blockedDepartures: { weekdays: [6] } },
    rulesText: `{ blockedDepartures: { weekdays: [6] } } // 6 = Saturday`,
    clicks: ['2026-03-03', '2026-03-07'],
    instruction: 'Click 3 March, then Saturday 7 March.',
    call: { fn: 'checkStay', checkIn: '2026-03-03', checkOut: '2026-03-07' },
  },
  {
    code: 'min-stay',
    rules: { ...base, minNights: 4 },
    rulesText: `{ minNights: 4 }`,
    clicks: ['2026-03-03', '2026-03-05'],
    instruction: 'Click 3 March, then 5 March.',
    call: { fn: 'checkStay', checkIn: '2026-03-03', checkOut: '2026-03-05' },
  },
  {
    code: 'max-stay',
    rules: { ...base, maxNights: 5 },
    rulesText: `{ maxNights: 5 }`,
    clicks: ['2026-03-03', '2026-03-12'],
    instruction: 'Click 3 March, then 12 March.',
    call: { fn: 'checkStay', checkIn: '2026-03-03', checkOut: '2026-03-12' },
  },
];

export const TIMEZONES = [
  'Europe/Lisbon',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Australia/Sydney',
  'Asia/Tokyo',
  'Pacific/Auckland',
];
