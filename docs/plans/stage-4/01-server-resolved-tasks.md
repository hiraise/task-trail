# 01 — Server resolved-task guard

## Read first

- [ADR-0002](../../adr/0002-task-edit-endpoints.md), [ADR-0027](../../adr/0027-reversible-archive.md),
  [ADR-0028](../../adr/0028-task-activity-feed.md), [ADR-0036](../../adr/0036-subtasks.md) and
  [ADR-0044](../../adr/0044-resolved-task-read-only.md).
- `server/internal/application/service/task/task.go` (`editor.edit`), `tasks.go`, `activity.go`,
  `attachment.go` and `subtasks.go`.
- `server/internal/domain/entity/task.go`, `task_status.go` and `server/internal/domain/errors.go`.

## Stack

Go, Gin, PostgreSQL, the existing DDD services and OpenAPI contract tests. No migration or new package.

## Contract and errors

1. Add `TASK_RESOLVED` *(new error code)* to `ErrorCode` in `api/openapi.yaml`.
2. Add `domain.TaskResolved` and `domain.ErrTaskResolved` *(new)* in `server/internal/domain/errors.go`,
   `response.CodeTaskResolved` *(new)* in `server/internal/presentation/http/v1/response/error.go`, and a
   `409` mapping in `server/internal/presentation/http/middleware/error.go` with the English message “the
   task is resolved: reopen it first”.
3. Add a `TaskMutationReadOnly` response *(new)* containing archive errors and `TASK_RESOLVED`. Use it for
   task edit, status/priority/due-date/assignee/project/labels/parent and attachment upload/delete
   responses as applicable. Keep comment response components free of `TASK_RESOLVED`. Add the resolved
   parent case to `createTask` and both resolved task/parent cases to `changeTaskParent`; leave archive,
   restore and delete responses unchanged.
4. Regenerate web API types with `npm run api:types` in `web/`. Add `TASK_RESOLVED` *(new union member)*
   to the manually mirrored `ApiErrorCode` in `web/src/shared/errors/types.ts` in the same PR;
   `infrastructure/http/apiError.ts` checks that union against the generated contract at compile time.
   Leave the Russian message and behavior for step 02.

## Domain and application

1. Add `TaskStatus.IsResolved() bool` *(new)* derived from `taskStatuses`, and
   `Task.RequireUnresolved() error` *(new)* returning `ErrTaskResolved`. Keep `RequireActive` first so an
   archived resolved task still returns `TASK_ARCHIVED`.
2. Extend `editor.edit` with an `allowResolved bool` *(new parameter)* and call `RequireUnresolved` when
   false. Pass false from `UpdateTaskService`, `ChangePriorityService`, `ChangeDueDateService`,
   `ChangeAssigneeService`, `MoveTaskService`, `SetLabelsService` and `ChangeParentService`; pass true only
   from `ChangeStatusService`.
3. In `ChangeStatusService.Execute`, return early when `from == status` before changing `UpdatedAt` or
   writing events/notifications. Allow `done → open/in_progress/in_review`; if another resolved status is
   ever introduced, reject a resolved-to-resolved transition. Keep the existing `status_changed` factory,
   actor, timestamp and notifications. Do not add a `reopened` kind or task fields.
4. Extend `editor.commentChange` with `allowResolved bool` *(new parameter)*. Comment create/edit/delete
   pass true; attachment upload/delete pass false. In `UploadAttachmentService.Execute`, preflight
   `RequireUnresolved` after `feed.task` and before `storage.Save`, while retaining the transactional
   check and cleanup for a race.
5. Call `parent.RequireUnresolved()` in `Task.AttachTo` immediately after `parent.RequireActive()`. This
   covers both `CreateTaskService` with `parentId` and `ChangeParentService`. Creating a task directly in
   `done` remains valid.
6. Leave `SetTaskArchivedService`, `DeleteTaskService`, member-departure unassignment, automatic subtask
   detachment, label-delete cascades and project deletion unchanged. Repositories stay unaware of this
   product rule.

## Tests

- Extend `entity/task_test.go`: status resolution, `TestTaskRequireUnresolved` *(new)* and a resolved
  parent in `TestTaskAttachTo`.
- Add focused `TestResolvedTaskIsReadOnly` and `TestReopenResolvedTask` *(new)* in application
  `task_test.go`: the shared edit/comment guards, reopen actor/time/from/to, `done → done` no-op and upload
  preflight. Keep the exhaustive per-endpoint mutation matrix at HTTP level rather than duplicating it in
  mocks. Extend archive/delete tests with resolved tasks.
- Add HTTP `TestResolvedTaskReadOnly` *(new)* in `task_test.go`; extend `subtask_test.go` for create under
  and attach to a resolved parent, `label_test.go` for `TASK_RESOLVED`, and `attachment_test.go` for
  rejected mutations but successful list/download.
- Extend `activity_test.go` proving resolved comments can still be created, edited and deleted under the
  ordinary rules, and `TestTaskEvents` proving the reopen actor and timestamp are returned.
- Run `scripts/dev.sh check`.

## Done when

Every direct API mutation named in ADR-0044 is enforced transactionally, comments and lifecycle actions
retain their old behavior, the contract and generated types agree, no migration exists and all checks pass.

## Show the customer

In Swagger: a resolved task rejects a title edit with `409 TASK_RESOLVED`, accepts a comment and file
 download, reopens to `open`, and returns a `status_changed` event with the current actor and timestamp.
Show the passing `scripts/dev.sh check` output.
