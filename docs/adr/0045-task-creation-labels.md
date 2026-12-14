# ADR-0045: A task can be created with project labels

- **Status:** Accepted
- **Date:** 2026-12-07
- **Affects:** `CreateTaskRequest` in `api/openapi.yaml`, task creation in `server/internal/application/service/task/` and `server/internal/infrastructure/repository/persistent/`, `CreateTaskForm` and the create-task repository in `web/src/`

## Context

Labels could be assigned only after creating a task. Separate create and label requests made the
common flow inconvenient and could leave a partially completed operation when the second request failed.

## Decision

- Add optional, nullable `labelIds` to `CreateTaskRequest`: at most 10 unique IDs; absent, empty or `null`
  means no labels. Apply the existing project ownership and `422 LABEL_UNAVAILABLE` rules of ADR-0035.
- Validate labels and create the task, its label links, creation event and notifications in one
  transaction. Return the created `Task` with its labels in the standard response order.
- Write no label history event during creation, consistently with ADR-0035. Creating a task directly
  in `done` with labels remains allowed.
- Reuse the existing label picker in the web creation form, including creating a label. Keep selected
  IDs in the form draft while the picker is open and clear them whenever the selected project changes.
  Until a project is selected, explain that labels require one.
- Do not implement creation followed by a separate `PUT /labels` request or add a migration.

## Verification

Server tests cover ordered labels in the `201` response, invalid and foreign IDs and transaction
rollback; web tests cover draft persistence, project changes and the submitted `labelIds`.
