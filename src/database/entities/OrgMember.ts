import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { Organization } from './Organization';
import { User } from './User';
import { OrgRole } from '../enums/OrgRole';

/**
 * Composite unique constraint on (org_id, user_id):
 * Ensures a user cannot be added more than once to the same organization.
 */
@Unique('uq_org_members_org_user', ['orgId', 'userId'])
@Entity('org_members')
export class OrgMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Index on org_id: Used when retrieving all team members belonging to an organization.
   */
  @Index('idx_org_members_org_id')
  @Column({ type: 'uuid', name: 'org_id' })
  orgId: string;

  /**
   * Index on user_id: Used when querying all organizations that a user is a member of.
   */
  @Index('idx_org_members_user_id')
  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @Column({
    type: 'enum',
    enum: OrgRole,
    default: OrgRole.MEMBER,
  })
  role: OrgRole;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: If an organization is permanently deleted, all its member associations must be deleted.
   */
  @ManyToOne(() => Organization, (org) => org.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_id' })
  organization: Organization;

  /**
   * ON DELETE CASCADE: If a user account is deleted, their organization memberships are automatically removed.
   */
  @ManyToOne(() => User, (user) => user.memberships, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
