# 0515 UI kit: select, combobox, unit dropdown and icon button

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | split | [0503](../M05-shell/0503-kit-controls.md), [0504a](../M05-shell/0504a-kit-overlays.md), [0514](../M05-shell/0514-icons.md) |


> The human split this task into [0515a](0515a-kit-icon-button.md) (icon button), [0515b](0515b-kit-select.md) (listbox and select), [0515c](0515c-kit-unit-dropdown.md) (unit dropdown) and [0515d](0515d-kit-combobox.md) (combobox), after accepting [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md). Its four tests are shared out between them. This file is kept for the record.

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-icon-button`, `strata-select`, `strata-combobox`, `strata-tooltip`, `strata-popover`), Unit input
- [ADR 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md): accepted

## Goal

`strata-select` and `strata-combobox` (single, multiple and searchable, with keyboard type-ahead, options with an icon and secondary text where useful), in 0504a's popover; the unit dropdown of 0503's unit input, when alternatives exist (ms, s, min); and `strata-icon-button` (ghost or secondary, square, active toggles on accent-subtle), with 0514's icons and 0504a's tooltip. Split from 0503 by the human, because these need 0504's popover and tooltip and 0514's icons.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-select.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] Each control matches its visual snapshots in light, dark and contrast themes
- [ ] Each control is fully keyboard-operable, type-ahead included, and passes axe with no serious violations
- [ ] Choosing another unit in a millisecond unit input's dropdown keeps the stored value in milliseconds
- [ ] An icon button has an accessible name, and its tooltip shows its shortcut

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
