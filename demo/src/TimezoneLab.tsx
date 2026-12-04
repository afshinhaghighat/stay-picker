import { useEffect, useMemo, useState } from 'react';
import { Temporal, countNights, stayToInstants, todayIn } from 'stay-picker';
import { TIMEZONES } from './data';

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Temporal.Now.instant());
  useEffect(() => {
    const t = setInterval(() => setNow(Temporal.Now.instant()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function TimezoneLab() {
  const [tz, setTz] = useState('America/New_York');
  const now = useNow();
  const device = Temporal.Now.timeZoneId();

  const clock = (zone: string) =>
    now.toZonedDateTimeISO(zone).toPlainDateTime().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const propertyToday = todayIn(tz, now).toString();
  const deviceToday = todayIn(device, now).toString();

  // Find the next daylight-saving change at the property and build a 3-night stay across it.
  const dst = useMemo(() => {
    const zdt = Temporal.Now.zonedDateTimeISO(tz);
    const next = zdt.getTimeZoneTransition('next');
    if (!next) return null;
    const night = next.toPlainDate().subtract({ days: 1 });
    const checkIn = night.toString();
    const checkOut = night.add({ days: 3 }).toString();
    const before = next.subtract({ hours: 1 }).offset;
    const after = next.offset;
    const i = stayToInstants({ checkIn, checkOut }, tz);
    // What Date-based code typically does: (midnight checkout − midnight check-in) / 24 h.
    const m0 = night.toZonedDateTime({ timeZone: tz });
    const m1 = night.add({ days: 3 }).toZonedDateTime({ timeZone: tz });
    const midnightHours = m0.until(m1, { largestUnit: 'hours' }).total({ unit: 'hours' });
    const naive = midnightHours / 24;
    return { when: next.toPlainDate().toString(), before, after, checkIn, checkOut, i, naive, midnightHours };
  }, [tz]);

  return (
    <div className="tzlab">
      <div className="tz-clocks">
        <label className="tz-pick">
          <span>Property timezone</span>
          <select value={tz} onChange={(e) => setTz(e.target.value)}>
            {TIMEZONES.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <div className="clock-card">
          <span>At the property</span>
          <strong>{clock(tz)}</strong>
          <small>
            today = <code>{propertyToday}</code>
          </small>
        </div>
        <div className="clock-card">
          <span>On your device ({device})</span>
          <strong>{clock(device)}</strong>
          <small>
            today = <code>{deviceToday}</code>
          </small>
        </div>
        <p className="tz-note">
          {propertyToday === deviceToday
            ? 'Same calendar day right now. Pick a far-away zone to see them split.'
            : propertyToday < deviceToday
              ? `The property is still on ${propertyToday}: same-day arrivals there are open, even though it's already ${deviceToday} for you.`
              : `It's already ${propertyToday} at the property, so ${deviceToday} arrivals are closed there, even though it's still ${deviceToday} for you.`}{' '}
          Stay Picker uses <code>rules.timeZone</code> for “today”.
        </p>
      </div>

      {dst ? (
        <div className="dst-card">
          <span className="label">Next clock change in {tz}</span>
          <h4>
            {dst.when}: UTC{dst.before} → UTC{dst.after}
          </h4>
          <div className="dst-compare">
            <div className="wrong">
              <span>Milliseconds ÷ 86 400 000</span>
              <strong>{dst.naive.toFixed(2)}</strong>
              <small>
                “nights” from {dst.midnightHours} h midnight to midnight. Floor, round or ceil: one of them is off by one.
              </small>
            </div>
            <div className="right">
              <span>Calendar days</span>
              <strong>{countNights(dst.checkIn, dst.checkOut)}</strong>
              <small>nights, what Stay Picker counts</small>
            </div>
          </div>
          <p className="small">
            Stay <code>{dst.checkIn}</code> → <code>{dst.checkOut}</code>, check-in 15:00, checkout 11:00:
            <br />
            <code>{dst.i.checkIn}</code>
            <br />
            <code>{dst.i.checkOut}</code>
          </p>
        </div>
      ) : (
        <div className="dst-card">
          <span className="label">{tz}</span>
          <h4>No daylight saving here</h4>
          <p className="small">Pick another zone to see a stay across a clock change.</p>
        </div>
      )}
    </div>
  );
}
