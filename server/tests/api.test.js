import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const TODAY = '2026-10-15';

/**
 * Minimal in-memory PostgreSQL query double so API tests verify auth,
 * user scoping, bcrypt hashing, validation, pagination, and report logic
 * without requiring a running PostgreSQL instance.
 */
function createMockDb() {
  let nextUserId = 1;
  let nextReadingId = 1;
  const users = [];
  const readings = [];

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized.startsWith('SELECT id FROM users WHERE email = $1')) {
      const rows = users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO users')) {
      const [name, email, password_hash, role = 'patient'] = params;
      const user = {
        id: nextUserId++,
        name,
        email,
        password_hash,
        role,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      return {
        rows: [
          {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            created_at: user.created_at,
          },
        ],
        rowCount: 1,
      };
    }

    if (normalized.startsWith('SELECT id, name, email, password_hash')) {
      const rows = users.filter((u) => u.email === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, name, email, role, created_at FROM users WHERE id = $1')) {
      const rows = users
        .filter((u) => u.id === params[0])
        .map(({ id, name, email, role, created_at }) => ({ id, name, email, role, created_at }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2')) {
      const rows = readings
        .filter((r) => r.user_id === params[0] && r.reading_date === params[1])
        .map((r) => ({ slot: r.slot }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3')) {
      const rows = readings
        .filter(
          (r) => r.user_id === params[0] && r.reading_date === params[1] && r.id !== params[2]
        )
        .map((r) => ({ id: r.id, slot: r.slot }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO readings')) {
      const [user_id, reading_date, slot, value] = params;
      const duplicate = readings.find(
        (r) => r.user_id === user_id && r.reading_date === reading_date && r.slot === slot
      );
      if (duplicate) {
        const err = new Error('duplicate key value violates unique constraint');
        err.code = '23505';
        throw err;
      }
      const now = new Date().toISOString();
      const reading = {
        id: nextReadingId++,
        user_id,
        reading_date,
        slot,
        value,
        created_at: now,
        updated_at: now,
      };
      readings.push(reading);
      return { rows: [reading], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT id, reading_date, slot, value FROM readings WHERE id = $1 AND user_id = $2')) {
      const rows = readings.filter((r) => r.id === params[0] && r.user_id === params[1]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, reading_date, slot, value, created_at, updated_at FROM readings WHERE id = $1 AND user_id = $2')) {
      const rows = readings.filter((r) => r.id === params[0] && r.user_id === params[1]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('UPDATE readings')) {
      const [reading_date, slot, value, id, user_id] = params;
      const target = readings.find((r) => r.id === id && r.user_id === user_id);
      if (!target) return { rows: [], rowCount: 0 };
      target.reading_date = reading_date;
      target.slot = slot;
      target.value = value;
      target.updated_at = new Date().toISOString();
      return { rows: [target], rowCount: 1 };
    }

    if (normalized.startsWith('DELETE FROM readings')) {
      const idx = readings.findIndex((r) => r.id === params[0] && r.user_id === params[1]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const [removed] = readings.splice(idx, 1);
      return { rows: [{ id: removed.id }], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT COUNT(*)::int AS total FROM readings')) {
      const filtered = applyFilter(readings, normalized, params);
      return { rows: [{ total: filtered.length }], rowCount: 1 };
    }

    if (
      normalized.startsWith('SELECT id, reading_date, slot, value, created_at, updated_at FROM readings WHERE') &&
      normalized.includes('LIMIT')
    ) {
      const filterParams = params.slice(0, params.length - 2);
      const limit = params[params.length - 2];
      const offset = params[params.length - 1];
      const slotOrder = {
        morning_fasting: 1,
        after_breakfast: 2,
        after_lunch: 3,
        after_dinner: 4,
      };
      const filtered = applyFilter(readings, normalized, filterParams).sort((a, b) => {
        if (a.reading_date !== b.reading_date) return b.reading_date.localeCompare(a.reading_date);
        return slotOrder[a.slot] - slotOrder[b.slot];
      });
      return { rows: filtered.slice(offset, offset + limit), rowCount: filtered.length };
    }

    if (normalized.includes('BETWEEN $2 AND $3')) {
      const [user_id, start, end] = params;
      const rows = readings
        .filter((r) => r.user_id === user_id && r.reading_date >= start && r.reading_date <= end)
        .sort((a, b) => a.reading_date.localeCompare(b.reading_date));
      return { rows, rowCount: rows.length };
    }

    throw new Error(`Unhandled mock query: ${normalized}`);
  }

  function applyFilter(list, sql, params) {
    let filtered = list.filter((r) => r.user_id === params[0]);
    const matchDate = sql.match(/reading_date = \$(\d+)/);
    const matchFrom = sql.match(/reading_date >= \$(\d+)/);
    const matchTo = sql.match(/reading_date <= \$(\d+)/);
    const matchSlot = sql.match(/slot = \$(\d+)/);
    if (matchDate) filtered = filtered.filter((r) => r.reading_date === params[Number(matchDate[1]) - 1]);
    if (matchFrom) filtered = filtered.filter((r) => r.reading_date >= params[Number(matchFrom[1]) - 1]);
    if (matchTo) filtered = filtered.filter((r) => r.reading_date <= params[Number(matchTo[1]) - 1]);
    if (matchSlot) filtered = filtered.filter((r) => r.slot === params[Number(matchSlot[1]) - 1]);
    return filtered;
  }

  return { query, users, readings };
}

describe('Sweety API', () => {
  let db;
  let app;

  beforeEach(() => {
    db = createMockDb();
    app = createApp({ query: db.query, getToday: () => TODAY });
  });

  async function registerUser(email, password = 'Password123!', name = 'Test User') {
    const res = await request(app).post('/api/auth/register').send({ name, email, password });
    expect(res.status).toBe(201);
    return res.body;
  }

  it('registers with bcrypt-hashed password and logs in cleanly', async () => {
    const registered = await registerUser('alice@example.com', 'Secret123!', 'Alice');
    expect(registered.user.password_hash).toBeUndefined();
    expect(db.users[0].password_hash).not.toBe('Secret123!');
    expect(db.users[0].password_hash.startsWith('$2')).toBe(true);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'Secret123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong' });
    expect(badLogin.status).toBe(401);
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/readings');
    expect(res.status).toBe(401);
  });

  it('enforces duplicate slot per day and allows editing own reading without collision', async () => {
    const { token } = await registerUser('bob@example.com');

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: TODAY, slot: 'after_lunch', value: 145 });
    expect(createRes.status).toBe(201);

    const dupRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: TODAY, slot: 'after_lunch', value: 150 });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error).toBe('You already have an After lunch reading for this date.');

    const editRes = await request(app)
      .put(`/api/readings/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: TODAY, slot: 'after_lunch', value: 138 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.value).toBe(138);
  });

  it('isolates readings between users', async () => {
    const alice = await registerUser('alice@example.com');
    const bob = await registerUser('bob@example.com');

    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ date: TODAY, slot: 'morning_fasting', value: 98 });

    const bobList = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobList.status).toBe(200);
    expect(bobList.body.data).toHaveLength(0);

    const bobDelete = await request(app)
      .delete(`/api/readings/${created.body.data.id}`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobDelete.status).toBe(404);
  });

  it('supports pagination and computes daily, month-to-date, and monthly reports', async () => {
    const { token } = await registerUser('carol@example.com');
    const sample = [
      { date: '2026-09-10', slot: 'morning_fasting', value: 90 },
      { date: '2026-09-20', slot: 'after_lunch', value: 150 },
      { date: '2026-10-01', slot: 'morning_fasting', value: 100 },
      { date: '2026-10-15', slot: 'morning_fasting', value: 110 },
      { date: '2026-10-15', slot: 'after_dinner', value: 130 },
    ];

    for (const item of sample) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send(item);
      expect(res.status).toBe(201);
    }

    const pageRes = await request(app)
      .get('/api/readings?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data).toHaveLength(2);
    expect(pageRes.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 5,
      totalPages: 3,
      hasNextPage: true,
    });

    const reportRes = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.daily).toMatchObject({
      start: '2026-10-15',
      end: '2026-10-15',
      count: 2,
      highest: 130,
      lowest: 110,
      average: 120,
    });
    expect(reportRes.body.daily.readings.map((r) => r.slot)).toEqual([
      'morning_fasting',
      'after_dinner',
    ]);
    expect(reportRes.body.monthToDate).toMatchObject({
      start: '2026-10-01',
      end: '2026-10-15',
      count: 3,
      highest: 130,
      lowest: 100,
      average: 113.3,
    });
    expect(reportRes.body.monthly).toMatchObject({
      start: '2026-09-01',
      end: '2026-09-30',
      count: 2,
      highest: 150,
      lowest: 90,
      average: 120,
    });
  });
});
