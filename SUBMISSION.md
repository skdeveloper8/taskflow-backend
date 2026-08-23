# 📄 TaskFlow — Technical Assignment Submission

This document consolidates all project submission deliverables according to the submission guidelines.

---

## 📌 1. Deliverables Index

| Deliverable | Location / Resource | Description |
| :--- | :--- | :--- |
| **Source Code Repository** | [TaskFlow Backend Root](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend) | Full Node.js, Express, TypeScript, TypeORM, BullMQ codebase. |
| **System Architecture Document** | [`ARCHITECTURE.md`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/ARCHITECTURE.md) | Component topology, multi-tenancy model, RBAC, background job pipeline, and data flow sequence diagrams. |
| **Interactive API Documentation** | Swagger UI: `http://localhost:4000/docs` <br> Spec: [`src/docs/swagger.json`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/src/docs/swagger.json) | Complete OpenAPI 3.0 document covering all endpoints, parameters, and schemas. |
| **Postman Collection** | [`postman/taskflow.postman_collection.json`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/postman/taskflow.postman_collection.json) | Pre-configured collection with automated token capturing for zero manual edits. |
| **Local Setup & Instructions** | [`README.md`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/README.md) | Step-by-step setup with Docker Compose, migrations, seeding, and testing. |
| **Security & Credential Protection** | [`.gitignore`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/.gitignore) & [`.env.example`](file:///c:/Users/sangeetkumar/shipkia_work_dir/taskflow-backend/.env.example) | Zero committed credentials; template environment configuration. |

---

## 🎥 2. Screen Recording & Demo Outline (Talking Points)

When recording your demo video, follow this 4-minute structure:

### 1. Introduction & Architecture Overview (~45s):
* Show the project folder structure (`Route → Controller → Service → Data`).
* Explain the multi-tenant architecture and BullMQ asynchronous queue setup with Redis & PostgreSQL.

### 2. Docker & Database Startup (~45s):
* Run `docker-compose up -d` showing `postgres`, `redis`, `api`, and `worker` starting cleanly.
* Run `npm run migration:run` and `npm run seed` to demonstrate database schema setup and sample multi-tenant data.

### 3. Core API Demonstration (~90s):
* **Authentication**: Register/Login in Swagger UI (`/docs`) or Postman, highlighting the **bcrypt cost 12** hashing and 15m JWT + 7d refresh token.
* **Multi-Tenant Security**: Show how attempting to access another organization's project returns a strict **`403 Forbidden`** error without leaking data.
* **Project Dashboard & Task Filters**: Demonstrate `GET /projects/:id/dashboard` and full-text task searching with PostgreSQL GIN index (`?q=...`).

### 4. Background Notification Worker & Retries (~60s):
* Assign a task via `POST /tasks/:id/assign`.
* Show that the API responds immediately (`<20ms`) with `jobId`.
* Switch to the background worker terminal showing the email notification being processed asynchronously with the 50 emails/min rate limiter.
* Demonstrate `GET /jobs/:id` showing status transitioning to `completed`.

---

## 🛠️ 3. Environment Variables Reference

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | HTTP port for the Express REST API. |
| `NODE_ENV` | `development` | Environment mode (`development`, `production`, `test`). |
| `DB_HOST` | `localhost` / `postgres` | PostgreSQL hostname. |
| `DB_PORT` | `5432` | PostgreSQL port. |
| `DB_USERNAME` | `postgres` | PostgreSQL user. |
| `DB_PASSWORD` | `postgres` | PostgreSQL password. |
| `DB_NAME` | `taskflow` | PostgreSQL database name. |
| `REDIS_HOST` | `localhost` / `redis` | Redis server hostname. |
| `REDIS_PORT` | `6379` | Redis server port. |
| `JWT_SECRET` | *(string)* | Cryptographic secret for signing access tokens. |
| `JWT_EXPIRES_IN`| `15m` | Access token lifespan. |

---

## 🧪 4. Running Automated Tests

```bash
# Run all unit & integration tests
npm test

# Generate test coverage report
npm run test:coverage
```
