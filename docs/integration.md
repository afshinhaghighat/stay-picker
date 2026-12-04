# Booking integration

## 1. Turn your availability into rules

Most booking backends can give you existing reservations and blocks. Map them to `unavailable`
ranges; the half-open shape matches reservations directly.

```ts
import type { StayRules } from 'stay-picker';

interface Reservation { check_in: string; check_out: string; source: 'guest' | 'owner' | 'maintenance' }

function toRules(property: { tz: string; min_nights: number }, reservations: Reservation[]): StayRules {
  return {
    timeZone: property.tz,
    minNights: property.min_nights,
    bookingHorizonDays: 365,
    unavailable: reservations.map((r) => ({
      start: r.check_in,
      end: r.check_out, // the departure morning is free for the next guest
      label: r.source === 'guest' ? undefined : r.source === 'owner' ? 'Owner stay' : 'Maintenance',
    })),
  };
}
```

## 2. Load it in the client

```tsx
import { useMemo, useState } from 'react';
import { StayPicker, type StayRange } from 'stay-picker';
import 'stay-picker/styles.css';

export function Availability({ propertyId }: { propertyId: string }) {
  const { data } = useQuery(['availability', propertyId], () => fetch(`/api/properties/${propertyId}/availability`).then((r) => r.json()));
  const rules = useMemo(() => (data ? toRules(data.property, data.reservations) : null), [data]);
  const [stay, setStay] = useState<StayRange | null>(null);

  if (!rules) return <p>Loading availability…</p>;
  return (
    <form method="post" action={`/api/properties/${propertyId}/bookings`}>
      <StayPicker rules={rules} value={stay} onChange={setStay} />
      <input type="hidden" name="checkIn" value={stay?.checkIn ?? ''} />
      <input type="hidden" name="checkOut" value={stay?.checkOut ?? ''} />
      <button disabled={!stay}>Reserve</button>
    </form>
  );
}
```

## 3. Validate on the server with the same engine

Never trust the client. `stay-picker/core` has no React dependency.

```ts
// app/api/properties/[id]/bookings/route.ts (Next.js), or any Node/Deno/Bun/edge handler
import { checkStay, stayToInstants } from 'stay-picker/core';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { checkIn, checkOut } = await req.json();
  const { property, reservations } = await loadAvailability(params.id);

  const verdict = checkStay({ checkIn, checkOut }, toRules(property, reservations));
  if (!verdict.ok) {
    return Response.json(
      { error: verdict.reason!.code, message: verdict.reason!.message, reasons: verdict.reasons },
      { status: 422 },
    );
  }

  // Re-check inside a transaction or with an exclusion constraint to beat races.
  const booking = await db.bookings.create({ propertyId: params.id, checkIn, checkOut, nights: verdict.nights });
  const { checkIn: arrivesAt } = stayToInstants({ checkIn, checkOut }, property.tz, { checkInTime: '16:00' });
  await sendConfirmation(booking, arrivesAt);
  return Response.json(booking, { status: 201 });
}
```

Postgres can enforce no-overlap for you, with the same half-open semantics:

```sql
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (property_id WITH =, daterange(check_in, check_out, '[)') WITH &&);
```

## 4. Show the reason from the server too

The server returns the same codes, so a race ("someone just booked the 12th") can be shown in the
same words:

```tsx
const res = await fetch(url, { method: 'POST', body: JSON.stringify(stay) });
if (res.status === 422) {
  const { message } = await res.json();
  toast.error(message);
}
```

## Pricing and totals

The component doesn't price stays, but `onChange` gives you the night count:

```tsx
<StayPicker rules={rules} value={stay} onChange={(range, { nights }) => { setStay(range); setTotal(nights * nightlyRate); }} />
```

## Next.js / SSR

The component renders on the server and hydrates on the client. Pin `today` to avoid a
server/client mismatch around midnight:

```tsx
const rules = useMemo(() => ({ ...base, today: serverToday }), [serverToday]);
```

Import the stylesheet once (e.g. in `app/layout.tsx`): `import 'stay-picker/styles.css';`.
The component uses hooks, so in the App Router render it from a `'use client'` file.

## Theming

Override tokens anywhere above the picker:

```css
.booking .sp-root {
  --sp-accent: #e11d48;
  --sp-accent-fg: #fff;
  --sp-range: #ffe4e6;
  --sp-range-fg: #881337;
  --sp-radius: 10px;
  --sp-font: 'Inter', sans-serif;
}
```

Dark mode follows `prefers-color-scheme`. Force it with `className="sp-dark"` or
`className="sp-light"`.

## Building your own UI

Use `useStayPicker` for the selection logic and `monthGrid` + `dayState` for each cell:

```tsx
import { useStayPicker, monthGrid, dayState } from 'stay-picker';

function TinyPicker({ rules }) {
  const p = useStayPicker({ rules });
  return (
    <>
      {monthGrid(p.today.toPlainYearMonth()).flat().map((d, i) => {
        if (!d) return <span key={i} />;
        const s = dayState(d, p.selection, rules);
        return (
          <button key={i} onClick={() => p.select(d)} title={s.verdict.reason?.message} aria-disabled={!s.verdict.ok}>
            {d.day}
          </button>
        );
      })}
      <p role="status">{p.message?.text}</p>
    </>
  );
}
```
