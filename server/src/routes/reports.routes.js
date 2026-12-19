import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getMonthToDateRange,
  getPreviousMonthRange,
  getTodayDateString,
  isValidDateString,
} from '../utils/date.js';
import { buildDailyChartSeries, computeStats, sortReadingsBySlot } from '../utils/reports.js';
import { serializeReading } from '../validators/reading.validator.js';

export function createReportsRouter({ query, getToday = () => getTodayDateString(env.appTimezone) }) {
  const router = Router();

  router.use(requireAuth);

  // GET /api/reports?date=YYYY-MM-DD
  router.get('/', async (req, res, next) => {
    try {
      const selectedDate = req.query.date ? String(req.query.date).trim() : getToday();

      if (!isValidDateString(selectedDate)) {
        return res.status(400).json({ error: 'Invalid date parameter. Use YYYY-MM-DD.' });
      }

      const mtdRange = getMonthToDateRange(selectedDate);
      const prevMonthRange = getPreviousMonthRange(selectedDate);

      // Single indexed query covers previous full month through selected date
      const result = await query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
         ORDER BY reading_date ASC`,
        [req.user.id, prevMonthRange.start, mtdRange.end]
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

      return res.json({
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
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
