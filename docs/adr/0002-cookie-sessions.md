# 0002 – Cookie sessions, not tokens

**Status:** accepted

## Context
The web app and API share an origin (in development, Vite proxies `/graphql` and `/cable`). The app needs sign-out that really signs out, and protection against stolen credentials.

## Decision
- **The cookie:** a signed, `httpOnly`, `SameSite=Lax` cookie holds the ID of a `Session` row. Rails 8's authentication generator works the same way.
- **Lifetime:** sessions expire after 2 weeks, whatever the activity, and a job purges expired rows.
- **CSRF:** `/graphql` accepts only `application/json`. A cross-site form can't send that, and a cross-origin fetch with it needs a CORS preflight, which is never approved.
- **WebSockets:** they authenticate with the same cookie. A socket re-checks its session every minute, and is closed when its session is deleted.

## Consequences
- **Good:**
  - sign-out and revocation take effect immediately, server-side;
  - no token storage in JavaScript, so XSS can't read it;
  - no CSRF token plumbing.
- **Costs:**
  - one session lookup per request;
  - a different-origin deployment would need CORS and `SameSite=None` adjustments.
