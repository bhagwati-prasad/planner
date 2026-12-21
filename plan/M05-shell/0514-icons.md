# 0514 Icons: strata-icon and the interface sprite

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0502](../M05-shell/0502-strata-element.md) |

## Read first

- [Design system §13 Iconography](../../docs/guidelines/design-system/13-iconography.md)
- [Design system §3 Design tokens](../../docs/guidelines/design-system/03-design-tokens.md): colours and status icons

## Goal

`<strata-icon name="…">` draws an interface icon from an in-house SVG sprite inlined into the page: 16 px on a 16 px grid, 1.5 px stroke, round caps and joins, 1 px padding, with the 20 px top-bar variant, in the current text colour. The first set is the icons the kit needs: check, chevron down, close, search, info, success, warning and danger (an octagon). Split from 0503 by the human, because nothing owned the sprite.

## Tests to write first

Write these tests first, in `packages/ui/test/icons.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] Each icon matches its visual snapshots at 16 and 20 px in light, dark and contrast themes
- [ ] An icon with a label is announced as an image with that name, and one without is hidden from assistive technology
- [ ] Icons draw from `file://` with no request for a sprite file

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
