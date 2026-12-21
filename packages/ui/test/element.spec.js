// @ts-check
// The shell's base element and its config (task 0502, eng §11, spec §18 "Swappable UI"):
// disconnecting any element releases everything it registered, a one-line change in shell.json
// swaps the inspector with no code change, and no element styles itself with a style attribute,
// so the served CSP needs no 'unsafe-inline'. Elements run in the element harness, served under
// the CSP of eng §16.
import { readFileSync } from 'node:fs'
import { test, expect, HARNESS } from '../../../tools/testing/playwright.js'
import { RECORD_VIOLATIONS, strictCsp } from '../../../tools/testing/csp.js'
import { TRACK_RESOURCES } from '../../../tools/testing/resources.js'
import { generateShellModule } from '../../../tools/shell/generate.js'

const SHELL_JSON = JSON.parse(readFileSync(new URL('../shell.json', import.meta.url), 'utf8'))
const FIXTURES = '/packages/ui/test/element-fixtures.js'

/** Every element the default shell config places, and strata-app, which places them. */
const TAGS = [...Object.values(SHELL_JSON.regions).flat(), ...SHELL_JSON.overlays, 'strata-app']

/** Errors thrown in each page and not caught, such as a handler's or a disposer's. */
const pageErrors = new WeakMap()

/**
 * Opens the element harness, served under the CSP of eng §16, recording CSP violations, errors
 * nothing caught, and what UI code registers with the browser. Motion is reduced unless asked
 * for, so drilling in and out shows at once.
 * @param {import('@playwright/test').Page} page
 * @param {{ motion?: boolean }} [options]
 */
async function open(page, { motion = false } = {}) {
  /** @type {string[]} */
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', err => errors.push(err.message))
  await page.emulateMedia({
    colorScheme: 'light',
    reducedMotion: motion ? 'no-preference' : 'reduce',
  })
  await page.addInitScript(RECORD_VIOLATIONS)
  await page.addInitScript(TRACK_RESOURCES)
  const response = await page.goto(HARNESS)
  expect(response?.headers()['content-security-policy']).toBe(strictCsp())
  await page.waitForFunction(() => /** @type {any} */ (window).harnessReady === true)
}

// Handlers and disposers that throw are reported on a later task (eng §14), so they show here.
test.afterEach(async ({ page }) => {
  await page.evaluate(() => 0)
  expect(pageErrors.get(page) ?? [], 'errors nothing caught').toEqual([])
})

for (const tag of TAGS)
  test(`disconnecting ${tag} releases every subscription and listener, and cancels its frames and timers`, async ({
    page,
  }) => {
    // With motion, so exercise() leaves a drill-in transition running when the element leaves.
    await open(page, { motion: true })
    const result = await page.evaluate(
      async ({ tag, fixtures }) => {
        const f = await import(fixtures)
        const w = /** @type {any} */ (window)
        const s = await f.shop()
        const host = /** @type {HTMLElement} */ (document.getElementById('host'))
        const el = f.make(tag, s.strata)
        /** What the element holds: subscriptions to the facade and the shell, and in the browser outside itself. */
        const held = () => ({ ...f.live, ...w.trackedResources(el) })
        const before = held()

        // Everything here runs in one task, so no frame or timer fires before the checks.
        host.append(el)
        f.exercise(el, s)
        const mounted = held()
        el.remove()
        const removed = held()
        host.append(el)
        const remounted = held()
        el.remove()
        host.append(el)
        const thrice = held()
        el.remove()
        return { before, mounted, removed, remounted, thrice, again: held() }
      },
      { tag, fixtures: FIXTURES }
    )
    // The element's own nodes, and the listeners on them, go with it; what it registered on the
    // facade, the shell, the page and the browser's scheduler must be released.
    expect(result.removed, 'after the element is removed').toEqual(result.before)
    expect(
      result.mounted.strata + result.mounted.shell,
      'it subscribes while mounted'
    ).toBeGreaterThan(result.before.strata + result.before.shell)
    const subscriptions = (/** @type {any} */ r) => ({
      strata: r.strata,
      shell: r.shell,
      listeners: r.listeners,
    })
    expect(subscriptions(result.remounted), 'mounted again, it subscribes again').toEqual(
      subscriptions(result.mounted)
    )
    expect(
      { ...subscriptions(result.thrice), own: result.thrice.own },
      'mounted a third time, nothing it listens to has piled up, on its own nodes either'
    ).toEqual({ ...subscriptions(result.remounted), own: result.remounted.own })
    expect(result.again, 'and removed again, it releases them again').toEqual(result.before)
    if (tag === 'strata-app') {
      // The tracker sees each kind of thing in this browser: the app's shortcut listener, the
      // toast's timer, the renders exercise() scheduled and the canvas's resize observer.
      expect(result.mounted.listeners).toContain('document keydown')
      expect(result.mounted.timers).toBeGreaterThan(0)
      expect(result.mounted.frames).toBeGreaterThan(0)
      expect(result.mounted.observers).toBeGreaterThan(0)
    }
  })

