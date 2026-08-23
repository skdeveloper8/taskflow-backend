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

@Entity('organizations')
export class Organization {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  /**
   * Unique slug index: used for fast tenant lookups by URL identifier (e.g. /orgs/acme-corp).
   */
  @Index('idx_organizations_slug_unique', { unique: true })
  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  // Relationships
  @OneToMany(() => OrgMember, (orgMember) => orgMember.organization)
  members: OrgMember[];

  @OneToMany(() => Project, (project) => project.organization)
  projects: Project[];
}
