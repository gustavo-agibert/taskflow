# 0006 – Soft delete with undo

**Status:** accepted

## Context
Deleting by mistake is common, and a confirmation dialog for every delete gets in the way.

## Decision
- Delete sets `discarded_at`, and the UI offers **Undo** in a toast. `restoreTask` brings the task back in place.
- Every query reads `kept` tasks.
- A recurring job hard-deletes tasks discarded more than 30 days ago.

## Consequences
- **Good:** deletion is instant and undoable, with no dialog.
- **Cost:** every query must remember `kept`. It's enforced by going through `current_user.tasks.kept` and tested.
