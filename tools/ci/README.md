# CI gates

`npm run check` runs `check.js`: every gate eng §19 lists that exists so far, in order, stopping at the first failure. The CI workflow (`.github/workflows/ci.yml`) installs the three browsers and runs the same script, so a green local check means a green pipeline.

| Gate | Runs | Notes |
| --- | --- | --- |
| `format` | `tools/checks.js format:check` | Prettier, eng §5 |
| `lint` | `tools/checks.js lint`, `scripts/check-boundaries.js` | ESLint with the `strata` rules (`tools/lint`), then the package boundary check |
| `typecheck` | `tools/checks.js typecheck` | `tsc` over `packages/*/src` |
| `unit` | `scripts/run-tests.js` | Every Node test: unit, property, contract and determinism |
| `build` | `scripts/build.js` | `dist/`, including the offline `strata.html` |
| `browser` | `scripts/run-browser-tests.js` | Playwright specs in Chromium, Firefox and WebKit, served and from `file://` (`playwright.config.js`), then the older node:test browser files in Chromium. `STRATA_BROWSERS=chromium` limits a local run to the browsers you have installed |
| `size` | `tools/ci/size.js` | Bundle budgets, eng §15 |
| `licence` | `tools/ci/licence.js` | Dependency and vendored licences, eng §1 and §16 |

## Size

`size.js` reads the budgets from the eng §15 table, so a budget changed there (through an ADR) changes the check. Each budget is measured the way the build ships the code: every source file minified by `packages/plugins`' minifier, with local names shortened (`minify(code, { rename: true })`), summed, with 1 KB = 1,000 bytes.

| Budget | Measures |
| --- | --- |
| Core, facade and non-UI packages | `src/` of every package except graph, 3d and ui (the views), cli and server (Node only) and sim (the worker bundle's, [ADR 0018](../../docs/adr/0018-simulation-code-ships-only-in-the-worker.md)), without the console help metadata |
| strata-graph | `packages/graph/src` |
| strata-ui | `packages/ui/src` |
| Simulation worker bundle | The bundle the build makes from `packages/debug/src/worker.js`, the worker's entry, with everything it imports (reported as not built until the entry exists) |
| Bundled fonts | every `.woff2` in `packages/ui` and `vendor/` |
| Console help metadata | `packages/facade/src/help-data.js`, generated from the facade's JSDoc (`tools/help`); text, not code, so it has its own line ([ADR 0013](../../docs/adr/0013-console-help-metadata-has-its-own-budget.md)) |

A budget that existing code already exceeds is recorded in `size-exceptions.json` with the measured size and the task that brings it within budget. The measure may shrink but not grow past the recorded size, and the check fails once the exception is no longer needed, so the file only shrinks. `tools/test/ci.test.js` keeps it to eng §15 budgets with an owner.

No exception is recorded.

strata-graph had an exception here until [ADR 0014](../../docs/adr/0014-strata-graph-budget-of-110-kb.md) set its budget at 110 KB and strata-ui's at 240 KB, as the human decided on 2026-09-28. It was over 60 KB before M02's tasks began (75.8 KB after 0119 shortened local names). The scene, cards, node states, edges, interaction, guides, frames and annotations of 0201 to 0206 then took it to 97.6 KB.

The simulation worker bundle had an exception here until 0402, which owned it: its entry reached `core` through `core`'s `index.js`, and the bundler had no tree-shaking, so all of `core` came with it, 162.1 KB by 0402. 0402 taught the bundler to look through modules made only of named re-exports, such as `core`'s `index.js`, as the human decided on 2026-09-29, and the bundle now carries the five `core` modules it uses: 28.9 KB of its 120 KB.

The console help metadata measures 19.0 KB of its 25 KB.

strata-ui: [ADR 0014](../../docs/adr/0014-strata-graph-budget-of-110-kb.md), [ADR 0016](../../docs/adr/0016-strata-graph-budget-of-115-kb.md), [ADR 0017](../../docs/adr/0017-core-budget-of-255-kb.md) and [ADR 0026](../../docs/adr/0026-budgets-for-run-sessions.md) lowered its budget from 290 KB to 220 KB, giving room to strata-graph and core while the UI was small. After 0515b it measured 196.4 KB, with the rest of M05 forecast at 104 to 190 KB more, so [ADR 0032](../../docs/adr/0032-budgets-for-the-shell.md) set it at 400 KB and spec §21's cap at 780 KB for the code loaded at startup, as the human decided on 2026-12-28. Task 0516 shrinks the UI with in-house tooling, and 0517's startup benchmark measures the 2 s target the cap stands for. The budget is reviewed at the end of M05, or once strata-ui passes 360 KB.

Core, facade and the non-UI packages: task 0118 took them to 250.7 KB of the 250 KB they had then, and 0119 brought them back by shortening local names. 0303's behaviour contract took them to 253.5 KB, and [ADR 0017](../../docs/adr/0017-core-budget-of-255-kb.md) set their budget at 255 KB and strata-ui's at 230 KB, as the human decided on 2026-09-29. As the human decided on 2026-09-27, the same policy applies when a task takes them past their budget again: the task records an exception at the size they reach and says so in its `plan/LOG.md` line. It also proposes the task that brings them back within budget, which the exception names as its owner. 0401 did so at 257.5 KB, and 0402's worker host took them to 263.8 KB. strata-sim counted both here, since the facade imported it for its in-process host, and in the worker bundle. [ADR 0018](../../docs/adr/0018-simulation-code-ships-only-in-the-worker.md), as the human decided on 2026-09-29, keeps strata-sim to the worker, and task 0418 made the change: the facade no longer imports strata-sim, this line leaves it out, and it measures 253.2 KB of 255 KB with no exception.

## Licences

`licence.js` checks what comes from elsewhere; Strata's own code is proprietary (eng §1). Every package in `package-lock.json` must declare a licence on the permissive allow-list in `licence.js` (for an SPDX `OR`, one side is enough). A development dependency, which never ships, may also carry a licence in `DEV_ONLY`: MPL-2.0, for axe-core, which the accessibility tests run ([ADR 0027](../../docs/adr/0027-mpl-licence-for-development-dependencies.md)). Every folder in `vendor/` must be a library eng §16 approves (D3, Three.js, IBM Plex) and hold a licence file with the licence eng §1 names: ISC, MIT and OFL-1.1.

## Candidate baselines

`baselines.js` renders one spec's visual tests in Chromium, writing every snapshot, for the manual **Candidate baselines** workflow (`.github/workflows/baselines.yml`), which uploads them for the human to review. It refuses any `SPEC` that is not a spec file in the repository, and the workflow passes the spec through the environment, never the shell. See `tools/testing/README.md`, "Fonts and visual snapshots".
