import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Temporal } from 'temporal-polyfill';
import { dayState, monthGrid } from '../core/calendar';
import { toPlainDate } from '../core/dates';
import type { IsoWeekday, Reason, StayRange, StayRules } from '../core/types';
import { useMediaQuery } from './useMediaQuery';
import { useStayPicker, type RejectInfo, type StayChangeInfo } from './useStayPicker';

export interface StayPickerLabels {
  previousMonth: string;
  nextMonth: string;
  clear: string;
  selectCheckIn: string;
  checkIn: string;
  checkOut: string;
  unavailable: string;
  nights: (n: number) => string;
}

const DEFAULT_LABELS: StayPickerLabels = {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  clear: 'Clear dates',
  selectCheckIn: 'Select a check-in date.',
  checkIn: 'Check-in',
  checkOut: 'Checkout',
  unavailable: 'Unavailable',
  nights: (n) => `${n} night${n === 1 ? '' : 's'}`,
};

export interface StayPickerProps {
  /** Booking rules for the property. Memoize it (`useMemo`) so it isn't rebuilt each render. */
  rules: StayRules;
  /** Controlled value: the committed stay, or `null`. */
  value?: StayRange | null;
  /** Initial value when uncontrolled. */
  defaultValue?: StayRange | null;
  /** Called only with a valid, complete range, or with `null` when cleared. */
  onChange?: (range: StayRange | null, info: StayChangeInfo) => void;
  /** Called when the pending check-in changes, before a checkout is chosen. */
  onCheckInChange?: (checkIn: string | null) => void;
  /** Called when a guest picks a date the rules reject. Nothing is committed. */
  onReject?: (reason: Reason, info: RejectInfo) => void;
  /** Months shown side by side on wide screens. Default `2`. */
  months?: number;
  /** Below this viewport width (px) only one month is shown. `0` disables. Default `640`. */
  mobileBreakpoint?: number;
  /** First day of the week, ISO (1 = Monday, 7 = Sunday). Default `1`. */
  weekStartsOn?: IsoWeekday;
  /** BCP 47 locale for month and day names. Default `"en-US"`. */
  locale?: string;
  /** First month to show, `YYYY-MM`. Defaults to the selected check-in or today's month. */
  initialMonth?: string;
  /** Override reason text (translations, brand voice). */
  formatReason?: (reason: Reason) => string;
  /** Override UI strings. */
  labels?: Partial<StayPickerLabels>;
  /** Extra class on the root element. */
  className?: string;
  /** Accessible name of the picker. Default `"Choose your stay"`. */
  'aria-label'?: string;
}

const cmp = Temporal.PlainDate.compare;

function utcDate(d: Temporal.PlainDate): Date {
  return new Date(Date.UTC(d.year, d.month - 1, d.day));
}

/**
 * A two-month booking calendar that explains why a date or stay is unavailable.
 *
 * - Click or press Enter on a check-in, then a checkout.
 * - Unavailable days stay focusable, so guests can find out *why*.
 * - A rejected checkout keeps the check-in; a rejected arrival commits nothing.
 */
