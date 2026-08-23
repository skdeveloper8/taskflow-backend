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
import { User } from './User';

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /**
   * Index on user_id: Accelerates queries finding all tokens for a user (e.g. logout-all).
   */
  @Index('idx_refresh_tokens_user_id')
  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  /**
   * Unique index on token_hash: Fast lookup when verifying and rotating incoming refresh tokens.
   */
  @Index('idx_refresh_tokens_token_hash', { unique: true })
  @Column({ type: 'varchar', length: 255, name: 'token_hash', unique: true })
  tokenHash: string;

  /**
   * Index on family: Used for token rotation breach detection.
   * If a revoked token from this family is reused, all tokens in the family are invalidated.
   */
  @Index('idx_refresh_tokens_family')
  @Column({ type: 'uuid' })
  family: string;

  @Column({ type: 'boolean', default: false, name: 'is_revoked' })
  isRevoked: boolean;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  // Relationships & Foreign Keys
  /**
   * ON DELETE CASCADE: Deleting a user account revokes and purges all active refresh tokens.
   */
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
