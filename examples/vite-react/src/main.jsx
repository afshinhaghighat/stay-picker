import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StayPicker, todayIn } from 'stay-picker';
import 'stay-picker/styles.css';

function App() {
  const [stay, setStay] = useState(null);
  const rules = useMemo(() => {
    const today = todayIn('Europe/Lisbon');
    return {
      timeZone: 'Europe/Lisbon',
      minNights: 3,
      blockedArrivals: { weekdays: [7] },
      unavailable: [{ start: today.add({ days: 4 }).toString(), end: today.add({ days: 8 }).toString(), label: 'Booked' }],
    };
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui', padding: 24 }}>
      <h1>Book your stay</h1>
      <StayPicker rules={rules} value={stay} onChange={(range) => setStay(range)} />
      <pre>{JSON.stringify(stay, null, 2)}</pre>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
