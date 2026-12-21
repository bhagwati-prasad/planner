# 0502 StrataElement base class and shell config

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | done | [0501](../M05-shell/0501-tokens-themes.md), [0115](../M01-core/0115-facade.md) |

## Read first

- [Engineering §11 Web Components and UI code](../../docs/guidelines/engineering/11-web-components-and-ui-code.md)
- [Spec §18 Headless operation](../../docs/spec/18-headless-operation.md): Swappable UI

## Goal

The base class (open shadow root, adopted token stylesheets, template cloning, auto-cleanup subscriptions) and `shell.json` mapping regions to elements.

## Tests to write first

Write these tests first, in `packages/ui/test/element.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [x] Disconnecting an element releases every subscription and listener
- [x] Swapping the inspector in `shell.json` changes the element with no code change
- [x] No element sets a `style` attribute, so the served CSP needs no `unsafe-inline`

## Done when

- [x] Every test above passes, and no test was weakened, skipped or deleted to get there
- [x] `npm run check` passes
- [x] New or changed public APIs have JSDoc, and facade methods have help metadata
- [x] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [x] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)

## Notes

- **The base class.** `StrataElement` (`packages/ui/src/elements/base.js`) clones its open shadow root from `static template` (one `.content`, `part="content"`, by default), adopts `static baseCss` and `static css`, and puts the design tokens on the document when it connects, so an element works on its own. With `strata` and `shell` and in the page, it calls `subscribe()` and `update()`; what it registers through `listen()` (an AbortSignal listener), `on()`, `cleanup()`, `frame()`, `later()` and `wait()` is released when it leaves, and put back it subscribes again. `wait(ms)` resolves to false as soon as the element leaves, so a transition, a replay or a toast always ends and tidies up. Values known only while it runs go in its own stylesheet, `this.sheet`; `h()` refuses `style`. Properties set before the element is defined go through its accessors, in the order of `static properties` (`config` first for `<strata-app>`), and an element moved through another document of its window adopts its stylesheets again, in `adoptedCallback`, or once it reaches a document with a window. Firefox gives an element moved into another window's document that window's prototype, so elements cannot work in another window there; the base class's style code reads the class it was made as, so an element's styles still follow it and adopting them does not throw, but subscribing and rendering go through the prototype and do not.
- **shell.json.** `packages/ui/shell.json` is the one source; `npm run generate:shell` writes it as `src/shell-default.js`, because a page opened from `file://` cannot fetch JSON. It has a `schemaVersion` and a migration table, empty for version 1, with `test/fixtures/schema-v1/shell.json` kept for the first migration (eng §8). `readShellConfig()` returns eng §14's `{ ok: false, code: 'INVALID', details: { problems } }`, naming every problem, a key it does not know included. As with 0501's `tokens.json`, it is the UI's own config, so it has no ADR. A `<strata-app>` keeps the facade it laid itself out with; another fails with INVALID.
- **What the disconnect test covers.** It counts what an element registers with the facade, the shell, the page and the browser's scheduler, found by call stack (`tools/testing/resources.js`). Listeners on the element's own nodes go with it, so they are left out of "released", and counted across a second and third mount to catch them piling up. For strata-app it also checks that the tracker sees a listener, a timer, a frame and an observer, so a browser whose stacks it could not read would fail rather than pass. Errors nothing caught fail every test.
- **Motion in the tests.** `test.use({ reducedMotion })` did not reach the page in these projects, so `open()` sets it with `page.emulateMedia`, as the other specs do. The disconnect test runs with motion, so an element leaves while a drill-in transition runs.
- **strata-graph's zoom and tokens.** The canvas now destroys its diagram when it leaves the page, which showed that a d3 zoom transition outlived `destroy()`, ticking on the removed SVG and keeping d3's scheduler awake. The graph now animates its zoom along d3's `interpolateZoom` path in frames of its own, which `destroy()`, the next `setTransform()` and a pan, wheel or pinch the user starts cancel, as they would stop a d3 transition; each frame asks for the next before it moves the view, so a `transform` listener can stop it. `restingTransform` is where a running zoom ends. `destroy()` also ends a request dot on its way, resolving its promise. `packages/graph/test/scene.spec.js` covers each. The canvas keeps its viewport, where a zoom was going if one was under way, and the diagram's options, such as routing, across a reconnect.
- **The style test.** It checks the whole app after its deferred renders, with the inspector showing a node, and excludes strata-graph's SVG, which eng §12 lets draw with the CSSOM. The new lint rule `strata/no-style-attribute` covers `packages/ui/src` paths a run cannot reach.
- **Tests written after their code.** The context menu's position, the late-defined inspector, the drill-in guard, `wait()`'s values and `setTransform()` stopping a zoom cover code written before them; a second review found the last three untested, and each now fails with its code removed or changed.
- **Tests I corrected before green.** The disconnect test first compared listeners on the element's own nodes, which differ on a remount that draws one more node; it now leaves them out of "released" and compares them between two equal mounts. The first review found that `exercise()` selected a node inside the Orders composite, which the root canvas never shows; it now selects the gateway and drills in and out. The gesture test first expected a pinch to leave the zoom below 150%, but d3 makes a Ctrl+wheel ten times a plain one, so it now checks the view stopped short of the zoom's end. CI showed that the test moving an element into an iframe's document could not pass in Firefox, which swaps the element's prototype; with the human's approval the cross-window test now reads only the element's styles after the move, never its class's members, and new tests move the element through documents with no window, which fails without `adoptedCallback`, and give it another prototype, as Firefox does, to pin the base class's style code.
- **Left for later.** The other elements still build their skeletons with `h()` and expose only `part="content"` (eng §11 templates and parts: the kit tasks 0503–0504). The dock's `count` event is not yet `strata:count-changed` with `bubbles` and `composed` (eng §5). `menu.js` holds two elements, panel titles are English only, and the app keeps the theme in `localStorage`. Files outside this change still lack `// @ts-check`. Elements do not yet use the semantic token names directly (0503).
- **Sizes.** strata-ui is 106.2 KB of 220 KB and strata-graph 111.4 KB of 115 KB.

