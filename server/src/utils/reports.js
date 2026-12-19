import { SLOT_ORDER } from '../constants.js';
import { getMonthToDateRange, getPreviousMonthRange } from './date.js';
import { serializeReading } from '../validators/reading.validator.js';

/**
 * Computes highest, lowest, average (rounded to 1 decimal), and count.
 * Returns null stats when there are no readings.
 */
export function computeStats(readings) {
  if (!readings || readings.length === 0) {
    return {
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  let highest = -Infinity;
  let lowest = Infinity;
  let sum = 0;

  for (const r of readings) {
    const val = Number(r.value);
    if (val > highest) highest = val;
    if (val < lowest) lowest = val;
    sum += val;
  }

  return {
    count: readings.length,
    highest,
    lowest,
    average: Math.round((sum / readings.length) * 10) / 10,
  };
}

/**
 * Groups readings by date into chart series points sorted ascending by date.
 */
export function buildDailyChartSeries(readings) {
  const byDate = new Map();

  for (const r of readings) {
    const date = r.date || r.reading_date;
    if (!byDate.has(date)) {
      byDate.set(date, []);
    }
    byDate.get(date).push(r);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayReadings]) => {
      const stats = computeStats(dayReadings);
      return {
        date,
        average: stats.average,
        highest: stats.highest,
        lowest: stats.lowest,
        count: stats.count,
      };
    });
}

/**
 * Sorts readings by slot order (Morning -> After breakfast -> After lunch -> After dinner).
 */
export function sortReadingsBySlot(readings) {
  return [...readings].sort(
    (a, b) => (SLOT_ORDER[a.slot] || 99) - (SLOT_ORDER[b.slot] || 99)
  );
}

/**
 * Queries and assembles the full Daily / Month-to-date / Monthly report payload
 * for a single user and selected date. Shared by patient and doctor routes.
 */
export async function buildUserReportPayload({ query, userId, selectedDate }) {
  const mtdRange = getMonthToDateRange(selectedDate);
  const prevMonthRange = getPreviousMonthRange(selectedDate);

  const result = await query(
    `SELECT id, reading_date, slot, value, created_at, updated_at
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
     ORDER BY reading_date ASC`,
    [userId, prevMonthRange.start, mtdRange.end]
  );

  const allReadings = result.rows.map(serializeReading);

  const dailyReadings = sortReadingsBySlot(
    allReadings.filter((r) => r.date === selectedDate)
  );
  const mtdReadings = allReadings.filter(
    (r) => r.date >= mtdRange.start && r.date <= mtdRange.end
  );
  const prevMonthReadings = allReadings.filter(
    (r) => r.date >= prevMonthRange.start && r.date <= prevMonthRange.end
  );

  return {
    selectedDate,
    daily: {
      start: selectedDate,
      end: selectedDate,
      ...computeStats(dailyReadings),
      readings: dailyReadings,
    },
    monthToDate: {
      start: mtdRange.start,
      end: mtdRange.end,
      ...computeStats(mtdReadings),
    },
    monthly: {
      start: prevMonthRange.start,
      end: prevMonthRange.end,
      ...computeStats(prevMonthReadings),
    },
    chart: {
      monthToDate: buildDailyChartSeries(mtdReadings),
      previousMonth: buildDailyChartSeries(prevMonthReadings),
    },
  };
}
