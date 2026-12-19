import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createReportCache } from '../src/services/reportCache.js';
import { findUsersNeedingReminders, runReminderSweep } from '../src/jobs/reminderJob.js';

const TODAY = '2026-10-15';

function createMemoryRedis() {
  const store = new Map();
  const sets = new Map();
  return {
    async get(key) {
      return store.get(key) ?? null;
    },
    async set(key, value) {
      store.set(key, value);
    },
    async sadd(key, member) {
      if (!sets.has(key)) sets.set(key, new Set());
      sets.get(key).add(member);
    },
    async smembers(key) {
      return Array.from(sets.get(key) || []);
    },
    async expire() {},
    async del(...keys) {
      for (const k of keys) {
        store.delete(k);
        sets.delete(k);
      }
    },
  };
}

function createBonusMockDb() {
  let nextUserId = 1;
  let nextReadingId = 1;
  const users = [];
  const readings = [];
  const assignments = [];

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized.startsWith('SELECT id FROM users WHERE email = $1')) {
      const rows = users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO users')) {
      const [name, email, password_hash, role = 'patient'] = params;
      const user = { id: nextUserId++, name, email, password_hash, role, created_at: new Date().toISOString() };
      users.push(user);
      return { rows: [user], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT id, name, email, role FROM users WHERE email = $1')) {
      const rows = users
        .filter((u) => u.email === params[0])
        .map(({ id, name, email, role }) => ({ id, name, email, role }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO doctor_patients')) {
      const [doctor_id, patient_id] = params;
      if (!assignments.some((a) => a.doctor_id === doctor_id && a.patient_id === patient_id)) {
        assignments.push({ doctor_id, patient_id, assigned_at: new Date().toISOString() });
      }
      return { rows: [], rowCount: 1 };
    }

    if (normalized.includes('FROM doctor_patients dp') && normalized.includes('GROUP BY')) {
      const [doctor_id, today] = params;
      const rows = assignments
        .filter((a) => a.doctor_id === doctor_id)
        .map((a) => {
          const u = users.find((x) => x.id === a.patient_id);
          const count = readings.filter((r) => r.user_id === u.id && r.reading_date === today).length;
          return { id: u.id, name: u.name, email: u.email, assigned_at: a.assigned_at, today_count: count };
        });
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes('FROM doctor_patients dp') && normalized.includes('dp.patient_id = $2')) {
      const [doctor_id, patient_id] = params;
      const match = assignments.find((a) => a.doctor_id === doctor_id && a.patient_id === patient_id);
      if (!match) return { rows: [], rowCount: 0 };
      const u = users.find((x) => x.id === patient_id);
      return { rows: [{ id: u.id, name: u.name, email: u.email }], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2')) {
      const rows = readings
        .filter((r) => r.user_id === params[0] && r.reading_date === params[1])
        .map((r) => ({ slot: r.slot }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO readings')) {
      const [user_id, reading_date, slot, value] = params;
      const now = new Date().toISOString();
      const reading = { id: nextReadingId++, user_id, reading_date, slot, value, created_at: now, updated_at: now };
      readings.push(reading);
      return { rows: [reading], rowCount: 1 };
    }

    if (normalized.includes('BETWEEN $2 AND $3')) {
      const [user_id, start, end] = params;
      const rows = readings
        .filter((r) => r.user_id === user_id && r.reading_date >= start && r.reading_date <= end)
        .sort((a, b) => a.reading_date.localeCompare(b.reading_date));
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes('HAVING COUNT(r.id) < $2')) {
      const [date, minReadings] = params;
      const rows = users
        .filter((u) => u.role === 'patient')
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          readings_count: readings.filter((r) => r.user_id === u.id && r.reading_date === date).length,
        }))
        .filter((u) => u.readings_count < minReadings);
      return { rows, rowCount: rows.length };
    }

    throw new Error(`Unhandled query: ${normalized}`);
  }

  return { query };
}

describe('Bonus features: Redis cache, BullMQ reminder helper, Doctor role', () => {
  it('caches report responses and invalidates on new reading', async () => {
    const db = createBonusMockDb();
    const reportCache = createReportCache({ client: createMemoryRedis(), ttlSeconds: 300 });
    const app = createApp({ query: db.query, getToday: () => TODAY, reportCache });

    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Maya', email: 'maya@example.com', password: 'Password123!' });
    const token = reg.body.token;

    const missRes = await request(app)
      .get(`/api/reports?date=${TODAY}`)
      .set('Authorization', `Bearer ${token}`);
    expect(missRes.headers['x-cache']).toBe('MISS');
    expect(missRes.body.daily.count).toBe(0);

    const hitRes = await request(app)
      .get(`/api/reports?date=${TODAY}`)
      .set('Authorization', `Bearer ${token}`);
    expect(hitRes.headers['x-cache']).toBe('HIT');

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: TODAY, slot: 'morning_fasting', value: 102 });

    const afterMutation = await request(app)
      .get(`/api/reports?date=${TODAY}`)
      .set('Authorization', `Bearer ${token}`);
    expect(afterMutation.headers['x-cache']).toBe('MISS');
    expect(afterMutation.body.daily.count).toBe(1);
    expect(afterMutation.body.daily.average).toBe(102);
  });

  it('allows doctor role to view assigned patient reports and blocks unauthorized access', async () => {
    const db = createBonusMockDb();
    const app = createApp({ query: db.query, getToday: () => TODAY });

    const patient = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rohan', email: 'rohan@example.com', password: 'Password123!', role: 'patient' });
    const doctor = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dr. Nair', email: 'nair@example.com', password: 'Password123!', role: 'doctor' });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patient.body.token}`)
      .send({ date: TODAY, slot: 'after_lunch', value: 148 });

    // Patient cannot access doctor portal
    const forbiddenPatient = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${patient.body.token}`);
    expect(forbiddenPatient.status).toBe(403);

    // Doctor cannot view unassigned patient
    const unassignedRes = await request(app)
      .get(`/api/doctor/patients/${patient.body.user.id}/reports?date=${TODAY}`)
      .set('Authorization', `Bearer ${doctor.body.token}`);
    expect(unassignedRes.status).toBe(403);

    // Assign patient and verify report access
    const assignRes = await request(app)
      .post('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.body.token}`)
      .send({ email: 'rohan@example.com' });
    expect(assignRes.status).toBe(201);

    const listRes = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.body.token}`);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].todayCount).toBe(1);

    const reportRes = await request(app)
      .get(`/api/doctor/patients/${patient.body.user.id}/reports?date=${TODAY}`)
      .set('Authorization', `Bearer ${doctor.body.token}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.daily.average).toBe(148);
  });

  it('finds and logs reminders for patients with fewer than 4 readings', async () => {
    const db = createBonusMockDb();
    const app = createApp({ query: db.query, getToday: () => TODAY });

    const patient = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Aarav', email: 'aarav@example.com', password: 'Password123!' });
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dr. Roy', email: 'roy@example.com', password: 'Password123!', role: 'doctor' });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patient.body.token}`)
      .send({ date: TODAY, slot: 'morning_fasting', value: 96 });

    const missing = await findUsersNeedingReminders({ query: db.query, date: TODAY });
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({
      name: 'Aarav',
      email: 'aarav@example.com',
      readingsCount: 1,
      missingCount: 3,
    });

    const logger = vi.fn();
    await runReminderSweep({ query: db.query, date: TODAY, logger });
    expect(logger).toHaveBeenCalledWith(
      `[Reminder] Aarav (aarav@example.com): 1/4 readings logged for ${TODAY}. 3 remaining.`
    );
  });
});
