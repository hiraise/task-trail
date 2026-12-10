# Stage 4 — release 1.0.2 fixes and collaboration

## Goal

Ship the eleven approved release items: resolved-task locking and reopen history, a configurable desktop
layout, resolved-name styling, the password and drawer fixes, reliable notification reading, direct task
editing, labels at creation, no self-mention suggestions, a dark theme and live open-board updates.
Each step fits one session and ships in its own PR into `release/1.0.2`.

## Decisions

| ADR | Scope |
| --- | --- |
| [ADR-0044](../../adr/0044-resolved-task-read-only.md) | Resolved tasks, reopening and the edit pencil |
| [ADR-0045](../../adr/0045-task-creation-labels.md) | Atomic labels in task creation |
| [ADR-0046](../../adr/0046-browser-color-theme.md) | Browser-local light, dark and system themes |
| [ADR-0047](../../adr/0047-board-sse.md) | One-server SSE invalidation channel for an open board |
| [ADR-0048](../../adr/0048-html-design-mockups.md) | Repository HTML canvas for the stage mockups |
| [ADR-0049](../../adr/0049-resolved-task-name-styling.md) | Resolved names on cards, unstruck open-task title |

ADR-0044…0047 start as `Proposed`; step 00 changes them to `Accepted` only after the customer approves
their text and the mockups. Notification reading stays per item plus «Прочитать все», and excluding oneself
from mention suggestions is a UI bug fix, so those items need no new ADR.

## Steps

| Step | Status | Deliverable |
| --- | --- | --- |
| [00](00-design-and-adr-approval.md) | done | Approved mockups and accepted ADRs |
| [01](01-server-resolved-tasks.md) | done | Contract and server guard for resolved tasks |
| [02](02-web-resolved-tasks.md) | done | Resolved-task detail UI, kanban names, comments, reopen feed and pencil |
| [03](03-web-resolved-cards.md) | done | Remaining resolved card titles, parent picker and safe drag/drop |
| [04](04-server-create-labels.md) | done | Atomic `labelIds` in task creation |
| [05](05-web-create-labels.md) | done | Label picker in the creation form |
| [06](06-layout-input-logo-fixes.md) | done | Browser-local width preference, password suffix and collapsed service mark |
| [07](07-notifications-mentions.md) | next | Optimistic notification reading and no self suggestions |
| [08](08-semantic-color-preparation.md) | pending | Token-only colors with unchanged light rendering |
| [09](09-dark-theme.md) | pending | Complete browser-local dark theme |
| [10](10-server-board-sse-stream.md) | pending | Authenticated SSE endpoint, bounded hub and proof event |
| [11](11-server-board-sse-publication.md) | pending | Post-commit publication for every board-visible change |
| [12](12-web-board-sse.md) | pending | EventSource synchronization and session recovery |
| [13](13-board-sse-proxy-smoke.md) | pending | nginx, deployment docs and two-user smoke |
| [14](14-finish-stage.md) | pending | Final acceptance, roadmap update and plan deletion |

Do not start an implementation step before its contract/server dependency is merged. Steps 06–09 may be
reordered with steps 01–05, but step 03 requires step 02, step 09 requires step 08, and steps 10–13 stay
in order.

## Rules for every step

1. Read `AGENTS.md`, this file, the step file and every ADR it names. Start from the single open
   `origin/release/1.0.2` after `git fetch`; if origin has no release branch or several, ask the customer.
2. Keep the contract, server and regenerated web API types together. Never hand-edit
   `web/src/infrastructure/api/generated/`. Do not add a dependency: the current Go, React and browser
   APIs are sufficient.
3. Keep server and web implementation in separate PRs. One step updates its status in this table and the
   roadmap's current position. Update documentation and Russian UI texts with the code, not later.
4. Add tests beside the existing tests named in the step. Run `scripts/dev.sh check` before showing the
   result. For a server-only step also demonstrate the contract in Swagger at `/api/docs/`.
5. For a UI step run the local stack and `/skill:ui-check` in a fresh context. Use 393, 768 and 1200 px,
   plus 1280, 1440 and 1920 px where the shell or theme is affected. Exercise real mutations, not only
   rendering. Show the customer before opening a PR; the customer starts AI review and merges.
