import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { OrgMember } from './OrgMember';
import { Project } from './Project';
import { Task } from './Task';
import { TaskAssignment } from './TaskAssignment';
import { Comment } from './Comment';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Unique email index: used for fast authentication and ensuring account uniqueness across the system.
   */
  @Index('idx_users_email_unique', { unique: true })
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255, name: 'password_hash' })
  passwordHash: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'avatar_url' })
  avatarUrl?: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  // Relationships
  @OneToMany(() => OrgMember, (orgMember) => orgMember.user)
  memberships: OrgMember[];

  @OneToMany(() => Project, (project) => project.creator)
  createdProjects: Project[];

  @OneToMany(() => Task, (task) => task.creator)
  createdTasks: Task[];

  @OneToMany(() => TaskAssignment, (assignment) => assignment.user)
  taskAssignments: TaskAssignment[];

  @OneToMany(() => Comment, (comment) => comment.author)
  comments: Comment[];
}
