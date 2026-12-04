import { useState } from 'react';
import { checkStay, type StayRules } from 'stay-picker';

const RULES: StayRules = {
  today: '2026-03-02',
  timeZone: 'America/New_York',
  minNights: 3,
  maxNights: 21,
  blockedArrivals: { weekdays: [7] },
  unavailable: [{ start: '2026-03-12', end: '2026-03-15', label: 'Booked' }],
};

const PRESETS: Array<[string, string, string]> = [
  ['Across DST', '2026-03-07', '2026-03-10'],
  ['Sunday arrival', '2026-03-08', '2026-03-11'],
  ['Overlap', '2026-03-09', '2026-03-14'],
  ['Several at once', '2026-03-15', '2026-03-16'],
  ['Back-to-back', '2026-03-09', '2026-03-12'],
  ['Feb 30', '2026-02-30', '2026-03-03'],
];

export function ServerLab() {
  const [checkIn, setCheckIn] = useState('2026-03-07');
  const [checkOut, setCheckOut] = useState('2026-03-10');
  const v = checkStay({ checkIn, checkOut }, RULES);
  const status = v.ok ? 201 : 422;
  const body = v.ok
    ? { checkIn, checkOut, nights: v.nights }
    : { error: v.reason!.code, message: v.reason!.message, reasons: v.reasons.map((r) => r.code) };

  return (
    <div className="server">
      <div className="terminal">
        <div className="terminal-bar">
          <i />
          <i />
          <i />
          <span>POST /api/bookings</span>
        </div>
        <div className="terminal-body">
          <div className="req">
            <label>
              <span>checkIn</span>
              <input value={checkIn} onChange={(e) => setCheckIn(e.target.value)} spellCheck={false} />
            </label>
            <label>
              <span>checkOut</span>
              <input value={checkOut} onChange={(e) => setCheckOut(e.target.value)} spellCheck={false} />
            </label>
          </div>
          <div className="chips">
            {PRESETS.map(([label, a, b]) => (
              <button
                key={label}
                type="button"
                className={a === checkIn && b === checkOut ? 'chip on' : 'chip'}
                onClick={() => {
                  setCheckIn(a);
                  setCheckOut(b);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className={`response s${status}`}>
            <span className="status">
              HTTP {status} {v.ok ? 'Created' : 'Unprocessable Entity'}
            </span>
            <pre>
              <code>{JSON.stringify(body, null, 2)}</code>
            </pre>
          </div>
        </div>
      </div>
      <div className="server-code">
        <pre>
          <code>{`import { checkStay } from 'stay-picker/core';

const rules = {
  timeZone: 'America/New_York',
  minNights: 3,
  maxNights: 21,
  blockedArrivals: { weekdays: [7] },
  unavailable: [
    { start: '2026-03-12', end: '2026-03-15', label: 'Booked' },
  ],
};

export async function POST(req) {
  const { checkIn, checkOut } = await req.json();
  const v = checkStay({ checkIn, checkOut }, rules);

  if (!v.ok) {
    return Response.json({
      error: v.reason.code,
      message: v.reason.message,
      reasons: v.reasons.map((r) => r.code),
    }, { status: 422 });
  }
  return Response.json({ checkIn, checkOut, nights: v.nights },
    { status: 201 });
}`}</code>
        </pre>
      </div>
    </div>
  );
}
