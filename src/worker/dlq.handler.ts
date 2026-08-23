import { Job } from 'bullmq';
import { emailDeadLetterQueue } from '../queue/email.queue';
import { TaskAssignmentEmailPayload } from '../queue/email.types';

/**
 * Handles jobs that have exhausted all retry attempts (3 retries),
 * moving them to the Dead-Letter Queue for inspection.
 */
export async function handleDeadLetterJob(
  job: Job<TaskAssignmentEmailPayload> | undefined,
  error: Error
): Promise<void> {
  if (!job) return;

  console.error('\n🚨 [DEAD-LETTER QUEUE ALERT] — Job Failed Exhaustively!');
  console.error(`💥 Job ID:        ${job.id}`);
  console.error(`💥 Attempts Made: ${job.attemptsMade}`);
  console.error(`💥 Final Error:   ${error.message}`);
  console.error(`💥 Task Title:    "${job.data.taskTitle}" (ID: ${job.data.taskId})`);
  console.error(`💥 Recipient:     ${job.data.assigneeEmail}`);

  try {
    // Add job to the Dead-Letter Queue
    await emailDeadLetterQueue.add(
      'dead_letter_email_notification',
      {
        originalJobId: job.id,
        originalData: job.data,
        failedReason: error.message,
        exhaustedAt: new Date().toISOString(),
        attemptsMade: job.attemptsMade,
      },
      {
        jobId: `dlq-${job.id}`,
      }
    );
    console.log(`📦 [DLQ] Job ${job.id} preserved in Dead-Letter Queue.`);
  } catch (dlqError) {
    console.error('❌ Failed to push job into DLQ:', dlqError);
  }
}
