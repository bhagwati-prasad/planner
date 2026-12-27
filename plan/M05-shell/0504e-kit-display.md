# 0504e UI kit: chip, tag, empty state, skeleton, progress and avatar

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0503](../M05-shell/0503-kit-controls.md), [0514](../M05-shell/0514-icons.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-chip`, `strata-tag`, `strata-empty`, `strata-skeleton`, `strata-progress`, `strata-avatar`)
- [Design system §3 Design tokens](../../docs/guidelines/design-system/03-design-tokens.md): status colours, motion and series colours
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

The static display pieces, styled only with tokens:

- `strata-chip`, a status chip (always with 0514's status icon and words) or an interactive one, which is a button;
- `strata-tag`, text tags; removable tags are out of scope, since they would need 0515a's icon button;
- `strata-empty`, in panel, canvas and full-page forms, with a title, one sentence and one primary action;
- `strata-skeleton`, inline and block, only for content that takes over 300 ms;
- `strata-progress`, as a bar or inline, determinate or indeterminate;
- `strata-avatar`, at 20, 24 and 32 px, with an identity colour from a person id and initials.

Split from 0504 by the human.

## Before it starts

- **ADR**, which the human decides before the snapshots. It settles:
  - the chips' and tags' heights, padding, colours and interactive looks;
  - motion: the recommendation is static skeletons and progress, since design system §3 lets nothing move on its own but live simulation feedback;
  - the skeleton's and the progress bar's shapes and tokens;
  - the empty states' sizes and type;
  - the avatar's initials colour for each identity colour, since no one colour passes on all six series colours today, and its mapping from a person id.
- **The human may move the avatar to 0703 (M07)**, its first user.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-display.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] A status chip shows its status icon and words, never colour alone, and is read as both (`Warning, 3 stubs`); an interactive chip is a button reached with Tab that reports Enter, Space and clicks; an empty state in each form has a heading, one sentence and at most one primary button, whose activation it reports
- [ ] With `page.clock`, a skeleton shows only after its content has loaded for 300 ms (not at 299 ms), does not move, is hidden from assistive technology while its region is busy, and gives way to the content; a progress bar has the progressbar role, its values and a value text such as `3 of 7 exported`, and an indeterminate one has no value and does not move
- [ ] An avatar for "Ada Lovelace" shows "AL" and a one-word name one letter; it is named by the full name, has the same identity colour for the same person id on every load (no `Math.random`), and its initials reach 4.5:1 on every identity colour, and 7:1 in the contrast themes, computed from `tokens.js`
- [ ] All six pass axe with no serious violations in the four themes
- [ ] They match their visual snapshots in the four themes (24 baselines)

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
