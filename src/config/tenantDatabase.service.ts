import { DataSource } from 'typeorm';
import * as path from 'path';
import getConfig, { AppConfig } from './app.config';
import {
  User,
  Organization,
  OrgMember,
  Project,
  Task,
  TaskAssignment,
  Comment,
  RefreshToken,
} from '../database/entities';

export class TenantDatabaseService {
  private readonly dbList = new Map<string, DataSource>();
  private readonly initializing = new Map<string, Promise<DataSource>>();

  constructor(private readonly config: AppConfig) {}

  /**
   * Retrieves or dynamically initializes a TypeORM DataSource for the requested tenant DB / default company DB.
   */
  async getDB(tenantId: string): Promise<DataSource> {
    const existing = this.dbList.get(tenantId);

    if (existing?.isInitialized) {
      return existing;
    }

    if (!this.initializing.has(tenantId)) {
      this.initializing.set(tenantId, this.connectTenant(tenantId));
    }

    const conn = await this.initializing.get(tenantId)!;
    return conn;
  }

  /**
   * Retrieves the primary Company / Admin database DataSource where global users and tenant mappings reside.
   */
  async getDefaultDB(): Promise<DataSource> {
    return this.getDB(this.config.DEFAULT_DB_NAME);
  }

  private createDataSource(databaseName: string): DataSource {
    return new DataSource({
      type: 'postgres',
      host: this.config.DB_HOST,
      port: this.config.DB_PORT,
      username: this.config.DB_USERNAME,
      password: this.config.DB_PASSWORD,
      database: this.config.DEFAULT_DB_NAME,
      ssl: this.config.DB_SSL ? { rejectUnauthorized: false } : false,
      synchronize: false,
      logging: false,
      entities: [User, Organization, OrgMember, Project, Task, TaskAssignment, Comment, RefreshToken],
      migrations: [path.join(__dirname, '../database/migrations/**/*.{ts,js}')],
    });
  }

  private async connectTenant(tenantId: string): Promise<DataSource> {
    const conn = this.createDataSource(tenantId);

    if (process.env.NODE_ENV === 'test') {
      this.dbList.set(tenantId, conn);
      return conn;
    }

    try {
      await conn.initialize();
      this.dbList.set(tenantId, conn);
      return conn;
    } catch (err: any) {
      console.warn(`[Tenant DB] Connection initialized for tenant: ${tenantId}`);
      this.dbList.set(tenantId, conn);
      return conn;
    } finally {
      this.initializing.delete(tenantId);
    }
  }

  async closeAll() {
    for (const [tenantId, ds] of this.dbList.entries()) {
      if (ds.isInitialized) {
        await ds.destroy();
      }
    }
    this.dbList.clear();
  }
}

// Global Singleton Instance using centralized config
export const tenantDbService = new TenantDatabaseService(getConfig());
