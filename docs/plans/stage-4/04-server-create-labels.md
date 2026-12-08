# 04 — Server labels at task creation

## Read first

- [ADR-0005](../../adr/0005-monorepo-api-contract.md), [ADR-0018](../../adr/0018-api-conventions.md),
  [ADR-0035](../../adr/0035-project-labels.md) and [ADR-0045](../../adr/0045-task-creation-labels.md).
- `CreateTaskService.Execute` and `SetLabelsService.Execute` in
  `server/internal/application/service/task/tasks.go`.
- `server/internal/infrastructure/repository/persistent/label.go` (`ListByIDs`, `ReplaceForTask`) and
  `server/internal/presentation/http/v1/request/task.go`.

## Stack

Go, PostgreSQL, the existing task transaction and label repositories, OpenAPI and generated web types.
Step 01 must be merged. No migration or repository redesign.

## Contract and request

1. Add optional, nullable `CreateTaskRequest.labelIds` *(new)* in `api/openapi.yaml`:
   `type: [array, "null"]`, UUID items, `maxItems: 10`, `uniqueItems: true`; absent, empty or `null` means
   no labels. Add `LABEL_UNAVAILABLE` to `createTask`’s `422` description. The existing `Task.labels`
   schema is the `201` response.
2. Add `LabelIDs []string` *(new field)* to `createTaskReq` with
   `json:"labelIds" binding:"max=10,unique,dive,uuid"`. Normalize it with existing `normalizeIDs` before
   validation so UUID case variants cannot bypass uniqueness, and populate `dto.CreateTask.LabelIDs`
   *(new field)* in `BindCreateTask`.
3. Regenerate the web API types. Keep `NewTask`/form changes for step 05.

## Application transaction

1. Extract the label operation from `SetLabelsService` into `editor.setLabels(ctx, task, ids, now) error`
   *(new helper)*. It converts IDs, calls `LabelRepository.ListByIDs` for `task.ProjectID`, compares the
   count to return existing `ErrLabelUnavailable`, calls `ReplaceForTask`, then applies the returned set
   through `task.SetLabels` to preserve name ordering.
2. Delegate `SetLabelsService` to this helper without changing its resolved-task guard, transaction,
   response or no-history behavior.
3. In `CreateTaskService.Execute`, call the helper immediately after `e.tasks.Create` and before the
   `created` event and assignment notification. Pass the task creation time so assigning labels does not
   advance a new task’s `UpdatedAt`. Do not change `TaskDraft`, `TaskFactory` or `PGTaskRepository.Create`.
4. Rely on the existing `DoWithTx`: task number, task row, label links, event and notification commit or
   roll back together. Creating directly in `done` with labels remains allowed.

## Tests

- Extend application `TestCreateTask` and `TestSetLabels`: ordered response labels, in-transaction
  `ListByIDs`/`ReplaceForTask`, unknown/foreign IDs, no event or notification after failure, and unchanged
  existing set-label behavior.
- Add `TestCreateTaskWithLabels` *(new)* in HTTP `label_test.go`: `201` ordered labels and persisted GET;
  absent/empty/`null` produces a non-nil empty array; eleven IDs, duplicates and malformed UUIDs produce
  `VALIDATION_FAILED` at `labelIds`; unknown/foreign IDs produce `LABEL_UNAVAILABLE`.
- Prove rollback by unchanged task list/count and the next successful task number. Include an assignee on
  a failed creation and assert no assignment notification. Create a labeled task with `statusId: "done"`.
- Run `scripts/dev.sh check`.

## Done when

One `POST /v1/tasks` atomically creates a task with zero to ten valid project labels, every failure rolls
back all side effects, response ordering matches `Task.labels`, generated types are current and checks pass.

## Show the customer

In Swagger create labeled tasks with omitted, empty and populated `labelIds`; show a foreign-label `422`
and that no task or notification remained. Include the passing check output.
