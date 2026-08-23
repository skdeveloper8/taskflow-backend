import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Project } from './Project';
import { User } from './User';
import { TaskAssignment } from './TaskAssignment';
import { Comment } from './Comment';
import { TaskStatus } from '../enums/TaskStatus';
import { TaskPriority } from '../enums/TaskPriority';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Composite Index on (project_id, status, deleted_at):
   * Accelerates the most common Kanban board queries (fetching active tasks grouped/filtered by status in a project).
   */
  @Index('idx_tasks_project_status_deleted', ['projectId', 'status'])
  @Column({ type: 'uuid', name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  /**
   * Index on status: Accelerates cross-project status aggregates and filters.
   */
  @Index('idx_tasks_status')
  @Column({
    type: 'enum',
    enum: TaskStatus,
    default: TaskStatus.TODO,
  })
  status: TaskStatus;

  /**
   * Index on priority: Accelerates priority-based sorting and urgent task filters.
   */
  @Index('idx_tasks_priority')
  @Column({
    type: 'enum',
    enum: TaskPriority,
    default: TaskPriority.MEDIUM,
  })
  priority: TaskPriority;

  /**
   * Index on due_date: Used by background notification workers to query overdue or upcoming deadline tasks.
   */
  @Index('idx_tasks_due_date')
  @Column({ type: 'timestamptz', nullable: true, name: 'due_date' })
  dueDate?: Date;

  /**
   * Index on created_by: Used to query all tasks initiated by a specific author.
   */
  @Index('idx_tasks_created_by')
  @Column({ type: 'uuid', name: 'created_by' })
  createdBy: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  /**
   * Soft delete column: TypeORM automatically filters out rows with non-null deleted_at.
   */
  @DeleteDateColumn({ type: 'timestamptz', nullable: true, name: 'deleted_at' })
  deletedAt?: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: When a project is deleted, all tasks belonging to it are deleted.
   */
  @ManyToOne(() => Project, (project) => project.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  /**
   * ON DELETE RESTRICT: Prevents deletion of a user if tasks authored by them exist.
   */
  @ManyToOne(() => User, (user) => user.createdTasks, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @OneToMany(() => TaskAssignment, (assignment) => assignment.task)
  assignments: TaskAssignment[];

  @OneToMany(() => Comment, (comment) => comment.task)
  comments: Comment[];
}
