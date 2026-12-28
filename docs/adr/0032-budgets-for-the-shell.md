# 0032 Budgets for the shell: strata-ui 400 KB, and 780 KB for core and UI at startup

Status: Accepted
Date: 2026-12-28

## Context and problem

Task 0515b took strata-ui to 196.4 KB of its 220 KB. Fourteen M05 tasks remain: 0515c, 0515d, 0504c, 0504d, 0504e, 0513, 0505, then 0506 to 0512. The forecast below puts them at about 150 KB more. The other code lines have no room to give: core has 0.1 KB and strata-graph 3.1 KB. [Spec §21](../spec/21-security-non-functional-requirements-and-resolved-questions.md) caps core and UI together at 600 KB minified, excluding D3. [Eng §15](../guidelines/engineering/15-performance-budgets.md)'s three code lines add up to exactly that, so moving room between eng §15 lines cannot cover the gap. Budgets change only through an ADR (CLAUDE.md, "Ask the human first"), and the human asked for this one after 0515b.

`node tools/ci/size.js` (1 KB = 1,000 bytes, no exceptions recorded):

| Measure | Measured | Budget | Room |
| --- | --- | --- | --- |
| Core, facade and non-UI packages | 264.9 KB | 265 KB | 0.1 KB |
| strata-graph | 111.9 KB | 115 KB | 3.1 KB |
| strata-ui | 196.4 KB | 220 KB | 23.6 KB |
| The three code lines together | 573.2 KB | 600 KB (spec §21) | 26.8 KB |
| Simulation worker bundle | 155.0 KB | 160 KB | 5.0 KB |
| Bundled fonts | 100.6 KB | 120 KB | 19.4 KB |
| Console help metadata | 24.3 KB | 25 KB | 0.7 KB |

### How strata-ui grew

strata-ui measured 78.9 KB before M05. M05's eight finished tasks added 117.5 KB, an average of 14.7 KB a task. Each task is measured at its last commit with today's minifier:

| Task | Change | After |
| --- | --- | --- |
| 0501 tokens, themes, fonts | +22.1 | 101.0 |
| 0502 base class, shell config | +5.3 | 106.3 |
| 0503 controls | +28.1 | 134.4 |
| 0504a overlay layer, popover, tooltip | +18.3 | 152.7 |
| 0504b dialog, tabs, badge | +18.5 | 171.2 |
| 0514 icons | +2.4 | 173.6 |
| 0515a icon button | +5.0 | 178.6 |
| 0515b listbox, select | +17.8 | 196.4 |

Review fixes added 8% to 13% to each task that had them. ADRs 0014, 0016, 0017 and 0026 lowered strata-ui's budget from 290 KB to 220 KB, giving 55 KB to strata-graph and 15 KB to core. Each of those ADRs promised strata-ui room: 161, then 156, 151 and finally 141 KB.

### Where the bytes go

| Part | KB | Share |
| --- | --- | --- |
| The kit (`elements/kit/`, 26 files) | 87.7 | 45% |
| Shell elements (`elements/*.js`, 12 files) | 71.3 | 36% |
| `tokens.js`, generated | 24.3 | 12% |
| Adapter, shell config, index files (5 files) | 13.0 | 7% |

- **CSS is about 55.7 KB (28%).** That is 40.3 KB in `*_CSS` template literals, 15.2 KB in `TOKENS_CSS` and 0.3 KB in `RAISED_CSS`. In kit modules, CSS is 30% to 75% of each file.
- **`tokens.js` holds the tokens twice:**
  - as pretty-printed CSS with comments (`TOKENS_CSS`, 15.2 KB), which writes the dark and contrast blocks twice, once for `[data-theme]` and once for `prefers-color-scheme`;
  - as four resolved theme objects (`THEMES`, 7.0 KB), which only tests and the package's exports read.

  Each new colour token costs about 380 B.
- **Most remaining names cannot be shortened.** Every private member is already a two-byte name, because the minifier has shortened them since 0119. Property names (24.1 KB, mostly DOM APIs) cannot be renamed. Neither can the `--st-*` custom property names, which are the theming API (design system §15).

### What ships and what is measured

