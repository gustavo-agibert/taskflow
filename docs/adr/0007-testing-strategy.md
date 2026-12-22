# 0007 – Testing strategy

**Status:** accepted

## Decision
- **API (Minitest):** most tests are integration tests through `POST /graphql`, so they exercise the real schema, auth and errors.
  - Service, channel and job tests cover the rest.
  - SimpleCov enforces at least 90% coverage; actual is about 99%.
  - Prosopite fails tests on N+1 queries.
- **Web (Vitest + Testing Library):** components render through the real route tree with `MockedProvider` and the app's real cache policies.
  - Queries go by role and label, the way a user finds things.
  - Cache rules have pure unit tests.
- **End to end (Cypress):** runs against the real API in `RAILS_ENV=e2e`, which:
  - is a test database that behaves like production for the browser (Redis-backed Action Cable, CSRF on);
  - refuses to boot on a deployed host;
  - is reset before each spec file.
  - Accessibility is checked with axe (WCAG 2.1 AA) on every screen, in both themes.
- **CI:**
  - the same commands, on images pinned to the versions in `mise.toml` and `docker-compose.yml`;
  - generated GraphQL types must match the committed schema.

## Consequences
- Bugs found this way include stale-cursor paging, a lost-event race on subscribe, log fields silently dropped, and a contrast failure. Each found its test at the layer that could see it.
