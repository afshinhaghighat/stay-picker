import { useMemo, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import {
  StayPicker,
  checkStay,
  stayToInstants,
  todayIn,
  type IsoWeekday,
  type Reason,
  type StayRange,
  type StayRules,
} from 'stay-picker';
import { PROPERTIES, WEEKDAYS, type Property, type PropertyId } from './data';
import { Scene } from './Scene';

interface LedgerEntry {
  id: number;
  kind: 'change' | 'reject' | 'server';
  time: string;
  text: string;
  code?: string;
}

export function BookingDemo({ theme }: { theme: 'light' | 'dark' }) {
  const [pid, setPid] = useState<PropertyId>('lisbon');
  const [overrides, setOverrides] = useState<Partial<Record<PropertyId, Partial<Property>>>>({});
  const property: Property = { ...PROPERTIES.find((p) => p.id === pid)!, ...overrides[pid] };
  const [stay, setStay] = useState<StayRange | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [reserved, setReserved] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  const today = useMemo(() => todayIn(property.timeZone), [property.timeZone]);

  const rules = useMemo<StayRules>(
    () => ({
      timeZone: property.timeZone,
      minNights: property.minNights,
      maxNights: property.maxNights,
      minAdvanceDays: property.minAdvanceDays,
      bookingHorizonDays: 365,
      blockedArrivals: { weekdays: property.blockedArrivals },
      blockedDepartures: { weekdays: property.blockedDepartures },
      unavailable: property.bookings.map(([a, b, label]) => ({
        start: today.add({ days: a }).toString(),
        end: today.add({ days: b }).toString(),
        label,
      })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(property), today],
  );

  const money = useMemo(
    () => new Intl.NumberFormat(property.locale, { style: 'currency', currency: property.currency, maximumFractionDigits: 0 }),
    [property.locale, property.currency],
  );
  const dayFmt = useMemo(
    () => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
    [],
  );
  const fmtDay = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`));

  const log = (kind: LedgerEntry['kind'], text: string, code?: string) =>
    setLedger((l) =>
      [{ id: Math.random(), kind, text, code, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }, ...l].slice(0, 7),
    );

  const pick = (id: PropertyId) => {
    setPid(id);
    setStay(null);
    setReserved(null);
  };

  const patch = (p: Partial<Property>) => {
    setOverrides((o) => ({ ...o, [pid]: { ...o[pid], ...p } }));
    setReserved(null);
  };

  const toggle = (key: 'blockedArrivals' | 'blockedDepartures', wd: IsoWeekday) =>
    patch({ [key]: property[key].includes(wd) ? property[key].filter((x) => x !== wd) : [...property[key], wd] });

  const nights = stay ? checkStay(stay, rules).nights : 0;
  const instants = stay ? stayToInstants(stay, property.timeZone, { checkInTime: property.checkInTime, checkOutTime: property.checkOutTime }) : null;

  const reserve = () => {
    if (!stay) return;
    // What your API would do: run the very same engine on the request.
    const v = checkStay(stay, rules);
    if (v.ok) {
      log('server', `POST /bookings → 201 Created (${v.nights} nights)`);
      setReserved(`Booked ${property.name}, ${fmtDay(stay.checkIn)} to ${fmtDay(stay.checkOut)}.`);
    } else {
      log('server', `POST /bookings → 422 ${v.reason!.code}`, v.reason!.code);
    }
  };

  return (
    <div className="booking">
      <div className="postcards" role="radiogroup" aria-label="Choose a property">
        {PROPERTIES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={pid === p.id}
            className={pid === p.id ? 'postcard active' : 'postcard'}
            onClick={() => pick(p.id)}
          >
            <Scene kind={p.scene} className="postcard-art" />
            <span className="postcard-body">
              <span className="postcard-place">{p.place}</span>
              <strong>{p.name}</strong>
              <span className="postcard-tags">
                {p.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </span>
            </span>
            <span className="stamp" aria-hidden="true">
              {p.timeZone.split('/')[1]!.replace('_', ' ')}
            </span>
          </button>
        ))}
      </div>

      <div className="listing">
        <div className="listing-main">
          <div className="listing-head">
            <div>
              <h3>{property.name}</h3>
              <p>{property.blurb}</p>
            </div>
            <button type="button" className="ghost" aria-expanded={showRules} onClick={() => setShowRules((s) => !s)}>
              {showRules ? 'Hide house rules' : 'Edit house rules'}
            </button>
          </div>

          {showRules && (
            <div className="rules-drawer">
              <label>
                <span>Min nights</span>
                <input type="number" min={1} max={30} value={property.minNights} onChange={(e) => patch({ minNights: Math.max(1, Number(e.target.value) || 1) })} />
              </label>
              <label>
                <span>Max nights</span>
                <input type="number" min={1} max={90} placeholder="none" value={property.maxNights ?? ''} onChange={(e) => patch({ maxNights: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
              <label>
                <span>Days notice</span>
                <input type="number" min={0} max={14} value={property.minAdvanceDays} onChange={(e) => patch({ minAdvanceDays: Math.max(0, Number(e.target.value) || 0) })} />
              </label>
              <fieldset>
                <legend>No arrivals on</legend>
                {WEEKDAYS.map(([wd, label]) => (
                  <button key={wd} type="button" aria-pressed={property.blockedArrivals.includes(wd)} className="daychip" onClick={() => toggle('blockedArrivals', wd)}>
                    {label}
                  </button>
                ))}
              </fieldset>
              <fieldset>
                <legend>No departures on</legend>
                {WEEKDAYS.map(([wd, label]) => (
                  <button key={wd} type="button" aria-pressed={property.blockedDepartures.includes(wd)} className="daychip" onClick={() => toggle('blockedDepartures', wd)}>
                    {label}
                  </button>
                ))}
              </fieldset>
            </div>
          )}

          <StayPicker
            key={pid}
            className={`demo-picker ${theme === 'dark' ? 'sp-dark' : 'sp-light'}`}
            rules={rules}
            value={stay}
            onChange={(range, { nights: n }) => {
              setStay(range);
              setReserved(null);
              log('change', range ? `onChange(${range.checkIn} → ${range.checkOut}, ${n} nights)` : 'onChange(null)');
            }}
            onReject={(reason: Reason, { date, role }) => log('reject', `onReject(${role} ${date})`, reason.code)}
          />
          <p className="legend">
            <span className="lg lg-booked" /> booked night <span className="lg lg-blocked" /> rule says no{' '}
            <span className="lg lg-range" /> your stay · Hover or focus any crossed-out day to see why.
          </p>
        </div>

        <aside className="summary">
          <div className="price">
            <strong>{money.format(property.nightly)}</strong> <span>/ night</span>
          </div>
          <div className="dates">
            <div>
              <span>Check-in</span>
              <strong>{stay ? fmtDay(stay.checkIn) : 'Add date'}</strong>
              <small>from {property.checkInTime}</small>
            </div>
            <div>
              <span>Checkout</span>
              <strong>{stay ? fmtDay(stay.checkOut) : 'Add date'}</strong>
              <small>by {property.checkOutTime}</small>
            </div>
          </div>
          {stay ? (
            <dl className="bill">
              <div>
                <dt>
                  {money.format(property.nightly)} × {nights} nights
                </dt>
                <dd>{money.format(property.nightly * nights)}</dd>
              </div>
              <div>
                <dt>Cleaning</dt>
                <dd>{money.format(property.cleaning)}</dd>
              </div>
              <div className="total">
                <dt>Total</dt>
                <dd>{money.format(property.nightly * nights + property.cleaning)}</dd>
              </div>
            </dl>
          ) : (
            <p className="hint">Pick a check-in, then a checkout. Try a crossed-out day to see the explanation.</p>
          )}
          <button type="button" className="reserve" disabled={!stay} onClick={reserve}>
            Reserve
          </button>
          {reserved && (
            <p className="reserved">
              <CircleCheck size={17} aria-hidden="true" /> {reserved}
            </p>
          )}
          {instants && (
            <div className="moments">
              <span className="label">stayToInstants · {property.timeZone}</span>
              <code>in  {instants.checkIn.replace(/\[.*\]$/, '')}</code>
              <code>out {instants.checkOut.replace(/\[.*\]$/, '')}</code>
              <span>
                <strong>{instants.hours} hours</strong>, but <strong>{instants.nights} nights</strong>
              </span>
            </div>
          )}
        </aside>
      </div>

      <div className="ledger">
        <div className="ledger-head">
          <h4>Front desk ledger</h4>
          <span>callbacks as they fire</span>
        </div>
        {ledger.length === 0 ? (
          <p className="ledger-empty">Nothing yet. Pick some dates, including a crossed-out one.</p>
        ) : (
          <ol>
            {ledger.map((e) => (
              <li key={e.id} className={`ledger-${e.kind}`}>
                <time>{e.time}</time>
                <span>{e.text}</span>
                {e.code && <code className="keytag">{e.code}</code>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