- **size.js measures per file.** It sums every file under `packages/ui/src`, each minified on its own. Bundled, the same 43 files cost 202.7 KB (+3.2%), from module wrappers, export tables and longer names.
- **The kit is not in the offline bundle yet.** Today's `dist/strata.js` is 523.9 KB and carries only 18 of the 43 UI files; task 0505 wires the kit in. With the whole UI, `strata.js` would be 613.6 KB, including 24.3 KB of help and the app's 5.8 KB.
- **`scripts/build.js` has its own line, `600 * 1024` bytes.** It cites "Spec §19" (the section is §21), uses KiB, measures all of `strata.js`, and only logs.
- **Nothing measures the 2 s target.** Spec §21's cap serves eng §15's "Offline startup to interactive: 2 s", but `tools/bench` has only graph-pan, kernel and stepping. R0's exit task 0704 requires every eng §15 budget to pass.
- **One timing data point, not on the reference machine.** V8 in Node 22 compiles the 523.9 KB `strata.js` at top level in about 10 ms, and the 279.7 KB D3 in about 10 ms. Lazy function compilation and running the module bodies (element definitions, constructed stylesheets, first render) were not measured.

### Forecast

Each remaining task is estimated by comparison with modules already measured. The figures are net of the prototype code a task replaces, and include review growth, because the comparison modules were measured after review. The kit's sharing is assumed throughout: menus reuse the listbox rows, and one virtualised tree, table and rows module serves nine later consumers. Without that sharing, add 25 to 45 KB over R0 and R1. Two separate estimates agree for the rest of M05: 104 to 190 KB, and 110 to 185 KB.

| M05 task | Builds | Low | Mid | High |
| --- | --- | --- | --- | --- |
| 0515c | unit dropdown on the listbox | 3.5 | 5 | 6.5 |
| 0515d | combobox, filtering with match ranges | 6 | 8 | 10 |
| 0504c | menus, toasts and their region | 10 | 13 | 16 |
| 0504d | virtualised tree and table, `rows.js` | 13 | 17 | 21 |
| 0504e | chip, tag, empty state, skeleton, progress, avatar | 9 | 12 | 15 |
| 0513 | distribution input, curve, density plot, pdfs | 7 | 9.5 | 12 |
| 0505 | top bar, splitters, density, breakpoints, palette | 8 | 11.5 | 15 |
| 0506 | selection, spatial focus, outline view | 4 | 7 | 10 |
| 0507 | library and project tree on the kit | 1.5 | 3.3 | 5 |
| 0508 | property grid, state editor, method list | 9 | 13 | 17 |
| 0509 | depth column, peek, drill transitions, extract preview | 7 | 10.5 | 14 |
| 0510 | run bar, scope picker, change list | 9 | 12.5 | 16 |
| 0511 | scrubber, runs tree, canvas run overlays | 11 | 16 | 21 |
| 0512 | about 16 new bindings, shortcut sheet | 3 | 5 | 7 |
| Icons | 35 to 45 sprite icons | 3 | 3.8 | 4.5 |
| **Rest of M05** | | **104** | **147** | **190** |

| strata-ui at | Low | Mid | High |
| --- | --- | --- | --- |
| Now | 196.4 | | |
| End of M05 | 300 | 343 | 386 |
| End of M07 (R0) | 320 | 373 | 427 |
| End of M12 (R1) | 381 | 465 | 548 |

M06 adds 4.5 to 11.5 KB of UI. M07 adds 15 to 29 KB, most of it 0703's comment threads. R1 adds 61 to 122 KB. Moving the avatar from 0504e to 0703 would shift about 2 KB from M05 to M07, inside R0.

- **When 220 KB breaks.** At the mid estimates, 220 KB is crossed during 0504c; at the low estimates, during 0504d. 0515c and 0515d fit at every estimate.
- **How sure:**
  - The errors are correlated: one authoring style, and review fixes in every task. Plan on the mid to high figures. If the errors were independent, the 80% band at the end of M05 would be only 336 to 351 KB.
  - The trend runs above the bottom-up mid. Fourteen tasks at the last five tasks' mean (12.4 KB) or at all eight's mean (14.7 KB) give 370 to 402 KB at the end of M05.
  - The shell tasks count 4 to 8 KB of credit for prototype code they replace. If that code stays, they come out larger.
  - Eng §22's string catalogue is not in the figures, because no task owns it yet. As JS with dotted keys, it would add about 25 to 50 KB by R1. With keys shortened at build time, it would add about 5 to 10 KB, plus a 2 to 3 KB formatter.
  - R2's Docs, Plan, AI review and sketch mode add an estimated 80 to 150 KB more. That figure is rough.
