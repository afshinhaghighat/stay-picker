/**
 * Framework-agnostic rules engine. Import from `stay-picker/core` to use it
 * on a server, in a booking API, or with any UI library.
 */
export * from './types';
export {
  parseDate,
  toPlainDate,
  toISODate,
  daysBetween,
  countNights,
  todayIn,
  compareDates,
  stayToInstants,
} from './dates';
export type { StayInstants, StayInstantsOptions } from './dates';
export {
  REASON_PRIORITY,
  checkArrival,
  checkStay,
  eligibleCheckouts,
  minNightsFor,
  nightStatus,
  toValidStay,
} from './rules';
export type { EligibleOptions } from './rules';
export { monthGrid, dayState } from './calendar';
export type { MonthGrid, SelectionState, DayState } from './calendar';
export { Temporal } from 'temporal-polyfill';
