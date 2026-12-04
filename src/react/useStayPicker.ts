import { useCallback, useMemo, useRef, useState } from 'react';
import { Temporal } from 'temporal-polyfill';
import { parseDate, toPlainDate, todayIn } from '../core/dates';
import { checkArrival, checkStay, eligibleCheckouts, minNightsFor } from '../core/rules';
import type { Reason, StayRange, StayRules } from '../core/types';

export interface StayChangeInfo {
  /** Nights in the new range (0 when cleared). */
  nights: number;
}

export interface RejectInfo {
  /** The date the guest tried to pick. */
  date: string;
  /** Whether it was tried as an arrival or a checkout. */
  role: 'arrival' | 'departure';
}

export type StayPickerMessage =
  | { tone: 'info'; text: string }
  | { tone: 'success'; text: string }
  | { tone: 'error'; text: string; reason: Reason; date: string };

export interface UseStayPickerOptions {
  /** Booking rules for the property. Keep the object stable (e.g. `useMemo`) for best performance. */
  rules: StayRules;
  /** Controlled value: the committed stay, or `null`. */
  value?: StayRange | null;
  /** Initial value when uncontrolled. */
  defaultValue?: StayRange | null;
  /** Called only with a valid, complete range (or `null` when cleared). */
  onChange?: (range: StayRange | null, info: StayChangeInfo) => void;
  /** Called when the pending check-in changes, before a checkout is chosen. */
  onCheckInChange?: (checkIn: string | null) => void;
  /** Called when a guest picks a date that the rules reject. Nothing is committed. */
  onReject?: (reason: Reason, info: RejectInfo) => void;
  /** Override reason text, for translations or custom copy. */
  formatReason?: (reason: Reason) => string;
  /** Format an ISO date for guidance messages. Defaults to the ISO string. */
  formatDate?: (isoDate: string) => string;
}

const plural = (n: number) => `${n} night${n === 1 ? '' : 's'}`;

/**
 * Headless state machine behind `<StayPicker>`.
 *
 * Use it to build your own calendar markup while keeping the same selection
 * behavior: pick a check-in, then a checkout; a rejected date never replaces
 * a good one, and every rejection carries a reason.
 */
export function useStayPicker(options: UseStayPickerOptions) {
  const { rules, onChange, onCheckInChange, onReject } = options;
  const format = options.formatReason ?? ((r: Reason) => r.message);
  const fmtDate = options.formatDate ?? ((d: string) => d);

  const controlled = options.value !== undefined;
  const [inner, setInner] = useState<StayRange | null>(options.defaultValue ?? null);
  const value = controlled ? (options.value ?? null) : inner;

  const [pending, setPendingState] = useState<string | null>(null);
  const [message, setMessage] = useState<StayPickerMessage | null>(null);

  // Keep callbacks fresh without re-creating handlers.
  const cb = useRef({ onChange, onCheckInChange, onReject, format, fmtDate });
  cb.current = { onChange, onCheckInChange, onReject, format, fmtDate };

  const today = useMemo(
    () => (rules.today != null ? toPlainDate(rules.today) : todayIn(rules.timeZone)),
    [rules],
  );

  const setPending = useCallback((d: string | null) => {
    setPendingState(d);
    cb.current.onCheckInChange?.(d);
  }, []);

  const commit = useCallback(
    (range: StayRange | null, nights: number) => {
      if (!controlled) setInner(range);
      cb.current.onChange?.(range, { nights });
    },
    [controlled],
  );

  const reject = useCallback((reason: Reason, date: string, role: 'arrival' | 'departure') => {
    setMessage({ tone: 'error', text: cb.current.format(reason), reason, date });
    cb.current.onReject?.(reason, { date, role });
  }, []);

  /** Select a date: the core interaction for clicks and the Enter key. */
  const select = useCallback(
    (input: string | Temporal.PlainDate) => {
      const d = parseDate(input);
      if (!d) return;
      const date = d.toString();

      if (pending && Temporal.PlainDate.compare(d, toPlainDate(pending)) > 0) {
        const v = checkStay({ checkIn: pending, checkOut: date }, rules);
        if (!v.ok && v.reason) {
          // Keep the check-in: a failed checkout must not throw away a good arrival.
          reject(v.reason, date, 'departure');
          return;
        }
        commit({ checkIn: pending, checkOut: date }, v.nights);
        setPending(null);
        setMessage({ tone: 'success', text: `${plural(v.nights)} selected.` });
        return;
      }

      const a = checkArrival(date, rules);
      if (!a.ok && a.reason) {
        // A blocked arrival explains itself and commits nothing.
        reject(a.reason, date, 'arrival');
        return;
      }
      setPending(date);
      const min = minNightsFor(date, rules).nights;
      const first = eligibleCheckouts(date, rules, { limit: 1 })[0];
      setMessage({
        tone: 'info',
        text: `Check-in ${cb.current.fmtDate(date)}. Now pick a checkout date${min > 1 ? ` (minimum ${plural(min)})` : ''}${
          first ? `; the earliest is ${cb.current.fmtDate(first)}` : ''
        }.`,
      });
    },
    [pending, rules, reject, commit, setPending],
  );

  /** Clear the pending check-in (if any), otherwise the committed range. */
  const clear = useCallback(() => {
    if (pending) {
      setPending(null);
    } else if (value) {
      commit(null, 0);
    }
    setMessage(null);
  }, [pending, value, commit, setPending]);

  /** What the calendar should highlight right now. */
  const selection = pending ? { checkIn: pending, checkOut: null } : { checkIn: value?.checkIn ?? null, checkOut: value?.checkOut ?? null };

  return {
    /** The committed range. */
    value,
    /** Check-in chosen but not yet confirmed with a checkout. */
    pending,
    /** Range to render: the pending check-in, or the committed range. */
    selection,
    /** Last outcome to show the guest: instructions, success or a rejection reason. */
    message,
    setMessage,
    /** Today at the property. */
    today,
    select,
    clear,
  };
}
