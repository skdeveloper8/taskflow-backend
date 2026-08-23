import { DataSource } from 'typeorm';
import * as path from 'path';
import getConfig from './app.config';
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

const config = getConfig();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: config.DB_HOST,
  port: config.DB_PORT,
  username: config.DB_USERNAME,
  password: config.DB_PASSWORD,
  database: config.DB_NAME,
  ssl: config.DB_SSL ? { rejectUnauthorized: false } : false,
  synchronize: false,
  logging: config.NODE_ENV === 'development' ? ['error', 'warn'] : false,
  entities: [User, Organization, OrgMember, Project, Task, TaskAssignment, Comment, RefreshToken],
  migrations: [path.join(__dirname, '../database/migrations/**/*.{ts,js}')],
  subscribers: [],
});
