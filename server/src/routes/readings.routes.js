import { Router } from 'express';
import { MAX_READINGS_PER_DAY, SLOT_KEYS } from '../constants.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { getTodayDateString, isValidDateString } from '../utils/date.js';
import {
  formatDuplicateSlotMessage,
  serializeReading,
  validateReadingInput,
} from '../validators/reading.validator.js';

const SLOT_ORDER_SQL = `CASE slot
  WHEN 'morning_fasting' THEN 1
  WHEN 'after_breakfast' THEN 2
  WHEN 'after_lunch' THEN 3
  WHEN 'after_dinner' THEN 4
  ELSE 5
END`;

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return parsed;
}

export function createReadingsRouter({
  query,
  getToday = () => getTodayDateString(env.appTimezone),
  reportCache = null,
}) {
  const router = Router();

  router.use(requireAuth);

  // GET /api/readings?page=1&limit=20&date=YYYY-MM-DD&from=YYYY-MM-DD&to=YYYY-MM-DD&slot=...
  router.get('/', async (req, res, next) => {
    try {
      const page = parsePositiveInt(req.query.page, 1);
      const limit = Math.min(100, parsePositiveInt(req.query.limit, 20));
      const offset = (page - 1) * limit;

      const conditions = ['user_id = $1'];
      const params = [req.user.id];

      if (req.query.date) {
        if (!isValidDateString(req.query.date)) {
          return res.status(400).json({ error: 'Invalid date filter. Use YYYY-MM-DD.' });
        }
        params.push(req.query.date);
        conditions.push(`reading_date = $${params.length}`);
      }

      if (req.query.from) {
        if (!isValidDateString(req.query.from)) {
          return res.status(400).json({ error: 'Invalid from date filter. Use YYYY-MM-DD.' });
        }
        params.push(req.query.from);
        conditions.push(`reading_date >= $${params.length}`);
      }

      if (req.query.to) {
        if (!isValidDateString(req.query.to)) {
          return res.status(400).json({ error: 'Invalid to date filter. Use YYYY-MM-DD.' });
        }
        params.push(req.query.to);
        conditions.push(`reading_date <= $${params.length}`);
      }

      if (req.query.slot) {
        if (!SLOT_KEYS.includes(req.query.slot)) {
          return res.status(400).json({ error: 'Invalid time slot filter.' });
        }
        params.push(req.query.slot);
        conditions.push(`slot = $${params.length}`);
      }

      const whereClause = conditions.join(' AND ');

      const countResult = await query(
        `SELECT COUNT(*)::int AS total FROM readings WHERE ${whereClause}`,
        params
      );
      const total = countResult.rows[0]?.total || 0;

      const listParams = [...params, limit, offset];
      const rowsResult = await query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         WHERE ${whereClause}
         ORDER BY reading_date DESC, ${SLOT_ORDER_SQL} ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams
      );

      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

      return res.json({
        data: rowsResult.rows.map(serializeReading),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/readings/:id
  router.get('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: 'Invalid reading ID.' });
      }

      const result = await query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         WHERE id = $1 AND user_id = $2`,
        [id, req.user.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Reading not found.' });
      }

      return res.json({ data: serializeReading(result.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/readings
  router.post('/', async (req, res, next) => {
    try {
      const { data, error, details } = validateReadingInput(req.body, { today: getToday() });
      if (error) {
        return res.status(400).json({ error, details });
      }

      // Inspect existing readings for this user & date to enforce both max-4 and unique-slot rules
      const dayResult = await query(
        'SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2',
        [req.user.id, data.date]
      );

      const existingSlots = dayResult.rows.map((r) => r.slot);
      if (existingSlots.includes(data.slot)) {
        const message = formatDuplicateSlotMessage(data.slot);
        return res.status(409).json({ error: message, details: { slot: message } });
      }

      if (existingSlots.length >= MAX_READINGS_PER_DAY) {
        const message = 'You can add only 4 readings per day.';
        return res.status(409).json({ error: message, details: { date: message } });
      }

      const inserted = await query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         RETURNING id, reading_date, slot, value, created_at, updated_at`,
        [req.user.id, data.date, data.slot, data.value]
      );

      if (reportCache) await reportCache.invalidateUser(req.user.id);

      return res.status(201).json({ data: serializeReading(inserted.rows[0]) });
    } catch (err) {
      if (err && err.code === '23505') {
        const message = formatDuplicateSlotMessage(req.body?.slot);
        return res.status(409).json({ error: message, details: { slot: message } });
      }
      return next(err);
    }
  });

  // PUT /api/readings/:id
  router.put('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: 'Invalid reading ID.' });
      }

      const existing = await query(
        `SELECT id, reading_date, slot, value
         FROM readings
         WHERE id = $1 AND user_id = $2`,
        [id, req.user.id]
      );
      if (existing.rowCount === 0) {
        return res.status(404).json({ error: 'Reading not found.' });
      }

      const { data, error, details } = validateReadingInput(req.body, { today: getToday() });
      if (error) {
        return res.status(400).json({ error, details });
      }

      // Check other readings on the target date (excluding this reading's own id)
      const dayResult = await query(
        `SELECT id, slot FROM readings
         WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
        [req.user.id, data.date, id]
      );

      const otherSlots = dayResult.rows.map((r) => r.slot);
      if (otherSlots.includes(data.slot)) {
        const message = formatDuplicateSlotMessage(data.slot);
        return res.status(409).json({ error: message, details: { slot: message } });
      }

      if (otherSlots.length >= MAX_READINGS_PER_DAY) {
        const message = 'You can add only 4 readings per day.';
        return res.status(409).json({ error: message, details: { date: message } });
      }

      const updated = await query(
        `UPDATE readings
         SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
         WHERE id = $4 AND user_id = $5
         RETURNING id, reading_date, slot, value, created_at, updated_at`,
        [data.date, data.slot, data.value, id, req.user.id]
      );

      if (reportCache) await reportCache.invalidateUser(req.user.id);

      return res.json({ data: serializeReading(updated.rows[0]) });
    } catch (err) {
      if (err && err.code === '23505') {
        const message = formatDuplicateSlotMessage(req.body?.slot);
        return res.status(409).json({ error: message, details: { slot: message } });
      }
      return next(err);
    }
  });

  // DELETE /api/readings/:id
  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: 'Invalid reading ID.' });
      }

      const deleted = await query(
        'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
        [id, req.user.id]
      );

      if (deleted.rowCount === 0) {
        return res.status(404).json({ error: 'Reading not found.' });
      }

      if (reportCache) await reportCache.invalidateUser(req.user.id);

      return res.json({ message: 'Reading deleted.', id });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
