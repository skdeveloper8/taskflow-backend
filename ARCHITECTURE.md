# 🏛️ TaskFlow — System Architecture & Design Document

This document outlines the architecture, component topology, multi-tenancy design, asynchronous background job pipeline, and data flows of **TaskFlow**.

---

## 1. System Overview & Technology Stack

TaskFlow is designed as a **modular, multi-tenant project management backend** that guarantees strict tenant isolation, asynchronous background task execution, and sub-millisecond full-text search capability.

| Layer | Technology | Key Responsibility |
| :--- | :--- | :--- |
| **API Framework** | **Node.js 20 + Express.js (TypeScript)** | Clean layered architecture (Routes → Controllers → Services → Data). |
| **Relational Database** | **PostgreSQL 16 + TypeORM** | Normalized entities, migration-driven schema, soft deletes, and GIN full-text index. |
| **Job Queue & Cache** | **Redis 7 + BullMQ** | Decoupled background notification worker, rate limiting, and exponential retry backoff. |
| **Security & Auth** | **JWT (15m) + DB Refresh Tokens (7d)** | `bcrypt` cost factor 12, token rotation with breach reuse detection, and IP rate limiting (10 req/min). |
| **Containerization** | **Docker & Docker Compose** | Coordinated multi-service local & production deployment. |

---

## 2. High-Level Component Topology

```mermaid
flowchart TD
    Client["Client / Postman / Web UI"]
    
    subgraph Edge ["Security & Gateway Layer"]
        RateLimiter["IP Rate Limiter (10 req/min)"]
        AuthMiddleware["JWT Authentication Middleware"]
        TenantGuard["Multi-Tenant Context Guard (403 Forbidden on Cross-Tenant)"]
    end

    subgraph AppServer ["Express.js API Server (Port 4000)"]
        AuthMod["Auth Module"]
        ProjectMod["Projects Module"]
        TaskMod["Tasks Module"]
        JobMod["Jobs Status Module"]
    end

    subgraph DataStore ["PostgreSQL Database (Port 5432)"]
        UsersTbl[("users")]
        OrgsTbl[("organizations & org_members")]
        ProjectsTbl[("projects (soft-delete)")]
        TasksTbl[("tasks (GIN search_vector)")]
        TokensTbl[("refresh_tokens")]
    end

    subgraph AsyncPipeline ["Redis & BullMQ Engine (Port 6379)"]
        Queue["BullMQ Queue: email_notifications"]
        DLQ["Dead-Letter Queue: email_dead_letter_queue"]
        Worker["BullMQ Worker Process (Concurrency: 5, Rate: 50 emails/min)"]
    end

    Client --> RateLimiter
    RateLimiter --> AuthMiddleware
    AuthMiddleware --> TenantGuard
    TenantGuard --> AppServer

    AuthMod --> UsersTbl
    AuthMod --> TokensTbl
    ProjectMod --> ProjectsTbl
    TaskMod --> TasksTbl
    TaskMod -- "Enqueue Notification" --> Queue

    Queue --> Worker
    Worker -- "3 Failures (1s→2s→4s)" --> DLQ
    JobMod -- "Read Job State" --> Queue
```

---

## 3. Multi-Tenancy & Security Model

### Tenant Isolation Rule:
1. **Never Trust Client Org IDs**: The API never assumes a client-provided `x-org-id` is legitimate.
2. **Database Membership Verification**: The `tenantContext` middleware validates that `(req.user.id, orgId)` exists in `org_members`.
3. **Fail-Closed 403 Forbidden**: If a user attempts to access any resource belonging to another organization, the request is immediately terminated with HTTP `403 Forbidden` (`FORBIDDEN`), and no tenant data is exposed.
4. **Service-Layer Enforced Scoping**: All TypeORM queries join or filter by `project.org_id = :orgId`.

### RBAC (Role-Based Access Control):
* **`org_admin`** (Owner / Admin): Can create, update, delete projects (soft-delete), manage team members, and update all tasks.
* **`member`**: Can create tasks, update assigned tasks, and participate in discussion comments.

---

## 4. Asynchronous Job & Notification Pipeline

### Consistency Strategy:
* **Transactional Persistence**: When a task is assigned, the database record is persisted first in a database transaction.
* **Non-Blocking Dispatch**: The API queues the notification job into BullMQ and responds immediately (`<20ms`).
* **5-Second Deduplication**: Deterministic job keys (`assignment-${taskId}-${userId}-${timeWindow}`) prevent duplicate notifications if an assignment endpoint is triggered repeatedly within 5 seconds.
* **Retries & Exponential Backoff**:
  * Attempt 1 $\rightarrow$ Failed
  * Backoff 1s $\rightarrow$ Attempt 2 $\rightarrow$ Failed
  * Backoff 2s $\rightarrow$ Attempt 3 $\rightarrow$ Failed
  * Backoff 4s $\rightarrow$ Attempt 4 (Final Failure)
* **Dead-Letter Queue (DLQ)**: On exhaustion of 3 retries, the job is permanently recorded in `email_dead_letter_queue` with status `failed`.

---

## 5. Data Flow Diagram: Task Assignment Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Assigning User (Alice)
    participant API as Express API Server
    participant DB as PostgreSQL
    participant Redis as Redis / BullMQ Queue
    participant Worker as BullMQ Worker Process

    User->>API: POST /tasks/:id/assign { userId: "bob" }
    Note over API: tenantContext verifies Alice & Bob belong to same Org
    API->>DB: INSERT INTO task_assignments (taskId, userId)
    DB-->>API: Assignment Persisted
    API->>Redis: emailQueue.add("send_task_assignment_email", payload, { attempts: 3, backoff })
    Redis-->>API: Job Enqueued (jobId: "assignment-...")
    API-->>User: HTTP 200 OK { task, jobId } (Elapsed: ~15ms)

    Note over Worker: Asynchronous Background Processing
    Redis->>Worker: Dequeue Job
    Worker->>Worker: Apply Rate Limiter (50/min) & Send Email Mock
    alt Success
        Worker->>Redis: Mark Job as "completed"
    else Failure
        Worker->>Redis: Retry with Exponential Backoff (1s -> 2s -> 4s)
        Note over Worker: If 3 retries fail, route to Dead-Letter Queue
    end
```
