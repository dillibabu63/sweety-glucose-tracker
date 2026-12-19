import { describe, expect, it } from 'vitest';
import {
  getMonthToDateRange,
  getPreviousMonthRange,
  isValidDateString,
} from '../src/utils/date.js';
import { buildDailyChartSeries, computeStats, sortReadingsBySlot } from '../src/utils/reports.js';

describe('date helpers', () => {
  it('computes month-to-date range accurately', () => {
    expect(getMonthToDateRange('2026-10-15')).toEqual({
      start: '2026-10-01',
      end: '2026-10-15',
    });
  });

  it('computes previous month range for mid-year date', () => {
    expect(getPreviousMonthRange('2026-10-15')).toEqual({
      start: '2026-09-01',
      end: '2026-09-30',
    });
  });

  it('handles January -> December previous year rollover', () => {
    expect(getPreviousMonthRange('2026-01-10')).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });

  it('handles leap year February correctly', () => {
    expect(getPreviousMonthRange('2024-03-05')).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    });
    expect(getPreviousMonthRange('2026-03-05')).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
    });
  });

  it('validates real calendar dates', () => {
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('15-10-2026')).toBe(false);
  });
});

describe('report helpers', () => {
  it('returns null stats when readings array is empty', () => {
    expect(computeStats([])).toEqual({
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    });
  });

  it('computes highest, lowest, count, and average rounded to 1 decimal', () => {
    const stats = computeStats([{ value: 100 }, { value: 120 }, { value: 121 }]);
    expect(stats).toEqual({
      count: 3,
      highest: 121,
      lowest: 100,
      average: 113.7,
    });
  });

  it('sorts readings by slot order', () => {
    const sorted = sortReadingsBySlot([
      { slot: 'after_dinner', value: 130 },
      { slot: 'morning_fasting', value: 95 },
      { slot: 'after_lunch', value: 140 },
      { slot: 'after_breakfast', value: 135 },
    ]);
    expect(sorted.map((r) => r.slot)).toEqual([
      'morning_fasting',
      'after_breakfast',
      'after_lunch',
      'after_dinner',
    ]);
  });

  it('builds ascending daily chart series', () => {
    const series = buildDailyChartSeries([
      { date: '2026-10-03', value: 120 },
      { date: '2026-10-01', value: 100 },
      { date: '2026-10-01', value: 110 },
    ]);
    expect(series).toEqual([
      { date: '2026-10-01', average: 105, highest: 110, lowest: 100, count: 2 },
      { date: '2026-10-03', average: 120, highest: 120, lowest: 120, count: 1 },
    ]);
  });
});
