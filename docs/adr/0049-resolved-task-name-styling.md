# ADR-0049: Resolved names are struck in cards, not in the open task

- **Status:** Accepted
- **Date:** 2026-12-10
- **Affects:** `TaskInfo` and `KanbanCard` in `web/src/presentation/features/`, other task card and row components, `docs/design-system.md`, `docs/mockups/stage-4.html`
- **Supersedes:** [ADR-0044](0044-resolved-task-read-only.md) — resolved-name styling only

## Context

ADR-0044 initially required a line through resolved names everywhere, including the open task. Customer
review clarified that the strike helps scan cards and rows, while the title of the open task must stay
unstruck.

## Decision

- Strike resolved task names on task cards and rows, including the kanban drag overlay. Do not strike
  notification captions.
- Keep the `TaskInfo` `<h2>` unstruck for a resolved task. Its status badge and read-only controls show
  the state instead.
- Leave every resolved-task content guard, allowed action and activity-feed rule of ADR-0044 unchanged.

## Verification

`TaskInfo.test.tsx` checks the unstruck detail title; `KanbanCard.test.tsx` checks active, resolved and
lifted card titles.
