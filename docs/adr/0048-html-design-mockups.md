# ADR-0048: New screen mockups are standalone HTML canvases in the repository

- **Status:** Accepted
- **Date:** 2026-12-08
- **Affects:** `docs/design-system.md`, `docs/mockups/`, AGENTS.md "Where things are", `docs/roadmap.md`, `docs/plans/`, `.agents/skills/plan-stage/`
- **Supersedes:** [ADR-0025](0025-design-system-in-repo.md)

## Context

Claude Design canvas requires an external account and cannot show native browser controls reliably. A
reviewable mockup should be available offline, keep exact viewport widths and support real inputs,
scrolling, dialogs and both color themes without adding application dependencies.

## Decision

- Keep `docs/design-system.md` as the source of component and token usage rules.
- Draw every new screen or noticeable screen change as a standalone HTML canvas under
  `docs/mockups/`, with named artboards at 393, 768 and 1200 px and additional widths when the change
  needs them. Include empty, loading, error, modal and notification states when applicable.
- Reuse existing components, tokens and artwork in the mockup. Call out every proposed shared
  component, token or asset variant separately to the customer.
- Use native HTML controls for browser-dependent behavior. Keep the canvas self-contained, with no
  production dependency or application code; local relative assets are allowed.
- Get the customer's approval before implementation. Put the approved canvas link, artboard names and
  new design decisions into `docs/design-system.md` in the same change.
- Verify the canvas in the built-in browser, including its interactive controls and both themes when
  applicable.
- Do not extend Figma. Existing Figma screens and external canvases remain historical references.

## Consequences

Mockups are versioned with the code and work without a third-party session. They are edited as HTML
rather than through a visual editor; the browser is the acceptance renderer.

## Alternatives

- Claude Design canvas — requires an external account and does not provide real native controls.
- Figma — the existing plan limitations and the decision not to extend it remain.