6. If a step outgrows one session, stop at a coherent working boundary and agree a new step with the
   customer. Do not hide a partial theme, a two-request label fallback or a reduced SSE access check.

## Design

Step 00 produces the linked [HTML canvas](../../mockups/stage-4.html) with artboards at 393, 768 and 1200+ px:

- active, resolved and archived task page/modal, including the pencil, disabled fields, available
  comments, struck card names with an unstruck open-task title, status change and the reopen history row;
- the create-task form with selected labels, its picker and the no-project state;
- expanded and collapsed drawer, centered wide shell and a four-column board with internal overflow;
- profile password fields and the appearance selector;
- representative auth, profile, board, task dialog, notification and empty states in light and dark,
  including status and all label colors, toasts, menus and native inputs.

Only existing components and tokens are used except the approved dark token values, icon-only service
mark and any explicitly approved dark illustration variants. The approved link and lasting rules move
to `docs/design-system.md` in the steps that implement them.

## Code map

| Area | Existing starting points |
| --- | --- |
| Task mutations | `server/internal/application/service/task/task.go` (`editor.edit`), `tasks.go`, `activity.go`, `attachment.go`, `subtasks.go` |
| Task contract | `api/openapi.yaml` (`CreateTaskRequest`, `TaskReadOnly`, `ErrorCode`, task paths) |
| Task detail | `web/src/presentation/features/tasks/components/TaskInfo/TaskInfo.tsx`, `TaskPage`, `TaskModal`, `TaskActivity` |
| Task creation | `CreateTaskForm`, `createTaskFormStore`, `SelectLabelsModal`, `LabelOptions`, `apiTaskRepository` |
| Board UI | `KanbanBoard`, `KanbanCard`, `useKanbanDragDrop`, `useBoards`, `BoardPage` |
| Shared shell | `DesktopTemplate`, `Drawer`, `InputFieldMobile`, `InputMobile`, `web/src/styles/` |
| Notifications | `NotificationsPage`, `useNotifications`, `apiNotificationRepository`, server notification services |
| Mentions | `CommentInput`, `useMentionSuggestions`, `shared/utils/mentions.ts` |
| Theme | `AppRootProviders`, `ProfilePage`, `web/index.html`, global/text tokens and shared assets |
| SSE server | board routes, `app.New`, `transaction.TxManager.DoWithTx`, task/board/project/label/user services |
| SSE client/proxy | `BoardPage`, board query keys and repositories, `web/docker/nginx.conf.template`, stand smoke scripts |

## Common mistakes

- Do not hard-code only the web `done` ID: use server `TaskStatus.IsResolved()` and web
  `TaskStatus.isResolved`. Do not block comments, downloads, archive, restore or delete with the resolved
  content guard, and do not create a migration or a `reopened` event.
- Do not merely hide resolved-task controls: direct API calls must receive `409 TASK_RESOLVED`.
- Do not create a task and assign labels in a second request. Clear label IDs when their project changes.
- Opening `/notifications` does not mark all rows read. Optimistic updates must roll back on failure, and
  «Прочитать все» depends on the total unread count, not just the newest 100 rows.
- Do not scale or clip the full wordmark in the collapsed drawer, stretch individual pages to different
  maxima or move board overflow to the document.
- Do not disable password managers to conceal the eye collision. Reproduce the native control first.
- Step 08 must preserve the light UI. Step 09 must not expose dark mode until bootstrap, tokens, assets,
  selector and tests are all present; the preference never goes into the account API.
- SSE publishes hints only after commit. Never publish task payloads, tokens in URLs, before transaction
  commit, or through an unbounded/blocking subscriber queue. Reconnect invalidates and refetches; there
  is no replay log, outbox, WebSocket or multi-instance transport in this stage.

## Finishing

Every step passes `scripts/dev.sh check`; UI steps pass their real-browser checks and server steps have
contract coverage. Step 13 adds the two-user SSE smoke through nginx. Step 14 runs the final acceptance,
moves no rules into the doomed plan, records stage 4 as done in `docs/roadmap.md` and deletes
`docs/plans/stage-4/` in the same PR under ADR-0041.
