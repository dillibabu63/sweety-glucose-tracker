import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { getTodayDateString, isValidDateString } from '../utils/date.js';
import { buildUserReportPayload } from '../utils/reports.js';

export function createReportsRouter({
  query,
  getToday = () => getTodayDateString(env.appTimezone),
  reportCache = null,
}) {
  const router = Router();

  router.use(requireAuth);

  // GET /api/reports?date=YYYY-MM-DD
  router.get('/', async (req, res, next) => {
    try {
      const selectedDate = req.query.date ? String(req.query.date).trim() : getToday();

      if (!isValidDateString(selectedDate)) {
        return res.status(400).json({ error: 'Invalid date parameter. Use YYYY-MM-DD.' });
      }

      if (reportCache?.enabled) {
        const cached = await reportCache.get(req.user.id, selectedDate);
        if (cached) {
          res.set('X-Cache', 'HIT');
          return res.json(cached);
        }
      }

      const payload = await buildUserReportPayload({
        query,
        userId: req.user.id,
        selectedDate,
      });

      if (reportCache?.enabled) {
        await reportCache.set(req.user.id, selectedDate, payload);
        res.set('X-Cache', 'MISS');
      }

      return res.json(payload);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
