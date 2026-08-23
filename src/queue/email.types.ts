export interface TaskAssignmentEmailPayload {
  taskId: string;
  taskTitle: string;
  taskPriority: string;
  taskDueDate?: string | null;
  assigneeId: string;
  assigneeEmail: string;
  assigneeName: string;
  assignedById: string;
  assignedByName: string;
  projectName: string;
  orgId: string;
  assignedAt: string;
}

export type JobStatusType = 'pending' | 'active' | 'completed' | 'failed';

export interface JobStatusResponse {
  id: string;
  name: string;
  status: JobStatusType;
  data: any;
  attemptsMade: number;
  maxAttempts: number;
  failedReason: string | null;
  createdAt: string;
  processedAt: string | null;
  finishedAt: string | null;
}
