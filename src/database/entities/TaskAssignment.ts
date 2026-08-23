import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { Task } from './Task';
import { User } from './User';

/**
 * Composite unique constraint on (task_id, user_id):
 * Prevents assigning the same user multiple times to the same task.
 */
@Unique('uq_task_assignments_task_user', ['taskId', 'userId'])
@Entity('task_assignments')
export class TaskAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Index on task_id: Used to retrieve all assignees for a given task.
   */
  @Index('idx_task_assignments_task_id')
  @Column({ type: 'uuid', name: 'task_id' })
  taskId: string;

  /**
   * Index on user_id: Used to retrieve all tasks assigned to a specific user across projects ("My Tasks" view).
   */
  @Index('idx_task_assignments_user_id')
  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'assigned_at' })
  assignedAt: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: When a task is deleted, its assignee associations are deleted.
   */
  @ManyToOne(() => Task, (task) => task.assignments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Task;

  /**
   * ON DELETE CASCADE: When a user account is removed, task assignments for that user are removed.
   */
  @ManyToOne(() => User, (user) => user.taskAssignments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
