import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../entities/User';
import { Organization } from '../entities/Organization';
import { OrgMember } from '../entities/OrgMember';
import { Project } from '../entities/Project';
import { Task } from '../entities/Task';
import { TaskAssignment } from '../entities/TaskAssignment';
import { Comment } from '../entities/Comment';
import { OrgRole } from '../enums/OrgRole';
import { TaskStatus } from '../enums/TaskStatus';
import { TaskPriority } from '../enums/TaskPriority';

export async function runSeed(dataSource: DataSource): Promise<void> {
  const userRepo = dataSource.getRepository(User);
  const orgRepo = dataSource.getRepository(Organization);
  const memberRepo = dataSource.getRepository(OrgMember);
  const projectRepo = dataSource.getRepository(Project);
  const taskRepo = dataSource.getRepository(Task);
  const assignRepo = dataSource.getRepository(TaskAssignment);
  const commentRepo = dataSource.getRepository(Comment);

  console.log('🌱 Clearing existing seed data...');
  await dataSource.query(`
    TRUNCATE TABLE
      comments,
      task_assignments,
      tasks,
      projects,
      org_members,
      organizations,
      users
    RESTART IDENTITY CASCADE
  `);

  console.log('👤 Seeding 5 Users...');
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const users = await userRepo.save([
    {
      name: 'Alice Johnson',
      email: 'alice@acme.com',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    },
    {
      name: 'Bob Smith',
      email: 'bob@acme.com',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    },
    {
      name: 'Charlie Brown',
      email: 'charlie@acme.com',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
    },
    {
      name: 'Diana Prince',
      email: 'diana@starlight.io',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    },
    {
      name: 'Evan Wright',
      email: 'evan@starlight.io',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150',
    },
  ]);

  const [alice, bob, charlie, diana, evan] = users;

  console.log('🏢 Seeding 2 Organizations...');
  const orgs = await orgRepo.save([
    {
      name: 'Acme Corporation',
      slug: 'acme-corp',
    },
    {
      name: 'Starlight Labs',
      slug: 'starlight-labs',
    },
  ]);

  const [acmeOrg, starlightOrg] = orgs;

  console.log('👥 Seeding Organization Memberships...');
  await memberRepo.save([
    { orgId: acmeOrg.id, userId: alice.id, role: OrgRole.OWNER },
    { orgId: acmeOrg.id, userId: bob.id, role: OrgRole.ADMIN },
    { orgId: acmeOrg.id, userId: charlie.id, role: OrgRole.MEMBER },
    { orgId: acmeOrg.id, userId: evan.id, role: OrgRole.MEMBER }, // multi-tenant user
    { orgId: starlightOrg.id, userId: diana.id, role: OrgRole.OWNER },
    { orgId: starlightOrg.id, userId: evan.id, role: OrgRole.ADMIN },
  ]);

  console.log('📁 Seeding Projects...');
  const projects = await projectRepo.save([
    {
      orgId: acmeOrg.id,
      name: 'Core Platform Modernization',
      description: 'Refactoring monolithic services into clean micro-modules with PostgreSQL & BullMQ.',
      createdBy: alice.id,
    },
    {
      orgId: acmeOrg.id,
      name: 'Mobile App v2.0',
      description: 'Next-generation iOS & Android application with offline task sync.',
      createdBy: bob.id,
    },
    {
      orgId: starlightOrg.id,
      name: 'AI Workflow Automation Engine',
      description: 'Distributed background workflow orchestrator for automated pipeline execution.',
      createdBy: diana.id,
    },
    {
      orgId: starlightOrg.id,
      name: 'SOC2 Compliance & Security',
      description: 'Implementing multi-tenant audit logs, RBAC enforcement, and rate limiting.',
      createdBy: diana.id,
    },
  ]);

  const [projPlatform, projMobile, projAI, projSecurity] = projects;

  console.log('📋 Seeding 12+ Tasks with Various Statuses and Priorities...');
  const now = new Date();
  const futureDate = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const pastDate = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const tasks = await taskRepo.save([
    // Project 1 Tasks (Acme Platform)
    {
      projectId: projPlatform.id,
      title: 'Design PostgreSQL schema with full-text search and indexes',
      description: 'Set up TypeORM entities with GIN indexes and soft-delete support.',
      status: TaskStatus.DONE,
      priority: TaskPriority.URGENT,
      dueDate: pastDate(2),
      createdBy: alice.id,
    },
    {
      projectId: projPlatform.id,
      title: 'Implement JWT Authentication & Multi-Tenant Middleware',
      description: 'Verify organization context and enforce tenant isolation across all endpoints.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(3),
      createdBy: alice.id,
    },
    {
      projectId: projPlatform.id,
      title: 'Configure BullMQ and Redis for asynchronous email dispatches',
      description: 'Build dedicated notification worker with automatic retry backoff.',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(5),
      createdBy: bob.id,
    },
    {
      projectId: projPlatform.id,
      title: 'Write integration test suite with Supertest',
      description: 'Cover project CRUD, task assignments, and unauthorized access rejection.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      dueDate: futureDate(7),
      createdBy: charlie.id,
    },

    // Project 2 Tasks (Acme Mobile)
    {
      projectId: projMobile.id,
      title: 'Design offline-first task cache architecture',
      description: 'Evaluate SQLite sync protocol for mobile client.',
      status: TaskStatus.REVIEW,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(2),
      createdBy: bob.id,
    },
    {
      projectId: projMobile.id,
      title: 'Build push notification listener for task assignments',
      description: 'Connect client WebSocket to notification gateway.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      dueDate: futureDate(4),
      createdBy: bob.id,
    },
    {
      projectId: projMobile.id,
      title: 'Fix biometric login session expiration bug',
      description: 'Refresh token rotation occasionally invalidates biometric session.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: futureDate(10),
      createdBy: charlie.id,
    },

    // Project 3 Tasks (Starlight AI)
    {
      projectId: projAI.id,
      title: 'Develop workflow DAG execution engine',
      description: 'Execute dependent steps in topological order using BullMQ parent-child flows.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.URGENT,
      dueDate: futureDate(1),
      createdBy: diana.id,
    },
    {
      projectId: projAI.id,
      title: 'Add model inference latency telemetry',
      description: 'Record P95 and P99 response times in Prometheus metrics.',
      status: TaskStatus.REVIEW,
      priority: TaskPriority.MEDIUM,
      dueDate: futureDate(6),
      createdBy: evan.id,
    },
    {
      projectId: projAI.id,
      title: 'Create dataset snapshot retention policy',
      description: 'Automatically archive unreferenced embeddings after 90 days.',
      status: TaskStatus.DONE,
      priority: TaskPriority.LOW,
      dueDate: pastDate(5),
      createdBy: diana.id,
    },

    // Project 4 Tasks (Starlight Security)
    {
      projectId: projSecurity.id,
      title: 'Enforce RBAC permissions on organization member endpoints',
      description: 'Ensure only owners/admins can invite or revoke memberships.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.URGENT,
      dueDate: futureDate(2),
      createdBy: diana.id,
    },
    {
      projectId: projSecurity.id,
      title: 'Audit database connection pool under high concurrency',
      description: 'Benchmark PostgreSQL connection saturation with 100 concurrent workers.',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(8),
      createdBy: evan.id,
    },
  ]);

  console.log('📌 Seeding Task Assignments...');
  await assignRepo.save([
    { taskId: tasks[0].id, userId: alice.id },
    { taskId: tasks[1].id, userId: bob.id },
    { taskId: tasks[1].id, userId: charlie.id }, // multi-assignee
    { taskId: tasks[2].id, userId: bob.id },
    { taskId: tasks[3].id, userId: charlie.id },
    { taskId: tasks[4].id, userId: bob.id },
    { taskId: tasks[5].id, userId: charlie.id },
    { taskId: tasks[7].id, userId: diana.id },
    { taskId: tasks[7].id, userId: evan.id }, // multi-assignee
    { taskId: tasks[8].id, userId: evan.id },
    { taskId: tasks[10].id, userId: diana.id },
    { taskId: tasks[11].id, userId: evan.id },
  ]);

  console.log('💬 Seeding Sample Discussion Comments...');
  await commentRepo.save([
    {
      taskId: tasks[0].id,
      authorId: bob.id,
      content: 'Great work! The GIN index makes task search lightning fast.',
    },
    {
      taskId: tasks[0].id,
      authorId: alice.id,
      content: 'Thanks! Up/down migration tests passed cleanly.',
    },
    {
      taskId: tasks[1].id,
      authorId: charlie.id,
      content: 'I have drafted the tenant context middleware in Express.',
    },
    {
      taskId: tasks[7].id,
      authorId: evan.id,
      content: 'DAG cycle detection algorithm is implemented and covered by unit tests.',
    },
    {
      taskId: tasks[10].id,
      authorId: diana.id,
      content: 'Make sure org member roles cannot escalate themselves to owner.',
    },
  ]);

  console.log('✅ Initial Seed completed successfully!');
}
