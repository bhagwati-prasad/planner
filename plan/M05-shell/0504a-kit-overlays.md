# 0504a UI kit: overlay layer, popover and tooltip

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0503](../M05-shell/0503-kit-controls.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-popover`, `strata-tooltip`)
- [Design system §3 Design tokens](../../docs/guidelines/design-system/03-design-tokens.md): elevation, radius and layers
- [ADR 0029 Overlays in the top layer](../../docs/adr/0029-overlays-in-the-top-layer.md): accepted; the task follows it
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

The overlay machinery every later overlay uses, and its first two overlays. `kit/layer.js` keeps the stack of open overlays, in the layer the ADR picks: Escape and a pointer-down outside (found through `composedPath()`) dismiss only the topmost, and focus returns to its opener across shadow roots. `kit/place.js` places an overlay against its anchor (side, gap, flip, shift, clamp), with positions in the element's own stylesheet, never a style attribute. `strata-popover` is anchored and nestable, as 0513's kind select inside its popover needs. `strata-tooltip` uses inverted colours, 12 px text and a 280 px maximum, a 500 ms delay on hover and none on keyboard focus, and shows the shortcut. A disabled kit control's reason becomes its tooltip and accessible description instead of its title, as ADR 0028 planned. Split from 0504 by the human. 0515 and 0513 need only this task.

## Before it starts

- **[ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md)**, which the human decides before the snapshots. It sets one layering rule for every overlay, which also binds 0504b's dialog, 0504c's menus and toasts, 0515's listbox and 0513's popover: either the top layer (the `popover` attribute and `dialog.showModal()`), or one overlay host using design system §3's `--st-z-*` tokens. It also settles:
  - the popover's padding, sizes, gap, arrow, flip and shift, scrolling, initial focus, Tab out and default role;
  - the tooltip's inverted colours, which have no tokens yet, and its shortcut's look;
  - the tooltip's behaviour, including a hide delay, neighbouring anchors, touch, and how its description crosses shadow roots.
- **The human approved** (2026-12-26) rewriting two passing 0503 assertions that check a disabled reason as a title into tooltip-and-description checks: `kit-controls.spec.js`, on the disabled button, and `kit-behaviour.spec.js`, on the slider's exact field. The check that a control keeps a title the page gave it stays.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/place.test.js` (Node) and `packages/ui/test/kit-overlays.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] `place()` puts an overlay on its preferred side at the gap, flips when that side would leave the viewport, shifts along the edge to stay inside, and clamps with a maximum size when neither side fits
- [x] A popover opens below its trigger and flips above it near the bottom of the viewport; a click inside keeps it open, a kit control's shadow root included; Escape or a pointer-down outside closes it and returns focus to its trigger; a nested popover closes alone on Escape; and a popover opened from a panel with `transform` and `overflow: hidden` is neither clipped nor painted under it
- [x] With `page.clock`, a tooltip shows 500 ms after the pointer rests on its anchor (not at 499 ms) and at once on keyboard focus, stays while the pointer moves onto it, and hides on blur and on Escape without moving focus (WCAG 1.4.13); it is its anchor's accessible description, shortcut included; and a disabled button, and a disabled slider's exact field, give their reason that way, with no title
- [x] An open popover (with fields, and nested) and a shown tooltip (plain, with a shortcut, and a disabled reason) pass axe with no serious violations in the light, dark, contrast-light and contrast-dark themes
- [x] The open popover and the shown tooltip match their visual snapshots in the four themes (8 baselines), clipped to a page region holding the trigger and the overlay

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **Decisions.** The human accepted [ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md), with four new tokens (`--st-color-border-raised` and the three inverse colours, in design system §3 with their contrast), and approved rewriting the two 0503 assertions that checked a disabled reason as a title. Design system §3, §7 and §10 give the rules.
- **The overlays.** They live in `packages/ui/src/elements/kit/`.
  - `place.js` is pure and tested in Node.
  - `layer.js` keeps each document's stack of open overlays. Escape closes the topmost, and a press closes the overlays it is outside of, judged by nesting rather than stack order. It also holds `follow()`, which keeps an overlay placed and writes `--st-overlay-*` properties to the overlay's own stylesheet.
  - `overlay.js` (`KitOverlay`) is the base: a `popover="manual"` surface whose `for` stays live, through one MutationObserver per tree.
  - `popover.js` and `tooltip.js` build on it.
  - A kit control exposes `focusPart`, where a popover puts `aria-expanded` and a tooltip its description. Its disabled reason is a tooltip of its own, or the page's tooltip for it, whose shortcut stays.
- **Tests.** `place.test.js` has 10 tests; `kit-overlays.spec.js` has 36, plus axe in four themes and 8 visual tests.
  - Tooltip timing runs on Playwright's clock, paused once the page is open. After `install()` the fake clock flows with real time, so a slow run passed the delays until it was paused. The axe test leaves it flowing, since axe runs on timers.
- **Tests I corrected before green.**
  - The tooltip scene sat at the viewport's top-left corner, so the tooltip rightly went below and shifted right. The scene now has room above and to the left.
  - The test of a tooltip moved to another anchor found it by its old `for`, so it passed against the bug; it now finds it by its text.
- **Review.** An independent review with adversarial verification confirmed 22 findings and refuted 2. Each was reproduced by a failing test before its fix:
  - a click on a disabled button's reason tooltip reached the page;
  - a clamped popover could not scroll;
  - a shown tooltip kept an open popover from closing on an outside press;
  - a disabled segmented control's reason, and a page's tooltip on a kit control, never showed on keyboard focus, and the latter described the host rather than the button;
  - a press-end listener was left behind, and the press flag stuck after a pan;
  - a ResizeObserver loop error;
  - no focus ring on a popover that focuses itself;
  - a pressed field kept its tooltip;
  - a tooltip moved to another anchor stayed shown;
  - a replaced anchor lost its tooltip;
  - a later `title` was ignored.

  A second review of those fixes confirmed 10 more, again each shown by a failing test first:
  - a tooltip moved off a disabled control kept showing its reason;
  - a tooltip leaving could clear another's description;
  - a later `title` re-rendered the unit input and slider, losing typed text;
  - overlays written before their kit controls never re-wired to the controls' buttons;
  - one re-entrant path left a disabled control with no reason.

  It also found four of the first round's fixes untested. A test now covers each, and each test failed when its fix was reverted.

  The first review also caught the rule breaches: the warm-window timer now compares times instead of outliving its element, the custom properties follow eng §5, and the layer has JSDoc examples and a README section.
- **Baselines.** CI's Chromium rendered the 8 visual baselines, a popover and a tooltip in four themes, through the Candidate baselines workflow. The human approved them, and they were committed unchanged, with checksums checked against the download. Later fixes changed no styles. On the pull request, CI's WebKit then failed contrast on the test page's plain buttons in the dark themes, which took WebKit's own colours. They now take the theme's tokens, and the human approved the four re-rendered tooltip baselines (run 52076622063); the popover ones came out byte-identical. Downloading them needed GitHub's artifact storage hosts in the `planner` environment; the host changes from run to run.
- **Checks.** Locally:
  - format, lint, typecheck, the 796 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Left for later.** 0504b's dialog uses `showModal()` on the layer and closes transient overlays outside it; 0504c settles how toasts reach a modal dialog; 0515's icon button owns its tooltip. Firefox and WebKit are checked first by CI.
- **Sizes.** strata-ui is 152.7 KB of 220 KB.
