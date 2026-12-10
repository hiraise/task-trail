# ADR-0044: A resolved task is read-only until reopened

- **Status:** Accepted
- **Date:** 2026-12-07
- **Affects:** task status and mutation services in `server/internal/application/service/task/`, `entity.Task` in `server/internal/domain/entity/`, task errors and the API contract, task cards and editors in `web/src/presentation/features/`

## Context

A completed task used to remain editable like an active one. Completion should be a stable state in
which only reopening and explicitly allowed lifecycle or discussion actions remain possible.

## Decision

- Treat a status with `isResolved` as read-only; currently this is only the fixed `done` status.
- On the server, reject changes to the name, description, assignee, project, priority, due date,
  labels and parent of a resolved task, adding a subtask to one, and adding or deleting its
  attachments with `409 TASK_RESOLVED`.
- Allow a resolved task to change to a non-resolved status; setting its current status again is a
  no-op. Keep archive, restore and delete under the existing task and project archive rules.
- Keep comments on a resolved task subject to the ordinary comment rules. Keep attachment downloads
  available. Automatic changes required by existing invariants, such as clearing a departed member's
  assignee or cascading label deletion, remain allowed.
- Check the restriction in application services, not only in the web. In the web, disable the same
  edits but leave reopening, comments, downloads and allowed lifecycle actions accessible.
- Reuse the existing `status_changed` event to show who reopened the task and when in the task feed.
  Do not add a `reopened` event kind, reopen fields to `Task` or a database migration.
- Resolved-name styling is defined by [ADR-0049](0049-resolved-task-name-styling.md), which partially
  replaces the original requirement to strike names everywhere including the open task.
- Put title and description editing behind a pencil beside the name; keep other actions in the existing
  menu. Reject a kanban drop that both enters a resolved column and changes the assignee, so its status
  request cannot succeed before a forbidden assignee request; reopening drops change status before assignee.

## Verification

Server tests cover every resolved-task mutation, reopening and its actor and timestamp; web tests
cover read-only controls, comments, resolved names and the pencil on the page and in the modal.
