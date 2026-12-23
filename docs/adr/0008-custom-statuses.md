# 0008 – Custom statuses with allowed transitions

**Status:** accepted

## Context
Tasks were either pending or completed. Users want their own steps (e.g. "In progress", "Review"), a board with a column per step, and rules about which moves make sense.

## Decision
- Each user owns an ordered list of **statuses**: To do, In progress and Done by default.
- Every status has a **kind**, open or done. Tasks in a done status count as completed: they're never overdue, and the board collapses them. `completed_at` stays, kept in step with the kind, so sorting and "completed at" work as before.
- **Transitions** are explicit, one-way edges between two statuses. The model refuses any other move. Staying put is always allowed.
- Each kind has exactly **one default**. New tasks start in the open default, and the checkbox moves a task to the done default and back, if that transition is allowed. A default can't be deleted or change kind, so each kind always has at least one status.
- Deleting a status that has tasks needs a target status. Its tasks move there regardless of the transitions, because the user chose where they go.
- Status changes lock the user row, like reordering tasks, so two tabs can't break these rules together. Each status mutation returns the whole list, so the client replaces it rather than patching it.
- The old `status: PENDING/COMPLETED` filter and `taskCounts` stay, deprecated, until the web app has moved to `statusId` and `statusCounts`.

## Consequences
- **Good:** the workflow is the user's own, and the server is the one place the rules live.
- **Cost:** every move checks a transition (one indexed lookup). A task's status and `completed_at` must agree. All writes go through `Task#move_to`, or a bulk update that sets both together.
