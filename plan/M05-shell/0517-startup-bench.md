# 0517 Offline startup benchmark

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0505](../M05-shell/0505-app-shell.md) |

## Read first

- [ADR 0032 Budgets for the shell](../../docs/adr/0032-budgets-for-the-shell.md): accepted; its follow-up task 0517
- [Engineering §15 Performance budgets](../../docs/guidelines/engineering/15-performance-budgets.md): "Offline startup to interactive: 2 s", and the reference machine
- [Spec §21](../../docs/spec/21-security-non-functional-requirements-and-resolved-questions.md): the Startup row
- `tools/bench/` and `npm run bench`

## Goal

Measure the target spec §21's startup cap stands for, as ADR 0032 decided. The shell sets a performance mark when it is first interactive, which this task defines: the shell drawn, the canvas able to take input and the starter library listed. `tools/bench/startup.bench.js` opens `dist/strata.html` from `file://` in Chromium with CPU throttling, calibrated in this task (about 4×) as a stand-in for eng §15's reference machine, and reports the median time to that mark over several runs. `npm run bench` reports it, eng §15's paragraph names it as the measure of "Offline startup to interactive", and task 0704 checks it against 2 s.

## Before it starts

- **The human accepted ADR 0032** on 2026-12-28 and approved this task.

## Tests to write first

Write these tests first, in `tests/e2e/startup.spec.js` and `tools/test/bench.test.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] Opened from `file://` and served, the shell sets its interactive mark once, after the canvas takes input and the starter library is listed
- [ ] The startup benchmark reports a median time to the interactive mark over its runs, with the CPU throttling it used, and `npm run bench` lists it

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
