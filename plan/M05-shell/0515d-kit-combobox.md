# 0515d UI kit: combobox

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0515b](../M05-shell/0515b-kit-select.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-select`, `strata-combobox`), Control states and looks
- [ADR 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md): accepted; the task follows its `strata-combobox` table
- 0515b's `match.js`, `listbox.js` and `select.js`

## Goal

`strata-combobox`, as [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md) has it: the APG editable combobox with list autocomplete and automatic selection, single, whose value is one of its options, in 0503's field. It filters by a folded substring of the label, with label-prefix matches first within groups, draws the matched characters in a semibold `<mark>`, shows at most 50 matches with "Showing 50 of 312. Type to narrow the list.", and puts "No matches" in the status region. `multiple`, free text and owner-side filtering are reserved for later. It can wait until just before 0508, its first user. Split from 0515 by the human.

## Before it starts

- **The human accepted [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md)** on 2026-12-27, with its questions answered as recommended, and split 0515 into 0515a to 0515d.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/match.test.js` (Node) and `packages/ui/test/kit-select.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] Filtering keeps the options whose folded label contains the query, ranks label-prefix matches first within each group, and returns the matched ranges
- [ ] A combobox is fully keyboard-operable, type-ahead included, and passes axe with no serious violations in the light, dark, contrast-light and contrast-dark themes: every row of ADR 0031's combobox key table; Tab accepting an option a key moved to, else an exact label; Escape putting the chosen label back; "No matches" reaching the status region; and the 50-match cap with its note
- [ ] The combobox matches its visual snapshots in light, dark and contrast themes: open and filtered, and "No matches"

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
