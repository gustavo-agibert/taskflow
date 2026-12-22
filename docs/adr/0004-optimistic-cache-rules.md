# 0004 – Optimistic UI with one set of cache rules

**Status:** accepted

## Context
Every action should feel instant. But one task can sit in many cached lists (filter × search × sort), and a change can move it in or out of any of them.

## Decision
- **One function**, `updateTaskLists(cache, change)`, applies the app's own actions, their optimistic versions and live events alike.
- **Change kinds:** added, removed, statusChanged, edited, moved.
- **No guessing.** When a rule can't place a task with certainty (for example, an edit under a sort that the edit may affect, or a search match it can't evaluate on the client), it drops that list, and Apollo refetches it if it's on screen.
- **Rollback:** optimistic writes roll back on refusal or network error, with a toast.

## Consequences
- **Good:** the screen updates instantly, there's one place to get right, and it has its own unit tests.
- **Cost:** occasional refetches where a rule plays safe.