test('swapping the inspector in shell.json changes the element with no code change', async ({
  page,
}) => {
  // The one-line change, through the same generator npm run generate:shell runs.
  const json = structuredClone(SHELL_JSON)
  json.regions.right = ['test-inspector']
  const body = await generateShellModule(json)
  await page.route('**/packages/ui/src/shell-default.js', route =>
    route.fulfill({ contentType: 'text/javascript; charset=utf-8', body })
  )
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    f.ui.define(
      'test-inspector',
      class extends f.ui.StrataElement {
        update() {
          this.content.textContent = `Inspecting ${this.strata.project.name}`
        }
      }
    )
    const app = f.ui.mountStrata(document.getElementById('host'), { strata: s.strata })
    const right = [...app.shadowRoot.querySelector('[data-region="right"]').children]
    return {
      tags: right.map(el => el.localName),
      text: right[0]?.shadowRoot?.textContent,
      given: right.every(
        (/** @type {any} */ el) => el.shell === app.shell && el.strata === s.strata
      ),
      stock: f.everyElement(app.shadowRoot).filter(el => el.localName === 'strata-inspector')
        .length,
    }
  }, FIXTURES)
  expect(result).toEqual({
    tags: ['test-inspector'],
    text: 'Inspecting Shop',
    given: true,
    stock: 0,
  })
})

test('no element sets a style attribute, so the served CSP needs no unsafe-inline', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const app = f.ui.mountStrata(document.getElementById('host'), { strata: s.strata })
    f.exercise(app, s)
    app.shell.notify('Failed', 'error')
    app.shell.emit('toggle-theme')
    // The renders exercise() deferred, such as the inspector's form for the gateway, run first.
    await f.frames()
    const inspector = f.everyElement(app.shadowRoot).find(el => el.localName === 'strata-inspector')
    const all = f.everyElement(app.shadowRoot)
    // strata-graph draws with the CSSOM inside its own SVG and minimap (eng §12), which the CSP
    // allows; the shell's elements style themselves only with adopted stylesheets (eng §11).
    const graph = (/** @type {Element} */ el) => !!el.closest('.sg-root, .sg-minimap')
    const roots = [app, ...all].map(el => el.shadowRoot).filter(Boolean)
    return {
      violations: /** @type {any} */ (window).cspViolations,
      styled: all
        .filter(el => el.hasAttribute('style') && !graph(el))
        .map(el => `${el.localName}: ${el.getAttribute('style')}`),
      styleTags: all.filter(el => el.localName === 'style').length,
      bare: roots.filter(root => !root.adoptedStyleSheets.length).map(root => root.host.localName),
      inspecting: /** @type {any} */ (inspector)?.shadowRoot.textContent.includes('Gateway'),
    }
  }, FIXTURES)
  expect(result).toEqual({
    violations: [],
    styled: [],
    styleTags: 0,
    bare: [],
    inspecting: true,
  })
})

