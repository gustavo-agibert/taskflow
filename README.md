# TaskFlow

A full-stack task list: a **Ruby on Rails 8** GraphQL API and a **React 19** single-page app. You can create, edit, complete, delete (with undo), filter, search and sort tasks. Changes sync live across your open tabs and devices.

**Live demo: https://taskflow-iil2.onrender.com**. Sign in as `demo@example.com` / `password123`, or create an account. It runs on Render's free plan, so the first visit after a quiet spell can take up to a minute while the service wakes up (see [Deploying](#deploying)).

## Features

- **Tasks:**
  - create (with an optional description), edit inline, complete or reopen, delete with **undo** (soft delete);
  - each task has a title, description, priority and due date, and is flagged when overdue.
- **Custom statuses** per user (To do, In progress and Done to start), each open or done, with the **moves allowed between them**. Add, rename, recolour, reorder or delete them; the API enforces the moves.
- **Filters:** a tab per status, each with a live count, plus **search**. The view lives in the URL, so it can be bookmarked and the back button works.
- **Board view:** a column per status. Drag cards between columns with a mouse, touch or the keyboard; columns a card may not move to dim and refuse the drop. Done columns start collapsed so they don't grow without end. Cards keep the column's sort; manual reordering stays in the list view.
- **Sorting:** a per-user preference. Newest, due date or priority, or **your own order** by drag and drop. Reordering works with a mouse, touch, or the keyboard.
- **Infinite scroll** over keyset-paginated pages. Pages stay stable while the list changes.
- **Live sync:** a change in one tab or device shows up in the others without a reload. A header indicator shows when live updates are flowing.
- **Accounts:** open sign-up, then sign-in. Cookie sessions are stored server-side and can be revoked.
- **Keyboard shortcuts** (`n`, `/`, `1`–`9`, `b`, `?`). They can be turned off.
- **Dark mode**, following the OS or set per browser, with no flash on load.
- **Mobile layout.** Every screen is checked against WCAG 2.1 AA with axe, in both themes.
- **Operations:**
  - per-IP and per-mutation rate limits;
  - a `/up` health check;
  - JSON request logs;
  - Sentry error tracking (opt-in, with no personal data).

## Stack

| Layer | Tools |
|---|---|
| API | Rails 8.1 (API mode), graphql-ruby, PostgreSQL 17, Redis 7, Action Cable, Solid Queue |
| Web | React 19, TypeScript, Vite, Apollo Client 4, React Router, React Hook Form + Zod, Tailwind CSS 4, shadcn/ui, dnd-kit |
| Tests | Minitest + SimpleCov (API), Vitest + Testing Library (web), Cypress + axe (end-to-end) |
| Quality | RuboCop, Brakeman, bundler-audit, Prosopite (N+1), oxlint, Prettier, GraphQL codegen check, CircleCI |

## Getting started

