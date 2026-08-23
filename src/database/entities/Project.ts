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
import { Organization } from './Organization';
import { User } from './User';
import { Task } from './Task';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Composite Index on (org_id, deleted_at):
   * Most queries list non-deleted projects for a specific organization tenant.
   */
  @Index('idx_projects_org_deleted')
  @Column({ type: 'uuid', name: 'org_id' })
  orgId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  /**
   * Index on created_by: Used to query projects created by a specific user or audit project ownership.
   */
  @Index('idx_projects_created_by')
  @Column({ type: 'uuid', name: 'created_by' })
  createdBy: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  /**
   * Soft delete column: TypeORM automatically adds WHERE deleted_at IS NULL to find operations.
   */
  @DeleteDateColumn({ type: 'timestamptz', nullable: true, name: 'deleted_at' })
  deletedAt?: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: When an organization is deleted, all its projects and associated project data are deleted.
   */
  @ManyToOne(() => Organization, (org) => org.projects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_id' })
  organization: Organization;

  /**
   * ON DELETE RESTRICT: Prevents deletion of a user if they are the designated creator of active projects,
   * preserving audit history and ownership integrity.
   */
  @ManyToOne(() => User, (user) => user.createdProjects, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @OneToMany(() => Task, (task) => task.project)
  tasks: Task[];
}
