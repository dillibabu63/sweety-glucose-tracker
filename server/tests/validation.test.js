import { describe, expect, it } from 'vitest';
import {
  formatDuplicateSlotMessage,
  validateReadingInput,
} from '../src/validators/reading.validator.js';

const TODAY = '2026-10-15';

describe('validateReadingInput', () => {
  it('accepts a valid reading within bounds', () => {
    const result = validateReadingInput(
      { date: '2026-10-15', slot: 'morning_fasting', value: 112 },
      { today: TODAY }
    );
    expect(result.error).toBeNull();
    expect(result.data).toEqual({
      date: '2026-10-15',
      slot: 'morning_fasting',
      value: 112,
    });
  });

  it('requires a glucose value with exact friendly message', () => {
    for (const empty of [undefined, null, '']) {
      const result = validateReadingInput(
        { date: '2026-10-15', slot: 'after_lunch', value: empty },
        { today: TODAY }
      );
      expect(result.error).toBe('Please enter a glucose value.');
      expect(result.details.value).toBe('Please enter a glucose value.');
    }
  });

  it('accepts boundary values 40 and 600', () => {
    expect(
      validateReadingInput(
        { date: '2026-10-15', slot: 'after_breakfast', value: 40 },
        { today: TODAY }
      ).error
    ).toBeNull();
    expect(
      validateReadingInput(
        { date: '2026-10-15', slot: 'after_dinner', value: '600' },
        { today: TODAY }
      ).error
    ).toBeNull();
  });

  it('rejects values outside 40..600 or non-integers', () => {
    for (const bad of [39, 601, 0, -50, 110.5, '125.2', 'abc']) {
      const result = validateReadingInput(
        { date: '2026-10-15', slot: 'after_lunch', value: bad },
        { today: TODAY }
      );
      expect(result.error).toBe('Value must be between 40 and 600 mg/dl.');
    }
  });

  it('rejects future dates', () => {
    const result = validateReadingInput(
      { date: '2026-10-16', slot: 'morning_fasting', value: 100 },
      { today: TODAY }
    );
    expect(result.error).toBe('Date cannot be in the future.');
    expect(result.details.date).toBe('Date cannot be in the future.');
  });

  it('rejects invalid calendar dates', () => {
    const result = validateReadingInput(
      { date: '2026-02-30', slot: 'morning_fasting', value: 100 },
      { today: TODAY }
    );
    expect(result.error).toBe('Please enter a valid date (YYYY-MM-DD).');
  });

  it('formats duplicate slot error messages grammatically', () => {
    expect(formatDuplicateSlotMessage('after_lunch')).toBe(
      'You already have an After lunch reading for this date.'
    );
    expect(formatDuplicateSlotMessage('morning_fasting')).toBe(
      'You already have a Morning (fasting) reading for this date.'
    );
  });
});
