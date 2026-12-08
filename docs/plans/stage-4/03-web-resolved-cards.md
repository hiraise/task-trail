# 03 — Resolved task cards and safe kanban drag/drop

## Read first

- [ADR-0044](../../adr/0044-resolved-task-read-only.md), the approved card/kanban artboards,
  `docs/design-system.md`, step 02 and step 01’s server guard.
- `KanbanCard`, `ProjectTask`, tasks’ `TaskList`, `TaskSubtasks`, `SelectParentModal`,
  `useKanbanDragDrop`, `KanbanBoard/kanban.ts` and their tests.

## Stack

React, TypeScript, CSS modules, TanStack Query, dnd-kit and Vitest. Steps 01–02 must be merged. Reuse the
cached statuses query; do not add requests per card.

## Card and row titles

1. Add a cached `useTaskStatuses` lookup and a `.resolved` line-through class *(new per CSS module)* to:
   - `KanbanCard`, including its drag overlay;
   - `ProjectTask`, which also covers the project `TaskList`, board-info `BoardTasks` and search rows;
   - the separate “My tasks” `tasks/components/TaskList/TaskList.tsx`, which renders its own title;
   - subtask rows in `TaskSubtasks`, which already loads statuses;
   - candidate rows in `SelectParentModal`.
   Step 02 already handles the open task’s `TaskInfo`; do not duplicate it or strike notification captions.
2. Disable resolved candidates in `SelectParentModal` so the UI does not offer a parent the server will
   reject. Keep their names readable and struck through.

## Atomic drop eligibility

1. Extend the drop-eligibility rule beside `canDropInLane` in `KanbanBoard/kanban.ts` with a pure helper
   *(new)* and use it from `useKanbanDragDrop` before optimistic movement/commit:
   - reject a same-status swimlane drop of a resolved card, because it changes only the assignee;
   - allow a resolved card into a non-resolved column, including another lane;
   - reject any drop that both enters a resolved column and changes assignee, because status-first would
     complete the task and the second request would then fail with `TASK_RESOLVED`;
   - allow entering `done` without an assignee change and preserve all existing lane-membership rules.
2. For an allowed reopening drop that also changes lanes, preserve the existing commit order—status first,
   assignee second—because the task is editable again after the first response. Do not disable the whole
   `DraggableCard` or `KanbanCell`, and do not allow a rejected drop to issue either request.

## Tests and docs

- Add `KanbanCard.test.tsx`, `ProjectTask.test.tsx`, tasks’ `TaskList.test.tsx` and
  `SelectParentModal.test.tsx` *(new where absent)* with statuses seeded in one real `QueryClient`.
  Extend `TaskSubtasks.test.tsx` for resolved row styling.
- Extend `KanbanBoard/kanban.test.ts` and add `useKanbanDragDrop.test.ts` *(new)* for every rule above.
  Assert rejected entering-done/lane and same-done/lane drops issue no status or assignee request, while
  reopening/lane keeps status-before-assignee order.
- Update `docs/design-system.md` card and kanban rules. Run `scripts/dev.sh check`, `scripts/dev.sh up`
  and `/skill:ui-check` for project, my-tasks, search, subtasks, parent picker and board at standard widths.

## Done when

Every task card/row shows resolved names consistently, resolved parents cannot be selected, no drag can
partially complete a task before a forbidden assignee request, reopening drag/drop works and checks pass.

## Show the customer

Resolved and reopened cards on the kanban and in project/my-tasks/search lists, the disabled resolved
parent candidate, and all allowed/rejected lane drops on desktop and phone long-press behavior.
