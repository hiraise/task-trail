# 02 — Web resolved-task detail and edit pencil

## Read first

- [ADR-0008](../../adr/0008-web-architecture.md), [ADR-0028](../../adr/0028-task-activity-feed.md),
  [ADR-0044](../../adr/0044-resolved-task-read-only.md),
  [ADR-0049](../../adr/0049-resolved-task-name-styling.md), the approved task artboards and
  `docs/design-system.md`.
- `TaskInfo`, `TaskPage`, `TaskModal`, `TaskActivity`, `TaskSubtasks`, `TaskAttachments`,
  `useTaskMenuItems` and `useTaskActions`.

## Stack

React, TypeScript, CSS modules, TanStack Query, existing modal hooks and Vitest. Step 01 must be merged;
use its generated contract type and the manually mirrored `ApiErrorCode` union member.

## Task detail and menus

1. Derive `resolved` *(new local)* from `status.isResolved` already supplied to `TaskInfo`, `TaskPage` and
   `TaskModal`. Add `contentReadOnly = archived || resolved` *(new local in each component)*. Where a menu
   has only `task.statusId`, use `useTaskStatuses` through `presentation/shared/hooks/domainHooks.ts`; its
   indefinitely cached query is shared with the detail.
2. In `TaskInfo.tsx`, use `contentReadOnly` in `whenActive` for assignee, project, priority, due date and
   labels. Keep `TaskStatusBadge` clickable for reopening. Add `.nameRow` and `.editButton` *(new)* in its
   CSS module; the open title has no resolved-name class (ADR-0049).
3. Put an `IconButton` with existing `ICONS.edit` and `TEXTS.tasks.edit` beside the `<h2>`, calling
   `showEditTask(task)` only when not archived/resolved. Keep the resolved `<h2>` unstruck (ADR-0049).
   Keep the pencil outside `.menu`, which is hidden on phones, and preserve the board modal close-button gap.
4. In `useTaskMenuItems.ts`, call `useTaskStatuses` unconditionally before the existing missing-task early
   return, remove the edit item, and hide make/detach-subtask actions when resolved. Keep archive, restore
   and delete visibility unchanged. `TaskSettingsModal` receives the same filtered mobile menu.
5. Pass `contentReadOnly` to `TaskSubtasks.readOnly` and `TaskAttachments.readOnly` from both `TaskPage`
   and `TaskModal`. Do not add resolved state to `TaskActivity.readOnly`: its archive-only gate preserves
   comment creation and ordinary comment edit/delete menus. Attachment downloads stay enabled.
6. Add the Russian `TASK_RESOLVED` entry *(new)* to `web/src/shared/locales/apiErrors.ts` for a race where
   another collaborator completes a task before a mutation returns.
7. Reuse `describeEvent`, `EventItem` and `FeedUserInfo`: a `done → open` event already supplies status
   names, actor and time. Add no new event rendering or task reopen field.

## Tests and docs

- Add colocated `TaskInfo.test.tsx`, `useTaskMenuItems.test.ts`, `TaskActivity.test.tsx` and
  `EventItem.test.tsx` *(new where absent)*. Seed a real `QueryClient` with `QUERY_KEYS.task.statuses`.
- Cover resolved field/pencil gating, clickable status, available comments and lifecycle actions, pencil
  modal opening, the unstruck detail title, reopen event text and actor/timestamp rendering. Add lightweight
  page and board-modal integration coverage for the shared behavior. Add `KanbanCard.test.tsx` for active,
  resolved and lifted-card title styling with statuses seeded in a real `QueryClient`.
- Extend `TaskSubtasks.test.tsx`, `TaskAttachments.test.tsx` and `TaskActivity/feed.test.ts`; verify
  downloads still work with read-only attachments. Add an `errorMessage` test for the new Russian API code.
- Update `docs/design-system.md` task-detail/subtask/attachment rules and the Russian root `README.md` task
  behavior. Run `scripts/dev.sh check`, `scripts/dev.sh up` and `/skill:ui-check`.

## Done when

Resolved task page/modal controls cannot edit content but allow reopening, comments, downloads and
lifecycle actions; the pencil works on every width, the reopen feed contains actor/time, and API and UI
checks pass. Card variants and drag/drop are completed in step 03.

## Show the customer

On the local stack demonstrate title editing with the pencil, completion, disabled fields with enabled
comments/downloads, reopening and the resulting history row on phone and in the desktop board modal.
