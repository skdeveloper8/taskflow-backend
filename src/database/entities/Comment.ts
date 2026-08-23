import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Task } from './Task';
import { User } from './User';

@Entity('comments')
export class Comment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Composite Index on (task_id, created_at):
   * Used for fast chronological rendering of discussion threads on a task.
   */
  @Index('idx_comments_task_created', ['taskId', 'createdAt'])
  @Column({ type: 'uuid', name: 'task_id' })
  taskId: string;

  /**
   * Index on author_id: Used for user activity logs or finding all comments written by a user.
   */
  @Index('idx_comments_author_id')
  @Column({ type: 'uuid', name: 'author_id' })
  authorId: string;

  @Column({ type: 'text' })
  content: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: When a task is deleted, its discussion thread/comments are deleted.
   */
  @ManyToOne(() => Task, (task) => task.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Task;

  /**
   * ON DELETE RESTRICT: Preserves comments and discussion context if an author account is modified or deleted.
   */
  @ManyToOne(() => User, (user) => user.comments, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'author_id' })
  author: User;
}
