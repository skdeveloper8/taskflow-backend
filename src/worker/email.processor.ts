import { Job } from 'bullmq';
import { TaskAssignmentEmailPayload } from '../queue/email.types';

/**
 * Simulates real-world email dispatch (mock mailer) with realistic network delay.
 */
async function sendMockEmail(payload: TaskAssignmentEmailPayload): Promise<void> {
  // Simulate network I/O
  await new Promise((resolve) => setTimeout(resolve, 200));

  // If payload explicitly requests simulated failure for testing retries
  if ((payload as any).simulateFailure) {
    throw new Error('SMTP Connection Timeout: simulated email server failure');
  }

  console.log('---------------------------------------------------------');
  console.log('📧 [MOCK EMAIL DISPATCHED] — TaskFlow Notification');
  console.log(`📬 To:         ${payload.assigneeName} <${payload.assigneeEmail}>`);
  console.log(`📌 Subject:    You were assigned to task: "${payload.taskTitle}"`);
  console.log(`📁 Project:    ${payload.projectName}`);
  console.log(`⚡ Priority:   ${payload.taskPriority.toUpperCase()}`);
  if (payload.taskDueDate) {
    console.log(`📅 Due Date:   ${new Date(payload.taskDueDate).toLocaleDateString()}`);
  }
  console.log(`👤 Assigned By: ${payload.assignedByName}`);
  console.log(`🔗 Link:       https://taskflow.app/tasks/${payload.taskId}`);
  console.log('---------------------------------------------------------');
}

/**
 * Main processor function for email jobs in the worker.
 */
export async function processEmailJob(job: Job<TaskAssignmentEmailPayload>): Promise<{ delivered: boolean }> {
  console.log(`\n⏳ [Worker] Processing Job ID: ${job.id} (Attempt ${job.attemptsMade + 1}/${job.opts.attempts || 3})`);

  await sendMockEmail(job.data);

  console.log(`✅ [Worker] Successfully delivered notification email for Task: "${job.data.taskTitle}" to <${job.data.assigneeEmail}>`);
  return { delivered: true };
}