Requirements: [mise](https://mise.jdx.dev), which installs the pinned Ruby and Node from `mise.toml`, and Docker.

```bash
bin/setup   # install dependencies, start Postgres + Redis, prepare databases
bin/dev     # API (:3000), job worker and web app (:5173)
```

Open http://localhost:5173 and create an account, or run `bin/rails db:seed` in `api/` and sign in as `demo@example.com` / `password123`.

## Tests

```bash
cd api && bin/ci                 # style, security audits, tests (≥90% coverage enforced), seeds
cd web && npm test               # unit and component tests
cd e2e && npm run cy:run         # end-to-end; needs the API in RAILS_ENV=e2e and the web app running
```

Current numbers:
- **API:** about 140 tests, around 99.7% line coverage.
- **Web:** about 110 tests.
- **End to end:** 16 Cypress tests covering:
  - sign-up and sign-in;
  - task CRUD, filters, search and undo;
  - every sort order and keyboard reordering;
  - infinite scroll;
  - live sync and session end;
  - shortcuts and theme;
  - mobile;
  - accessibility.

CI runs the same three suites; see `.circleci/config.yml`.

## Deploying

The app deploys as **one Docker image** (`Dockerfile`): Rails serves the GraphQL API, Action Cable and the built React app from one origin, so the session cookie stays first-party and needs no CORS setup.

### Render (free)

`render.yaml` is a Render Blueprint for a web service, Postgres and Key Value (Redis), all on the free plan.

1. In the Render dashboard, choose **New → Blueprint** and connect this repository.
2. Apply it. Render creates the three services and generates `SECRET_KEY_BASE`.
3. Open the web service's `onrender.com` URL and sign in as `demo@example.com` / `password123`. `SEED_DEMO` adds this account; remove the variable to skip it.

On every start, the container migrates the database, loads Solid Queue's tables on a new database, and adds the demo account. The recurring cleanup jobs run inside the web process (`SOLID_QUEUE_IN_PUMA`), since the free plan has no background workers.

**Free-plan limits:**
- **Sleeping:** the web service sleeps after about 15 idle minutes, so the next visit takes up to a minute to wake it. Open tabs reconnect for live updates on their own.
- **Database expiry:** the free Postgres expires 30 days after creation, with a grace period to upgrade it (data kept) before it is deleted. To start over on the free plan, create a new database and point the web service's `DATABASE_URL` at it. The next start sets it up and adds the demo account.
- **Redis:** the free Key Value instance keeps nothing across restarts. It holds only the cache (rate-limit counters) and live-update messages, so nothing is lost that matters.

Optional: set `SENTRY_DSN` on the service for error reporting.

### Anywhere else

Build with `docker build -t taskflow .`, then run it with these environment variables:
- `DATABASE_URL`
- `REDIS_CACHE_URL` and `REDIS_CABLE_URL` (they can be the same)
- `SECRET_KEY_BASE`
- `APP_ORIGINS`, the public URL, for Action Cable's origin check (on Render, the service URL is used automatically)

## Repository layout

```
api/        Rails GraphQL API; schema.graphql is the contract with the web app
web/        React app; src/features/{auth,tasks}, src/lib for shared plumbing
e2e/        Cypress specs, run against the real API and web app
docs/adr/   Architecture decision records
bin/        setup and dev scripts
```

## How it works

- **One GraphQL endpoint** (`POST /graphql`) for queries and mutations.
  - Mutations return user errors as data (`errors { path message }`), which forms map onto their fields.
  - Global IDs are opaque.
  - Every lookup is scoped to the signed-in user, so another user's task is simply "not found".
- **Optimistic UI.** Every action updates the Apollo cache at once and rolls back if the server refuses. `updateTaskLists` (in `web/src/features/tasks/cache.ts`) is the single set of rules for where a changed task belongs in each cached list (filter × search × sort). When a rule can't place a task without guessing, it drops that list and lets it refetch.
- **Live sync.** Mutations publish an event after commit. `GraphqlChannel` delivers it over Action Cable, through Redis, to the owner's sockets only. The browser applies the event with the same `updateTaskLists` rules, and skips events it caused itself.
- **Auth.** A signed `httpOnly`, `SameSite=Lax` cookie points to a `Session` row: sign-out deletes the row, and sessions expire after 2 weeks.
  - CSRF defense: `/graphql` only accepts `application/json`.
  - The socket re-checks its session every minute.

## Deliberate choices

This is a demo meant to show range. Where that pushed a choice beyond what a small task list strictly needs, the code says so in a `SHOWCASE:` comment. All of them are listed here:

| Choice | Why it's here | The simpler alternative |
|---|---|---|
| Live sync via GraphQL subscriptions (`api/app/services/task_events.rb`) | Shows real-time delivery done carefully: scoping, after-commit publishing, socket limits, catch-up after reconnects | Refetch on window focus |
| Hand-written Apollo ↔ Action Cable link (`web/src/lib/cable-link.ts`) | The common package targets Apollo 3; writing about 120 lines also shows how links work | Pin Apollo 3, or use a WebSocket GraphQL server |
| Purge job for soft-deleted tasks (`api/app/jobs/purge_discarded_tasks_job.rb`) | Shows recurring background jobs and data retention | Keep deleted rows forever |

Choices that are justified on their own (see the ADRs):
- keyset pagination;
- a per-mutation rate limiter;
- cookie sessions over JWT;
- GraphQL over REST.

## Architecture decision records

- [0001 – GraphQL API with graphql-ruby](docs/adr/0001-graphql-api.md)
- [0002 – Cookie sessions, not tokens](docs/adr/0002-cookie-sessions.md)
- [0003 – Keyset pagination](docs/adr/0003-keyset-pagination.md)
- [0004 – Optimistic UI with one set of cache rules](docs/adr/0004-optimistic-cache-rules.md)
- [0005 – Live sync over Action Cable](docs/adr/0005-live-sync.md)
- [0006 – Soft delete with undo](docs/adr/0006-soft-delete.md)
- [0007 – Testing strategy](docs/adr/0007-testing-strategy.md)
- [0008 – Custom statuses with allowed transitions](docs/adr/0008-custom-statuses.md)
