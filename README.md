# TaskFlow

A full-stack task list application: **Ruby on Rails 8** GraphQL API + **React 19** frontend.

> 🚧 Work in progress.

## Stack

| Layer | Tools |
|---|---|
| API | Rails 8 (API mode), graphql-ruby, PostgreSQL, Redis, Solid Queue |
| Web | React 19, TypeScript, Vite, Apollo Client, Tailwind CSS, shadcn/ui |
| Tests | Minitest + SimpleCov (API), Vitest + Testing Library (web), Cypress (end-to-end) |
| Quality | Rubocop, Brakeman, bundler-audit, oxlint, Prettier, CircleCI |

## Repository layout

```
api/        Rails GraphQL API (schema.graphql is the contract with the web app)
web/        React single-page app
e2e/        Cypress end-to-end tests
bin/        setup and dev scripts
```

## Getting started

Requirements: [mise](https://mise.jdx.dev) (installs Ruby 3.4 and Node 24 from `mise.toml`) and Docker.

```bash
bin/setup   # install dependencies, start Postgres + Redis, prepare databases
bin/dev     # run API (:3000), job worker and web app (:5173)
```

Open http://localhost:5173.

## Tests

```bash
cd api && bin/rails test         # API tests + coverage report in api/coverage
cd web && npm test               # web unit tests
cd e2e && npm run cy:run         # end-to-end (needs bin/dev running)
```