- **Spec §21's total.** At the mid estimates, with core at 265 KB and strata-graph at 115 KB, the three lines reach about 723 KB at the end of M05, 753 KB at the end of R0 and 845 KB at the end of R1.

## Decision drivers

- **Spec §21's Startup row:** "Offline app interactive in under 2 s; core + UI under 600 KB minified, excluding D3; Three.js lazy-loaded". The cap is a means to the 2 s target. Nothing in the spec, the guidelines or the ADRs gives its basis. It already leaves out D3, the worker script, the packed components and the fonts, all of which load at startup. The target it serves is not measured.
- **Budgets that CI enforces and code can meet.** They should be targets, not a record of what was spent (ADR 0026, against its own option 1). Under the exception rule in `tools/ci/README.md`, going past a budget means an exception, recorded with the task that brings the measure back, unless an ADR changes the budget.
- **Count code where and when it ships** (ADR 0018, ADR 0024). Keep the cap about code the browser must parse and run before Strata is interactive (ADR 0013).
- **The R0 shell that spec §10 and the design system ask for**, built on one shared kit, with no features trimmed to fit.
- **Everything works offline from `file://`:** classic scripts only, no ES modules from files, no file fetches and no dynamic `import()` in shipped code (spec §4, eng §4, ADR 0013).
- **No new dependency, runtime or development, without the human** (CLAUDE.md). That rules out an outside minifier, CSS minifier or parser.
- **Visual baselines change only with the human's approval.** Any shrinking must leave every screenshot as it is.

## Considered options

1. **Move room from strata-graph and core.** Graph can give at most 3.1 KB and core 0.1 KB. That is a fifth of one kit task.

2. **Raise spec §21's cap and strata-ui's line.** strata-ui gets 400 KB, so the cap becomes 265 + 115 + 400 = 780 KB.
   - It covers the end of M05 at every bottom-up estimate (386 KB high). The trend case (370 to 402 KB) comes out about 350 to 380 KB with option 3.
   - It needs edits to spec §21 line 19, to eng §15's row and paragraph, to one test and to `build.js`'s log line.

3. **Shrink strata-ui with in-house tooling.** Measured per file, as size.js counts:

   | Change | strata-ui | strata-graph | Core line | Status |
   | --- | --- | --- | --- | --- |
   | The generator writes `TOKENS_CSS` without comments or indentation | −2.5 | 0 | 0 | measured |
   | `tokens.js` built at load from compact data: names once, values per theme, each dark and contrast block written once, and `THEMES` and `TOKENS_CSS` built from it | −13.4 to −15.0 (includes the −2.5) | 0 | 0 | two prototypes; output not yet checked identical |
   | Compact the `*_CSS` template literals: whitespace runs, comments, spaces around `{ } ; , >`, the space after `:`, the last `;` | −4.4 now, about −8 to −10 by R1 | −1.5 | 0 | measured |
   | Scope-aware renaming of the locals today's renamer leaves | −1.5 | −1.4 | −2.8 | needs a parser |
   | Renaming top-level names and imports per file | −3.3 more | −1.9 | −10.3 | shrinks mostly the per-file measure: the bundle already renames these |
   | Renaming each module before bundling (build only) | 0 in the measure; `strata.js` −8.2 | | | output parses; not yet test-run |

   - **What it saves.** Without a parser, the measurable saving is 18 to 19 KB now, and about 20 to 23 KB by the end of M05 as the CSS grows.
   - **Compaction cannot live in `packages/plugins`' `minify()`.**
     - Even behind an option, it would add 0.2 to 0.4 KB to the core line, which has 0.1 KB of room.
     - Run by default, it would also change `strata pack` output for user components and break the minifier's contract test (`minify.test.js`, "keeps comments out and strings, templates and regular expressions intact").
     - It belongs in a step under `tools/` that `scripts/build.js` and `tools/ci/size.js` both apply, to literals held in `*_CSS` constants. All of today's CSS is in such constants.
   - **It must keep the spaces CSS depends on:**
     - whitespace before `:`, which can be a descendant combinator, as in `:host(:not([x])) ::slotted(*)`;
     - spaces in `calc()`, around `+` and `~`, and in `and (`;
     - strings and `url()` exactly as written;
     - one space where a literal meets a `${}` substitution.
   - **What has been checked so far:**
     - All 152 runtime stylesheets parse in Chromium to the same rules: 109 are identical, and 43 differ only in whitespace that Chromium keeps inside custom property values and `var()`.
     - The Node suites and the Chromium Playwright specs pass and fail alike on transformed and untransformed sources, and the screenshots are byte-identical.
     - `tests/e2e` passes 30 of 30, served and from `file://`.
     - Firefox and WebKit have not been run.
   - **Rejected variants:**
     - Moving `TOKENS_CSS` into `dist/strata.css` takes 15.2 KB out of the JS measure without loading less, and breaks `mountStrata` embedding and `base.js`'s cross-document adoption.
     - Dropping `"use strict"` per module and shortening module path keys in the bundle would save about 4.5 KB, build only. It is left for later.

