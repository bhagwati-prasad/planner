# strata-ui

The workspace: the view adapter between the model and strata-graph (headless) and the Web Components shell in `src/elements/`.

- Runs in: Browser
- Specification: spec §10, §18
- Entry point: `src/index.js`, the only file other packages may import (eng §4)
- Tests: `test/`; the Node tests (`*.test.js`) run with `npm test`, the browser specs (`*.spec.js`) with `npm run test:browser`, or one file with `npx playwright test packages/ui/test/element.spec.js`

## Design tokens

`tokens/tokens.json` is the one source of the design tokens (design system §3, §15, task 0501): primitives, the shared tokens (fonts, type, space, sizes, strokes, radii, motion, layers), and four themes, light, dark, and the contrast theme in its light and dark forms. `npm run generate:tokens` writes `tokens/tokens.css` and `src/tokens.js`, which exports `THEMES`, `BASE`, `TYPE`, `REDUCED_MOTION`, `FONTS` and `TOKENS_CSS`; `test/tokens.test.js` fails when either is out of date, and computes every text pairing against its contrast target. The shell adopts `TOKENS_CSS`, with the names its elements used before mapped onto the semantic tokens, so `data-theme` on the root element, or the system preference, restyles it at once. The build declares the five IBM Plex faces in `strata.css` and copies them to `dist/fonts/`.

## Elements

Every element of the shell extends `StrataElement` (`src/elements/base.js`, eng §11, task 0502). Its shadow root is open and cloned from the class's `static template` (by default one `.content` container, `part="content"`, which becomes `this.content`). It adopts the shared `BASE_CSS` and the class's `static css` as constructable stylesheets, and puts the design tokens on the document when it connects, so an element works on its own, outside `<strata-app>`. It gets the facade and the shell as properties, `el.strata` and `el.shell`; once it is in the page with both, it calls `subscribe(strata, shell)` and `update()`. Everything it registers through the returned functions, `listen(target, type, fn)` (an `AbortSignal` listener), `on(source, event, fn)` (the facade, the shell, strata-graph), `cleanup(fn)`, `frame(fn)` and `later(fn, ms)` is released when it leaves the page, and put back, it subscribes and renders again. `await this.wait(ms)` resolves to true after `ms`, or to false as soon as the element leaves, so code that waits, such as a transition or a replay, always goes on and can tidy up. `invalidate()` re-renders on the next frame. Properties a page sets before the element is defined go through its accessors when it connects, in the order of `static properties` (`config` first for `<strata-app>`). Moved into another document, it adopts its stylesheets there. Values only known while it runs, such as where a menu opens, go in its own stylesheet, `this.sheet`; `h()` refuses a `style` attribute, so the served CSP needs no `'unsafe-inline'`.

## Shell config

`shell.json` says which custom element fills each region of `<strata-app>` (`header`, `left`, `center`, `right`, `bottom`), which overlays it adds, and the titles of panels that show one (spec §18 "Swappable UI"). Swapping a panel is one line, such as `"right": ["my-inspector"]`, once the page defines `my-inspector`, then `npm run generate:shell`, which writes `src/shell-default.js`: a module, because a page opened from `file://` cannot fetch a JSON file. `src/shell-config.js` reads it: `readShellConfig(value)` checks a config, returning `{ ok: true, value }` or `{ ok: false, code: 'INVALID', details: { problems } }` (eng §14) that names every problem, including a key it does not know and a `schemaVersion` newer than `SHELL_SCHEMA_VERSION` (1); `DEFAULT_SHELL_CONFIG` is shell.json's. A page can also give a config of its own, `app.config = …` or `mountStrata(host, { strata, config })`, which is checked the same way and fails with INVALID. A `<strata-app>` keeps the facade it laid itself out with; another fails with INVALID. `test/fixtures/schema-v1/shell.json` keeps version 1 for a later migration.