test('an element that needs no facade, such as a kit control, renders once it is in the page', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const counts = { subscribed: 0, released: 0 }
    f.ui.define(
      'test-standalone',
      class extends f.ui.StrataElement {
        static standalone = true
        subscribe() {
          counts.subscribed++
          return [() => counts.released++]
        }
        update() {
          this.content.textContent = 'Ready'
        }
      }
    )
    const el = /** @type {any} */ (document.createElement('test-standalone'))
    const before = el.shadowRoot.textContent
    document.getElementById('host')?.append(el)
    const shown = el.shadowRoot.textContent
    el.remove()
    return { before, shown, ...counts }
  }, FIXTURES)
  expect(result).toEqual({ before: '', shown: 'Ready', subscribed: 1, released: 1 })
})

test('h() refuses a style attribute', async ({ page }) => {
  await open(page)
  const code = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    try {
      f.ui.h('p', { style: 'color: red' })
      return 'none'
    } catch (err) {
      return /** @type {any} */ (err).code
    }
  }, FIXTURES)
  expect(code).toBe('INVALID')
})

test('an element mounted on its own adopts the design tokens', async ({ page }) => {
  await open(page)
  const colour = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const tree = f.make('strata-tree', s.strata)
    document.getElementById('host')?.append(tree)
    return getComputedStyle(tree).getPropertyValue('--st-color-text-primary').trim()
  }, FIXTURES)
  expect(colour.toUpperCase()).toBe('#1B1F25')
})

test("an element's shadow root is cloned from its class template", async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const template = document.createElement('template')
    template.innerHTML = '<header part="title"></header><div class="content" part="content"></div>'
    f.ui.define(
      'test-templated',
      class extends f.ui.StrataElement {
        static template = template
      }
    )
    const [a, b] = [
      document.createElement('test-templated'),
      document.createElement('test-templated'),
    ]
    const parts = (/** @type {any} */ el) =>
      [...el.shadowRoot.querySelectorAll('[part]')].map(n => n.getAttribute('part'))
    return {
      parts: parts(a),
      own: a.shadowRoot.querySelector('header') !== b.shadowRoot.querySelector('header'),
      content: /** @type {any} */ (a).content === a.shadowRoot?.querySelector('.content'),
    }
  }, FIXTURES)
  expect(result).toEqual({ parts: ['title', 'content'], own: true, content: true })
})

test('properties set before an element is defined reach it when it is defined', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    // An inspector whose module loads after the app has placed it (spec §18).
    const app = f.ui.mountStrata(host, {
      strata: s.strata,
      config: {
        ...f.ui.DEFAULT_CONFIG,
        regions: { ...f.ui.DEFAULT_CONFIG.regions, right: ['test-late-inspector'] },
      },
    })
    f.ui.define(
      'test-late-inspector',
      class extends f.ui.StrataElement {
        update() {
          this.content.textContent = `Inspecting ${this.strata.project.name}`
        }
      }
    )
    const inspector = app.shadowRoot.querySelector('test-late-inspector')
    // An app given its config and facade before its own module loads.
    const late = /** @type {any} */ (document.createElement('test-late-app'))
    late.config = { schemaVersion: 1, regions: { center: ['strata-canvas'] } }
    late.strata = s.strata
    host.append(late)
    f.ui.define('test-late-app', class extends f.ui.StrataApp {})
    return {
      text: inspector.shadowRoot.textContent,
      given: inspector.shell === app.shell && inspector.strata === s.strata,
      regions: [...late.shadowRoot.querySelectorAll('[data-region]')].map(r => r.dataset.region),
      shadowed: ['config', 'shell', 'strata'].filter(name => Object.hasOwn(late, name)),
    }
  }, FIXTURES)
  expect(result).toEqual({
    text: 'Inspecting Shop',
    given: true,
    regions: ['center'],
    shadowed: [],
  })
})

test('strata-app refuses a config with problems, naming them', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const app = /** @type {any} */ (document.createElement('strata-app'))
    try {
      app.config = { schemaVersion: 1, regions: { middle: ['strata-tree'] } }
      return null
    } catch (err) {
      const e = /** @type {any} */ (err)
      return {
        code: e.code,
        problems: e.details.problems,
        kept: app.config === f.ui.DEFAULT_CONFIG,
      }
    }
  }, FIXTURES)
  expect(result?.code).toBe('INVALID')
  expect(result?.problems.join('\n')).toMatch(/'middle' is not a region/)
  expect(result?.kept).toBe(true)
})

