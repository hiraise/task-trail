# 00 — Design and ADR approval

## Read first

- `docs/design-system.md`, especially “New screen”, layout, task cards, labels and notifications.
- [ADR-0048](../../adr/0048-html-design-mockups.md).
- [ADR-0044](../../adr/0044-resolved-task-read-only.md), [ADR-0045](../../adr/0045-task-creation-labels.md),
  [ADR-0046](../../adr/0046-browser-color-theme.md) and [ADR-0047](../../adr/0047-board-sse.md).
- The design artboard list in the stage `README.md`.

## Stack

A standalone HTML canvas for mockups; Markdown for ADRs and the design system. No application code or dependency.

## Work

1. Review the four ADRs against the approved scope. In particular, keep resolved-task comments and
   lifecycle actions available, reuse `status_changed`, make creation labels atomic, store the theme only
   in the browser and limit SSE to one open board on one server instance.
2. Draw the states listed in the stage README at 393, 768 and 1200+ px. Add 1440 and 1920 px artboards
   for the centered shell. Show both light and dark variants of the representative screens.
3. Specify the dark semantic tokens, all eight label color pairs and status/accent contrast. Show native
   inputs, scrollbars, dialogs, sheets and toasts, not only static cards. Reuse existing components; call
   out the icon-only `LogoMark.svg` *(new)* and any dark illustration variant *(new)* separately.
4. Show the active/resolved/archived task on a phone and in the board modal. Include the pencil beside
   the title, the remaining menu, enabled comments and downloads, disabled content fields and a
   `done → open` history row with actor and time.
5. Show the creation label row with chips or the approved compact selected-value representation, the
   full-screen phone picker and «Сначала выберите проект, затем выберите метки».
6. After the customer says yes, change ADR-0044…0047 to `Accepted` in their files and `docs/adr/README.md`.
   Add the approved canvas link and its artboard names to `docs/design-system.md`; do not duplicate the
   mockups in the stage plan. Mark this step done and advance the roadmap.
7. Run `scripts/dev.sh check` for the documentation changes.

## Done when

- The customer has approved the four ADR texts and every artboard, including dark contrast and wide-shell
  behavior. Their statuses are `Accepted` consistently in the files and index.
- The design system links the approved canvas and names any new token/component/asset decision.
- No application code has changed, checks pass and the customer has approved the documentation PR.

## Show the customer

The complete canvas, the four short ADR summaries and the exact list of any newly introduced design
 tokens or illustration variants. Ask for approval before opening the PR.
