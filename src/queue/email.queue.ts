import { Queue, Job } from 'bullmq';
import { redisConnection } from '../config/redis';
import { TaskAssignmentEmailPayload, JobStatusResponse, JobStatusType } from './email.types';
import { NotFoundError } from '../utils/errors';

export const EMAIL_QUEUE_NAME = 'email_notifications';
export const EMAIL_DLQ_NAME = 'email_dead_letter_queue';

// Initialize BullMQ Queues
export const emailQueue = new Queue<TaskAssignmentEmailPayload>(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3, // Retry failed jobs 3 times
    backoff: {
      type: 'exponential',
      delay: 1000, // 1s -> 2s -> 4s exponential backoff
    },
    removeOnComplete: {
      age: 24 * 3600, // Keep completed jobs for 24 hours
      count: 1000,
    },
    removeOnFail: false, // Preserve failed jobs for inspection & DLQ
  },
});

export const emailDeadLetterQueue = new Queue(EMAIL_DLQ_NAME, {
  connection: redisConnection,
});

/**
 * Enqueues an asynchronous email notification job with 5-second deduplication.
 */
export async function enqueueTaskAssignmentEmail(
  payload: TaskAssignmentEmailPayload
): Promise<string> {
  // ★ Deduplication Strategy: Deterministic key within a 5-second time window
  const timeWindow = Math.floor(Date.now() / 5000);
  const jobId = `assignment-${payload.taskId}-${payload.assigneeId}-${timeWindow}`;

  const job = await emailQueue.add('send_task_assignment_email', payload, {
    jobId,
  });

  return job.id!;
}

/**
 * Retrieves the status and metadata for a given job ID.
 * Maps BullMQ states into: 'pending' | 'active' | 'completed' | 'failed'.
 */
export async function getJobStatus(jobId: string): Promise<JobStatusResponse> {
  let job: Job | undefined = await emailQueue.getJob(jobId);

  // If not found in primary queue, check Dead-Letter Queue
  if (!job) {
    job = await emailDeadLetterQueue.getJob(jobId);
  }

  if (!job) {
    throw new NotFoundError(`Job with ID '${jobId}' not found`, 'JOB_NOT_FOUND', { jobId });
  }

  const rawState = await job.getState();

  // Normalize BullMQ state to requested API enum: 'pending' | 'active' | 'completed' | 'failed'
  let status: JobStatusType = 'pending';
  if (rawState === 'waiting' || rawState === 'delayed' || rawState === 'waiting-children') {
    status = 'pending';
  } else if (rawState === 'active') {
    status = 'active';
  } else if (rawState === 'completed') {
    status = 'completed';
  } else if (rawState === 'failed') {
    status = 'failed';
  }

  return {
    id: job.id!,
    name: job.name,
    status,
    data: job.data,
    attemptsMade: job.attemptsMade,
    maxAttempts: job.opts.attempts || 3,
    failedReason: job.failedReason || null,
    createdAt: new Date(job.timestamp).toISOString(),
    processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
    finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
  };
}
