import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { StayPicker, type StayRange, type StayRules } from '../src';

const rules: StayRules = {
  today: '2026-03-01',
  timeZone: 'America/New_York',
  minNights: 2,
  blockedArrivals: { weekdays: [7] }, // no Sunday arrivals
  unavailable: [{ start: '2026-03-20', end: '2026-03-23', label: 'Owner stay' }],
};

const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;
const status = () => screen.getByRole('status');

function Controlled(props: { onChange?: (r: StayRange | null, i: { nights: number }) => void; onReject?: () => void }) {
  const [value, setValue] = useState<StayRange | null>(null);
  return (
    <StayPicker
      rules={rules}
      value={value}
      mobileBreakpoint={0}
      onReject={props.onReject}
      onChange={(r, info) => {
        setValue(r);
        props.onChange?.(r, info);
      }}
    />
  );
}

describe('<StayPicker>', () => {
  it('renders two months with a labelled grid each', () => {
    render(<Controlled />);
    const grids = screen.getAllByRole('grid');
    expect(grids).toHaveLength(2);
    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(screen.getByText('April 2026')).toBeInTheDocument();
  });

  it('emits a valid range with its night count', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(day('2026-03-06'));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(day('2026-03-09'));
    expect(onChange).toHaveBeenCalledWith({ checkIn: '2026-03-06', checkOut: '2026-03-09' }, { nights: 3 });
    expect(day('2026-03-06')).toHaveClass('is-checkin');
    expect(day('2026-03-07')).toHaveClass('in-range');
    expect(day('2026-03-09')).toHaveClass('is-checkout');
    expect(status()).toHaveTextContent('3 nights selected.');
  });

  it('ACC 2: a blocked arrival explains itself without committing a range', async () => {
    const onChange = vi.fn();
    const onReject = vi.fn();
    render(<Controlled onChange={onChange} onReject={onReject} />);
    await userEvent.click(day('2026-03-08')); // a Sunday
    expect(onChange).not.toHaveBeenCalled();
    expect(onReject).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'blocked-arrival' }),
      { date: '2026-03-08', role: 'arrival' },
    );
    expect(status()).toHaveTextContent("Arrivals aren't possible on Sundays.");
    expect(status()).toHaveTextContent('blocked-arrival');
    expect(day('2026-03-08')).not.toHaveClass('is-checkin');
    expect(document.querySelector('.is-checkin')).toBeNull();
  });

  it('keeps the check-in when a proposed checkout fails, and says why', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(day('2026-03-17'));
    // Too short first.
    await userEvent.click(day('2026-03-18'));
    expect(status()).toHaveTextContent('The minimum stay is 2 nights (this one is 1 night).');
    expect(day('2026-03-17')).toHaveClass('is-checkin');
    // Then across the owner stay.
    await userEvent.click(day('2026-03-24'));
    expect(status()).toHaveTextContent('overlaps an unavailable night on Mar 20 (Owner stay)');
    expect(day('2026-03-17')).toHaveClass('is-checkin');
    expect(onChange).not.toHaveBeenCalled();
    // Back-to-back with the block is fine: checkout day is not a night.
    await userEvent.click(day('2026-03-20'));
    expect(onChange).toHaveBeenCalledWith({ checkIn: '2026-03-17', checkOut: '2026-03-20' }, { nights: 3 });
  });

  it('keeps unavailable days focusable and puts the reason in the accessible name', () => {
    render(<Controlled />);
    const sunday = day('2026-03-15');
    expect(sunday).toHaveAttribute('aria-disabled', 'true');
    expect(sunday).not.toBeDisabled();
    expect(sunday.getAttribute('aria-label')).toContain("Unavailable: Arrivals aren't possible on Sundays.");
  });

  it('supports keyboard selection with arrows, Enter and Escape', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const user = userEvent.setup();
    // Today is the tab stop.
    expect(day('2026-03-01')).toHaveAttribute('tabindex', '0');
    await user.tab(); // "Next month" (Previous is disabled in the first month)
    await user.tab();
    expect(day('2026-03-01')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowRight}'); // Mar 9 (Monday)
    expect(day('2026-03-09')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(day('2026-03-09')).toHaveClass('is-checkin');
    await user.keyboard('{Escape}');
    expect(day('2026-03-09')).not.toHaveClass('is-checkin');
    await user.keyboard('{Enter}{ArrowRight}{ArrowRight}{ArrowRight}{Enter}');
    expect(onChange).toHaveBeenCalledWith({ checkIn: '2026-03-09', checkOut: '2026-03-12' }, { nights: 3 });
  });

  it('pages months with PageDown and follows focus', async () => {
    render(<Controlled />);
    const user = userEvent.setup();
    await user.tab();
    await user.tab();
    await user.keyboard('{PageDown}{PageDown}');
    expect(day('2026-05-01')).toHaveFocus();
    expect(screen.getByText('May 2026')).toBeInTheDocument();
  });

  it('clears a committed range', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(day('2026-03-02'));
    await userEvent.click(day('2026-03-04'));
    await userEvent.click(screen.getByRole('button', { name: 'Clear dates' }));
    expect(onChange).toHaveBeenLastCalledWith(null, { nights: 0 });
    expect(document.querySelector('.is-checkin')).toBeNull();
  });

  it('works uncontrolled with a default value', () => {
    render(<StayPicker rules={rules} defaultValue={{ checkIn: '2026-03-02', checkOut: '2026-03-05' }} mobileBreakpoint={0} />);
    const summary = document.querySelector('.sp-summary')!;
    expect(within(summary as HTMLElement).getByText('3 nights')).toBeInTheDocument();
  });

  it('accepts custom reason text', async () => {
    render(
      <StayPicker
        rules={rules}
        mobileBreakpoint={0}
        formatReason={(r) => (r.code === 'blocked-arrival' ? 'Sonntags keine Anreise.' : r.message)}
      />,
    );
    await userEvent.click(day('2026-03-08'));
    expect(status()).toHaveTextContent('Sonntags keine Anreise.');
  });
});
