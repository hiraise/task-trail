# 06 — Desktop width, password suffix and collapsed logo

## Read first

- [ADR-0008](../../adr/0008-web-architecture.md), [ADR-0025](../../adr/0025-design-system-in-repo.md),
  [ADR-0046](../../adr/0046-browser-color-theme.md), the approved wide-shell and password artboards and
  `docs/design-system.md`.
- `DesktopTemplate`, `Drawer`, `InputFieldMobile`, `InputMobile`, `ChangePasswordForm`, auth `AuthField`
  and admin `MailField`.

## Stack

React, TypeScript, CSS modules, existing SVG/icon registration, Vitest and the built-in browser/local
stack. No component pair split and no dependency.

## Centered shell

1. In `DesktopTemplate.module.css`, change `.container` to `width: 100%; max-width: 1280px;
   margin-inline: auto`, preserving its padding, gap and viewport height. In `.contentWrapper`, replace
   full-width sizing with `width: auto; flex: 1; min-width: 0`.
2. Add `flex-shrink: 0` to the drawer in `Drawer.module.css`. Use `var(--bg-secondary)` for the body
   backdrop in `web/src/styles/globals.css` so outer gutters match the application.
3. Leave kanban’s 220 px columns and internal `overflow: auto` unchanged. At 1200 px the board scrolls
   internally; at 1280 px and wider the expanded shell has room for all four columns. Do not touch the
   unused `TasksDesktopTemplate` or cap pages independently.

## Password visibility control

1. Reproduce the overlap in the affected browser on `/profile`, `/profile/change-password`, auth and the
   admin SMTP form. Record whether the second control is native/password-manager UI before adding any
   browser-specific suppression.
2. In `InputFieldMobile.tsx`, pass the `IconButton` directly as `suffixElement` and remove the nested
   absolute `.button`. Add `authTexts.showPassword`/`hidePassword` accessible labels, preserve
   `type="button"`, mouse-down focus behavior and `autoComplete` forwarding.
3. In `InputMobile.tsx`, add a `hasSuffix` input class *(new)* when a suffix exists. In its CSS module,
   set `padding-right: 44px` and make `.suffixWrapper` a centered 32×32 flex container. Remove the obsolete
   rule from `InputFieldMobile.module.css`.
4. Suppress only the confirmed native duplicate control (at least `::-ms-reveal`/`::-ms-clear` where
   relevant); do not disable password managers or indiscriminately hide autofill UI. Apply the same
   treatment to the separate auth password control only if reproduction shows the same defect.

## Real collapsed service mark

1. Add `web/src/assets/icons/LogoMark.svg` *(new)* from only the symbol group/clip of `LogoMedium.svg`,
   preserving its coordinates with `viewBox="0 4 24 24"` (or translating symbol and clip by `-4` on Y for
   a zero-origin viewBox); do not scale or clip the wordmark. Replace visible dark fills in
   `LogoMedium.svg` and the new mark with `currentColor`, retaining the accent rectangle. Register
   `ICONS.logoMark` *(new)* in `shared/config/icons.ts`.
2. In `Drawer.Logo`, render `ICONS.logoMedium` at explicit 210×32 when expanded and `ICONS.logoMark` at
   24×24 when collapsed. Remove the old animated logo-width/clipping constants and wrapper; keep drawer
   width animation unchanged. Set logo color through `var(--text-primary)` in preparation for step 08.
3. Replace obsolete logo CSS with explicit dimensions and add `data-testid="drawer-logo-full"` and
   `data-testid="drawer-logo-mark"` *(new test identifiers)* for the state test.

## Tests and docs

- Add `InputFieldMobile.test.tsx` *(new)*: one accessible toggle, password/text/password switching,
  changing label, no suffix when `showSuffixButton` is false and preserved `autoComplete`. Browser geometry
  remains a visual check, not a jsdom assertion.
- Add `Drawer.test.tsx` *(new)* for full logo → service mark → full logo and `aria-expanded` while toggling.
- Update `docs/design-system.md` with the 1280 px shell, board-internal overflow, suffix behavior and
  separate collapsed mark. Run `scripts/dev.sh check` and `/skill:ui-check` at 768, 1200, 1280, 1440 and
  1920 px plus the password forms at phone width.

## Done when

The protected shell is centered and capped, only the board scrolls when necessary, one correctly aligned
password toggle remains without disabling browser password features, collapsed navigation shows only the
service mark and all checks pass.

## Show the customer

A populated four-column board at all listed widths, expanded/collapsed drawer, and all three password
surfaces in the affected browser. Include automated checks and the visual-check result.
