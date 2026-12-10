# 14 — Final acceptance and stage cleanup

## Read first

- [ADR-0041](../../adr/0041-delete-finished-stage-plans.md), every stage 4 ADR,
  `docs/design-system.md`, `docs/roadmap.md`, the root `README.md` and `server/README.md`/`web/README.md`.
- The stage step table and all eleven original acceptance scenarios.

## Stack

Documentation, the complete local stack, existing smoke/check scripts and fresh-context UI review. No new
application behavior belongs to this step.

## Work

1. Confirm every preceding step is merged into `release/1.0.2` and marked done. Audit that all approved
   ADR rules and design decisions live in their ADRs or `docs/design-system.md`, not only in this plan.
2. Run the final acceptance on a clean local stack:
   - complete and reopen a task, verify all resolved guards, comments/downloads/lifecycle actions, struck
     card names, the unstruck open-task title, pencil and reopen actor/time;
   - create labeled tasks from project and board, including project switching and a new label;
   - check centered wide layouts, password visibility controls and collapsed service mark;
   - read one/all notifications with immediate badges and verify no self-mention suggestion;
   - switch system/light/dark, reload and inspect the approved representative screens at standard widths;
   - collaborate in two browsers through SSE, including reconnect, member removal and deletion.
3. Run `scripts/dev.sh check`, `scripts/dev.sh up`, `scripts/dev.sh smoke` and `/skill:ui-check`. Resolve
   only stage 4 regressions; record unrelated pre-existing issues separately instead of expanding scope.
4. Update `docs/roadmap.md`: stage 4 is done in one to three lines without a plan link, and “Where we are”
   names the released capabilities. Ensure user-visible behavior and SSE proxy configuration are already
   documented in the Russian root README and developer docs.
5. Delete the entire `docs/plans/stage-4/` directory, including this file, in this final PR under ADR-0041.
   Do not leave links to it outside git history. Run `scripts/dev.sh rules` and full `check` after deletion.

## Done when

All eleven customer scenarios pass on the deliverable, checks and smoke are green, durable design/ADR and
user/developer documentation is complete, the roadmap marks stage 4 done, the stage plan directory is gone
and the customer accepts the final PR.

## Show the customer

The final end-to-end walkthrough, screenshots of both themes and wide/collapsed layouts, two-user SSE
result, final check/smoke output and the diff showing roadmap update plus plan deletion.
