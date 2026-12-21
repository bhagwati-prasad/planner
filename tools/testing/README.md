# Test utilities

Shared helpers for tests (eng §18). Import them from `tools/testing/index.js`.

| Helper                                                                           | Use it for                                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `createFakeClock({ start })`                                                     | Time that moves only when the test moves it: `now()`, `advance(ms)`, `set(ms)`                                            |
| `createFakeScheduler({ clock })`                                                 | `setTimeout`, `setInterval` and their `clear…` in time order with no real waiting: `advance(ms)`, `runNext()`, `runAll()` |
| `createRandom(seed)`                                                             | A seeded PRNG (`uint32()`, `float()`, and the PRNG adapter's `nextU32()`, `next()`, `bytes(n)`), the same on every engine |
| `gen.int`, `float`, `bool`, `oneOf`, `string`, `array`, `record`, `tuple`, `map` | Generators for property tests; every one shrinks, including composites                                                    |
| `sample(generator, { seed, count })`                                             | A look at what a generator produces                                                                                       |
| `property(generators, predicate, { seed, runs })`                                | Checks a predicate on generated cases; on failure it shrinks the case and throws a `PropertyFailure` naming the seed      |
| `createFakeLogger()`                                                             | A logger that records `{ level, message, data }` in `entries` instead of printing                                        |
| `fixtures(import.meta.url)`                                                      | Loads `.strata` fixtures by name from the nearest `test/fixtures` folder                                                  |

```js
import { gen, property } from '../../../tools/testing/index.js'

property([gen.array(gen.int(0, 100))], list => [...list].reverse().reverse().join() === list.join())
```

A failing property prints the seed. Rerun with `STRATA_SEED=<seed> node --test <file>` to replay it; without `STRATA_SEED` the seed is fixed, so runs are reproducible.

## Browser tests

Playwright specs import `test` and `expect` from `tools/testing/playwright.js` instead of `@playwright/test`. `playwright.config.js` runs every spec in Chromium, Firefox and WebKit. The specs in `tests/e2e/` run twice per browser: once from the local server (`scripts/dev-server.js`, the same server as `strata serve`) and once from `file://`. `dist/` is rebuilt first.

| Fixture                                          | Use it for                                                                                                                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`                                           | `'served'` or `'file'`, set by the project                                                                                                                                            |
| `urlFor(path)`                                   | A repository path as a URL for the project's mode, such as `urlFor('dist/strata.html')`                                                                                               |
| `mount(tag, { module, attributes, properties })` | Opens the element harness (`browser/harness.html`), loads `module`, and mounts one `tag` element in `#host`. Resolves to its locator, and fails if the module does not define the tag |

Component specs go in `packages/<name>/test/components/*.spec.js`. They need the harness, which loads ES modules, so they run served only.

```js
import { test, expect } from '../../../../tools/testing/playwright.js'

test('counts clicks', async ({ mount }) => {
  const counter = await mount('test-counter', {
    module: '/tools/testing/browser/fixtures/test-counter.js',
  })
  await counter.getByRole('button').click()
  await expect(counter).toHaveText('Count: 1')
})
```

Package specs that need a harness of their own, such as strata-graph's `packages/graph/test/browser/harness.html`, go in `packages/<name>/test/*.spec.js` and also run served only.

### What UI code holds

`resources.js` exports `TRACK_RESOURCES`, a page script that keeps track of what code under `packages/ui/src` and `packages/graph/src` holds in the browser: event listeners, pending timers and animation frames, and observers still observing (task 0502, eng §11). It finds who registered each from the call stack, so the test runner's and the harness's own do not count. `window.trackedResources(element)` lists the listeners whose target can outlive the element (the window, the document, a target that is not a node, or a node in the page outside the element), counts as `own` the listeners on the element's own nodes in the page, so a test can see them pile up when it is mounted again, and counts the timers, frames and observers. Add it with `page.addInitScript(TRACK_RESOURCES)` before the page loads, as `csp.js`'s `RECORD_VIOLATIONS`, which records CSP violations. `packages/ui/test/element.spec.js` uses both, and `packages/graph/test/scene.spec.js` the tracker. Pending work counts only if code under those packages started it, so work a library such as d3 schedules for them counts too: strata-graph animates its zoom in frames of its own, which `destroy()` cancels, rather than with a d3 transition, whose scheduler outlives it by a frame.

### Accessibility

`axe.js` runs axe-core ([ADR 0027](../../docs/adr/0027-mpl-licence-for-development-dependencies.md)) on a page: add `AXE_SCRIPT` with `page.addInitScript({ path: AXE_SCRIPT })` before the page loads, so it runs under the page's own strict CSP, then `expect(await seriousViolations(page, '#host')).toEqual([])` checks eng §18's rule of no serious violations against WCAG 2.2 A and AA. axe walks open shadow roots. It assumes a white page where nothing paints, so the element harness paints the theme's canvas. `packages/ui/test/kit-controls.spec.js` uses it, with a test that it finds a field nothing names, so a browser where axe found nothing would fail.

### Fonts and visual snapshots

Both harnesses wait for `browser/fonts.js` to load IBM Plex from `vendor/plex` before they report ready, so text measures and renders the same on every machine. It fetches the font files and adds them as `FontFace`s made from their bytes, never through `@font-face`, so no stylesheet font holds a page's load event. In CI, Firefox sometimes never reports a served page's `load` event at all, even on pages without fonts, so `page.goto` in `playwright.js` waits for the page's own `document.readyState` instead (#18). A visual test is tagged `@visual` and compares a screenshot:

```js
test('the card in dark theme', { tag: '@visual' }, async ({ page }) => {
  await expect(page.locator('#host')).toHaveScreenshot('card-dark.png')
})
```

Visual tests run in Chromium only, the reference browser of eng §15, and allow eng §18's 0.1% pixel difference. Baselines are created or updated only after the human approves the screenshots (CLAUDE.md), so `playwright.config.js` sets `updateSnapshots: 'none'` and a missing baseline fails. Candidates must come from the Chromium build CI pins, which a contributor's machine may not have: start the **Candidate baselines** workflow (`.github/workflows/baselines.yml`) by hand with the spec's path. It runs `tools/ci/baselines.js`, which renders that spec's visual tests in Chromium with `--update-snapshots=all` (plain `--update-snapshots` keeps a file whose differences fall under Playwright's per-pixel tolerance, dark colours included), and uploads the spec's `-snapshots` folder as an artifact. Show the candidates, and commit them once approved. A machine with the pinned build can run the same script locally. The first are the node states of 0209 in `packages/graph/test/states.spec.js-snapshots/`.

Run one file with `npx playwright test path/to/file.spec.js`. Set `STRATA_BROWSERS=chromium` to limit a local run to the browsers you have installed; CI installs and runs all three.
