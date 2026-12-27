# strata-ui

The workspace: the view adapter between the model and strata-graph (headless) and the Web Components shell in `src/elements/`.

- Runs in: Browser
- Specification: spec §10, §18
- Entry point: `src/index.js`, the only file other packages may import (eng §4)
- Tests: `test/`; the Node tests (`*.test.js`) run with `npm test`, the browser specs (`*.spec.js`) with `npm run test:browser`, or one file with `npx playwright test packages/ui/test/element.spec.js`

## Design tokens

`tokens/tokens.json` is the one source of the design tokens (design system §3, §15, task 0501): primitives, the shared tokens (fonts, type, space, sizes, strokes, radii, motion, layers), and four themes, light, dark, and the contrast theme in its light and dark forms. `npm run generate:tokens` writes `tokens/tokens.css` and `src/tokens.js`, which exports `THEMES`, `BASE`, `TYPE`, `REDUCED_MOTION`, `FONTS` and `TOKENS_CSS`; `test/tokens.test.js` fails when either is out of date, and computes every text pairing against its contrast target. The shell adopts `TOKENS_CSS`, with the names its elements used before mapped onto the semantic tokens, so `data-theme` on the root element, or the system preference, restyles it at once. The build declares the five IBM Plex faces in `strata.css` and copies them to `dist/fonts/`.

## Elements

Every element of the shell extends `StrataElement` (`src/elements/base.js`, eng §11, task 0502). Its shadow root is open and cloned from the class's `static template` (by default one `.content` container, `part="content"`, which becomes `this.content`). It adopts the shared `BASE_CSS` and the class's `static css` as constructable stylesheets, and puts the design tokens on the document when it connects, so an element works on its own, outside `<strata-app>`. It gets the facade and the shell as properties, `el.strata` and `el.shell`; once it is in the page with both, it calls `subscribe(strata, shell)` and `update()`. Everything it registers through the returned functions, `listen(target, type, fn)` (an `AbortSignal` listener), `on(source, event, fn)` (the facade, the shell, strata-graph), `cleanup(fn)`, `frame(fn)` and `later(fn, ms)` is released when it leaves the page, and put back, it subscribes and renders again. `await this.wait(ms)` resolves to true after `ms`, or to false as soon as the element leaves, so code that waits, such as a transition or a replay, always goes on and can tidy up. `invalidate()` re-renders on the next frame. Properties a page sets before the element is defined go through its accessors when it connects, in the order of `static properties` (`config` first for `<strata-app>`). Moved into another window's document, it adopts its stylesheets there; moved through a document with no window, such as one a page builds DOM in, it adopts them again when it comes back. Firefox gives an element moved into another window's document that window's prototype, so its own methods and properties are gone there, and only its styles follow it. Values only known while it runs, such as where a menu opens, go in its own stylesheet, `this.sheet`; `h()` refuses a `style` attribute, so the served CSP needs no `'unsafe-inline'`.

## Kit

`src/elements/kit/` holds the UI kit's controls (task 0503, design system §7, [ADR 0028](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md)): `<strata-button>`, `<strata-input>`, `<strata-unit-input>`, `<strata-checkbox>`, `<strata-switch>`, `<strata-segmented>` and `<strata-slider>`. Import `src/elements/kit/index.js` to define them; the app's shell starts using them in 0505. Each extends `KitControl` (`src/elements/kit/control.js`), a standalone `StrataElement` that needs neither the facade nor the shell, and each:

- takes its settings as attributes (`variant`, `size`, `label`, `value`, `quantity`, `unit`, `min`, `max`, `step` and so on) and its value as the `value` property, or `checked` for the checkbox and switch;
- reports the value it commits as `strata:value-changed`, with `{ value }` as its detail, bubbling out of its shadow root;
- with `disabled`, stays focusable and visible, ignores activation, and gives its `reason` as its tooltip and accessible description, never a `title`;
- keeps the keys it handles from the app's shortcuts (design system §9).

The unit input stores canonical values (eng §8): it reads what is typed with the facade's `parseQuantity`, so `2s` in a millisecond field stores 2000 and shows `2,000 ms`. The select, combobox, unit dropdown and icon button are task 0515, the icons 0514 and the distribution input 0513.

The kit's overlays (task 0504a, [ADR 0029](../../docs/adr/0029-overlays-in-the-top-layer.md)) stay in the tree where the page puts them and render in the browser's top layer, so no panel clips them:

- `<strata-popover for="id" label="…">` is a non-modal dialog opened by clicks on the element in its own tree whose id is `for`, below it or above it when there is no room. It has `open`, `show()`, `hide()` and `toggle()`; it takes focus, and closes on Escape, a press outside it or focus leaving it, giving focus back to its trigger. Popovers nest.
- `<strata-tooltip for="id" shortcut="Ctrl+S">` describes its anchor, or the element given as `anchor`: shown after 500 ms of hover or at once on keyboard focus, hidden 100 ms after, or on Escape. It is always the anchor's accessible description. A page's tooltip on a kit control shows the control's disabled reason in place of its text, with its shortcut.
- `kit/layer.js` is what later overlays build on. An overlay is `{ surface, anchor, dismiss, returnTo, modal }`. A non-modal one's `surface` has `popover="manual"`; a modal one's is a `<dialog>`, opened with `showModal()`. `open()` and `close()` add it to and take it from the document's stack. Escape closes the topmost, and gives focus back only if it closed. A press closes the overlays it is outside of, but never a modal or anything beneath the topmost modal. Opening a modal dismisses the non-modal overlays outside it, with the reason `'modal'`, and `open()` returns them. `follow()` keeps an overlay placed against its anchor with `kit/place.js`, through its own stylesheet.

Task 0504b adds the shell's containers ([ADR 0030](../../docs/adr/0030-dialog-tabs-and-count-badge.md)):

- `<strata-dialog label="…" size="sm|md|lg">` is a modal dialog on the layer's modal path, 480, 640 or 800 px wide. It has `show()`, `close()` and `open`. Its content is its body; `slot="footer"` buttons come before the `slot="primary"` one, rightmost. Tab stays inside it, keys never reach the app, and focus returns to where it was when it opened. Marked `unsaved`, Escape asks before discarding and never discards. `show({ returnTo })` takes where focus goes back for a dialog opened from code, and throws `INVALID` if the dialog is not in the page or renders nothing. A scroller inside a dialog needs `tabindex="0"`, as axe asks, to be a Tab stop the dialog wraps between: engines differ on whether one without is.
- `<strata-tabs label="…" value="…">` holds `<strata-tab value label count disabled reason>` children, each one's content being its panel. Selection follows focus and is reported as `strata:value-changed`. With `panels="none"`, for mode tabs, there are no panels and Enter or Space selects. The strip scrolls when it overflows, and the page sets its height on `::part(tablist)`.
- `<strata-badge count="3">` is a neutral count pill that shows `99+` over 99 and nothing at zero; a tab with one is named "Problems, 3".
- `kit/roving.js` is the roving tab stop that `strata-segmented` and `strata-tabs` share, and `kit/focus.js` lists the elements Tab reaches through shadow roots and slots.

Task 0514 adds the interface icons (design system §13): `<strata-icon name="search">` draws from the in-house sprite in `kit/icons.js`, bundled with the code, so `file://` pages never fetch a sprite file. Icons are 16 px, or 20 px with `size="20"` for the top bar, with a 1.5 px round stroke in the current text colour. With a `label` an icon is an image of that name; without one it is hidden from assistive technology. The set so far: `check`, `chevron-down`, `close`, `search`, and the status icons `info`, `success`, `warning` and `danger`.

## Shell config

`shell.json` says which custom element fills each region of `<strata-app>` (`header`, `left`, `center`, `right`, `bottom`), which overlays it adds, and the titles of panels that show one (spec §18 "Swappable UI"). Swapping a panel is one line, such as `"right": ["my-inspector"]`, once the page defines `my-inspector`, then `npm run generate:shell`, which writes `src/shell-default.js`: a module, because a page opened from `file://` cannot fetch a JSON file. `src/shell-config.js` reads it: `readShellConfig(value)` checks a config, returning `{ ok: true, value }` or `{ ok: false, code: 'INVALID', details: { problems } }` (eng §14) that names every problem, including a key it does not know and a `schemaVersion` newer than `SHELL_SCHEMA_VERSION` (1); `DEFAULT_SHELL_CONFIG` is shell.json's. A page can also give a config of its own, `app.config = …` or `mountStrata(host, { strata, config })`, which is checked the same way and fails with INVALID. A `<strata-app>` keeps the facade it laid itself out with; another fails with INVALID. `test/fixtures/schema-v1/shell.json` keeps version 1 for a later migration.

