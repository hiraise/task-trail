# 08 — Semantic color preparation without visual changes

## Read first

- [ADR-0008](../../adr/0008-web-architecture.md), [ADR-0046](../../adr/0046-browser-color-theme.md),
  `docs/design-system.md` tokens/icons and `scripts/rules.mjs` style-literal rule.
- `web/src/styles/globals.css`, `text.css` and every file listed below.

## Stack

CSS custom properties, SVG `currentColor`, React props and the existing project-rule checker. This PR has
no theme selector, dark token block, root bootstrap or OS-driven behavior; light rendering must stay the
same. Step 06 must be merged.

## Replace component literals

1. Add `--overlay-bg-sheet`, `--overlay-bg-dialog`, `--shade-03`, `--icon-critical-hover`,
   `--avatar-placeholder-bg` and `--bg-transparent` *(new tokens)* to `globals.css` with the exact current
   light values: `rgba(0, 0, 0, 1)`, `rgba(0, 0, 0, 0.32)`, `0 0 8px 0 rgba(0, 0, 0, 0.08)`,
   `rgba(232, 24, 24, 1)`, `rgba(240, 240, 240, 1)` and `rgba(255, 255, 255, 0)` respectively.
2. Replace the nine currently counted declarations:
   - `IconButton.module.css` critical hover → `--icon-critical-hover`;
   - `BottomSheet/DraggableContent.module.css` handle → existing `--handle-grey`;
   - `BottomSheet.module.css` overlay → `--overlay-bg-sheet` (Framer retains its opacity animation);
   - `Dialog.module.css` overlay → `--overlay-bg-dialog`, shadow → existing `--shade-01`;
   - `Drawer.module.css` and `ProfilePage.module.css` shadows → existing `--shade-01`;
   - `KanbanHeader.module.css` and `KanbanBoard.module.css` small shadows → `--shade-03`.
3. In `Icon.module.css`, use `var(--icon-grey)` without the `#888` fallback. In `BottomNavBar.tsx`, replace
   the transparent-white RGBA literal with `var(--bg-transparent)`, preserving Framer’s RGB interpolation;
   the `transparent` keyword would be transparent black. Leave developer-console colors in
   `clientLogger.ts` alone. Set `STYLE_LITERAL_LIMIT = 0` in `scripts/rules.mjs`; do not weaken the rule.

## Make interface SVGs token-driven

1. Convert fixed icon colors to `currentColor` in `ShowIcon.svg`, `HideIcon.svg`,
   `ArrowLeftWithPadding.svg` and `ArrowRightWithPadding.svg`. Preserve the old fixed color and hover
   behavior: `InputFieldMobile`, auth `AuthField` and `TobBarBackMobile` set
   `style={{ color: "var(--icon-secondary)" }}` on `IconButton`; direct `Icon` consumers such as the drawer
   collapse arrow use `color="var(--icon-secondary)"`. Existing right-arrow consumers already pass it.
2. In `profile-large.svg`, replace the fixed fill with `var(--avatar-placeholder-bg)` and stroke with
   `currentColor`; pass `color="var(--icon-grey)"` from the exact renderer
   `web/src/presentation/features/user/components/UserAvatar/UserAvatar.tsx`, not the shared avatar with
   the same component name.
3. In `LogoDesktop.svg`, change visible `#202020` paths to `currentColor`; step 06 already changed
   `LogoMedium.svg` and `LogoMark.svg`. In all three, change the service-mark `#B5CFF8` rectangle to
   `var(--border-accent)`. `AuthLayout` passes `var(--text-primary)` through its direct `Icon`; drawer logos
   already receive it. Clipping-geometry white is non-rendering and may remain.
4. Do not recolor illustration/PNG empty states in this step; their dark work belongs to step 09.

## Tests and docs

- Update `docs/design-system.md` with the six tokens and the `currentColor`/explicit-consumer-color rule.
- Capture before/after light screenshots of auth, profile/avatar, drawer, bottom navigation, bottom sheet,
  dialog and kanban; investigate any visual difference rather than accepting it as theme preparation.
- Run `scripts/dev.sh rules`, confirm zero fixed component declarations and no “lower the limit” hint,
  then run full `scripts/dev.sh check` and `/skill:ui-check`.

## Done when

The style-literal budget is zero, all named interface SVGs inherit semantic colors, no dark behavior or
selector is exposed, the light UI is visually unchanged and the complete check suite passes.

## Show the customer

Before/after light screenshots and `scripts/dev.sh rules`/`check` output. Explicitly confirm that this is
a no-visual-change refactor and that dark mode is not yet available.
