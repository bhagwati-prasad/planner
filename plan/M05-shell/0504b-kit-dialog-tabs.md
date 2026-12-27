# 0504b UI kit: dialog, tabs and count badge

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0504a](../M05-shell/0504a-kit-overlays.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-dialog`, `strata-tabs`, `strata-badge`)
- [Design system §4 Layout and app shell](../../docs/guidelines/design-system/04-layout-and-app-shell.md): the top bar and the dock
- [ADR 0030 A modal dialog on the overlay layer, underline tabs, and a neutral count badge](../../docs/adr/0030-dialog-tabs-and-count-badge.md): accepted; the task follows it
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

- [x] A dialog opened from a button moves focus inside, where the ADR says; Tab and Shift+Tab cycle within it, through kit controls' shadow roots too; nothing behind it can be focused or clicked; and closing returns focus to its opener, inside a shadow root too
- [x] Escape closes a dialog, but one with unsaved changes stays open and does what the ADR says, on a second Escape too (Chromium's close-watcher rule lets a repeated cancel through); each size is 480, 640 or 800 px, shrinks to fit a narrower viewport, and puts its primary action rightmost
- [x] Tabs are one tab stop entered at the selected tab; Left and Right move and wrap, Home and End reach the ends, and the selection is reported as `strata:value-changed`; only the selected panel shows, with `aria-controls` and `aria-labelledby` resolving; a tab with a badge is named with its count (`Problems, 3`), and a badge over the cap shows `99+` with the full count in its name; `strata-segmented`'s 0503 tests pass unchanged on the shared roving helper
- [x] Dialogs at each size, tabs at rest, hovered, focused and selected, and badges (1, 12, 99+) pass axe with no serious violations in the four themes
- [x] They match their visual snapshots in the four themes (12 baselines)

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **Decisions.** The human accepted [ADR 0030](../../docs/adr/0030-dialog-tabs-and-count-badge.md). Design system §3, §4, §7 and §10 give its rules, and spec §10 now places the mode tabs in the top bar, as §4 did.
- **What was built** (`packages/ui/src/elements/kit/`):
  - `roving.js`: the roving tab stop, taken out of `strata-segmented` with 0503's tests unchanged; `rovingIndex()` is tested in Node.
  - `focus.js`: the tabbable walk through shadow roots, slots and `display: contents`.
  - `layer.js` gains a modal path: `Overlay.modal`, `showModal()`, the `'modal'` dismissal of overlays outside the modal, and presses that never close a modal or anything beneath it.
  - `dialog.js`, `tabs.js` with `tab.js`, and `badge.js`.
- **Tests.** `kit-dialog-tabs.spec.js` has 31 tests, plus axe in four themes and 12 visual tests.
  - The unsaved-changes test presses Escape three times: a dialog that only prevents `cancel` closes on the third in Chromium.
  - Mutation checks reverted each behaviour, and its test failed.
- **Tests I corrected before green.**
  - A panel with nothing to focus takes a stop, as the pattern ADR 0030 cites recommends, so Tab from a tab reaches its panel before the next button.
  - The unit input is a textbox, not a spinbutton.
  - Slotted content is not inside the shadow `<dialog>` in the DOM, so it is found from the page.
  - Three tests passed without exercising their fix: the layer's modal dismissal (popovers close on losing focus anyway), the Escape guard (focus started outside the overlay) and the tabs' `delegatesFocus` (a text-only panel took focus itself). Each now isolates its case.
  - Two test lines fell into the ASI trap, a JSDoc cast at the start of a line; a scan now finds no joined casts in the repository.
- **Review.** An adversarial review confirmed 30 findings and refuted 6; each was reproduced by a failing test before its fix. The blocking ones:
  - a press in a dialog over another closed the one beneath, unsaved work included;
  - fields in a `display: contents` wrapper were lost from the Tab wrap;
  - `close()` then `show()` in one task left the dialog closed;
  - the shell's base styles made the dialog title tracked capitals;
  - tabs inherited `delegatesFocus`, so a press on panel text focused the first tab.

  `strata-tab` moved to its own file, and the strip's fade uses a token rather than a hex colour. A scroller inside a dialog needs `tabindex="0"`, which axe already asks for; this is documented rather than coded, since engines differ on whether a scroller without one is a stop.
- **Baselines.** CI's Chromium rendered the 12 visual baselines, the dialog, tabs and count badges in four themes, through the Candidate baselines workflow (run 52126397296). The human approved them, and they were committed unchanged, with checksums checked against the download. GitHub stores each run's artifact on a different host, so the `planner` environment gained a fifth.
- **Checks.** Locally:
  - format, lint, typecheck, the 802 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests;
  - the dialog and overlay specs, three times over at 8 workers.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Left for later.** The dialog sends no close event; owners clear `unsaved` when they open it, and 0505 may want an event. 0504c adds the tabs' "More" menu and toasts over a dialog. 0505 or 0512 decides how count changes are announced. Firefox and WebKit are checked first by CI.
- **Sizes.** strata-ui is 171.2 KB of 220 KB.