test('strata-app keeps the facade it laid itself out with', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const other = await f.shop()
    const app = f.ui.mountStrata(document.getElementById('host'), { strata: s.strata })
    const shell = app.shell
    let code = null
    try {
      app.strata = other.strata
    } catch (err) {
      code = /** @type {any} */ (err).code
    }
    app.strata = s.strata
    return { code, shell: app.shell === shell, strata: app.strata === s.strata }
  }, FIXTURES)
  expect(result).toEqual({ code: 'INVALID', shell: true, strata: true })
})

test('the context menu opens where it is asked, inside the window', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const menu = f.make('strata-context-menu', s.strata)
    document.getElementById('host')?.append(menu)
    const surface = menu.shadowRoot.querySelector('[role="menu"]')
    const openAt = (/** @type {number} */ clientX, /** @type {number} */ clientY) => {
      menu.shell.openContextMenu({ id: null, kind: null, clientX, clientY, x: 0, y: 0 })
      const { left, top } = getComputedStyle(surface)
      return { left, top }
    }
    const at = openAt(40, 50)
    const corner = openAt(innerWidth - 5, innerHeight - 5)
    const rect = surface.getBoundingClientRect()
    return { at, corner, inside: rect.right <= innerWidth && rect.bottom <= innerHeight }
  }, FIXTURES)
  expect(result.at).toEqual({ left: '40px', top: '50px' })
  expect(result.corner).not.toEqual({ left: '40px', top: '50px' })
  expect(result.inside).toBe(true)
})

test('an element moved through another document of its window keeps its styles', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    f.ui.define(
      'test-moved',
      class extends f.ui.StrataElement {
        static css = '.content { margin-left: 3px; }'
      }
    )
    const el = /** @type {any} */ (document.createElement('test-moved'))
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const styles = () => {
      const style = getComputedStyle(el.content)
      return { left: style.marginLeft, top: style.marginTop }
    }
    host.append(el)
    el.sheet.replaceSync('.content { margin-top: 5px; }')
    // Into a document with no window, such as one a page builds DOM in, and back.
    document.implementation.createHTMLDocument('').body.append(el)
    host.append(el)
    const through = styles()
    // Adopted by a parsed document without going into it, and back.
    new DOMParser().parseFromString('<p></p>', 'text/html').adoptNode(el)
    host.append(el)
    const adopted = styles()
    el.sheet.replaceSync('.content { margin-top: 9px; }')
    return { through, adopted, changed: styles().top }
  }, FIXTURES)
  expect(result).toEqual({
    through: { left: '3px', top: '5px' },
    adopted: { left: '3px', top: '5px' },
    changed: '9px',
  })
})

test('an element moved into another window and back keeps its styles', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    f.ui.define(
      'test-travelling',
      class extends f.ui.StrataElement {
        static css = '.content { margin-left: 3px; }'
      }
    )
    const el = /** @type {any} */ (document.createElement('test-travelling'))
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    host.append(el)
    el.sheet.replaceSync('.content { margin-top: 5px; }')
    // Firefox gives an element moved into another window's document that window's prototype, so
    // after a move this reads only what every element has, never its class's members.
    const content = /** @type {Element} */ (el.shadowRoot.querySelector('.content'))
    const styles = (/** @type {Window} */ view) => {
      const style = view.getComputedStyle(content)
      return { left: style.marginLeft, top: style.marginTop }
    }
    const frame = document.createElement('iframe')
    host.append(frame)
    const view = /** @type {Window} */ (frame.contentWindow)
    view.document.body.append(el)
    const there = styles(view)
    host.append(el)
    return { there, back: styles(window) }
  }, FIXTURES)
  expect(result).toEqual({
    there: { left: '3px', top: '5px' },
    back: { left: '3px', top: '5px' },
  })
})

test('an element whose class an engine dropped on a move still adopts its styles', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    f.ui.define(
      'test-reclassed',
      class extends f.ui.StrataElement {
        static css = '.content { margin-left: 3px; }'
      }
    )
    const el = /** @type {any} */ (document.createElement('test-reclassed'))
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    host.append(el)
    el.sheet.replaceSync('.content { margin-top: 5px; }')
    // Firefox gives an element moved into another window's document that window's prototype.
    Object.setPrototypeOf(el, HTMLElement.prototype)
    document.implementation.createHTMLDocument('').body.append(el)
    host.append(el)
    const style = getComputedStyle(el.content)
    return { left: style.marginLeft, top: style.marginTop }
  }, FIXTURES)
  expect(result).toEqual({ left: '3px', top: '5px' })
})

