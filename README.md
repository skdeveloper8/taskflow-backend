# 🚀 TaskFlow — Backend Developer Technical Solution

TaskFlow is a production-grade, multi-tenant project management backend built with **Node.js, Express, TypeScript, PostgreSQL (TypeORM), Redis, and BullMQ**.

---

## 🏛️ System Architecture

```
                                  [Client / Postman / Swagger UI]
                                                 │
                                                 ▼
                                     [Express API (Port 4000)]
                                                 │
                 ┌───────────────────────────────┴───────────────────────────────┐
                 │                                                               │
                 ▼                                                               ▼
       [PostgreSQL Database]                                              [Redis Server]
   • users & organizations (Multi-Tenant)                                        │
   • projects & tasks (Soft Delete & GIN FTS)                                    ▼
   • refresh_tokens (Rotation & Revocation)                     [BullMQ Queue: email_notifications]
                                                                                 │
                                                                                 ▼
                                                                     [Background Worker Process]
                                                                 • Concurrency: 5
                                                                 • Rate Limit: 50 emails/min
                                                                 • Retries: 1s → 2s → 4s
                                                                 • Dead-Letter Queue (DLQ)
```

---

## 📦 Features & Completed Requirements

### 1. Data Modeling & Database Design (Task 01)
* **Normalized Schema**: `users`, `organizations`, `org_members`, `projects`, `tasks`, `task_assignments`, `comments`, and `refresh_tokens`.
* **Foreign Key Decisions**:
  * `CASCADE`: On organization/project/task deletion to automatically remove memberships, tasks, and comments.
  * `RESTRICT`: On user deletion if they authored active projects/tasks/comments to preserve audit trails.
* **Optimized Indexes**:
  * Compound multi-tenant indexes: `(org_id, deleted_at)`, `(project_id, status, deleted_at)`.
  * **★ PostgreSQL GIN Index**: On `tasks.search_vector` for sub-millisecond full-text search.
* **★ Soft Deletes**: Built-in with `@DeleteDateColumn()` on `Project` and `Task`.
* **Automated Migrations**: Complete `up()` and `down()` TypeORM migrations (no manual `schema.sql`).
* **Seeding**: Seeds 2 organizations, 5 users (bcrypt hashed), 4 projects, 12+ tasks across priorities/statuses, assignments, and comments.

### 2. Authentication & Multi-Tenant Authorization (Task 02)
* **Password Hashing**: `bcrypt` with cost factor = **12**.
* **Tokens**: 15-minute JWT Access Token + 7-day database-backed Refresh Token.
* **★ Refresh Token Rotation**: Automatic token rotation on `/auth/refresh` with breach reuse detection (revokes entire token family on unauthorized reuse).
* **Multi-Tenant Isolation**: `tenantContext` middleware validates organization membership in the database and immediately returns **`403 Forbidden`** on cross-tenant access attempts.
* **Rate Limiter**: Enforces **10 requests/minute/IP** on all `/auth/*` endpoints.

### 3. REST API - Projects & Tasks (Task 03)
* **Clean Layered Architecture**: Routes → Controllers → Services → Data (TypeORM).
* **Standardized Error Responses**:
  ```json
  {
    "error": "Task not found",
    "code": "TASK_NOT_FOUND",
    "details": {}
  }
  ```
* **Rich Filtering**: Filter tasks by `status`, `priority`, `assigneeId`, `dueDateFrom`, `dueDateTo`, and `projectId`.
* **Dual Pagination**: Supports **Offset pagination** (`{ data, total, page, limit }`) and **Cursor pagination** (`{ data, next_cursor }`).
* **Assignee Validation**: Assigning users to a task enforces that the assignee belongs to the same organization.
* **Project Dashboard**: `GET /projects/:id/dashboard` returns task distribution metrics grouped by status.
* **★ Bulk Status Update**: `PATCH /tasks/bulk-status` updates multiple tasks in a single query.

### 4. Background Jobs & Email Notifications (Task 04)
* **Redis + BullMQ**: Asynchronously processes task assignment email notifications without blocking HTTP endpoints (`<20ms` response).
* **Consistency Strategy**: Database assignment persists first; job enqueue failure logs warning and guarantees data consistency.
* **Retries & Exponential Backoff**: 3 retry attempts with delays of **1s → 2s → 4s**.
* **Dead-Letter Queue (DLQ)**: Captures jobs that exhaust all 3 retries, reports status as `failed`, and routes to `email_dead_letter_queue`.
* **Job Status Endpoint**: `GET /jobs/:id` reports `pending`, `active`, `completed`, or `failed`.
* **★ 5-Second Deduplication**: Deduplicates assignment notifications within 5 seconds using deterministic job keys.
* **★ Global Rate Limit**: Enforces **50 emails/minute** limit on the background worker.

### 5. Testing & API Documentation (Task 05)
* **Unit Tests**: Cryptographic token utilities, password hashing cost $\ge 12$, same-org validation, and offset/cursor pagination.
* **Integration Tests**: Supertest suite testing Login, Task CRUD, Cross-Tenant rejection (403 Forbidden), and ★ **BullMQ job enqueue verification**.
* **Interactive Swagger UI**: Hosted locally at **`http://localhost:4000/docs`**.
* **Postman Collection**: `postman/taskflow.postman_collection.json` with automated token saving for instant out-of-the-box usage.

---

## 🛠️ Quick Start & Execution

### Step 1: Start PostgreSQL & Redis Containers
```bash
docker-compose up -d postgres redis
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Run Database Migrations
```bash
npm run migration:run
```

### Step 4: Seed Database
```bash
npm run seed
```

### Step 5: Start the Services
In Terminal 1 (API Server):
```bash
npm run dev:api
```

In Terminal 2 (Background Worker):
```bash
npm run dev:worker
```

Or run everything inside Docker Compose:
```bash
docker-compose up --build
```

---

## 🧪 Running Automated Tests

```bash
# Run all Unit and Integration tests
npm test

# Run tests with Coverage Report
npm run test:coverage
```

---

## 📖 API Documentation & Postman

* **Swagger UI (Interactive)**: [http://localhost:4000/docs](http://localhost:4000/docs)
* **OpenAPI Raw JSON**: [http://localhost:4000/swagger.json](http://localhost:4000/swagger.json)
* **Postman Collection**: Import [`postman/taskflow.postman_collection.json`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/postman/taskflow.postman_collection.json) and [`postman/taskflow.postman_environment.json`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/postman/taskflow.postman_environment.json).
