# ADR-0046: The color theme is a browser-local preference

- **Status:** Accepted
- **Date:** 2026-12-07
- **Affects:** `web/src/styles/`, application providers, profile appearance controls, shared components and assets, `docs/design-system.md`, the root `README.md`

## Context

The web has only a light palette, with some colors and SVG colors fixed outside design tokens. A dark
theme needs one preference model and semantic colors rather than per-screen overrides.

## Decision

- Offer `system`, `light` and `dark` in the profile, defaulting to `system`. Resolve `system` through
  `prefers-color-scheme` and follow operating-system changes while that mode is selected.
- Store the preference only in the browser under `tasktrail.theme`; do not add a user field, API
  request or account synchronization. An invalid or unavailable stored value falls back to `system`.
- Apply the resolved theme before the application paints through `data-theme` and `color-scheme` on
  the root element. Expose the preference and resolved theme through one application provider and
  pass the resolved theme to the toast renderer.
- Define light and dark values for semantic background, text, icon, border, shadow and state tokens
  in `web/src/styles/`. Components use tokens, not fixed colors or theme-specific component branches.
  Preserve readable contrast, including at least 5:1 for label text from ADR-0035.
- Make recolorable SVG assets use `currentColor`; use an explicit asset variant only where a picture
  cannot work in both themes. The collapsed drawer uses a separate icon-only service logo.
- Keep one adaptive component per screen under ADR-0008. Approve light and dark mockups of affected
  states before implementation under ADR-0048 and document token and preference rules in the design
  system and the user README.

## Verification

Provider tests cover initialization, persistence and operating-system changes; UI checks cover shared
surfaces and both themes at the standard widths. `scripts/rules.mjs` keeps fixed component colors at zero.
