# 0513 Distribution input

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0503](../M05-shell/0503-kit-controls.md), [0504a](../M05-shell/0504a-kit-overlays.md), [0515b](../M05-shell/0515b-kit-select.md), [0515c](../M05-shell/0515c-kit-unit-dropdown.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): Distribution input, Unit input, `strata-popover`

## Goal

`strata-distribution-input`: collapsed, a sentence and a 64 x 16 px curve; expanded, in 0504's popover, a kind selector (0515b's select), parameter fields with units (0503's unit input) and a 240 x 80 px density plot with p50, p95 and p99 markers. A constant value collapses to a plain unit input. Split from 0503 by the human, because its expanded form needs 0504's popover.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-distribution.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] It matches its visual snapshots, collapsed and expanded, in light, dark and contrast themes
- [ ] It is fully keyboard-operable, its popover included, and passes axe with no serious violations
- [ ] A lognormal with median 5 ms and p99 40 ms reads "Lognormal, median 5 ms, p99 40 ms", and its plot marks p50, p95 and p99 where the distribution puts them
- [ ] A constant value shows as a plain unit input

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
