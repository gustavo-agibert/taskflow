# 0001 – GraphQL API with graphql-ruby

**Status:** accepted

## Context
The client shows the same tasks in many views: by filter, search and sort, with counts. Those views need exactly the fields they render, and one typed contract.

## Decision
- One GraphQL endpoint, built with graphql-ruby.
- `schema.graphql` is committed and is the contract with the web app. The web app generates TypeScript types from it, and CI fails if they're out of date.
- **User errors are data:** mutations return `errors { path message }` and a null result. Exceptions are kept for unexpected failures.
- **Opaque global IDs.** Every ID lookup is scoped to the current user.
- **Limits:** `max_complexity` caps query cost. Rate limits apply per IP and per mutation (sign-up and sign-in are stricter).

## Consequences
- **Good:** typed end to end, each component fetches exactly what it renders, and the Apollo cache normalizes tasks by ID.
- **Costs:**
  - HTTP caching doesn't apply;
  - N+1 risk, guarded by Prosopite in tests;
  - every request hits one endpoint, so logs carry the operation name to stay useful.
