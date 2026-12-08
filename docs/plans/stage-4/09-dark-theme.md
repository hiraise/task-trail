# 09 — Complete browser-local dark theme

## Read first

- [ADR-0025](../../adr/0025-design-system-in-repo.md), [ADR-0046](../../adr/0046-browser-color-theme.md),
  the approved light/dark artboards and `docs/design-system.md`.
- `web/index.html`, `AppRootProviders`, `ProfilePage`, `web/src/styles/globals.css`, `text.css`, shared
  assets and step 08’s token conversions.

## Stack

React context/provider, `matchMedia`, guarded `localStorage`, native root attributes, CSS custom
properties, Sonner and Vitest. Step 08 must be merged. Do not expose a partial theme or add an API field.

## Bootstrap and provider

1. Add a small plain, inline, non-module script in `<head>` of `web/index.html`, before the
   `/src/main.tsx` module entry. In `try/catch`, read `tasktrail.theme`, accept only `system`, `light` or
   `dark`, resolve system with `matchMedia("(prefers-color-scheme: dark)")`, and set
   `document.documentElement.dataset.theme` to resolved `light`/`dark` and
   `document.documentElement.style.colorScheme` to the same value. This prevents a light application flash.
2. Add `ThemeContext.ts` *(new)* under `presentation/app/components/`: `ThemePreference`,
   `ResolvedTheme`, `THEME_STORAGE_KEY`, `THEME_QUERY`, context and `useTheme()` returning
   `{ preference, resolvedTheme, setPreference }` *(all new)*.
3. Add `ThemeProvider.tsx` *(new)* with guarded storage read/write and a subscribed media query, using
   `useSyncExternalStore` or an equivalent existing-React pattern. Missing/invalid/throwing storage falls
   back to `system`; explicit modes ignore OS changes; system follows them. Apply subsequent root dataset
   and `color-scheme` changes in `useLayoutEffect` so no frame paints the previous theme, and clean up
   listeners on unmount. Keep `system` stored as `system`.
4. Export the provider/hook/types through the app component index. In `AppRootProviders`, wrap existing
   providers with `ThemeProvider` and render a `ThemedToaster` *(new internal component)* that passes
   `resolvedTheme` to the existing Sonner `Toaster`.

## Profile selector and texts

1. Add Russian `appearance`, `theme`, `themeSystem`, `themeLight`, `themeDark` keys *(new)* to
   `TEXTS.profile` in `web/src/shared/locales/texts.ts`: «Оформление», «Тема интерфейса», «Как в системе»,
   «Светлая», «Тёмная».
2. Add `user/components/ThemeSelector/` *(new)* with component, CSS module, index and test. Render the
   three options through existing `RadioButton`: container `role="radiogroup"` with
   `aria-label={TEXTS.profile.theme}`, inputs named `colorTheme` *(new form-field name)*. Call
   `setPreference` directly; there is no API mutation or loading state. Export it through user components.
3. Insert the appearance section in `ProfilePage` after personal/password forms and before notifications
   on phone and wide layouts. Reuse the notification section’s spacing/card patterns and add
   `.appearance`/`.appearanceBox` *(new)* only where shared selectors are insufficient.

## Dark tokens and assets

1. Add base `color-scheme: light` and one `:root[data-theme="dark"]` block in `globals.css` using the
   approved values. Override every used semantic token from global/text styles: surfaces, text, icons,
   borders, shadows, overlays, accents, priorities, eight label pairs and step 08’s six tokens. Keep component
   CSS free of fixed dark values and `[data-theme]` branches.
2. Do not retain pastel accent backgrounds with light primary text. Compute contrast for every label pair
   in both themes and preserve at least 5:1. Add `web/src/styles/labels.test.ts` *(new)* to parse both
   token blocks and encode that check for all eight pairs.
3. Apply step 00’s approved keep/variant list and exact artwork; do not make new design decisions in this
   PR. Token-recolor inline `DESIGN_ELEMENTS` React SVGs where possible. URL images cover
   `nothing-found.svg`, task/project/board/search empty states, `hero.png` and password recovery;
   `notifications-empty.svg` is a direct URL import, not an `ASSETS.images` entry.
4. Add `<name>-dark.svg`/`.png` only where approved. Add `ASSETS.images` keys *(new)* only for assets that
   already use that registry. For URL variants, add shared
   `presentation/shared/components/ThemeImage/ThemeImage.tsx` *(new)* and optional `darkSrc` *(new prop)*
   for `EmptyListState`; for the notification illustration, use a second direct URL import. If an inline
   illustration needs separate artwork, use an approved `ThemeIcon` *(new)* rather than misusing
   `ThemeImage`. Avatars and attachment content need no variants.

## Tests and docs

- Add `ThemeProvider.test.tsx` *(new)* with configurable `matchMedia` and listener tracking: storage
  fallback/errors, explicit overrides, both OS states, persistence/root attributes, OS changes only in
  system mode and cleanup. Add `ThemeSelector.test.tsx` for all labels, selection and setter calls.
- If `ThemeImage` is introduced, add `ThemeImage.test.tsx` *(new)* for ordinary fallback/dark selection.
  Update only consumers that actually render it: search/notifications need a provider or theme mock;
  `ProfileHero.test.tsx` must include it in its existing shared-module mock. The already mocked project
  empty state needs no wrapper, and any new `EmptyListState.test.tsx` is *(new)*. Verify hard reload with
  stored dark and OS dark has no light flash.
- Update `docs/design-system.md` with preference resolution, storage, root attributes, selector, token and
  asset rules. Update the Russian root `README.md`: theme choices live in the profile, default to system
  and are remembered only in that browser.
- Run `scripts/dev.sh check` and `/skill:ui-check` in both themes at 393, 768 and 1200 px plus wide
  desktop. Cover auth, profile, kanban, task dialogs, sheets, toasts, native date inputs/scrollbars, empty
  states and every status/label color.

## Done when

All three modes work without a flash or account API, OS changes apply only in system mode, the profile
selector and Sonner follow the theme, all shared surfaces/assets and contrast are verified, and checks pass.

## Show the customer

A side-by-side light/dark walkthrough of the approved artboards, system-mode switching, persistence after
reload and the contrast/check results. Do not open the PR until the customer accepts the complete theme.
