# 0515c UI kit: unit dropdown

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0515b](../M05-shell/0515b-kit-select.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): Unit input, Control states and looks
- [ADR 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md): accepted; the task follows its unit dropdown table
- [Engineering §8 Data, identifiers, units and time](../../docs/guidelines/engineering/08-data-identifiers-units-and-time.md), 0503's `unit-input.js` and `slider.js`, and 0515b's `listbox.js`

## Goal

The unit input's dropdown, as [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md) has it. `kit/units.js` holds `DISPLAY_UNITS` per quantity (duration ms, s, min, h, d; size B, KB, MB, GB, TB; rate /s, /min, /h; bandwidth bps, kbps, Mbps, Gbps), checked against the facade's parser, and a `units` attribute overrides the list. With two or more units, the unit's text becomes a select-only combobox, the field's second tab stop, named "<label> unit", driving 0515b's listbox in the unit input's root. Choosing a unit re-expresses the stored value: it sets `unit` and fires `strata:unit-changed`, never `strata:value-changed`. Numbers keep at least three significant digits, stepping moves whole display units in canonical units, and the slider's field opts out with `units=""`. Split from 0515 by the human.

## Before it starts

- **The human accepted [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md)** on 2026-12-27, with its questions answered as recommended, and split 0515 into 0515a to 0515d.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.
- **0503's four `strata-unit-input` baselines change,** since Timeout and Payload gain dropdowns; the human re-approves them from candidates with the new ones.

## Tests to write first

Write these tests first, in `packages/ui/test/units.test.js` (Node) and `packages/ui/test/kit-select.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] Stepping a field shown in a coarser unit moves whole display units in canonical units: 2,000 ms shown in minutes, plus one, stores 62,000 (today it stores 61,999.9999998)
- [x] Every display unit parses through the facade's parser with a rising factor, and a `units` attribute overrides the list
- [x] Choosing another unit in a millisecond unit input's dropdown keeps the stored value in milliseconds: a 2,000 ms field set to s shows `2`, keeps `value` at 2000, sets `unit="s"`, and fires one `strata:unit-changed` and no value change; then typing `3` stores 3000
- [x] The unit dropdown is fully keyboard-operable, type-ahead included, and passes axe with no serious violations in the light, dark, contrast-light and contrast-dark themes: it is the second tab stop, named "Timeout unit"; type-ahead `m` cycles ms and min; one focus ring shows at a time; and a disabled field shows plain text
- [x] The unit dropdown matches its visual snapshots in light, dark and contrast themes: an open unit list, and 0503's four unit-input sheets with their dropdowns

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **What was built.**
  - **`kit/units.js`:** `DISPLAY_UNITS`, `unitFactor`, moved here from `unit-input.js`, which re-exports it, and `unitsFor`. A rate's units carry the field's noun; a `units` attribute replaces the list; the field's own unit, in its own spelling, is always offered.
  - **The unit dropdown, in `kit/unit-input.js`:** the unit's wrapper becomes a select-only combobox, the field's second tab stop, when other units exist. Choosing re-expresses the value, sets `unit` and fires `strata:unit-changed`, never a value change. Each unit's option shows the value in that unit.
  - **Numbers:** `NUMBER` keeps three significant digits. Stepping moves in canonical units, checked by `formatQuantity`, and keeps 15 significant digits.
  - **`kit/picker.js`:** the select-only combobox's keys, pointer, type-ahead and focus rules, moved from `select.js`, so `strata-select` and the unit share them.
  - **`slider.js`:** its exact field sets `units=""`.
- **Tests.**
  - `units.test.js`: 8 Node tests. One, "every display unit read by the facade", passed against the stub's empty table; the test before it pins that table.
  - `kit-select.spec.js`: 6 browser tests in "the unit dropdown" group, plus 4 visual tests.
  - Mutation checks reverted each behaviour, and its test failed (16 in all).
  - 0503's unit input tests in `kit-controls.spec.js` and `kit-behaviour.spec.js` pass unchanged.
- **Review.** An adversarial review confirmed 5 findings, two of them the same, and refuted 3. Each was reproduced by a failing test before its fix:
  - a step of 1/60 or 1/3600 in a rate was not exact;
  - a focused unit that stopped being a dropdown lost focus;
  - an alias such as sec was listed beside s;
  - a field with no unit left room for one.
- **Baselines.** Local renders before and after showed what ADR 0031 predicted. 0503's four unit-input sheets change, as Timeout and Payload gain a chevron; the disabled Latency field, which keeps plain text, is now a little narrower than the other two, since the gallery sizes each field to its content. Four sheets of an open unit list are new. Every other sheet, the slider's included, is unchanged.
- **Baselines approved.** CI's Chromium rendered the candidates through the Candidate baselines workflow, runs 52379306419 (kit-controls) and 52379293964 (kit-select). Every other sheet in both specs came back byte-identical. The human approved the 8, and they were committed unchanged, with checksums checked against the download. One run's artifact was on an eighth storage host, which the `planner` environment now allows.
- **Checks.** Locally:
  - format, lint, typecheck, the 819 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Sizes.** strata-ui is 201.0 KB of 400 KB: 4.6 KB for this task, inside ADR 0032's estimate.
