import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { env } from '../config/env.js';
import { pool, query } from '../db/pool.js';
import { getTodayDateString } from '../utils/date.js';
import { REMINDER_QUEUE_NAME, runReminderSweep } from './reminderJob.js';

async function startWorker() {
  if (!env.redisUrl) {
    console.error('REDIS_URL is required to run the BullMQ reminder worker.');
    process.exit(1);
  }

  const connection = new Redis(env.redisUrl, {
    maxRetriesPerRequest: null,
  });

  const queue = new Queue(REMINDER_QUEUE_NAME, { connection });

  const worker = new Worker(
    REMINDER_QUEUE_NAME,
    async (job) => {
      const targetDate = job.data?.date || getTodayDateString(env.appTimezone);
      const reminders = await runReminderSweep({ query, date: targetDate });
      return { date: targetDate, remindedCount: reminders.length };
    },
    { connection }
  );

  worker.on('completed', (job, result) => {
    console.log(
      `[BullMQ] Job ${job.id} completed: reminded ${result.remindedCount} user(s) for ${result.date}.`
    );
  });

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ] Job ${job?.id} failed:`, err.message);
  });

  // Schedule repeatable daily check (default: 8:00 PM server timezone)
  await queue.upsertJobScheduler(
    'daily-reminder-schedule',
    { pattern: env.reminderCron, tz: env.appTimezone },
    { name: 'check-daily-readings', data: {} }
  );

  console.log(`BullMQ reminder worker running (schedule: "${env.reminderCron}").`);

  // Optional one-off immediate run when invoked with --run-now
  if (process.argv.includes('--run-now')) {
    await queue.add('manual-check-daily-readings', {
      date: getTodayDateString(env.appTimezone),
    });
  }

  async function shutdown() {
    await worker.close();
    await queue.close();
    await connection.quit();
    await pool.end();
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker().catch((err) => {
  console.error('Worker failed to start:', err);
  process.exit(1);
});