test('the canvas keeps its view and options when it leaves the page and comes back', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const canvas = f.make('strata-canvas', s.strata)
    host.append(canvas)
    canvas.graph.setTransform({ x: -120, y: 40, k: 0.5 })
    await canvas.shell.run('view.routing.curved')
    canvas.remove()
    host.append(canvas)
    return {
      transform: canvas.graph.transform,
      routing: canvas.graph.options.routing,
      zoom: canvas.shadowRoot.querySelector('.zoom').textContent,
    }
  }, FIXTURES)
  expect(result).toEqual({
    transform: { x: -120, y: 40, k: 0.5 },
    routing: 'curved',
    zoom: '50%',
  })
})

test('a toast showing when the app leaves the page goes with it', async ({ page }) => {
  await open(page)
  const toasts = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const app = f.ui.mountStrata(host, { strata: s.strata })
    app.shell.notify('Saved')
    app.remove()
    host.append(app)
    await f.settle()
    return app.shadowRoot.querySelectorAll('.toast').length
  }, FIXTURES)
  expect(toasts).toBe(0)
})

test('an export started just before the canvas leaves the page still frees its file', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const canvas = f.make('strata-canvas', s.strata)
    document.getElementById('host')?.append(canvas)
    /** @type {string[]} */
    const clicked = []
    /** @type {string[]} */
    const revoked = []
    HTMLAnchorElement.prototype.click = function () {
      clicked.push(this.href)
    }
    const revoke = URL.revokeObjectURL
    URL.revokeObjectURL = url => {
      revoked.push(url)
      revoke.call(URL, url)
    }
    await canvas.download('svg')
    canvas.remove()
    await f.settle()
    return { clicked, revoked }
  }, FIXTURES)
  expect(result.clicked).toHaveLength(1)
  expect(result.revoked).toEqual(result.clicked)
})

test('a replay stops when the canvas leaves the page', async ({ page }) => {
  await open(page)
  const state = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const canvas = f.make('strata-canvas', s.strata)
    document.getElementById('host')?.append(canvas)
    const message = { id: 'm1', kind: 'request', edge: 'not-drawn' }
    const replay = canvas.animateRun({
      trace: [
        { atUs: 5000, event: 'sent', message },
        { atUs: 6000, event: 'received', message },
      ],
    })
    let state = 'pending'
    replay.then(
      () => (state = 'finished'),
      () => (state = 'failed')
    )
    canvas.remove()
    await f.settle()
    return state
  }, FIXTURES)
  expect(state).toBe('finished')
})

test('a canvas that leaves the page while drilling in shows the system it entered when it comes back', async ({
  page,
}) => {
  await open(page, { motion: true })
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const canvas = f.make('strata-canvas', s.strata)
    host.append(canvas)
    await f.frames()
    // The zoom into Orders starts; the canvas leaves and comes back before it ends.
    s.strata.nav.enter(s.orders)
    canvas.remove()
    host.append(canvas)
    await f.frames()
    const entered = { nodes: canvas.graph.stats.nodes, crumbs: f.crumbs(canvas) }
    s.strata.nav.up()
    await f.frames()
    return { entered, up: f.crumbs(canvas) }
  }, FIXTURES)
  expect(result.entered.crumbs).toEqual(['Shop', 'Orders'])
  expect(result.entered.nodes).toBeGreaterThan(0)
  expect(result.up).toEqual(['Shop'])
})

