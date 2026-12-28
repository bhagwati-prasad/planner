# 0504d UI kit: tree and table

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0503](../M05-shell/0503-kit-controls.md), [0514](../M05-shell/0514-icons.md), [0515b](../M05-shell/0515b-kit-select.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-tree`, `strata-table`)
- [Engineering §11 Web components and UI code](../../docs/guidelines/engineering/11-web-components-and-ui-code.md): virtualisation
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

The data views, which share one machinery. `kit/rows.js` is a pure row model: a tree flattened to its visible rows, each with its level, set size and position, and windowing over fixed-height rows. `strata-tree` serves the project tree and the outline view. It takes arrow keys, expand and collapse, and type-ahead (0515b's matcher); it carries a stratum swatch per system and `aria-level`, `aria-setsize`, `aria-posinset` and `aria-expanded`. `strata-table` has 32 and 28 px rows, a sticky header, right-aligned tabular numbers and no zebra stripes, with its columns and rows set as properties. Both virtualise above 200 rows (eng §11). Split from 0504 by the human.

## Before it starts

- **The human decides a name clash before the task starts.** Design system §7 names the kit's tree `strata-tree`, but the shell's project tree (`tree.js`) already defines that name, and the versioned shell config uses it (spec §18). The recommendation is to rename the shell's to `strata-project-tree`, with a shell-config migration.
- **ADR**, which the human decides before the snapshots. It settles:
  - virtualisation, including the tree, which eng §11 covers and design system §7 does not mention, and focus on recycled rows;
  - the table's row tokens, header, dividers, hovered and selected rows, and keyboard model;
  - the tree's row height, indent, disclosure chevron (which may need a chevron-right icon in 0514), swatch, and its focused, selected and current looks.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/rows.test.js` (Node) and `packages/ui/test/kit-tree-table.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] Flattening a tree gives each visible row its level, set size and position, and collapsing a node drops its descendants; for a scroll offset and height, the window holds exactly the rows in view plus the overscan, clamped at both ends, for 28 and 32 px rows
- [ ] In a tree, Down and Up move through visible rows; Right expands a closed row, then moves to its first child; Left collapses an open row, then moves to its parent; Home and End reach the ends; type-ahead moves to the next matching row; Enter reports the row; rows carry their level, set size, position and expanded state, and system rows show their depth's stratum swatch
- [ ] A table of 10,000 rows, and a tree with over 200 visible rows, keep only the rows in view plus the overscan in the DOM; they report `aria-rowcount` and each row's `aria-rowindex`; scrolled to the end, they show the last row with the header in view; moving focus to the last row with the keyboard scrolls it into view and keeps focus; a table of 200 rows renders all 200; and both pass axe with no serious violations in the four themes
- [ ] With the shell's elements and the kit both loaded, in either order, `strata-tree` is the kit's tree, and the shell's project tree, renamed as the human decides, still lists every system of the recursive fixture
- [ ] They match their visual snapshots in the four themes (8 baselines)

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
