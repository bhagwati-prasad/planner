# 0504a UI kit: overlay layer, popover and tooltip

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0503](../M05-shell/0503-kit-controls.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-popover`, `strata-tooltip`)
- [Design system §3 Design tokens](../../docs/guidelines/design-system/03-design-tokens.md): elevation, radius and layers
- [ADR 0029 Overlays in the top layer](../../docs/adr/0029-overlays-in-the-top-layer.md): proposed; the human decides it before the task builds
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

The overlay machinery every later overlay uses, and its first two overlays. `kit/layer.js` keeps the stack of open overlays, in the layer the ADR picks: Escape and a pointer-down outside (found through `composedPath()`) dismiss only the topmost, and focus returns to its opener across shadow roots. `kit/place.js` places an overlay against its anchor (side, gap, flip, shift, clamp), with positions in the element's own stylesheet, never a style attribute. `strata-popover` is anchored and nestable, as 0513's kind select inside its popover needs. `strata-tooltip` uses inverted colours, 12 px text and a 280 px maximum, a 500 ms delay on hover and none on keyboard focus, and shows the shortcut. A disabled kit control's reason becomes its tooltip and accessible description instead of its title, as ADR 0028 planned. Split from 0504 by the human. 0515 and 0513 need only this task.

## Before it starts

- **[ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md)**, which the human decides before the snapshots. It sets one layering rule for every overlay, which also binds 0504b's dialog, 0504c's menus and toasts, 0515's listbox and 0513's popover: either the top layer (the `popover` attribute and `dialog.showModal()`), or one overlay host using design system §3's `--st-z-*` tokens. It also settles:
  - the popover's padding, sizes, gap, arrow, flip and shift, scrolling, initial focus, Tab out and default role;
  - the tooltip's inverted colours, which have no tokens yet, and its shortcut's look;
  - the tooltip's behaviour, including a hide delay, neighbouring anchors, touch, and how its description crosses shadow roots.
- **The human approves** rewriting two passing 0503 assertions that check a disabled reason as a title into tooltip-and-description checks: `kit-controls.spec.js`, on the disabled button, and `kit-behaviour.spec.js`, on the slider's exact field. The check that a control keeps a title the page gave it stays.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/place.test.js` (Node) and `packages/ui/test/kit-overlays.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] `place()` puts an overlay on its preferred side at the gap, flips when that side would leave the viewport, shifts along the edge to stay inside, and clamps with a maximum size when neither side fits
- [ ] A popover opens below its trigger and flips above it near the bottom of the viewport; a click inside keeps it open, a kit control's shadow root included; Escape or a pointer-down outside closes it and returns focus to its trigger; a nested popover closes alone on Escape; and a popover opened from a panel with `transform` and `overflow: hidden` is neither clipped nor painted under it
- [ ] With `page.clock`, a tooltip shows 500 ms after the pointer rests on its anchor (not at 499 ms) and at once on keyboard focus, stays while the pointer moves onto it, and hides on blur and on Escape without moving focus (WCAG 1.4.13); it is its anchor's accessible description, shortcut included; and a disabled button, and a disabled slider's exact field, give their reason that way, with no title
- [ ] An open popover (with fields, and nested) and a shown tooltip (plain, with a shortcut, and a disabled reason) pass axe with no serious violations in the light, dark, contrast-light and contrast-dark themes
- [ ] The open popover and the shown tooltip match their visual snapshots in the four themes (8 baselines), clipped to a page region holding the trigger and the overlay

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
