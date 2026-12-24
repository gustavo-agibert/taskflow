# 0008 – Custom statuses with allowed transitions

**Status:** accepted

## Context
Tasks were either pending or completed. Users want their own steps (e.g. "In progress", "Review"), a board with a column per step, and rules about which moves make sense.

## Decision
- Each user owns an ordered list of **statuses**: To do, In progress and Done by default.
- Every status has a **kind**, open or done. Tasks in a done status count as completed: they're never overdue, and the board collapses them. `completed_at` stays, kept in step with the kind, so sorting and "completed at" work as before.
- **Transitions** are explicit, one-way edges between two statuses. The model refuses any other move. Staying put is always allowed.
- Exactly **one default**, always an open status: where new tasks start ("New tasks start in" in the dialog). It can't be deleted or become done. There is no done default: the list's checkbox, which needed one, was removed (see below).
- A status added later starts with the moves the defaults have, so tasks can reach it right away. An open one connects both ways with every open status and on to every done status. A done one is reached from every open status and leads back to the default. The user can narrow these in the dialog. This only happens at creation: changing a status's kind later keeps the moves it has.
- Deleting a status that has tasks needs a target status. Its tasks move there regardless of the transitions, because the user chose where they go.
- Status changes and task moves take the same lock on the user row, and a move is checked against the task as it is now. Two tabs can't break these rules together, even by moving one task at the same moment.
- Each status mutation returns the whole list, so the client replaces it rather than patching it. It also publishes one coarse `statusEvents` event to the user's other tabs, since one change can move or complete many tasks at once. The other tabs replace their list and refetch tasks and counts.
- The old `status: PENDING/COMPLETED` filter and `taskCounts` were removed once the web app had moved to `statusId` and `statusCounts`. `completeTask` and `reopenTask` were later removed along with the checkbox.

## Consequences
- **Good:** the workflow is the user's own, and the server is the one place the rules live.
- **Cost:** every move checks a transition (one indexed lookup). A task's status and `completed_at` must agree. All writes go through `Task#move_to`, or a bulk update that sets both together.

## Update: no checkbox, one default

A star per kind marked the defaults, and users found it confusing: the done default existed only so the checkbox knew where to send a task, a guess that sat oddly beside custom statuses and allowed moves. The checkbox is gone; tasks move only through the status menu and board drags, both following the allowed moves. A finished task is one in a done status, shown struck through. The only default left is where new tasks start, chosen from a dropdown of open statuses. A migration clears existing done defaults, and a check constraint keeps the default open.
