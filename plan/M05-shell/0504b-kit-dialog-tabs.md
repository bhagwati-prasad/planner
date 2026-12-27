# 0504b UI kit: dialog, tabs and count badge

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0504a](../M05-shell/0504a-kit-overlays.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-dialog`, `strata-tabs`, `strata-badge`)
- [Design system §4 Layout and app shell](../../docs/guidelines/design-system/04-layout-and-app-shell.md): the top bar and the dock
- [ADR 0030 A modal dialog on the overlay layer, underline tabs, and a neutral count badge](../../docs/adr/0030-dialog-tabs-and-count-badge.md): proposed; the human decides it before the task builds
- [ADR 0029 Overlays in the top layer](../../docs/adr/0029-overlays-in-the-top-layer.md), and 0504a's `kit/layer.js`
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

What 0505's app shell needs from the kit besides 0515. `strata-dialog` is 480, 640 or 800 px, with a title, a body and a right-aligned footer, its primary action rightmost; it is modal, traps focus and returns it, and Escape closes it unless there are unsaved changes. It is built on 0504a's layer. `strata-tabs` are underline tabs with a 2 px accent underline on the selected tab, one tab stop, and one panel at a time, or none for the top bar's mode tabs. `strata-badge` is a 16 px count pill. `kit/roving.js` is the roving tab stop, taken out of `strata-segmented` with 0503's tests unchanged. Split from 0504 by the human.

## Before it starts

- **[ADR 0030](../../docs/adr/0030-dialog-tabs-and-count-badge.md)**, which the human decides before the snapshots. It settles:
  - the dialog's padding, title type, scrolling body, maximum height, narrow viewports and motion;
  - its closing: the recommendation is no close button in R0, so the task needn't wait for 0515's icon button, with Escape and a footer Cancel;
  - what Escape does with unsaved changes;
  - its initial focus;
  - the tabs' height and padding in each place, their label looks, the divider, automatic or manual activation, and overflow;
  - the badge's fill, size, cap, a zero count, and how it is announced.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-dialog-tabs.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] A dialog opened from a button moves focus inside, where the ADR says; Tab and Shift+Tab cycle within it, through kit controls' shadow roots too; nothing behind it can be focused or clicked; and closing returns focus to its opener, inside a shadow root too
- [ ] Escape closes a dialog, but one with unsaved changes stays open and does what the ADR says, on a second Escape too (Chromium's close-watcher rule lets a repeated cancel through); each size is 480, 640 or 800 px, shrinks to fit a narrower viewport, and puts its primary action rightmost
- [ ] Tabs are one tab stop entered at the selected tab; Left and Right move and wrap, Home and End reach the ends, and the selection is reported as `strata:value-changed`; only the selected panel shows, with `aria-controls` and `aria-labelledby` resolving; a tab with a badge is named with its count (`Problems, 3`), and a badge over the cap shows `99+` with the full count in its name; `strata-segmented`'s 0503 tests pass unchanged on the shared roving helper
- [ ] Dialogs at each size, tabs at rest, hovered, focused and selected, and badges (1, 12, 99+) pass axe with no serious violations in the four themes
- [ ] They match their visual snapshots in the four themes (12 baselines)

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