4. **Load mode panels on demand.**
   - **`file://` allows it.** A classic `<script src>` injected at runtime works from `file://`. This was checked in Chromium: the chunk loaded, and an element already in the page upgraded when its definition arrived. It also works under the served CSP `script-src 'self' blob:`. Firefox and WebKit have not been checked.
   - **Eng §4 already plans for it.** It routes lazy loading through "the script loader in strata-ui, which injects a classic script tag". Nobody has written that loader yet, and task 1701 needs it for Three.js.
   - **What it needs:**
     - a bundler chunk mode that registers modules into the main runtime instead of duplicating shared ones;
     - the loader;
     - a served dev path;
     - loading states for a panel's first open;
     - a startup line and an on-demand line in eng §15, measured from entries as the worker line is;
     - `file://` tests in three engines.
   - **What it buys in M05.** Most of what M05 builds is on screen at start: shell, canvas, inspector, library and run bar. The candidates are the dialog (6.4 KB today), the command palette (5.8 KB), menus and toasts, the shortcut sheet, 0513's expanded editor and 0511's runs tree. Together that is about 30 to 70 KB by the end of M05, unmeasured, and less if menus and toasts must be ready at start. Startup UI at the end of M05 would be about 273 to 313 KB at the mid estimate.
   - **What it buys later.** From R1, most new UI belongs to a mode or a dock tab (Debug, Test, Docs, Plan; spec §10). The Test panel, scenario editor and fault timeline alone are 24 to 44 KB.

5. **Give CSS its own line, as ADR 0013 did for help.**
   - It takes 55.7 KB out of strata-ui's code line now. CSS grows to about 85 to 105 KB by the end of M05, which leaves code at about 240 to 260 KB at the mid estimate.
   - It needs about 50 literals moved into `*.css.js` modules, a size.js classifier, and a check that those files hold only strings.

6. **Exceptions, under the rule in `tools/ci/README.md`.**
   - 0504c records about 222 KB, and every later task raises the exception, to about 343 KB by the end of M05.
   - Its owner task has no way to bring back about 120 KB: options 3 and 4 recover 20 to 70 KB.

7. **Trim or defer M05's scope.**
   - Deferring the avatar moves 2 KB, inside R0.
   - Covering about 120 KB means dropping R0 features, such as the virtualised tree and table, the distribution editor, toasts or the outline view. Moving UI code into core or graph breaks spec §4's layering, and both of those lines are full.

### What each option leaves at the end of M05

| Option | strata-ui measure at end of M05, mid (range) | Against its line | Spec §21 | New work |
| --- | --- | --- | --- | --- |
| None | 343 (300–386) | 220 KB, crossed in 0504c | – | – |
| 1 | 343 (300–386) | 223.1 KB, crossed in 0504c | unchanged | none |
| 2 alone, at 400 KB | 343 (300–386) | fits | cap 780 KB | none |
| 3 alone | about 323 (280–366) | 220 KB, crossed in 0504d or 0504e | unchanged | one tooling task |
| 4 alone | startup about 273–313 at mid | 220 KB, crossed | wording, and a new line | bundler, loader, tests |
| 5 alone | code about 240–260 at mid | 220 KB, crossed at mid | arguably wording | about 50 literals moved |
| 6 | 343 (300–386) | exception grows to about 343 | unchanged | an owner task with no way back |
| 7 | a few KB less | 220 KB, crossed | unchanged | features cut |
| 2 and 3 (proposed) | about 323 (280–366) | fits, with 34–120 KB left | cap 780 KB | one tooling task, one benchmark |

