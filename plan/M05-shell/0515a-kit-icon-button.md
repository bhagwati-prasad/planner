# 0515a UI kit: icon button

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0503](../M05-shell/0503-kit-controls.md), [0504a](../M05-shell/0504a-kit-overlays.md), [0514](../M05-shell/0514-icons.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-icon-button`, `strata-button`, `strata-tooltip`), Control states and looks
- [ADR 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md): accepted; the task follows its `strata-icon-button` table
- [ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md) and its amendment, and 0503's `button.js`, 0504a's `tooltip.js` and 0514's `icon.js`

## Goal

`strata-icon-button`, as [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md) has it. It takes `icon` (a sprite name), a required `label`, which is its accessible name and its tooltip's text, a `shortcut`, `variant` ghost (the default), secondary or primary (for the run bar's Play), `size` sm, md or lg (24, 28 or 32 px squares with a 16 px icon), and `toggle`, `pressed`, `disabled` and `reason`. It extends `strata-button`, whose CSS `button.js` exports as `BUTTON_CSS`, and its `focusPart` is its inner button. It owns a `strata-tooltip` in its root, in a new `type="label"` mode that is `aria-hidden` and describes nothing; a hidden span its button names in `aria-describedby` holds the shortcut, or the reason and the shortcut when it is disabled. `KitControl` gains an `ownTooltip` hook, so `showDisabled()` routes the reason there. A toggle keeps `aria-pressed` and reports `strata:value-changed`; pressed shows accent-subtle, an accent icon and a 2 px accent mark. Split from 0515 by the human.

## Before it starts

- **The human accepted [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md)** on 2026-12-27, with its questions answered as recommended, and split 0515 into 0515a to 0515d.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-select.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] An icon button has an accessible name, and its tooltip shows its shortcut: the name is its label; its own tooltip shows the label and the shortcut and describes nothing; its description is the shortcut alone, or the reason and the shortcut when it is disabled; and a page tooltip given to it replaces its own
- [x] An icon button is fully keyboard-operable and passes axe with no serious violations in the light, dark, contrast-light and contrast-dark themes: Enter and Space activate it; a disabled one ignores them and gives its reason; a toggle flips `aria-pressed` and reports `strata:value-changed`; and changing its icon or label keeps focus
- [x] The icon button matches its visual snapshots in light, dark and contrast themes: its variants and sizes, pressed, disabled, pressed and disabled, and a shown tooltip

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **What was built.** `packages/ui/src/elements/kit/icon-button.js` is `<strata-icon-button>`, extending `strata-button` (`button.js` now exports `BUTTON_CSS`). It owns a `strata-tooltip` in its root in the new `type="label"` mode, and names its button by `label`. A hidden span holds its description: the shortcut, or the reason and the shortcut. `KitControl` gained an `ownTooltip` hook, so `showDisabled()` routes a reason into that tooltip, and no other control is affected.
- **The label mode** (`tooltip.js`) is hidden from assistive technology and describes nothing, unless it shows a disabled control's reason, which is always its description.
- **Clicks.** A press on the button's own tooltip, which can be hovered, goes no further than the control.
- **Looks.**
  - Ghost is the default, with secondary and primary variants, at 24, 28 or 32 px squares. The host is exactly the button's size.
  - Pressed shows accent-subtle, an accent icon and a 2 px accent mark, 4 px from the sides and 2 px above the outer edge in every theme. In the contrast themes a secondary button's 2 px border meets the mark.
  - In forced colours, pressed is Highlight with HighlightText, and disabled is GrayText.
- **Tests.** `kit-select.spec.js` has the task's three tests, plus four more for the review's findings: the tooltip press, label tooltips on disabled controls, sizes and the mark, the expanded ghost fill, and forced colours. The 4 visual tests share one sheet per theme. Mutation checks reverted each behaviour, and its test failed (19 in all).
- **Review.** An adversarial review confirmed 8 findings and refuted 1. Each was reproduced by a failing test before its fix:
  - a press on the own tooltip reached the page as a button click;
  - the forced-colours rules lost on specificity;
  - the mark was measured inside the border;
  - a small host was 24 x 26;
  - a disabled explicit-ghost button with an open popover showed a fill;
  - a label tooltip a page gave a disabled control hid its reason;
  - one assertion passed without its behaviour.
- **Corrected expectations in my own uncommitted tests.**
  - Playwright will not click an `aria-disabled` button without `force: true`.
  - A toggle's Space and Enter are clicks.
  - Chromium's emulated forced colours give HighlightText and Canvas the same value, so the test compares raw system colours.
- **Baselines.** CI's Chromium rendered the 4 visual baselines through the Candidate baselines workflow (run 52183298219): every look in each theme, with a shown tooltip. The human approved them, and they were committed unchanged, with checksums checked against the download.
- **Checks.** Locally:
  - format, lint, typecheck, the 802 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Sizes.** strata-ui is 178.6 KB of 220 KB. The icon button is about 3.9 KB minified, mostly CSS, which the minifier leaves as written.
