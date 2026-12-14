# Roadmap

For agents: where the project is and where it goes, in brief. Decisions live in ADRs, working rules —
in [AGENTS.md](../AGENTS.md), step-by-step plans — in `docs/plans/`
([ADR-0031](adr/0031-english-agent-docs-and-stage-plans.md)). The PR that finishes a step updates
"Where we are".

## Where we are

- **Now:** stage 4 is done (2026-12-14): resolved-task locking, reopen history and card naming
  ([ADR-0044](adr/0044-resolved-task-read-only.md), [ADR-0049](adr/0049-resolved-task-name-styling.md)),
  labels at task creation ([ADR-0045](adr/0045-task-creation-labels.md)), configurable desktop width,
  notification and mention fixes, browser-local light/dark themes ([ADR-0046](adr/0046-browser-color-theme.md))
  and live open-board updates ([ADR-0047](adr/0047-board-sse.md)). Plans of finished stages are deleted
  ([ADR-0041](adr/0041-delete-finished-stage-plans.md)). Next — ask the customer which item below to take.
- **Server** (`server/`) implements the whole API contract `api/openapi.yaml` (conventions —
  [ADR-0018](adr/0018-api-conventions.md)): sign-in, the first account and invitations, password
  reset; users and files; projects with keys and members; fixed statuses and tasks with keys;
  the archive of tasks and projects; task comments and history; project labels; subtasks; attachments;
  notifications and mentions; boards with live event streams; search; service administration.
  Tests check responses against the contract ([ADR-0019](adr/0019-server-contract-tests.md)).
- **Web** (`web/`) works on the contract (types — [ADR-0020](adr/0020-web-api-types.md), mapping
  and errors — [ADR-0024](adr/0024-web-api-mapping-and-errors.md)): sign-in and profile, projects and
  members, tasks, the archive and list sorting, the task feed, boards with the kanban and live updates,
  the admin section, search, notifications and mentions, browser-local appearance settings.
- **Local stack** — `scripts/dev.sh up` (README, «Локальный стенд»): the server, the web, PostgreSQL
  and Mailpit; the first `up` creates an administrator and connects mail.
- **Design** of new screens — `docs/design-system.md` and a mockup approved by the customer
  ([ADR-0048](adr/0048-html-design-mockups.md)); screens drawn earlier — Figma (file key in AGENTS.md).

## Stages

1. **Stage 0 — done (2026-10-21).** One repository (the history of `hiraise/tt-backend` and
   `hiraise/tt-frontend` moved into `server/` and `web/`, the old repositories archived), rules and
   ADRs, `scripts/dev.sh check` and CI, the local stack.
2. **Stage 1 — done (2026-10-22).** The API contract and a server that implements it; the web moved
   onto it; the old API reference removed. Details — ADRs 0011–0025 and git history.
3. **Stage 2 — done (2026-10-23).** The core of [ADR-0004](adr/0004-lightweight-tracker-scope.md): task
   keys, archive, comments with history, boards, search.
4. **Stage 3 — done (2026-10-24).** The "after the core" items of ADR-0004, each with its own ADR
   (0033–0039): priority, due date, labels, subtasks, attachments, notifications with emails and reminders, mentions. Mockups
   of all screens first (step 0, ADR-0025).
5. **Stage 4 — done (2026-12-14).** Resolved-task workflow and naming, UI and notification fixes,
   labels at creation, browser-local themes and live open-board SSE (ADR-0044…0049).

There is no mobile app; the web client is adaptive. Also planned:

- **Release** for self-hosting — images by a version tag and `deploy/compose.yaml`
  ([ADR-0042](adr/0042-release-images-and-compose.md)); the first version — `v1.0.0`.
- **The service administrator's power over projects** — after the plan above, with the customer's
  consent: a new ADR supersedes the bullet "gives no access to other people's projects" of
  [ADR-0014](adr/0014-service-administrator.md). Through the admin section: all projects of the
  instance, adding oneself or anyone with any role, transferring ownership, deleting a project. In the
  regular UI the administrator is a member of their own projects; access checks stay by role
  (ADR-0003). Everyone can still create projects; an "admins only" switch — when needed.

## Deferred

- A list of pending invitations («Приглашённые пользователи» in Figma) — not in the contract;
  [ADR-0016](adr/0016-invite-only-signup-first-admin.md) defers it.
- The home page «Недавно просмотренные» (a Figma draft) — left out of stage 2 by the customer.

## Keep in mind

- One local stack per machine. Check it in Chrome or Firefox: Safari rejects Secure cookies over http.
- The web has 4 old ESLint warnings — fix them when you touch those files.
