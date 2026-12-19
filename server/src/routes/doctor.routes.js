import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getTodayDateString, isValidDateString } from '../utils/date.js';
import { buildUserReportPayload } from '../utils/reports.js';
import { validateWithZod } from '../validators/auth.validator.js';

const assignPatientSchema = z.object({
  email: z
    .string({ required_error: 'Please enter the patient email.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid patient email address.'),
});

export function createDoctorRouter({
  query,
  getToday = () => getTodayDateString(env.appTimezone),
  reportCache = null,
}) {
  const router = Router();

  router.use(requireAuth, requireRole('doctor'));

  // GET /api/doctor/patients
  router.get('/patients', async (req, res, next) => {
    try {
      const today = getToday();
      const result = await query(
        `SELECT
           u.id,
           u.name,
           u.email,
           dp.assigned_at,
           COUNT(r.id)::int AS today_count
         FROM doctor_patients dp
         INNER JOIN users u ON u.id = dp.patient_id
         LEFT JOIN readings r
           ON r.user_id = u.id AND r.reading_date = $2
         WHERE dp.doctor_id = $1
         GROUP BY u.id, u.name, u.email, dp.assigned_at
         ORDER BY u.name ASC`,
        [req.user.id, today]
      );

      return res.json({
        data: result.rows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          assignedAt: row.assigned_at,
          todayCount: Number(row.today_count || 0),
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/doctor/patients { email }
  router.post('/patients', async (req, res, next) => {
    try {
      const { data, error, details } = validateWithZod(assignPatientSchema, req.body);
      if (error) {
        return res.status(400).json({ error, details });
      }

      const patientRes = await query(
        `SELECT id, name, email, role FROM users WHERE email = $1`,
        [data.email]
      );
      if (patientRes.rowCount === 0 || patientRes.rows[0].role !== 'patient') {
        return res.status(404).json({
          error: 'No patient account found with that email.',
        });
      }

      const patient = patientRes.rows[0];
      await query(
        `INSERT INTO doctor_patients (doctor_id, patient_id)
         VALUES ($1, $2)
         ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
        [req.user.id, patient.id]
      );

      return res.status(201).json({
        data: {
          id: patient.id,
          name: patient.name,
          email: patient.email,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/doctor/patients/:patientId/reports?date=YYYY-MM-DD
  router.get('/patients/:patientId/reports', async (req, res, next) => {
    try {
      const patientId = Number(req.params.patientId);
      if (!Number.isInteger(patientId) || patientId < 1) {
        return res.status(400).json({ error: 'Invalid patient ID.' });
      }

      const selectedDate = req.query.date ? String(req.query.date).trim() : getToday();
      if (!isValidDateString(selectedDate)) {
        return res.status(400).json({ error: 'Invalid date parameter. Use YYYY-MM-DD.' });
      }

      const assignment = await query(
        `SELECT u.id, u.name, u.email
         FROM doctor_patients dp
         INNER JOIN users u ON u.id = dp.patient_id
         WHERE dp.doctor_id = $1 AND dp.patient_id = $2`,
        [req.user.id, patientId]
      );

      if (assignment.rowCount === 0) {
        return res.status(403).json({
          error: 'This patient is not assigned to your doctor account.',
        });
      }

      let report = null;
      if (reportCache?.enabled) {
        report = await reportCache.get(patientId, selectedDate);
        if (report) res.set('X-Cache', 'HIT');
      }

      if (!report) {
        report = await buildUserReportPayload({
          query,
          userId: patientId,
          selectedDate,
        });
        if (reportCache?.enabled) {
          await reportCache.set(patientId, selectedDate, report);
          res.set('X-Cache', 'MISS');
        }
      }

      return res.json({
        patient: assignment.rows[0],
        ...report,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
