# 0515b UI kit: listbox and select

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0503](../M05-shell/0503-kit-controls.md), [0504a](../M05-shell/0504a-kit-overlays.md), [0514](../M05-shell/0514-icons.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-select`, `strata-combobox`, `strata-popover`, `strata-tooltip`), Control states and looks
- [ADR 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md): accepted; the task follows its listbox, shared and `strata-select` tables
- [ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md) and its amendment, and 0504a's `layer.js`, `place.js`, `popover.js` and `tooltip.js`

## Goal

The shared listbox and its first user, as [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md) has them. `kit/match.js` is a pure type-ahead matcher, with `fold()`, `typeaheadIndex()` and `TYPEAHEAD_TIMEOUT` of 1000 ms, which 0504c's menus and 0504d's tree reuse. `kit/listbox.js` draws the listbox overlay in its control's own shadow root, on 0504a's layer, with the popover's look (`RAISED_CSS`, exported by `popover.js`): 28 px rows with a mark column, an icon, a label and a description; groups; and a status region outside the list. `follow()` writes `--st-overlay-anchor-width`. `strata-select` is the APG select-only combobox, single or `multiple`: options from an `options` property or `<option>` and `<optgroup>` children; `value`, `placeholder` (Mixed), `show()` and `hide()`; focus kept on the control with `aria-activedescendant`; nothing committed while closed; and `strata:value-changed` after the list closes. `KitControl.keys()` gains `Alt+` names, `Printable` and handlers that return `false`, and `strata-tooltip` gains `dismiss()`. Split from 0515 by the human.

## Before it starts

- **The human accepted [ADR 0031](../../docs/adr/0031-select-combobox-unit-dropdown-and-icon-button.md)** on 2026-12-27, with its questions answered as recommended, and split 0515 into 0515a to 0515d.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/match.test.js` (Node) and `packages/ui/test/kit-select.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] `match.js` folds case and accents, cycles a repeated character from the item after the current one, searches a longer query from the current item, wraps, counts disabled items, joins Space only mid-query, and starts afresh at 1000 ms but not at 999 ms
- [x] `follow()` writes the anchor's width as `--st-overlay-anchor-width` in both of its writes, and a listbox capped at 10.5 rows is measured at its capped height
- [x] A select is fully keyboard-operable, type-ahead included, and passes axe with no serious violations, open and closed, in the light, dark, contrast-light and contrast-dark themes: every row of ADR 0031's closed and open key tables, single and multiple; type-ahead under a paused `page.clock`; printable keys, Backspace and Delete kept from document listeners, while Escape on a closed select reaches them; inside a `strata-popover`, Escape closes only the list and a press in the list keeps the popover open; the value change reported after the list closes; and re-rendering while open keeps the active option
- [x] The select matches its visual snapshots in light, dark and contrast themes: closed (with a value, a placeholder, and disabled), open single (icons, descriptions, groups, a disabled option with its reason, and a keyboard-active option) and open multiple

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **What was built.**
  - **`kit/match.js`** is the pure type-ahead matcher: `fold`, `typeaheadIndex`, `typeahead`, and `TYPEAHEAD_TIMEOUT` of 1000 ms.
  - **`kit/listbox.js`** is the shared list: a controller, not an element. It draws a `popover="manual"` popup in its control's own shadow root, on 0504a's layer, with `RAISED_CSS` (now exported by `popover.js`). It exports `OPTION_CSS` for 0504c's menu rows, and `LISTBOX_CSS`.
  - **`kit/select.js`** is `<strata-select>`.
  - **Changes to existing modules:** `follow()` writes `--st-overlay-anchor-width`; `KitControl.keys()` takes `Alt+` names, `Printable`, and handlers that return `false`; `strata-tooltip` has a public `dismiss()`. The layer now remembers the document each overlay opened in.
- **Interpretations.**
  - In a multiple select, Tab only closes the list, since each toggle has already committed.
  - A page tooltip given to a kit control describes it across trees, so it is found by its element in tests, not its role.
- **Tests.**
  - `match.test.js`: 9 Node tests.
  - `kit-select.spec.js`: 26 browser tests in the `strata-select` group, covering the keyboard contract, commits, pointer, nesting, re-rendering, placement, focus, held keys, tooltips, pre-upgrade properties, moving documents, status, looks, forced colours and axe; plus 12 visual tests.
  - Mutation checks reverted each behaviour, and its test failed (40 in all).
- **Review.** An adversarial review confirmed 19 findings and refuted 4. Each was reproduced by a failing test before its fix:
  - **Keys and focus:** a stale type-ahead query, presses between groups taking focus, Alt+Up reaching the app's "up one level", lists left open when focus moved, Alt+Down marking a key move, and held keys repeating commits.
  - **Lifecycle:** a select dead when given properties before upgrade, in-place option edits not drawn, a lost active row after switching modes, an overlay left in its old document's layer, a stale status, and a tooltip returning over an open list.
  - **Looks:** forced colours (an invisible ring on chosen rows, disabled rows not GrayText), an active chosen row not highlighted, an ungrouped row after a group not set apart, and a list wider than its room.

  ADR 0031 records the refinements as amendments, which the human confirmed, and design system §7 follows them.
- **Corrected expectations in my own uncommitted tests.**
  - `aria-disabled` options need `force: true` to click.
  - A field hidden with its popover is found by its part.
  - The long list's scene sat 20 px too high to set up the case it tests.
  - The page sees the Alt key's own keydown.
  - A focusout between parts of one shadow tree is seen only inside it.
  - A document with no window cannot host the kit's overlays, so the move tests use a frame's document.
- **Layout fixes found in local renders.** The hidden comma that reads options as "Lognormal, median and p99" sits inside the label, since a row's parts are flex items whose names gain spaces. It has no line height, which had pushed the label 2 px off the description's line.
- **Baselines.** CI's Chromium rendered the 12 visual baselines through the Candidate baselines workflow (run 52294505588); the 4 icon-button images it re-rendered were byte-identical to 0515a's. The human approved the 12, and they were committed unchanged, with checksums checked against the download. GitHub stored this run's artifact on a seventh host, which the `planner` environment now allows. CI's first Firefox and WebKit run then failed four tests in the pull request. Firefox gives a custom element moved into an iframe's document that frame's prototypes, so the move tests now use a document of the same window and a layer-level test. In WebKit's dark themes, axe flagged the scene's unstyled helper button. That button is now styled with tokens and placed below every snapshot's clip, which took a fragment of it out of the 4 open-select baselines. The human re-approved those 4 from run 52320526967, and they were committed unchanged.
- **Checks.** Locally:
  - format, lint, typecheck, the 811 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Sizes.** strata-ui is 196.4 KB of 220 KB: 0515b added about 18 KB, as the repo's minifier leaves CSS and names as written. This leaves about 24 KB for 0515c, 0515d, 0504c to 0504e, 0513 and 0505. The human asked for a budget ADR before those tasks.
