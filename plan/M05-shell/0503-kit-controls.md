# 0503 UI kit: controls

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0502](../M05-shell/0502-strata-element.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components, Unit input
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md): accepted; the controls follow it

## Goal

Button, input, unit input (its unit typed, such as `2s`), checkbox, switch, segmented control and slider. The human split the rest out: the select, the combobox, the unit input's dropdown and the icon button are [0515](../M05-shell/0515-kit-select.md), after 0504's popover and tooltip and [0514](../M05-shell/0514-icons.md)'s icons, and the distribution input is [0513](../M05-shell/0513-distribution-input.md).

## Tests to write first

Write these tests first, in `packages/ui/test/kit-controls.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] Each control matches its visual snapshots in light, dark and contrast themes
- [x] Each control is fully keyboard-operable and passes axe with no serious violations
- [x] Typing `2s` into a millisecond unit input stores 2,000

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **Scope.** The human split 0503 twice: the distribution input is 0513, after 0504's popover; the icons are 0514; and the select, combobox, unit dropdown and icon button are 0515, after 0504 and 0514. 0503 has the button, input, unit input, checkbox, switch, segmented control and slider.
- **Decisions.** The human chose to add axe-core, with the licence gate allowing MPL-2.0 for development dependencies only ([ADR 0027](../../docs/adr/0027-mpl-licence-for-development-dependencies.md)). The human also accepted [ADR 0028](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), which settles the controls' looks and keys and adds three tokens: `--st-control-large`, `--st-color-danger-hover` and `--st-stroke-control`. Design system §3, §7 and §10 give its rules, with what it left open: disabled controls' state fills, held keys, IME and forced colours.
- **The controls.** They live in `packages/ui/src/elements/kit/`, where eng §6 keeps strata-ui's DOM code; the boundary check refused `src/kit/`. Each extends `KitControl`, a standalone `StrataElement` (new: `static standalone` and `static delegatesFocus`). Each:
  - reports a commit as `strata:value-changed`;
  - stays focusable when disabled, with its `reason` as its title;
  - keeps the keys it handles from the app's shortcuts.

  The checkbox and switch carry their role and state on the element itself, so their own text names them for Playwright and axe. The unit input reads typed numbers through the facade's `parseQuantity`, which now re-exports core's, so `57` in a percent field is exactly 0.57. The app's shell adopts the kit in 0505.
- **Baselines.** CI's Chromium rendered the 28 visual baselines, seven controls in four themes, through the Candidate baselines workflow. The human approved them, and they were committed unchanged. Downloading them needed a personal `planner` environment allowing GitHub's artifact storage host. This container's Chromium differs from CI's, so the visual tests only pass in CI.
- **Tests.** `kit-controls.spec.js` has the task's three tests, plus a check that axe finds a field nothing names, so a browser where axe found nothing would fail. `kit-behaviour.spec.js` reproduces each of the 29 problems a review of the kit confirmed, with a failing test before each fix.
- **Tests I corrected before green.**
  - The gallery's unit input first held 2000, so typing `2s` changed nothing and the test passed for no reason; it now starts at 500.
  - A review found that the unit test could not tell the field's unit from the canonical one; it now adds a kilobyte field.
  - The same review found that disabled controls were only focused programmatically; they are now reached with Tab.
  - In Firefox, Tab from the page's last field blurs nothing, so the blur test now Tabs to a button after the fields.
- **The human's review.** In the contrast themes, disabled controls sit close to enabled ones, because ADR 0028's disabled tokens are high-contrast there. The human approved the screenshots showing this.
- **Left for later.**
  - Messages and number formats are English until eng §22's `ui/format.js` and `i18n/en.json` exist.
  - Density switching (compact, touch) is the app shell's (0505).
  - The invalid state gains the danger icon with 0514.
- **Sizes.** strata-ui is 134.4 KB of 220 KB.