export function StayPicker(props: StayPickerProps) {
  const {
    rules,
    months = 2,
    mobileBreakpoint = 640,
    weekStartsOn = 1,
    locale = 'en-US',
    className,
  } = props;
  const labels = { ...DEFAULT_LABELS, ...props.labels };
  const id = useId();

  const fmt = useMemo(() => {
    const long = new Intl.DateTimeFormat(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
    const medium = new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
    const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    return {
      long: (d: Temporal.PlainDate) => long.format(utcDate(d)),
      medium: (iso: string) => medium.format(utcDate(toPlainDate(iso))),
      month: (ym: Temporal.PlainYearMonth) => month.format(utcDate(ym.toPlainDate({ day: 1 }))),
      weekday: (d: Temporal.PlainDate) => weekday.format(utcDate(d)),
      weekdayLong: (d: Temporal.PlainDate) => weekdayLong.format(utcDate(d)),
    };
  }, [locale]);

  const picker = useStayPicker({
    rules,
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
    onCheckInChange: props.onCheckInChange,
    onReject: props.onReject,
    formatReason: props.formatReason,
    formatDate: fmt.medium,
  });
  const { selection, today, message, pending, value } = picker;
  const formatReason = props.formatReason ?? ((r: Reason) => r.message);

  const narrow = useMediaQuery(mobileBreakpoint > 0 ? `(max-width: ${mobileBreakpoint}px)` : null);
  const shown = narrow ? 1 : Math.max(1, months);

  const firstMonth = useMemo(() => {
    if (props.initialMonth) return Temporal.PlainYearMonth.from(props.initialMonth);
    const anchor = selection.checkIn ? toPlainDate(selection.checkIn) : today;
    return anchor.toPlainYearMonth();
    // Only on mount: later navigation is user-driven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [start, setStart] = useState(firstMonth);
  const minMonth = today.toPlainYearMonth();

  const [focused, setFocused] = useState<Temporal.PlainDate>(() =>
    selection.checkIn ? toPlainDate(selection.checkIn) : today,
  );
  const [hovered, setHovered] = useState<Temporal.PlainDate | null>(null);
  const focusWithin = useRef(false);
  const cells = useRef(new Map<string, HTMLButtonElement>());

  const visibleMonths = useMemo(
    () => Array.from({ length: shown }, (_, i) => start.add({ months: i })),
    [start, shown],
  );
  const lastVisible = visibleMonths[visibleMonths.length - 1]!;

  const isVisible = useCallback(
    (d: Temporal.PlainDate) => {
      const ym = d.toPlainYearMonth();
      return Temporal.PlainYearMonth.compare(ym, start) >= 0 && Temporal.PlainYearMonth.compare(ym, lastVisible) <= 0;
    },
    [start, lastVisible],
  );

  // Keep the focused day inside the visible months.
  const tabStop = isVisible(focused) ? focused : start.toPlainDate({ day: 1 });

  useEffect(() => {
    if (focusWithin.current) cells.current.get(focused.toString())?.focus();
  }, [focused, start]);

  const moveFocus = (next: Temporal.PlainDate) => {
    const ym = next.toPlainYearMonth();
    if (Temporal.PlainYearMonth.compare(ym, start) < 0) setStart(ym);
    else if (Temporal.PlainYearMonth.compare(ym, lastVisible) > 0) setStart(ym.subtract({ months: shown - 1 }));
    setFocused(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, d: Temporal.PlainDate) => {
    let next: Temporal.PlainDate | null = null;
    const offset = (d.dayOfWeek - weekStartsOn + 7) % 7;
    switch (e.key) {
      case 'ArrowLeft': next = d.subtract({ days: 1 }); break;
      case 'ArrowRight': next = d.add({ days: 1 }); break;
      case 'ArrowUp': next = d.subtract({ weeks: 1 }); break;
      case 'ArrowDown': next = d.add({ weeks: 1 }); break;
      case 'Home': next = d.subtract({ days: offset }); break;
      case 'End': next = d.add({ days: 6 - offset }); break;
      case 'PageUp': next = d.subtract(e.shiftKey ? { years: 1 } : { months: 1 }); break;
      case 'PageDown': next = d.add(e.shiftKey ? { years: 1 } : { months: 1 }); break;
      case 'Escape':
        if (pending) {
          e.preventDefault();
          picker.clear();
        }
        return;
      default:
        return;
    }
    e.preventDefault();
    moveFocus(next);
  };

  // The day whose explanation is shown as a hint: hovered, else keyboard-focused.
  const hintDay = hovered ?? (focusWithin.current ? focused : null);
  const hint = hintDay ? dayState(hintDay, selection, rules) : null;

  const preview = pending && hovered && cmp(hovered, toPlainDate(pending)) > 0 ? hovered : null;

  const status = message
    ? message.text
    : pending
      ? `Check-in ${fmt.medium(pending)}. Now pick a checkout date.`
      : value
        ? `${fmt.medium(value.checkIn)} → ${fmt.medium(value.checkOut)}`
        : labels.selectCheckIn;

  const weekdayHeaders = useMemo(() => {
    // 2024-01-01 is a Monday (ISO weekday 1).
    const monday = Temporal.PlainDate.from('2024-01-01');
    return Array.from({ length: 7 }, (_, i) => monday.add({ days: (weekStartsOn - 1 + i) % 7 }));
  }, [weekStartsOn]);

  const nights = value ? toPlainDate(value.checkIn).until(toPlainDate(value.checkOut)).days : 0;

  return (
    <div
      className={['sp-root', narrow ? 'sp-narrow' : '', className].filter(Boolean).join(' ')}
      role="group"
      aria-label={props['aria-label'] ?? 'Choose your stay'}
      onFocus={() => (focusWithin.current = true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusWithin.current = false;
      }}
    >
      <div className="sp-nav">
        <button
          type="button"
          className="sp-nav-btn"
          aria-label={labels.previousMonth}
          disabled={Temporal.PlainYearMonth.compare(start, minMonth) <= 0}
          onClick={() => setStart(start.subtract({ months: 1 }))}
        >
          <NavChevron d="m15 18-6-6 6-6" />
        </button>
        <button
          type="button"
          className="sp-nav-btn"
          aria-label={labels.nextMonth}
          onClick={() => setStart(start.add({ months: 1 }))}
        >
          <NavChevron d="m9 18 6-6-6-6" />
        </button>
      </div>

      <div className="sp-months">
        {visibleMonths.map((ym) => {
          const titleId = `${id}-${ym.toString()}`;
          return (
            <div className="sp-month" key={ym.toString()}>
              <h3 className="sp-month-title" id={titleId} aria-live="polite">
                {fmt.month(ym)}
              </h3>
              <table className="sp-grid" role="grid" aria-labelledby={titleId}>
                <thead>
                  <tr>
                    {weekdayHeaders.map((w) => (
                      <th key={w.dayOfWeek} scope="col" abbr={fmt.weekdayLong(w)}>
                        {fmt.weekday(w)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthGrid(ym, weekStartsOn).map((week, wi) => (
                    <tr key={wi}>
                      {week.map((d, di) => {
                        if (!d) return <td key={di} className="sp-empty" />;
                        const s = dayState(d, selection, rules);
                        const iso = s.date;
                        const isPast = cmp(d, today) < 0;
                        const inPreview = !!preview && cmp(d, toPlainDate(pending!)) > 0 && cmp(d, preview) <= 0;
                        const classes = [
                          'sp-day',
                          s.verdict.ok ? 'is-available' : 'is-unavailable',
                          s.role === 'departure' && 'is-departure',
                          s.nightUnavailable && 'is-booked',
                          isPast && 'is-past',
                          s.isCheckIn && 'is-checkin',
                          s.isCheckIn && !selection.checkOut && !inPreview && 'is-solo',
                          s.isCheckOut && 'is-checkout',
                          s.inRange && 'in-range',
                          inPreview && (s.verdict.ok || cmp(d, preview!) < 0 ? 'in-preview' : 'in-preview is-preview-invalid'),
                          cmp(d, today) === 0 && 'is-today',
                          message?.tone === 'error' && message.date === iso && 'is-rejected',
                        ]
                          .filter(Boolean)
                          .join(' ');
                        const parts = [fmt.long(d)];
                        if (s.isCheckIn) parts.push(labels.checkIn);
                        if (s.isCheckOut) parts.push(labels.checkOut);
                        if (!s.verdict.ok && s.verdict.reason) parts.push(`${labels.unavailable}: ${formatReason(s.verdict.reason)}`);
                        else if (s.role === 'departure' && s.nights) parts.push(labels.nights(s.nights));
                        const selected = s.isCheckIn || s.isCheckOut || s.inRange;
                        return (
                          <td key={iso} role="gridcell" aria-selected={selected}>
                            <button
                              type="button"
                              ref={(el) => {
                                if (el) cells.current.set(iso, el);
                                else cells.current.delete(iso);
                              }}
                              className={classes}
                              data-date={iso}
                              tabIndex={cmp(d, tabStop) === 0 ? 0 : -1}
                              aria-label={parts.join('. ')}
                              aria-disabled={!s.verdict.ok || undefined}
                              aria-describedby={`${id}-status`}
                              title={!s.verdict.ok && s.verdict.reason ? formatReason(s.verdict.reason) : undefined}
                              onClick={() => {
                                setFocused(d);
                                picker.select(d);
                              }}
                              onKeyDown={(e) => onKeyDown(e, d)}
                              onFocus={() => setFocused(d)}
                              onMouseEnter={() => setHovered(d)}
                              onMouseLeave={() => setHovered((h) => (h && cmp(h, d) === 0 ? null : h))}
                            >
                              <span className="sp-day-num">{d.day}</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      <div className="sp-footer">
        <div
          id={`${id}-status`}
          className={`sp-status sp-status-${message?.tone ?? 'info'}`}
          role="status"
          aria-live="polite"
        >
          {message?.tone === 'error' && <span className="sp-status-code">{message.reason.code}</span>}
          <span className="sp-status-text">{status}</span>
        </div>
        {hint && !hint.verdict.ok && hint.verdict.reason && (!message || message.tone !== 'error' || message.date !== hint.date) && (
          <div className="sp-hint" aria-hidden="true">
            {fmt.medium(hint.date)}: {formatReason(hint.verdict.reason)}
          </div>
        )}
        <div className="sp-summary">
          {value && !pending && (
            <span className="sp-nights">
              {labels.nights(nights)}
            </span>
          )}
          {(value || pending) && (
            <button type="button" className="sp-clear" onClick={picker.clear}>
              {labels.clear}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Lucide chevron (https://lucide.dev, ISC), inlined so the package stays dependency-free. */
function NavChevron({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  );
}
