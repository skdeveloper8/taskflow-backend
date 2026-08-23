import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Enable UUID extension
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // 2. Create PostgreSQL ENUM types
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "org_role_enum" AS ENUM ('owner', 'admin', 'member');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "task_status_enum" AS ENUM ('todo', 'in_progress', 'review', 'done');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "task_priority_enum" AS ENUM ('low', 'medium', 'high', 'urgent');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // 3. Create USERS table
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "email" VARCHAR(255) NOT NULL,
        "password_hash" VARCHAR(255) NOT NULL,
        "name" VARCHAR(150) NOT NULL,
        "avatar_url" VARCHAR(500),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_email" UNIQUE ("email")
      );
    `);

    // Index on users email
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_users_email_unique" ON "users" ("email");`);

    // 4. Create ORGANIZATIONS table
    await queryRunner.query(`
      CREATE TABLE "organizations" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "name" VARCHAR(150) NOT NULL,
        "slug" VARCHAR(100) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_organizations" PRIMARY KEY ("id"),
        CONSTRAINT "uq_organizations_slug" UNIQUE ("slug")
      );
    `);

    // Index on organizations slug
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_organizations_slug_unique" ON "organizations" ("slug");`);

    // 5. Create ORG_MEMBERS table
    await queryRunner.query(`
      CREATE TABLE "org_members" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "org_id" UUID NOT NULL,
        "user_id" UUID NOT NULL,
        "role" "org_role_enum" NOT NULL DEFAULT 'member',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_org_members" PRIMARY KEY ("id"),
        CONSTRAINT "uq_org_members_org_user" UNIQUE ("org_id", "user_id"),
        CONSTRAINT "fk_org_members_organization" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_org_members_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`CREATE INDEX "idx_org_members_org_id" ON "org_members" ("org_id");`);
    await queryRunner.query(`CREATE INDEX "idx_org_members_user_id" ON "org_members" ("user_id");`);

    // 6. Create PROJECTS table (with soft-delete deleted_at)
    await queryRunner.query(`
      CREATE TABLE "projects" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "org_id" UUID NOT NULL,
        "name" VARCHAR(200) NOT NULL,
        "description" TEXT,
        "created_by" UUID NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "pk_projects" PRIMARY KEY ("id"),
        CONSTRAINT "fk_projects_organization" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_projects_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);

    // Composite index for fast active projects query in tenant
    await queryRunner.query(`CREATE INDEX "idx_projects_org_deleted" ON "projects" ("org_id", "deleted_at");`);
    await queryRunner.query(`CREATE INDEX "idx_projects_created_by" ON "projects" ("created_by");`);

    // 7. Create TASKS table (with soft-delete deleted_at & full-text search)
    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "project_id" UUID NOT NULL,
        "title" VARCHAR(255) NOT NULL,
        "description" TEXT,
        "status" "task_status_enum" NOT NULL DEFAULT 'todo',
        "priority" "task_priority_enum" NOT NULL DEFAULT 'medium',
        "due_date" TIMESTAMPTZ,
        "created_by" UUID NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "search_vector" TSVECTOR GENERATED ALWAYS AS (
          to_tsvector('english', coalesce("title", '') || ' ' || coalesce("description", ''))
        ) STORED,
        CONSTRAINT "pk_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tasks_project" FOREIGN KEY ("project_id") REFERENCES "projects" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_tasks_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);

    // Task indexes
    await queryRunner.query(`CREATE INDEX "idx_tasks_project_status_deleted" ON "tasks" ("project_id", "status", "deleted_at");`);
    await queryRunner.query(`CREATE INDEX "idx_tasks_status" ON "tasks" ("status");`);
    await queryRunner.query(`CREATE INDEX "idx_tasks_priority" ON "tasks" ("priority");`);
    await queryRunner.query(`CREATE INDEX "idx_tasks_due_date" ON "tasks" ("due_date");`);
    await queryRunner.query(`CREATE INDEX "idx_tasks_created_by" ON "tasks" ("created_by");`);

    // GIN Full-Text Search index on search_vector
    await queryRunner.query(`CREATE INDEX "idx_tasks_search_vector_gin" ON "tasks" USING GIN ("search_vector");`);

    // 8. Create TASK_ASSIGNMENTS table
    await queryRunner.query(`
      CREATE TABLE "task_assignments" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "task_id" UUID NOT NULL,
        "user_id" UUID NOT NULL,
        "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_task_assignments" PRIMARY KEY ("id"),
        CONSTRAINT "uq_task_assignments_task_user" UNIQUE ("task_id", "user_id"),
        CONSTRAINT "fk_task_assignments_task" FOREIGN KEY ("task_id") REFERENCES "tasks" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_task_assignments_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`CREATE INDEX "idx_task_assignments_task_id" ON "task_assignments" ("task_id");`);
    await queryRunner.query(`CREATE INDEX "idx_task_assignments_user_id" ON "task_assignments" ("user_id");`);

    // 9. Create COMMENTS table
    await queryRunner.query(`
      CREATE TABLE "comments" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "task_id" UUID NOT NULL,
        "author_id" UUID NOT NULL,
        "content" TEXT NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_comments" PRIMARY KEY ("id"),
        CONSTRAINT "fk_comments_task" FOREIGN KEY ("task_id") REFERENCES "tasks" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_comments_author" FOREIGN KEY ("author_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`CREATE INDEX "idx_comments_task_created" ON "comments" ("task_id", "created_at" ASC);`);
    await queryRunner.query(`CREATE INDEX "idx_comments_author_id" ON "comments" ("author_id");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order of foreign key dependencies
    await queryRunner.query(`DROP TABLE IF EXISTS "comments" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "task_assignments" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tasks" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "projects" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "org_members" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "organizations" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users" CASCADE;`);

    // Drop ENUM types
    await queryRunner.query(`DROP TYPE IF EXISTS "task_priority_enum";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "task_status_enum";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "org_role_enum";`);
  }
}
