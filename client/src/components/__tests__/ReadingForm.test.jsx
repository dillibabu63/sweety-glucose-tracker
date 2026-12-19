import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReadingForm } from '../ReadingForm.jsx';

const TODAY = '2026-10-15';

describe('ReadingForm', () => {
  it('shows required message when glucose value is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm initialDate={TODAY} today={TODAY} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /save reading/i }));

    expect(await screen.findByText('Please enter a glucose value.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects out-of-range and decimal glucose values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm initialDate={TODAY} today={TODAY} onSubmit={onSubmit} />);

    const valueInput = screen.getByLabelText(/glucose value/i);
    await user.type(valueInput, '30');
    await user.click(screen.getByRole('button', { name: /save reading/i }));
    expect(await screen.findByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '120.5');
    await user.click(screen.getByRole('button', { name: /save reading/i }));
    expect(await screen.findByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '650');
    await user.click(screen.getByRole('button', { name: /save reading/i }));
    expect(await screen.findByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects future dates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm initialDate={TODAY} today={TODAY} onSubmit={onSubmit} />);

    const dateInput = screen.getByLabelText(/date/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-10-16');
    await user.type(screen.getByLabelText(/glucose value/i), '110');
    await user.click(screen.getByRole('button', { name: /save reading/i }));

    expect(await screen.findByText('Date cannot be in the future.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects duplicate slot on the same date', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        initialDate={TODAY}
        today={TODAY}
        existingReadingsForDate={[{ id: 1, date: TODAY, slot: 'after_lunch', value: 140 }]}
        onSubmit={onSubmit}
      />
    );

    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
    await user.type(screen.getByLabelText(/glucose value/i), '155');
    await user.click(screen.getByRole('button', { name: /save reading/i }));

    expect(
      await screen.findByText('You already have an After lunch reading for this date.')
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a valid reading', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<ReadingForm initialDate={TODAY} today={TODAY} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_breakfast');
    await user.type(screen.getByLabelText(/glucose value/i), '128');
    await user.click(screen.getByRole('button', { name: /save reading/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      date: TODAY,
      slot: 'after_breakfast',
      value: 128,
    });
  });

  it('allows updating an existing reading on the same slot without duplicate error', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const existing = { id: 42, date: TODAY, slot: 'after_lunch', value: 140 };

    render(
      <ReadingForm
        initialDate={TODAY}
        today={TODAY}
        initialReading={existing}
        existingReadingsForDate={[existing]}
        onSubmit={onSubmit}
      />
    );

    const valueInput = screen.getByLabelText(/glucose value/i);
    await user.clear(valueInput);
    await user.type(valueInput, '132');
    await user.click(screen.getByRole('button', { name: /update reading/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      date: TODAY,
      slot: 'after_lunch',
      value: 132,
    });
  });
});
