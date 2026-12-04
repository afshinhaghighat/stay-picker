// Validate a booking request on the server with the same rules the guest saw.
// Run from a project that has stay-picker installed:  node validate-booking.mjs
import { checkStay, eligibleCheckouts, stayToInstants } from 'stay-picker/core';

const rules = {
  timeZone: 'America/New_York',
  today: '2026-03-01', // fixed so the output below is stable; omit in production
  minNights: 3,
  blockedArrivals: { weekdays: [7] }, // no Sunday arrivals
  unavailable: [{ start: '2026-03-12', end: '2026-03-15', label: 'Booked' }],
};

const requests = [
  { checkIn: '2026-03-07', checkOut: '2026-03-10' }, // across the DST change
  { checkIn: '2026-03-08', checkOut: '2026-03-11' }, // Sunday arrival
  { checkIn: '2026-03-09', checkOut: '2026-03-14' }, // overlaps a booking
  { checkIn: '2026-03-16', checkOut: '2026-03-17' }, // too short
];

for (const r of requests) {
  const v = checkStay(r, rules);
  console.log(
    `${r.checkIn} → ${r.checkOut}:`,
    v.ok ? `OK, ${v.nights} nights` : `REJECTED [${v.reason.code}] ${v.reason.message}`,
  );
}

console.log('Checkouts from 2026-03-07:', eligibleCheckouts('2026-03-07', rules).join(', '));
const i = stayToInstants(requests[0], rules.timeZone);
console.log(`Moments: ${i.checkIn} → ${i.checkOut} (${i.hours} h, ${i.nights} nights)`);
