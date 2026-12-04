import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { StayPicker, type StayRange, type StayPickerProps } from '../src';

const today = '2026-03-01';

const meta = {
  title: 'StayPicker',
  component: StayPicker,
  args: {
    rules: { today, timeZone: 'America/New_York', minNights: 2 },
    months: 2,
    weekStartsOn: 1,
    locale: 'en-US',
  },
  render: function Render(args: StayPickerProps) {
    const [value, setValue] = useState<StayRange | null>(args.value ?? null);
    return <StayPicker {...args} value={value} onChange={(r) => setValue(r)} />;
  },
} satisfies Meta<typeof StayPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {};

export const MinimumStayAndBlackouts: Story = {
  name: 'Minimum stay + booked nights',
  args: {
    rules: {
      today,
      minNights: 3,
      unavailable: [
        { start: '2026-03-12', end: '2026-03-15', label: 'Booked' },
        { start: '2026-03-27', end: '2026-04-03', label: 'Owner stay' },
        '2026-03-20',
      ],
    },
  },
};

export const BlockedArrivals: Story = {
  name: 'No Sunday arrivals, no Saturday departures',
  args: {
    rules: { today, blockedArrivals: { weekdays: [7] }, blockedDepartures: { weekdays: [6] } },
  },
};

export const SeasonalMinimum: Story = {
  name: 'Seasonal minimum stay',
  args: {
    rules: {
      today,
      minNights: 2,
      seasons: [{ start: '2026-04-01', end: '2026-04-30', minNights: 7, label: 'Spring festival' }],
    },
    initialMonth: '2026-03',
  },
};

export const DaylightSaving: Story = {
  name: 'Across a DST change (America/New_York)',
  args: {
    rules: { today, timeZone: 'America/New_York' },
    value: { checkIn: '2026-03-07', checkOut: '2026-03-10' },
  },
};

export const OneMonth: Story = {
  name: 'Single month (mobile layout)',
  args: { months: 1 },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

export const SundayFirstGerman: Story = {
  name: 'Localized (de-DE, custom reasons)',
  args: {
    locale: 'de-DE',
    rules: { today, minNights: 2, blockedArrivals: { weekdays: [7] } },
    labels: {
      previousMonth: 'Vorheriger Monat',
      nextMonth: 'Nächster Monat',
      clear: 'Zurücksetzen',
      selectCheckIn: 'Anreisedatum wählen.',
      checkIn: 'Anreise',
      checkOut: 'Abreise',
      unavailable: 'Nicht verfügbar',
      nights: (n: number) => `${n} ${n === 1 ? 'Nacht' : 'Nächte'}`,
    },
    formatReason: (r) =>
      r.code === 'blocked-arrival'
        ? 'Sonntags ist keine Anreise möglich.'
        : r.code === 'min-stay'
          ? `Mindestaufenthalt: ${r.nights} Nächte.`
          : r.message,
  },
};

export const DarkTheme: Story = {
  args: { className: 'sp-dark', rules: { today, minNights: 2, unavailable: [{ start: '2026-03-10', end: '2026-03-14' }] } },
  parameters: { backgrounds: { default: 'dark' } },
};
