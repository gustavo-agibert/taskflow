# 0005 – Live sync over Action Cable

**Status:** accepted (also a deliberate showcase; see the README)

## Context
The same user often has several tabs or devices open. The stack already includes Redis.

## Decision
- **Publishing:**
  - mutations publish a `TaskEvent` (kind, task, after-ID for moves, origin tab) only after the transaction commits;
  - graphql-ruby's Action Cable subscriptions deliver it through Redis, scoped to the owner.
- **Client:**
  - a split Apollo link sends subscriptions over the socket, and everything else over HTTP;
  - events go through the same cache rules as local changes (ADR 0004);
  - a tab skips events it caused, using its `X-Client-Id`.
- **Reliability:**
  - **Gap-free start:** the server sends its subscribe reply, marked `ack`, only once Redis is listening. A "Live" indicator reflects that reply. If Redis hasn't confirmed within 5 seconds, the reply goes out anyway with a warning in the log: a small gap beats a subscription that never starts.
  - **Catch-up:** after any drop, the client refetches what's on screen, once per reconnect.
- **Safety:**
  - the socket accepts subscriptions only, so mutations can't bypass HTTP's limits and CSRF guard;
  - limits apply on channels, subscriptions and subscribe rate;
  - the session is re-checked every minute.

## Consequences
- **Good:** changes show up in other tabs without a reload, isolated per user, with no lost events in normal operation.
- **Costs:**
  - a WebSocket per tab;
  - Redis required in production;
  - each event is evaluated once per subscription.
  - Delivery is best effort: missed events are recovered by refetching, not replayed.
