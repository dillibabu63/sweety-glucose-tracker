import bcrypt from 'bcrypt';
import { pool } from './pool.js';
import { env } from '../config/env.js';
import { getDateRange, getMonthToDateRange, getPreviousMonthRange, getTodayDateString } from '../utils/date.js';

const DEMO_USER = {
  name: 'Aarav Sharma',
  email: 'demo@sweety.app',
  password: 'Password123!',
  role: 'patient',
};

const DEMO_DOCTOR = {
  name: 'Dr. Priya Nair',
  email: 'doctor@sweety.app',
  password: 'Password123!',
  role: 'doctor',
};

// Deterministic realistic values per slot (mg/dl)
function generateValue(dayIndex, slotIndex) {
  const bases = [96, 138, 132, 126];
  const wave = ((dayIndex * 7 + slotIndex * 11) % 29) - 10; // -10..+18
  const occasionalSpike = dayIndex % 9 === 0 && slotIndex === 1 ? 32 : 0;
  return Math.max(62, Math.min(240, bases[slotIndex] + wave + occasionalSpike));
}

const SLOTS = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];

async function seed() {
  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);

  const userRes = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role
     RETURNING id, name, email, role`,
    [DEMO_USER.name, DEMO_USER.email.toLowerCase(), passwordHash, DEMO_USER.role]
  );

  const user = userRes.rows[0];

  const doctorHash = await bcrypt.hash(DEMO_DOCTOR.password, 10);
  const doctorRes = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role
     RETURNING id, name, email, role`,
    [DEMO_DOCTOR.name, DEMO_DOCTOR.email.toLowerCase(), doctorHash, DEMO_DOCTOR.role]
  );
  const doctor = doctorRes.rows[0];

  await pool.query(
    `INSERT INTO doctor_patients (doctor_id, patient_id)
     VALUES ($1, $2)
     ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
    [doctor.id, user.id]
  );
  const today = getTodayDateString(env.appTimezone);
  const prevMonth = getPreviousMonthRange(today);
  const mtd = getMonthToDateRange(today);
  const dates = getDateRange(prevMonth.start, mtd.end);

  let inserted = 0;

  for (let i = 0; i < dates.length; i += 1) {
    const date = dates[i];
    // Leave 2 slots open on today so users can try adding a reading right away
    const slotsForDay =
      date === today
        ? SLOTS.slice(0, 2)
        : i % 6 === 0
          ? SLOTS.slice(0, 3)
          : SLOTS;

    for (let s = 0; s < slotsForDay.length; s += 1) {
      const slot = slotsForDay[s];
      const value = generateValue(i, s);
      const res = await pool.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
        [user.id, date, slot, value]
      );
      inserted += res.rowCount;
    }
  }

  console.log(`Seed complete for patient ${user.email} (password: ${DEMO_USER.password})`);
  console.log(`Seed complete for doctor  ${doctor.email} (password: ${DEMO_DOCTOR.password})`);
  console.log(`Inserted ${inserted} new readings across ${prevMonth.start} to ${mtd.end}.`);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
