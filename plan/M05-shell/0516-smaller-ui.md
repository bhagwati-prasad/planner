# 0516 Smaller strata-ui: tokens from data and compact CSS

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0515b](../M05-shell/0515b-kit-select.md) |

## Read first

- [ADR 0032 Budgets for the shell](../../docs/adr/0032-budgets-for-the-shell.md): accepted; its option 3 and its follow-up task 0516
- [Engineering §15 Performance budgets](../../docs/guidelines/engineering/15-performance-budgets.md), and `tools/ci/size.js`, `tools/ci/README.md` and `scripts/build.js`
- [Design system §15 Theming and implementation](../../docs/guidelines/design-system/15-theming-and-implementation.md) and `tools/tokens/generate.js`, which writes `packages/ui/src/tokens.js`
- `packages/plugins/src` (`minify()`), which this task leaves unchanged

## Goal

Ship less UI script with no new dependency, as ADR 0032 decided. `tools/tokens/generate.js` writes `tokens.js` as compact data: each token's name once, its value per theme, and each dark and contrast block once. A builder makes `THEMES` and `TOKENS_CSS` from it at load. A compaction step under `tools/`, which `scripts/build.js` and `tools/ci/size.js` both apply, strips the whitespace CSS does not need from the template literals held in `*_CSS` constants of the browser packages. It keeps the spaces CSS depends on: a descendant combinator before `:`, `calc()`, `+`, `~` and `and (`, strings and `url()`, and one space where a literal meets a `${}` substitution. The build renames each module before bundling. size.js's strata-graph and strata-ui lines then count CSS compacted, as the build ships it. Expected: strata-ui about 18 to 19 KB smaller, strata-graph about 1.5 KB, the core line unchanged. `minify()` and `strata pack` output stay as they are.

## Before it starts

- **The human accepted ADR 0032** on 2026-12-28 and approved this task, with its change to 0501's generated `tokens.js`.
- **Every visual baseline must stay unchanged.** If one changes, the task stops for the human.

## Tests to write first

Write these tests first, in `tools/test/compact-css.test.js` (Node), `tools/test/ci.test.js`, `tools/test/build.test.js`, `packages/ui/test/tokens.test.js` and `packages/ui/test/compact-css.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] The compactor strips whitespace and comments from CSS, but keeps a descendant combinator before `:`, the spaces in `calc()`, around `+` and `~` and in `and (`, strings and `url()` exactly, and one space where a literal meets a substitution
- [ ] No CSS template literal in the browser packages sits outside a `*_CSS` constant, so the compactor sees all of it
- [ ] size.js counts the strata-graph and strata-ui lines with their CSS compacted, on a fixture
- [ ] The built `TOKENS_CSS` declares exactly what `tokens.css` declares, selector by selector, and the built `THEMES` equals today's
- [ ] Each kit element's compacted stylesheet gives the same rules as its source in Chromium, Firefox and WebKit
- [ ] `dist/strata.js` carries compacted CSS, and `tests/e2e` passes from `file://` on a dist built this way
- [ ] Every visual baseline matches unchanged

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