test('a canvas that leaves the page part way into a system keeps the view of the one it left', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, { motion: true })
  const root = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const canvas = f.make('strata-canvas', s.strata)
    document.getElementById('host')?.append(canvas)
    await f.frames()
    const w = /** @type {any} */ (window)
    w.t = { s, canvas }
    const root = canvas.graph.transform
    s.strata.nav.enter(s.orders)
    return root
  }, FIXTURES)
  // Part way through the zoom into Orders, the canvas leaves and comes back, then goes up.
  await page.clock.runFor(100)
  await page.evaluate(() => {
    const { s, canvas } = /** @type {any} */ (window).t
    canvas.remove()
    document.getElementById('host')?.append(canvas)
    s.strata.nav.up()
  })
  await page.clock.runFor(1000)
  const back = await page.evaluate(() => /** @type {any} */ (window).t.canvas.graph.transform)
  expect(back).toEqual(root)
})

test('a canvas that leaves the page while zooming back out keeps the view it was going to', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, { motion: true })
  const root = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const s = await f.shop()
    const canvas = f.make('strata-canvas', s.strata)
    document.getElementById('host')?.append(canvas)
    await f.frames()
    const w = /** @type {any} */ (window)
    w.t = { s, canvas }
    const root = canvas.graph.transform
    s.strata.nav.enter(s.orders)
    return root
  }, FIXTURES)
  await page.clock.runFor(500)
  await page.evaluate(() => /** @type {any} */ (window).t.s.strata.nav.up())
  // Part way through the zoom back out, the canvas leaves and comes back.
  await page.clock.runFor(100)
  await page.evaluate(() => {
    const { canvas } = /** @type {any} */ (window).t
    canvas.remove()
    document.getElementById('host')?.append(canvas)
  })
  await page.clock.runFor(1000)
  const back = await page.evaluate(() => /** @type {any} */ (window).t.canvas.graph.transform)
  expect(back).toEqual(root)
})

test('a canvas that leaves the page while a token travels ends the replay and its frames', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const w = /** @type {any} */ (window)
    const s = await f.shop()
    const canvas = f.make('strata-canvas', s.strata)
    const before = w.trackedResources(canvas)
    document.getElementById('host')?.append(canvas)
    await f.frames()
    const edge = canvas.shadowRoot.querySelector('g.sg-edge').dataset.id
    const message = { id: 'm1', kind: 'request', edge }
    let state = 'pending'
    canvas
      .animateRun({
        trace: [
          { atUs: 0, event: 'sent', message },
          { atUs: 8000, event: 'received', message },
        ],
      })
      .then(
        () => (state = 'finished'),
        () => (state = 'failed')
      )
    await new Promise(resolve => requestAnimationFrame(resolve))
    const travelling = w.trackedResources(canvas).frames
    canvas.remove()
    const left = w.trackedResources(canvas)
    await f.settle()
    return {
      travelling,
      left: { frames: left.frames, timers: left.timers },
      before: { frames: before.frames, timers: before.timers },
      state,
    }
  }, FIXTURES)
  expect(result.travelling, 'the token is on its way').toBeGreaterThan(0)
  expect(result.left).toEqual(result.before)
  expect(result.state).toBe('finished')
})

test('wait() resolves to true when its time passes, to false when the element leaves, and at once outside the page', async ({
  page,
}) => {
  await page.clock.install()
  await open(page)
  const early = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const w = /** @type {any} */ (window)
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    f.ui.define('test-waiting', class extends f.ui.StrataElement {})
    const make = () => /** @type {any} */ (document.createElement('test-waiting'))
    const timers = () => w.trackedResources(host).timers
    const base = timers()
    /** @type {Record<string, boolean>} */
    const results = {}
    w.results = results
    const staying = make()
    host.append(staying)
    void staying.wait(1000).then((/** @type {boolean} */ done) => (results.staying = done))
    const leaving = make()
    host.append(leaving)
    void leaving.wait(1000).then((/** @type {boolean} */ done) => (results.leaving = done))
    leaving.remove()
    void make()
      .wait(10)
      .then((/** @type {boolean} */ done) => (results.outside = done))
    const pending = timers() - base
    await f.settle()
    return { results: { ...results }, pending }
  }, FIXTURES)
  await page.clock.runFor(1000)
  const results = await page.evaluate(() => /** @type {any} */ (window).results)
  expect(early, 'only the wait of the element in the page holds a timer').toEqual({
    results: { leaving: false, outside: false },
    pending: 1,
  })
  expect(results).toEqual({ staying: true, leaving: false, outside: false })
})
