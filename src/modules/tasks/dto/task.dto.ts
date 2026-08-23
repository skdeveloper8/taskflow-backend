import { z } from 'zod';
import { TaskStatus } from '../../../database/enums/TaskStatus';
import { TaskPriority } from '../../../database/enums/TaskPriority';

export const createTaskSchema = z.object({
  projectId: z.string().uuid('Invalid project ID format'),
  title: z.string().min(1, 'Task title is required').max(255),
  description: z.string().max(5000).optional(),
  status: z.nativeEnum(TaskStatus).optional().default(TaskStatus.TODO),
  priority: z.nativeEnum(TaskPriority).optional().default(TaskPriority.MEDIUM),
  dueDate: z
    .string()
    .datetime({ message: 'Invalid ISO date format for due date' })
    .optional()
    .nullable(),
  assigneeIds: z.array(z.string().uuid()).optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z.object({
  title: z.string().min(1, 'Title cannot be empty').max(255).optional(),
  description: z.string().max(5000).optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z
    .string()
    .datetime({ message: 'Invalid ISO date format for due date' })
    .optional()
    .nullable(),
});

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const assignTaskSchema = z.object({
  userId: z.string().uuid('Invalid user ID format'),
});

export type AssignTaskInput = z.infer<typeof assignTaskSchema>;

export const bulkStatusUpdateSchema = z.object({
  taskIds: z.array(z.string().uuid()).min(1, 'At least one task ID is required'),
  status: z.nativeEnum(TaskStatus),
});

export type BulkStatusUpdateInput = z.infer<typeof bulkStatusUpdateSchema>;
