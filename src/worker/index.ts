import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis';
import { EMAIL_QUEUE_NAME } from '../queue/email.queue';
import { processEmailJob } from './email.processor';
import { handleDeadLetterJob } from './dlq.handler';
import { TaskAssignmentEmailPayload } from '../queue/email.types';

let worker: Worker<TaskAssignmentEmailPayload> | null = null;

async function main() {
  console.log('🚀 Initializing TaskFlow Background Notification Worker...');

  // Initialize BullMQ Worker
  worker = new Worker<TaskAssignmentEmailPayload>(
    EMAIL_QUEUE_NAME,
    processEmailJob,
    {
      connection: redisConnection,
      concurrency: 5,
      // ★ Bonus: Global Email Rate Limit — 50 emails / minute
      limiter: {
        max: 50,
        duration: 60000,
      },
    }
  );

  // Worker Event Handlers
  worker.on('ready', () => {
    console.log(`⚡ [Worker Ready] Listening on queue: "${EMAIL_QUEUE_NAME}" (Rate Limit: 50 emails/min, Concurrency: 5)`);
  });

  worker.on('completed', (job) => {
    console.log(`✨ [Job Completed] ID: ${job.id}`);
  });

  worker.on('failed', async (job, error) => {
    const maxAttempts = job?.opts.attempts || 3;
    const attemptsMade = job?.attemptsMade || 0;

    if (attemptsMade < maxAttempts) {
      console.warn(
        `⚠️ [Job Retry Warning] Job ${job?.id} failed attempt ${attemptsMade}/${maxAttempts}. Scheduling exponential retry in background... Error: ${error.message}`
      );
    } else {
      // 3 attempts exhausted -> Move to Dead-Letter Queue
      await handleDeadLetterJob(job, error);
    }
  });

  worker.on('error', (err) => {
    console.error('🔥 [Worker Error]:', err);
  });
}

// Graceful Shutdown
async function shutdown(signal: string) {
  console.log(`\n🛑 Received ${signal}. Gracefully stopping background worker...`);
  try {
    if (worker) {
      await worker.close();
    }
    console.log('👋 Worker closed cleanly. Exiting.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during worker shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

main();