## Decision outcome

Chosen option: 2 and 3 together, guarded by a startup benchmark, with the decisions at the end answered as recommended, decided by the human on 2026-12-28.

**In short:** options 2 and 3 together, guarded by a startup benchmark. Option 4 comes back in its own ADR before R1.

**Spec §21, line 19, becomes:**

| Startup | Offline app interactive in under 2 s; core + UI loaded at startup under 780 KB minified, excluding D3; Three.js lazy-loaded |

**Eng §15's strata-ui row becomes:**

| strata-ui (minified) | 400 KB |

The other rows stay as they are.

**Eng §15's paragraph under the table becomes** (its ADR links written from this folder here, and from eng §15's there):

D3 is excluded from the JS budgets and Three.js is lazy-loaded, matching spec §21. The console help metadata (`packages/facade/src/help-data.js`, generated from the facade's JSDoc) is text, not code, so it has its own line and does not count toward the core budget ([ADR 0013](0013-console-help-metadata-has-its-own-budget.md)). Spec §21 caps the code loaded at startup at 780 KB: core has 265 KB, strata-graph 115 KB and strata-ui 400 KB, so the three still sum to it ([ADR 0014](0014-strata-graph-budget-of-110-kb.md), [ADR 0016](0016-strata-graph-budget-of-115-kb.md), [ADR 0017](0017-core-budget-of-255-kb.md), [ADR 0026](0026-budgets-for-run-sessions.md), [ADR 0032](0032-budgets-for-the-shell.md)). No UI code loads on demand yet, so the strata-ui line counts all of `packages/ui/src`. strata-sim and strata-debug ship only in the simulation worker bundle and count in that line, not in the core line ([ADR 0018](0018-simulation-code-ships-only-in-the-worker.md), [ADR 0024](0024-strata-debug-ships-in-the-worker.md)). The worker carries whole runs, with the core modules they need, within 160 KB ([ADR 0026](0026-budgets-for-run-sessions.md)).

**Reasons:**

- **Only option 2 fits M05.** Options 1, 3, 4, 5, 6 and 7 each leave strata-ui over 220 KB, or on a growing exception, by the end of M05 at the mid estimate.
- **Spec §21 changes whatever is chosen, unless the shell is cut.** At the mid estimate the three lines would sum to about 723 KB. The smallest honest change is the number, with the row saying what the cap counts.
- **Option 3 is cheap.** The app ships about 25 to 30 KB less script: about 8.4 KB from compact CSS, 11 to 12.5 KB more from token data, and 8.2 KB from renaming each module before bundling. Every later review gets one to two tasks of room. It needs no dependency and no spec change, and leaves the minifier that packs user components alone.
- **A startup benchmark measures the target the cap stands for.** The next review of the cap then rests on a measurement rather than a forecast, and 0704 needs that measurement anyway.
- **Option 4 pays from R1, when mode panels arrive.** For M05's few candidates it would cost a bundler change, a loader and three-engine `file://` tests, for 30 to 70 KB. Boundaries drawn before the modes exist may also be the wrong ones.
- **400 KB is a target, not a record of spending.** With option 3, it covers M05's high estimate and leaves 34 to 120 KB for M06 and M07. It binds if R0 comes in at the high end, which would be about 406 KB.

## Consequences

- Good: 0515c to 0512 land without exceptions at every bottom-up estimate, and CI holds strata-ui to a limit it can meet.
- Good: spec §21 states what its cap counts, and the code loaded at startup stays capped as one total.
- Good: with option 3, the shipped app is about 25 to 30 KB smaller, and strata-graph's room grows from 3.1 to 4.6 KB.
- Bad: spec §21's cap grows by 30%. It is the first change to the product's startup budget, which ADR 0014 declined to make. Until the benchmark lands, nothing shows that 780 KB still meets the 2 s target.
- Bad: if the high estimates come true, strata-ui reaches about 406 KB in R0, and this question returns before 0704.
- Bad: core keeps 0.1 KB of room. M06's page-side storage and 0702's comments land on the core line, so core needs its own ADR before 0601. Because the spec's total equals the three lines, that ADR will change spec §21 again. strata-graph may need room for 0506, 0509, 0511 and 0701.
- Bad: compacted CSS differs from its source in whitespace. Code that reads a custom property's value as a string would see the difference. Nothing in ui or graph does today.
- Bad: the token builder changes 0501's generated `tokens.js`. `tokens.css` and `tokens.json` stay as they are, and `TOKENS_CSS` is still adopted as a constructed stylesheet, so design system §15 holds.
- Neutral: size.js keeps measuring per file, which under-counts what ships by about 3% (202.7 KB bundled against 196.4 KB). Eng §15's rule that CI fails on a regression of more than 10% stays unenforced.
- Neutral: ADR 0017 left its option 2, shorter private names, open as a future task. 0119 had already done it, so it is no longer an option.
- **Changes when this ADR is accepted** (as commit 014db71 did for ADR 0026):
  - Spec §21 line 19 and eng §15's row and paragraph, as above. This is a spec edit through an ADR, as ADR 0015 made to spec §10.
  - `tools/test/ci.test.js`: the `budgets()` `deepEqual` expects `{ label: 'strata-ui (minified)', bytes: 400_000 }`. No other test names 220 KB.
  - `tools/ci/size.js`: no change. It reads the budget from eng §15.
  - `tools/ci/README.md`: a paragraph on strata-ui's budget history and this ADR.
  - `scripts/build.js:32-33`: the comment cites spec §21, `BUDGET` becomes `780 * 1000`, and its log reports 1,000-byte KB, as size.js does. It stays a log line and size.js stays the gate. It measures all of `strata.js`, help included, so it warns early.
- **Follow-up tasks, proposed for the human to approve, not created:**
  - **0516 Smaller strata-ui: tokens from data and compact CSS.** It comes after 0515b and before 0505, which wires the kit into `strata.js`.
    - **Tokens.** `tools/tokens/generate.js` writes `tokens.js` as compact data plus a builder that makes `THEMES` and `TOKENS_CSS` at load, each theme block written once.
    - **CSS compaction.** A compaction step under `tools/`, outside the core line. `scripts/build.js` and `tools/ci/size.js` both apply it to `*_CSS` constants in the browser packages. `minify()` and `strata pack` output stay unchanged.
    - **Build.** The build renames each module before bundling.
    - **Measurement.** size.js's strata-graph and strata-ui lines then count CSS compacted, as the build ships it. `tools/ci/README.md` says so.
    - **Tests to write first:**
      - the compactor's unit tests: it keeps descendant combinators, `calc()` spaces, `+` and `~`, `and (`, strings, `url()`, and one space at `${}`;
      - a fixture test in `tools/test/ci.test.js` that size.js counts CSS compacted;
      - a test that the built `TOKENS_CSS` declares exactly what `tokens.css` declares, selector by selector, and that `THEMES` equals today's;
      - a browser test in all three engines that each element's compacted and source sheets give the same rules;
      - a check that no CSS literal sits outside a `*_CSS` constant;
      - a `tools/test/build.test.js` assertion that `strata.js` carries compacted CSS;
      - `tests/e2e` from `file://` on a dist built this way.
    - **Tests that stay as they are.** `minify.test.js` is unchanged. `generate.test.js` is unchanged; it regenerates the file.
    - **Baselines.** Every visual baseline must stay unchanged. If one changes, the task stops for the human.
    - **Expected result:** strata-ui −18 to −19 KB, strata-graph −1.5 KB, core line 0.
  - **0517 Offline startup benchmark.** It comes after 0505.
    - `tools/bench/startup.bench.js` opens `dist/strata.html` from `file://` in Chromium with CPU throttling, about 4×, which the task calibrates, as a stand-in for eng §15's reference machine.
    - It reports the median time to a mark the shell sets when it is first interactive, which the task defines.
    - `npm run bench` reports it, and 0704 checks it against 2 s.
    - Eng §15's paragraph names it as the measure of "Offline startup to interactive".
  - **Later, not proposed now:**
    - an ADR on loading mode panels and dock tabs on demand (option 4), before M08 begins;
    - core's budget ADR, before 0601.
- **Next review of this budget:**
  - at the end of M05 (after 0512), with 0517's first measure, or as soon as strata-ui passes 360 KB, whichever comes first;
  - again before M08, with option 4's ADR.

## Pros and cons of the options

### Option 1: move room from strata-graph and core

- Good, because it needs no spec change: two eng §15 rows, as ADRs 0014 to 0026 did.
- Bad, because only 3.1 KB can move, a fifth of one kit task, and strata-graph would have nothing left before 0506, 0509 and 0511. Core has 0.1 KB.

### Option 2: raise spec §21's cap and strata-ui's line

- Good, because it is the only option that fits M05 at every bottom-up estimate, for three edits to the docs and one to a test.
- Good, because the total stays one limit, now with its purpose stated.
- Bad, because it changes the product's startup budget, which spec §21 ties to being interactive in under 2 s, and nothing measures that yet (ADR 0014).
- Bad, because "every later growth could argue the same way" (ADR 0014). Without a measurement, the cap follows the code.

### Option 3: shrink with in-house tooling

- Good, because the app ships about 25 to 30 KB less script, and strata-graph gains 1.5 KB.
- Good, because it needs no dependency, no spec change, and no change to the minifier that packs user components.
- Bad, because the gain comes once: about 20 KB, one or two tasks' worth, against about 150 KB of M05 growth.
- Bad, because the token builder changes 0501's generated output, and compact CSS has been checked in Chromium only.

### Option 4: load mode panels on demand

- Good, because it is the only option whose room grows with the product: from R1, most new UI belongs to a mode or a dock tab.
- Good, because it follows spec §21's own Three.js clause and eng §4's script loader, which the 3D view needs anyway.
- Bad, because in M05 it buys 30 to 70 KB for a bundler chunk mode, a loader, a served dev path, loading states and three-engine `file://` tests.
- Bad, because a lazy chunk is still "UI" in spec §21's words. The row must say "loaded at startup" for the chunk to fall outside the cap.
- Bad, because scripts injected from `file://` have been checked in Chromium only.

### Option 5: CSS gets its own line

- Good, because strata-ui's code line drops by about 56 KB at once.
- Bad, because CSS for on-screen elements is parsed and applied before Strata is interactive, unlike help, which does nothing until `strata.help()` runs (ADR 0013). Startup bytes do not fall.
- Bad, because it needs about 50 literals moved, and at the mid estimate the code line still passes 220 KB in M05.

### Option 6: exceptions

- Good, because no guideline or spec changes now.
- Bad, because the exception grows with every task, to about 343 KB, and no owner task can bring back 120 KB. As ADR 0014 put it, an exception that only grows gives CI no limit to enforce.

### Option 7: trim or defer M05

- Good, because the budgets keep their numbers.
- Bad, because covering about 120 KB means dropping R0 features that spec §10 and the design system ask for. Deferring the avatar moves only 2 KB, inside R0.

## Decisions for the human

1. **Spec §21's cap.** Raise it to 780 KB, the sum of the three code lines. Recommended: yes. The alternatives are 800 KB, which leaves 20 KB unallocated for core's M06 ADR, or dropping the number from the spec and leaving the byte budgets to eng §15.
2. **What the cap counts.** The row says "core + UI loaded at startup". This changes no measure today, and lets a later ADR load panels on demand without another spec edit. Recommended: yes.
3. **strata-ui's budget.** Recommended: 400 KB. 380 KB fits M05's high estimate and R0's mid estimate with tooling, with little margin. 420 KB fits R0's high estimate, but would bind nowhere in R0.
4. **Task 0516, tokens from data and compact CSS**, including the change to 0501's generated `tokens.js`. Recommended: approve it, after 0515b and before 0505. It need not move ahead of 0515c: 0515c and 0515d fit under today's 220 KB.
5. **Task 0517, the offline startup benchmark**, after 0505, reported by `npm run bench` and checked by 0704. Chromium with CPU throttling stands in for the reference machine. Recommended: approve it.
6. **A parser for renaming.** Scope-aware renaming saves 1.5 KB of strata-ui and 2.8 KB of core, but needs acorn or eslint-scope as a direct dependency, or a large in-house job. Renaming top-level names per file shrinks the measure, not what ships. Recommended: neither now; weigh the parser in core's ADR.
7. **Options 4 and 5.** Recommended: no CSS line, and an ADR on loading mode panels on demand before M08.
8. **Review.** At the end of M05 with 0517's first measure, or when strata-ui passes 360 KB, whichever comes first; core's ADR before 0601. Recommended: yes.
9. **Interim.** If this ADR is still open when 0504c crosses 220 KB, 0504c records an exception under the rule in `tools/ci/README.md`, owned by 0516, which alone brings back about 19 KB. Recommended: decide before 0504c instead.
