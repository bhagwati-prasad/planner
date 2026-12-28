# 0515c UI kit: unit dropdown

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0515b](../M05-shell/0515b-kit-select.md) |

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

- [ ] Stepping a field shown in a coarser unit moves whole display units in canonical units: 2,000 ms shown in minutes, plus one, stores 62,000 (today it stores 61,999.9999998)
- [ ] Every display unit parses through the facade's parser with a rising factor, and a `units` attribute overrides the list
- [ ] Choosing another unit in a millisecond unit input's dropdown keeps the stored value in milliseconds: a 2,000 ms field set to s shows `2`, keeps `value` at 2000, sets `unit="s"`, and fires one `strata:unit-changed` and no value change; then typing `3` stores 3000
- [ ] The unit dropdown is fully keyboard-operable, type-ahead included, and passes axe with no serious violations in the light, dark, contrast-light and contrast-dark themes: it is the second tab stop, named "Timeout unit"; type-ahead `m` cycles ms and min; one focus ring shows at a time; and a disabled field shows plain text
- [ ] The unit dropdown matches its visual snapshots in light, dark and contrast themes: an open unit list, and 0503's four unit-input sheets with their dropdowns

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
