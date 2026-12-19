import { MAX_READINGS_PER_DAY } from '../constants.js';
import { getTodayDateString } from '../utils/date.js';

export const REMINDER_QUEUE_NAME = 'daily-glucose-reminders';

/**
 * Finds patient accounts with fewer than `minReadings` readings on `date`.
 * Pure DB helper so it can be unit tested cleanly without Redis.
 */
export async function findUsersNeedingReminders({
  query,
  date = getTodayDateString(),
  minReadings = MAX_READINGS_PER_DAY,
}) {
  const result = await query(
    `SELECT
       u.id,
       u.name,
       u.email,
       COUNT(r.id)::int AS readings_count
     FROM users u
     LEFT JOIN readings r
       ON r.user_id = u.id AND r.reading_date = $1
     WHERE u.role = 'patient'
     GROUP BY u.id, u.name, u.email
     HAVING COUNT(r.id) < $2
     ORDER BY u.id ASC`,
    [date, minReadings]
  );

  return result.rows.map((row) => {
    const readingsCount = Number(row.readings_count);
    return {
      userId: row.id,
      name: row.name,
      email: row.email,
      date,
      readingsCount,
      missingCount: Math.max(0, minReadings - readingsCount),
    };
  });
}

/**
 * Builds readable reminder log lines for patients who have fewer than 4 readings.
 */
export function formatReminderLog(reminder) {
  return `[Reminder] ${reminder.name} (${reminder.email}): ${reminder.readingsCount}/${MAX_READINGS_PER_DAY} readings logged for ${reminder.date}. ${reminder.missingCount} remaining.`;
}

/**
 * Executes a single reminder sweep and logs each pending reminder.
 */
export async function runReminderSweep({ query, date, logger = console.log }) {
  const reminders = await findUsersNeedingReminders({ query, date });
  if (reminders.length === 0) {
    logger(`[Reminder] All patients logged ${MAX_READINGS_PER_DAY} readings for ${date}.`);
    return reminders;
  }

  for (const reminder of reminders) {
    logger(formatReminderLog(reminder));
  }
  return reminders;
}
