# Concentrate School Portal

A Canvas-style school portal platform with **Admin**, **Teacher**, and
**Student** roles — class management, assignment publishing, submissions and
grading, a protected school-statistics API, and an in-app AI assistant.

Built as an npm-workspaces monorepo: a **Fastify + Kysely + PostgreSQL + Redis**
API and a **Next.js 15 / React 19** front end, fully containerized and tested.

> Full requirements are in [SPECS.md](./SPECS.md).

---

## Architecture

```
apps/
  api/   Fastify 5 · Kysely · PostgreSQL 17 · Redis · Zod · JWT (+ GitHub OAuth)
  web/   Next.js 15 (App Router) · React 19 · Tailwind · Radix UI
nginx/   Reverse-proxy config for production (SPA + API same-origin)
Dockerfile            Single root file, multi-target (api / web)
docker-compose.yml    Local Postgres + Redis (+ full stack via --profile app)
docker-compose.prod.yml   Production stack behind nginx + Certbot
```

**Design highlights**

- **Layered API** — routes → services → repository, with an explicit
  dependency context (`{ db, redis }`) passed into every service so units are
  trivially testable and there are no hidden globals.
- **Auth** — self-rolled JWT access/refresh tokens in **httpOnly** cookies,
  server-side refresh sessions in Redis (instant logout & suspension
  revocation), password hashing with Node's native `scrypt`, and **GitHub
  OAuth**. Access tokens also accepted as `Authorization: Bearer` for API
  clients.
- **Statistics API** — `/api/v0/stats/*`, protected and Redis-cached.
- **AI assistant** — a role-scoped chatbot backed by the Claude Messages API,
  with a deterministic offline fallback when no API key is configured.
- **Type-safe SQL** — Kysely with hand-written migrations; `numeric`/`bigint`
  columns parsed to JS numbers at the driver boundary.

---

## Quick start (local development)

Requires Node ≥ 20 and Docker.

```bash
npm install

# Start Postgres + Redis
docker compose up -d

# Prepare the database
npm run migrate      # apply migrations
npm run seed         # demo users + a class, assignment and grade

# Run the two apps (separate terminals)
npm run dev:api      # http://localhost:4000
npm run dev:web      # http://localhost:3000
```

### Demo credentials (password `Password123!`)

| Role    | Email                                       |
| ------- | ------------------------------------------- |
| Admin   | `admin@school.test`                         |
| Teacher | `teacher@school.test`                       |
| Student | `alice@school.test` (also `bob@`, `carol@`) |

### Environment

Copy `.env.example` to `.env`. Every variable has a sensible local default and
is validated at boot with Zod, so a fresh checkout runs without editing it.
GitHub OAuth and the chatbot activate automatically when their keys are present.

---

## Run the whole stack in Docker

```bash
docker compose --profile app up -d --build
# → web http://localhost:3000, api http://localhost:4000
```

The API applies migrations on boot; run `docker compose exec api npm run seed`
for demo data.

---

## Testing

```bash
npm test               # API (unit + integration) and web component tests
npm run coverage       # API coverage report (gate enforced in CI)
npm run e2e            # Playwright end-to-end (needs a running, seeded stack)
```

- **Unit** — password hashing, JWT, mappers, env, OAuth, error handler.
- **Integration** — every route via Supertest against a real Postgres/Redis
  (auth, admin, teacher, student, stats, chatbot, oauth, health). ~99% line
  coverage.
- **Component** — Testing Library for UI primitives and the chatbot widget.
- **E2E** — Playwright drives the login → role-dashboard flows.

The test suite provisions an isolated `concentrate-quiz-test` database and a
separate Redis logical DB, so it never touches your dev data.

---

## School Statistics API

All endpoints require authentication. Base path `/api/v0/stats`.

| Endpoint                  | Description                       |
| ------------------------- | --------------------------------- |
| `GET /average-grades`     | Mean grade (%) across all classes |
| `GET /average-grades/:id` | Mean grade (%) for one class      |
| `GET /teacher-names`      | All teacher names                 |
| `GET /student-names`      | All student names                 |
| `GET /classes`            | All classes with student counts   |
| `GET /classes/:id`        | Students enrolled in a class      |

---

## Deployment

Self-hosted via Docker Compose behind Nginx with a Certbot TLS certificate —
see [DEPLOYMENT.md](./DEPLOYMENT.md).

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`) runs lint + typecheck, the full test
suite (with Postgres/Redis services), Playwright E2E, and — on `main` — builds
and pushes both Docker images.
