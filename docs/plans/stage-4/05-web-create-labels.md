# 05 — Web labels at task creation

## Read first

- [ADR-0035](../../adr/0035-project-labels.md), [ADR-0045](../../adr/0045-task-creation-labels.md), the
  approved creation-form artboards and `docs/design-system.md`.
- `CreateTaskForm`, `createTaskFormStore`, `useOpenCreateTask`, `SelectLabelsModal`, `LabelOptions`,
  `useProjectLabels` and `apiTaskRepository`.

## Stack

React, TypeScript, Zustand draft state, TanStack Query, the existing global modal stack and Vitest.
Step 04 must be merged. Exactly one create request is allowed; no create-then-`PUT /labels` fallback.

## Draft and form

1. In `createTaskFormStore.ts`, add `labelIds: LabelId[]` and `setLabelIds` *(new)* to
   `CreateTaskFormState`, initialized to `[]` in `empty`. `setProjectId` clears IDs only when the project
   actually changes; `limitProjects` also clears them when its automatic project selection/removal changes
   the draft. Reset and same-project updates retain their ordinary behavior.
2. In `CreateTaskForm.tsx`, read the IDs/setter, call `useProjectLabels(projectId ?? "")`, and derive the
   selected labels for the approved compact `SelectionField` representation. Add the field with existing
   `ICONS.label` and `tasksTexts.labels`; if the approved mockup uses chips, extend the shared selection
   value with the existing `LabelChip` rather than drawing a new chip style.
3. Add `showSelectLabels` to the existing `useGlobalModals` usage. The labels field always calls
   `showSelectLabels({ projectId, labelIds })`, including `projectId: undefined`; do not guard the click
   into an unreachable no-project state. Its Apply result updates the draft, so unmounting the form while
   the picker is open loses no selection. Include `labelIds` in the existing `createTask` payload. No Zod
   schema field is needed because labels are optional draft state.
4. Make `SelectLabelsProps.projectId` optional in `useGlobalModals.ts`, matching the assignee picker.
   Without a project, `SelectLabelsModal` shows new `tasksTexts.chooseProjectForLabels`:
   «Сначала выберите проект, затем выберите метки» instead of search/list; add `.empty` *(new)* using
   `--text-secondary`. With a project, retain search, ten-label limit, creation and Apply at every width.
5. `LabelOptions`, `useCreateLabel`, label repositories and quick-add subtasks need no production change.

## Repository

1. Add optional `labelIds?: LabelId[]` *(new)* to `NewTask` in
   `web/src/domain/repositories/TaskRepository.ts`.
2. Pass it through `apiTaskRepository.create` in the generated `CreateTaskRequest`, including an explicitly
   empty array. Keep one `POST /v1/tasks`; `CreateTaskPayload` and `useCreateTask` already fit this flow.
3. Do not hand-edit generated types or add a compatibility second request.

## Tests and docs

- Add `createTaskFormStore.test.ts` *(new)*: unrelated/same-project updates preserve IDs; manual and
  `limitProjects` project changes clear them; reset clears them.
- Add `CreateTaskForm.test.tsx` *(new)*: picker receives project/IDs, a no-project click passes
  `{ projectId: undefined, labelIds: [] }`, Apply and remount preserve selection, and submit sends
  `labelIds` once. Reset the global draft with `useCreateTaskFormStore.getState().reset()` before each
  form/store test to prevent selection leakage.
- Add `SelectLabelsModal.test.tsx` *(new)* for no-project and Apply states. Add
  `apiTaskRepository.test.ts` *(new)* using the existing Axios repository-test pattern to assert the POST
  body and absence of a label PUT.
- Update `docs/design-system.md` label/creation rules and the Russian root `README.md`. Run
  `scripts/dev.sh check`, `scripts/dev.sh up` and `/skill:ui-check` at the standard widths.

## Done when

Both project and kanban creation entry points can select existing labels and create a new one before task
creation; changing project clears invalid IDs, one atomic request creates the task and labels, and all
real-browser and automated checks pass.

## Show the customer

Create a task from a project and from a kanban cell with several labels, including a newly created label;
show project switching, the no-project state and phone full-screen picker. Demonstrate the labels in the
`201` response and open task, then show checks.
