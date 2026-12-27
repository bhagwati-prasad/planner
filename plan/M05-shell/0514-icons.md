# 0514 Icons: strata-icon and the interface sprite

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0502](../M05-shell/0502-strata-element.md) |

## Read first

- [Design system §13 Iconography](../../docs/guidelines/design-system/13-iconography.md)
- [Design system §3 Design tokens](../../docs/guidelines/design-system/03-design-tokens.md): colours and status icons

## Goal

`<strata-icon name="…">` draws an interface icon from an in-house SVG sprite inlined into the page: 16 px on a 16 px grid, 1.5 px stroke, round caps and joins, 1 px padding, with the 20 px top-bar variant, in the current text colour. The first set is the icons the kit needs: check, chevron down, close, search, info, success, warning and danger (an octagon). Split from 0503 by the human, because nothing owned the sprite.

## Tests to write first

Write these tests first, in `packages/ui/test/icons.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] Each icon matches its visual snapshots at 16 and 20 px in light, dark and contrast themes
- [x] An icon with a label is announced as an image with that name, and one without is hidden from assistive technology
- [x] Icons draw from `file://` with no request for a sprite file

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **What was built.** `packages/ui/src/elements/kit/icons.js` is the sprite: each icon's shapes on a 16-unit grid, kept within 1.75..14.25 so a 1.5 unit stroke leaves 1 px of padding, on a prototype-free object. `kit/icon.js` is `<strata-icon name label size>`. The shapes are drawn in the element's own shadow root, because an SVG `<use>` cannot reach a symbol in another tree. The 20 px variant (`size="20"`) scales the drawing and keeps the stroke at 1.5 px with `vector-effect: non-scaling-stroke`. The shell's element index imports it, so the offline app carries it.
- **Delivery.** §13 asks for a sprite inlined into the page so `file://` pages fetch no sprite file. The sprite ships in the app's own script, and the file:// test confirms no sprite request in every engine.
- **The set.** check, chevron-down, close, search, and §3's status icons: info (an "i" in a circle), success (a check in a circle), warning (a triangle) and danger (an octagon). The points of "i" and "!" stand at least a pixel clear of their stems at 16 px, which a test checks.
- **Tests.** `icons.spec.js` has five tests plus 4 visual tests:
  - geometry: size, the drawn 1.5 px stroke at both sizes, colour (dots included) and padding;
  - the points' clearance;
  - names and labels;
  - `hidden` and unknown names, including those every object inherits;
  - the offline app from file://.

  Mutation checks reverted each behaviour, and its test failed.
- **Review.** An adversarial review confirmed 5 findings and refuted 5. Each was reproduced by a failing test before its fix:
  - the warning icon's "!" blurred into one bar at 16 px;
  - names such as `constructor` threw instead of drawing nothing;
  - `hidden` did not hide an icon;
  - the drawn stroke at 20 px, the dots' colour and the padding at 20 px were untested;
  - the README and the sprite's JSDoc lagged.
- **Baselines.** CI's Chromium rendered the 4 visual baselines, every icon at 16 and 20 px in each theme, through the Candidate baselines workflow (run 52142682022). The human approved them, and they were committed unchanged, with checksums checked against the download. GitHub stored this run's artifact on a sixth host, which the `planner` environment now allows.
- **Checks.** Locally:
  - format, lint, typecheck, the 802 Node tests, build, size and licences;
  - every non-visual Chromium browser test, and the 46 older browser tests.

  Firefox, WebKit and the visual tests run first in CI, on the pull request.
- **Left for later.** 0515's icon button and 0504d's tree chevron add names to the sprite as they need them; component icons (24 px, §13) come with the library panel.
- **Sizes.** strata-ui is 173.6 KB of 220 KB.
